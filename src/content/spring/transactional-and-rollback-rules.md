---
title: 'Spring Transactions: @Transactional and Rollback Rules'
description: 'How @Transactional groups multiple database writes into one all-or-nothing transaction, why Spring commits on checked exceptions by default, and how rollbackFor rolls back cleanly when a checked exception is thrown.'
summary: '@Transactional groups multiple database writes into one all-or-nothing transaction, but by default Spring rolls back only for unchecked exceptions—add rollbackFor when a checked exception should undo the work.'
pubDate: '2026-12-23T13:00:00Z'
section: spring
topic: transactions
relatedVideos:
  - id: T10.1
    title: 'How do we make placing an order all or nothing? @Transactional and rollback rules in Spring Boot 4'
    youtubeId: MUaGa91Ow40
    pubDate: '2026-12-16T12:00:00Z'
relatedShorts:
  - title: 'What is a Transaction? | Glossary'
    youtubeId: KZM7S719IuI
  - title: 'What is a Checked Exception? | Glossary'
    youtubeId: AbebVp6e5bE
  - title: 'Checked vs. Unchecked Exceptions | Glossary'
    youtubeId: cBBurhDDrJM
codeUrl: https://github.com/mnafshin/springuniverse-code/tree/main/module-10-orders
draft: false
---

A database transaction groups several writes into one all-or-nothing unit: either every change commits permanently, or every change rolls back as if none of them happened. In Spring, the `@Transactional` annotation places that boundary around a method without manual commit or rollback code. Knowing Spring's default rollback rules—especially how it treats checked exceptions differently from runtime exceptions—prevents half-saved data when a later step fails.

## Why separate repository saves leave partial updates

To commit a transaction means to make its changes permanent in the database. In Spring Data JPA, repository methods such as `save()` are already transactional by default, so each call starts and commits its own small transaction when no outer transaction exists.

In our coffee shop app, every product starts with a stock of `5`. Placing an order does three things in `OrderService.placeOrder`: it subtracts one from the product's stock and saves the product, saves a new `Order`, and charges the card through `PaymentService`. When the card succeeds (`"ok"`), `OrderController` answers `201`, stock drops from `5` to `4`, and one order is saved. When the card is `"declined"`, `PaymentService` throws `PaymentDeclinedException`, which the controller turns into HTTP `402`:

```java
@PostMapping("/orders")
ResponseEntity<OrderView> place(@RequestBody OrderRequest request) throws PaymentDeclinedException {
    Order order = service.placeOrder(request.productId(), request.card());
    return ResponseEntity.status(HttpStatus.CREATED)
            .body(new OrderView(order.getId(), order.getProduct().getName()));
}

@ExceptionHandler(PaymentDeclinedException.class)
ResponseEntity<String> declined(PaymentDeclinedException e) {
    return ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED).body(e.getMessage());
}
```

[OrderController.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-10-orders/src/main/java/info/mnafshin/springuniverse/shop/OrderController.java)

Without `@Transactional` on `placeOrder`, Spring's transaction debug log shows `Creating new transaction` for `SimpleJpaRepository.save` twice: `products.save(product)` commits first, `orders.save(new Order(product))` commits second, and only then does `payments.charge(card)` throw. The caller receives `402`, yet the coffee stock has already dropped to `3` and an unpaid order sits in the `orders` table.

## Wrap all steps in one transaction with @Transactional

Adding `@Transactional` to `OrderService.placeOrder` tells Spring to open one transaction when the method begins and keep it active across every step. In the transaction log, both `products.save()` and `orders.save()` now report `Participating in existing transaction` instead of starting and committing their own.

Because `@Transactional` runs through a Spring proxy around the bean, the call must enter from another bean—here `OrderController` calling `OrderService`—rather than a self-call through `this` (see [How Spring Proxies Work](/spring/how-spring-proxies-work/)).

Even with `@Transactional` in place, however, testing a declined card still leaves the stock reduced and the unpaid order saved. The debug log reveals why: right after `PaymentDeclinedException` is thrown, Spring logs `Initiating transaction commit` instead of rolling back.

## Why checked exceptions commit by default—and how rollbackFor fixes it

In Java, a checked exception extends `Exception` (not `RuntimeException`), so the compiler requires callers to catch it or declare it with `throws`. An unchecked exception extends `RuntimeException` or `Error` and needs neither `catch` nor `throws`.

By default, Spring's declarative transaction manager rolls back only when an unchecked exception (`RuntimeException` or `Error`) escapes a `@Transactional` method. A checked exception commits the transaction unless you explicitly configure a rollback rule.

`PaymentDeclinedException` extends `Exception`, making it a checked exception:

```java
public class PaymentDeclinedException extends Exception {

    public PaymentDeclinedException(String card) {
        super("Payment declined for card " + card);
    }
}
```

[PaymentDeclinedException.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-10-orders/src/main/java/info/mnafshin/springuniverse/shop/PaymentDeclinedException.java)

Adding `rollbackFor = PaymentDeclinedException.class` on `placeOrder` tells Spring to roll back whenever that exception (or any subclass) escapes the method:

```java
@Transactional(rollbackFor = PaymentDeclinedException.class)
Order placeOrder(Long productId, String card) throws PaymentDeclinedException {
    Product product = products.findById(productId).orElseThrow();
    product.takeOne();
    products.save(product);
    Order order = orders.save(new Order(product));
    payments.charge(card);
    return order;
}
```

[OrderService.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-10-orders/src/main/java/info/mnafshin/springuniverse/shop/OrderService.java)

Now a declined card still returns HTTP `402`, Spring logs `Initiating transaction rollback`, and neither the stock update nor the order row is stored. In [OrderTest.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-10-orders/src/test/java/info/mnafshin/springuniverse/shop/OrderTest.java), `aDeclinedCardRollsBackTheStockAndTheOrder` asserts that coffee stock and the order count are identical before and after the `402` response. For `noRollbackFor`, propagation, isolation levels, and `readOnly`, see the official [Rolling Back a Declarative Transaction](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html) and [Using `@Transactional`](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html) references.

## Recap

- Without an outer transaction, each Spring Data JPA `save()` commits on its own, leaving partial writes when a later step fails.
- Annotate the service method with `@Transactional` so all repository writes participate in one all-or-nothing transaction, and call it through the Spring proxy from another bean.
- By default, `@Transactional` rolls back only for unchecked exceptions (`RuntimeException` and `Error`); checked exceptions commit.
- Add `rollbackFor = YourCheckedException.class` whenever a checked exception should undo the transaction's changes.

## Sources

- [Spring Framework Reference: Rolling Back a Declarative Transaction](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html)
- [Spring Framework Reference: Using @Transactional](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)
- [Marco Behler: Spring Transaction Management: @Transactional In-Depth](https://www.marcobehler.com/guides/spring-transaction-management-transactional-in-depth)
- [Baeldung: Transactions with Spring and JPA](https://www.baeldung.com/transaction-configuration-with-jpa-and-spring)
- [LogicBig: Spring - Rollback with @Transactional Annotation](http://www.logicbig.com/tutorials/spring-framework/spring-data-access-with-jdbc/transactional-roll-back.html)
