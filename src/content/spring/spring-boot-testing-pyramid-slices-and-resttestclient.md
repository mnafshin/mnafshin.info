---
title: 'Spring Boot Testing: Test Slices, @MockitoBean, and RestTestClient'
description: 'How the Spring Boot 4 testing pyramid balances fast plain JUnit 6 unit tests, focused @WebMvcTest and @DataJpaTest slices with @MockitoBean, and full-stack @SpringBootTest checks using RestTestClient.'
summary: 'The Spring Boot 4 testing pyramid starts with fast plain JUnit 6 unit tests, adds focused @WebMvcTest and @DataJpaTest slices with @MockitoBean, and reserves full @SpringBootTest runs with RestTestClient for end-to-end checks.'
pubDate: '2026-12-23T14:00:00Z'
section: spring
topic: testing
relatedVideos: []
relatedShorts: []
draft: false
---

The testing pyramid organizes automated tests by speed and scope: many fast unit tests at the bottom, focused layer tests in the middle, and a small number of full-stack integration tests at the top. In Spring Boot 4, each layer has a matching tool—plain JUnit 6 classes with no Spring container, modular test slices such as `@WebMvcTest` and `@DataJpaTest` paired with `@MockitoBean`, and `@SpringBootTest` with `RestTestClient`. Picking the smallest scope that proves a behavior keeps test suites fast and reliable.

## Start with plain JUnit 6 unit tests

A unit test exercises one Java class directly in memory without starting the Spring `ApplicationContext`. Spring Boot 4's `spring-boot-starter-test` brings JUnit 6 (JUnit Jupiter, `org.junit.jupiter.api.Test`) and AssertJ out of the box.

In our coffee shop app, checking that `Product.takeOne()` reduces stock needs no database, no web server, and no Spring beans:

```java
class ProductTest {

    @Test
    void takeOneReducesStockByOne() {
        Product coffee = new Product(1L, "Coffee", new Category(1L, "Drinks"), 5);
        coffee.takeOne();
        assertThat(coffee.getStock()).isEqualTo(4);
    }
}
```

Tests like this run in milliseconds and pinpoint failures to a single class. Put pure domain rules, calculations, and mapping logic at this base layer before reaching for any Spring test annotation.

## Test web and database layers with slices and @MockitoBean

A test slice is a Spring Boot annotation that starts only one slice of the `ApplicationContext`—such as MVC controllers or JPA repositories—instead of booting the entire application. Because a web slice does not scan `@Service` beans, you supply stand-in collaborators with `@MockitoBean`, Spring Framework's annotation that registers a Mockito mock inside the test context (replacing Spring Boot's older `@MockBean`).

In Spring Boot 4, `@WebMvcTest` comes from the modular `spring-boot-webmvc-test` starter. It configures Spring MVC, filters, exception handlers, and JSON serialization for one controller, and pairs cleanly with `@AutoConfigureRestTestClient` so you can verify routes and status codes without starting a real HTTP server:

```java
@WebMvcTest(OrderController.class)
@AutoConfigureRestTestClient
class OrderControllerTest {

    @Autowired
    private RestTestClient restClient;

    @MockitoBean
    private OrderService orderService;

    @Test
    void declinedCardReturns402() throws Exception {
        when(orderService.placeOrder(1L, "declined"))
                .thenThrow(new PaymentDeclinedException("declined"));

        restClient.post().uri("/orders")
                .body(new OrderRequest(1L, "declined"))
                .exchange()
                .expectStatus().isEqualTo(402);
    }
}
```

This test verifies JSON binding, URL routing, and `@ExceptionHandler` mapping in a fraction of a second while mocking `OrderService`. Notice the difference from Mockito's plain `@Mock`: `@MockitoBean` registers the mock inside Spring's `ApplicationContext` so Spring injects it into `OrderController` automatically.

For the persistence layer, `@DataJpaTest` (from `spring-boot-data-jpa-test`) scans `@Entity` classes and Spring Data JPA repositories, wires an embedded database if present, logs SQL by default, and rolls back each test automatically:

```java
@DataJpaTest
class ProductRepositoryTest {

    @Autowired
    private ProductRepository products;

    @Test
    void findByNameReturnsMatchingProduct() {
        products.save(new Product(1L, "Coffee", null, 5));
        assertThat(products.findByName("Coffee")).hasSize(1);
    }
}
```

Because no controllers or services are loaded, `@DataJpaTest` focuses strictly on JPA mappings, entity annotations, and repository queries. By default each test runs inside a transaction that rolls back when the method finishes, keeping the database clean between tests. See the official [Testing Spring Boot Applications](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html) reference for additional slices such as `@JsonTest`.

## Verify the full stack with @SpringBootTest and RestTestClient

An integration test with `@SpringBootTest` boots the complete `ApplicationContext`, wiring real controllers, services, transactions, and repositories together. Setting `webEnvironment = WebEnvironment.RANDOM_PORT` starts an actual embedded server on an available port.

`RestTestClient` is Spring Framework 7's fluent HTTP testing client built on `RestClient`. Annotating the test with `@AutoConfigureRestTestClient` injects a client pre-configured with the random server port:

```java
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
class OrderIntegrationTest {

    @Test
    void placingAnOrderReturns201(@Autowired RestTestClient restClient) {
        restClient.post().uri("/orders")
                .body(new OrderRequest(1L, "ok"))
                .exchange()
                .expectStatus().isCreated()
                .expectBody()
                .jsonPath("$.product").isEqualTo("Coffee");
    }
}
```

Notice that `RestTestClient` uses the exact same fluent API here against a real server as it did earlier in `@WebMvcTest` over `MockMvc`, so you do not have to learn two separate HTTP test clients. This test proves the whole request path—HTTP, Jackson, `OrderController`, `@Transactional` on `OrderService`, and Hibernate—works end to end. Keep `@SpringBootTest` classes few and focused: starting the full application is slower than running slices, and varying `@MockitoBean` definitions across tests forces Spring to create separate cached application contexts. See the [Spring Framework `RestTestClient`](https://docs.spring.io/spring-framework/reference/testing/resttestclient.html) reference for all binding modes and response assertions.

## Recap

- Put pure business rules in plain JUnit 6 unit tests with no Spring context so they run in milliseconds.
- Use `@WebMvcTest` (from `spring-boot-webmvc-test`) with `@MockitoBean` to test controller routing, JSON serialization, and error handlers without starting services or a database.
- Use `@DataJpaTest` (from `spring-boot-data-jpa-test`) to verify JPA entities and repository queries against a transactional database slice.
- Reserve `@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)` with `@AutoConfigureRestTestClient` and `RestTestClient` for a small set of end-to-end checks across the full stack.

## Sources

- [Spring Boot Reference: Testing Spring Boot Applications](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html)
- [Spring Framework Reference: RestTestClient](https://docs.spring.io/spring-framework/reference/testing/resttestclient.html)
- [Baeldung: Testing in Spring Boot](https://www.baeldung.com/spring-boot-testing)
- [Dimitri's tutorials: Using Spring Boot's new RestTestClient](https://dimitri.codes/resttestclient/)
- [Baeldung: Using MockMvc With SpringBootTest vs. Using WebMvcTest](https://www.baeldung.com/spring-mockmvc-vs-webmvctest)
