---
title: 'Spring Transactions: Propagation, Isolation, readOnly, and Test Rollback'
description: 'How @Transactional propagation controls nested calls, how isolation limits concurrent visibility, how readOnly = true optimizes Hibernate reads, and why @Transactional on tests rolls back by default.'
summary: 'Propagation controls how nested @Transactional methods share or separate transactions, isolation controls what concurrent transactions can see, readOnly skips dirty checking on reads, and @Transactional on tests rolls back by default.'
pubDate: '2026-12-23T13:30:00Z'
section: spring
topic: transactions
relatedVideos: []
relatedShorts: []
draft: false
---

Basic `@Transactional` usage wraps one method in an all-or-nothing transaction and relies on rollback rules when an exception escapes. Once an application grows, four deeper settings matter: propagation controls how nested transactional methods interact, isolation controls what concurrent transactions can see, `readOnly` optimizes read-only queries, and test-managed transactions roll back automatically after each test. Understanding these four levers keeps data consistent without surprising performance or testing bugs.

## Control nested calls with propagation

Transaction propagation decides whether a `@Transactional` method joins an already running transaction or opens a separate one. The default is `Propagation.REQUIRED`: if a transaction is active, the called method participates in it; otherwise Spring starts a new one.

Consider our coffee shop's `OrderService.placeOrder`, which now calls `AuditService.recordAttempt` to save every payment attempt—including declined cards. With the default `REQUIRED`, if `placeOrder` rolls back after a declined card, the audit row rolls back with it because both methods share one physical transaction.

Setting `Propagation.REQUIRES_NEW` on `AuditService` suspends the outer order transaction, opens an independent physical transaction, and commits the audit row even if the order rolls back:

```java
@Service
class AuditService {

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    void recordAttempt(Long productId, String outcome) {
        auditLogs.save(new AuditLog(productId, outcome));
    }
}
```

Because `REQUIRES_NEW` keeps the outer transaction's database connection open while acquiring a second connection for the inner transaction, use it sparingly under heavy load so you do not exhaust the connection pool. For less common modes such as `MANDATORY`, `NOT_SUPPORTED`, and `NESTED`, see the official [Spring Transaction Propagation](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html) reference.

## Limit concurrent visibility with isolation

An isolation level controls how much a running transaction is shielded from uncommitted or concurrent changes made by other transactions. Spring defaults to `Isolation.DEFAULT`, which uses your database's own default—typically `READ_COMMITTED` on PostgreSQL and H2, or `REPEATABLE_READ` on MySQL InnoDB.

When two coffee shop requests run at the same time, higher isolation trades concurrency for stricter consistency:

- `READ_COMMITTED` prevents dirty reads: a transaction never sees uncommitted writes from another order.
- `REPEATABLE_READ` guarantees that reading the same product row twice inside one transaction returns the same values, even if another transaction updates and commits that row in between.
- `SERIALIZABLE` gives the strictest guarantee—as if transactions executed one after another—at the cost of more locking or serialization retries.

For a stock report that reads the same inventory rows multiple times and needs a consistent snapshot, you can raise isolation on that entry-point method:

```java
@Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
StockSummary buildStockSummary() {
    return summarize(products.findAll());
}
```

Keep one rule in mind: when an inner method participates in an existing `REQUIRED` transaction, Spring silently ignores the inner method's `isolation` setting and keeps the outer transaction's level. See [Using `@Transactional`](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html) for full details.

## Optimize read queries with readOnly = true

A read-only transaction tells Spring and Hibernate that a method only queries data and will not modify entities. For our coffee shop's catalog endpoint, marking the read method with `readOnly = true` lets Hibernate skip extra bookkeeping:

```java
@Transactional(readOnly = true)
List<CatalogItem> listCatalog() {
    return products.findCatalog();
}
```

When `readOnly = true` is active, Hibernate avoids storing loaded-state snapshots for dirty checking and sets the session flush mode to manual, reducing memory and CPU overhead on large read queries. Some JDBC drivers and routing data sources also use the read-only flag to send traffic to a read replica. Treat `readOnly = true` as a performance hint rather than a hard security barrier, because not every database enforces it strictly.

## Watch out for automatic rollback in @Transactional tests

When you annotate a Spring JUnit test class or method with `@Transactional`, Spring's TestContext framework starts a transaction before the test and rolls it back automatically when the test finishes. That keeps the test database clean between tests without manual cleanup; if you want a test to commit instead, annotate it with `@Commit` or `@Rollback(false)`.

Automatic rollback carries one subtle JPA pitfall. Hibernate normally flushes pending `INSERT` and `UPDATE` statements right before a commit—not before a rollback. If a `@Transactional` test saves an entity and finishes without flushing, Hibernate may discard the pending SQL on rollback, allowing a broken database constraint or lazy-loading bug to pass in tests and fail in production.

For end-to-end tests that call controllers or services, prefer leaving `@Transactional` off the test method so the service layer commits for real and you verify actual database state. Inside `@DataJpaTest` slices where a test stays transactional, call `entityManager.flush()` and `clear()` before asserting so Hibernate executes the SQL and reads fresh rows back. See the [Spring TestContext Transaction Management](https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/tx.html) reference for `@Commit`, `@Rollback`, and `TestTransaction`.

## Recap

- Use default `Propagation.REQUIRED` when nested methods should commit or roll back together; reach for `Propagation.REQUIRES_NEW` only when an inner write (such as an audit log) must commit independently, keeping connection-pool usage in mind.
- Stick with `Isolation.DEFAULT` unless a specific query needs stricter consistency such as `REPEATABLE_READ` or `SERIALIZABLE`, and remember that inner `REQUIRED` calls inherit the outer transaction's isolation level.
- Mark query-only service methods with `@Transactional(readOnly = true)` so Hibernate skips dirty checking and loaded-state snapshots.
- Remember that `@Transactional` on a Spring test rolls back automatically at the end of the test, which can hide unflushed Hibernate errors unless you flush explicitly or let the service commit without a test transaction.

## Sources

- [Spring Framework Reference: Transaction Propagation](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html)
- [Spring Framework Reference: Using @Transactional](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)
- [Spring Framework Reference: TestContext Framework Transaction Management](https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/tx.html)
- [Baeldung: Transaction Propagation and Isolation in Spring @Transactional](https://www.baeldung.com/spring-transactional-propagation-isolation)
- [Vlad Mihalcea: Spring read-only transaction Hibernate optimization](https://vladmihalcea.com/spring-read-only-transaction-hibernate-optimization/)
- [Marco Behler: Should my tests be @Transactional?](https://www.marcobehler.com/2014/06/25/should-my-tests-be-transactional)
