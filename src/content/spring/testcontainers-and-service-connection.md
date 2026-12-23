---
title: 'Spring Boot Testing: Real Databases with Testcontainers 2 and @ServiceConnection'
description: 'How Testcontainers 2 runs a disposable PostgreSQL container during Spring Boot 4 tests, how @ServiceConnection wires database properties automatically, and why declaring the container as a Spring @Bean guarantees clean startup and shutdown.'
summary: 'Testcontainers 2 runs a disposable PostgreSQL container during tests so Flyway migrations and JPA queries run against your real database engine, while Spring Boot’s @ServiceConnection wires the connection details automatically.'
pubDate: '2026-12-23T14:30:00Z'
section: spring
topic: testing
relatedVideos: []
relatedShorts: []
draft: false
---

An embedded H2 database is fast, but it does not behave identically to PostgreSQL or MySQL: SQL dialects, sequences, locking, and Flyway migrations can pass on H2 and fail in production. Testcontainers solves that gap by starting a real, disposable Docker container for your database during the test run and removing it afterward. In Spring Boot 4, pairing Testcontainers 2 with `@ServiceConnection` wires the container's URL and credentials into your `ApplicationContext` automatically without manual property boilerplate.

## Add Testcontainers 2 and spring-boot-testcontainers

Testcontainers is a Java library that manages Docker containers from JUnit tests or Spring test configurations, giving each test run an isolated, real backing service.

To test our coffee shop's Flyway migrations, `ProductRepository`, and `OrderIntegrationTest` against real PostgreSQL, add `spring-boot-testcontainers` and Testcontainers 2's PostgreSQL module to `pom.xml` alongside the PostgreSQL JDBC driver:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-testcontainers</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>testcontainers-postgresql</artifactId>
    <scope>test</scope>
</dependency>
```

Notice two Testcontainers 2 changes if you have seen older 1.x examples: the Maven artifact was renamed from `org.testcontainers:postgresql` to `org.testcontainers:testcontainers-postgresql`, and `PostgreSQLContainer` moved to `org.testcontainers.postgresql.PostgreSQLContainer` without the raw `<?>` generic wildcard. Testcontainers only starts the container; your project still needs the PostgreSQL JDBC driver (`org.postgresql:postgresql`) so Spring Boot can connect to it.

## Declare the container as a @Bean with @ServiceConnection

`@ServiceConnection` is a Spring Boot annotation that reads a running container's host, dynamic port, database name, username, and password, and feeds them directly into Spring Boot's auto-configuration. Those connection details automatically take precedence over static properties in `application.properties`.

Spring Boot 4 recommends declaring containers as Spring beans inside a `@TestConfiguration(proxyBeanMethods = false)` class rather than managing them with the JUnit `@Testcontainers` and `@Container` annotations:

```java
@TestConfiguration(proxyBeanMethods = false)
class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgresContainer() {
        return new PostgreSQLContainer(DockerImageName.parse("postgres:17"));
    }
}
```

Pinning an explicit image tag such as `postgres:17` rather than `latest` keeps tests reproducible across developer laptops and CI. Setting `proxyBeanMethods = false` skips unnecessary CGLIB proxying because no `@Bean` method calls another here. Managing the container as a Spring bean also guarantees the right lifecycle order: Spring creates and starts container beans *before* all other application beans, and stops them *after* all other beans are destroyed. With `@Testcontainers` and `@Container`, Testcontainers owns the lifecycle independently and can shut a container down before cached Spring beans finish closing their connections.

If you ever integrate a custom container that Spring Boot does not recognize for `@ServiceConnection`, you can still fall back to a static `@DynamicPropertySource` method to register properties manually. See the official [Spring Boot Testcontainers](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html) reference for the full list of supported service connections and `@ImportTestcontainers`.

## Import the container into @DataJpaTest and @SpringBootTest

Once `TestcontainersConfiguration` exists, any integration test or JPA slice test can opt in with `@Import(TestcontainersConfiguration.class)`:

```java
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
@Import(TestcontainersConfiguration.class)
class OrderIntegrationTest {

    @Test
    void placingAnOrderPersistsInPostgres(@Autowired RestTestClient restClient) {
        restClient.post().uri("/orders")
                .body(new OrderRequest(1L, "ok"))
                .exchange()
                .expectStatus().isCreated()
                .expectBody()
                .jsonPath("$.product").isEqualTo("Coffee");
    }
}
```

When `OrderIntegrationTest` runs, Spring starts the PostgreSQL 17 container once for the cached `ApplicationContext`, injects the generated JDBC connection details, runs the coffee shop's Flyway migrations against real PostgreSQL, and executes the HTTP request end to end. Adding `@Import(TestcontainersConfiguration.class)` to a `@DataJpaTest` class works the same way—because `@ServiceConnection` supplies the database connection, Spring Boot connects the slice straight to PostgreSQL instead of swapping in H2:

```java
@DataJpaTest
@Import(TestcontainersConfiguration.class)
class ProductRepositoryPostgresTest {

    @Autowired
    private ProductRepository products;

    @Test
    void flywaySeededProductsAreQueryableInPostgres() {
        assertThat(products.findByName("Coffee")).hasSize(1);
    }
}
```

That lets repository tests verify real PostgreSQL SQL, Flyway migrations, and constraints without maintaining a separate test `application.properties`.

## Recap

- Use Testcontainers 2 when you need integration tests to run against your real database engine (such as PostgreSQL) instead of embedded H2, catching dialect, constraint, and Flyway migration issues early.
- In Testcontainers 2, depend on `org.testcontainers:testcontainers-postgresql` (plus `spring-boot-testcontainers` and your JDBC driver) and import `org.testcontainers.postgresql.PostgreSQLContainer`.
- Declare the container as a `@Bean` annotated with `@ServiceConnection` inside `@TestConfiguration(proxyBeanMethods = false)` so Spring wires the connection details automatically and manages startup/shutdown order around cached contexts.
- Import `TestcontainersConfiguration` with `@Import` on `@SpringBootTest` or `@DataJpaTest` classes to share one clean database setup across tests.

## Sources

- [Spring Boot Reference: Testcontainers](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html)
- [Testcontainers for Java: Postgres Module](https://java.testcontainers.org/modules/databases/postgres/)
- [Testcontainers Guide: Getting started with Testcontainers in a Java Spring Boot Project](https://testcontainers.com/guides/testing-spring-boot-rest-api-using-testcontainers/)
- [Baeldung: Built-in Testcontainers Support in Spring Boot](https://www.baeldung.com/spring-boot-built-in-testcontainers)
- [Ankur: Migrating to Testcontainers 2.0: Artifact Renames, Package Moves and JUnit 6](https://ankurm.com/migrating-to-testcontainers-2-0-artifact-renames-package-moves-junit-6/)
