---
title: 'Spring Data JPA: Entities, Repositories, and Derived Queries'
description: 'How a JPA entity maps a Java class to a database table with Hibernate 7, how a Spring Data JpaRepository handles saveAll, findAll and findById without manual SQL, and how Spring Data builds a derived query from a method name such as findByName.'
summary: 'A JPA entity maps a Java class to a database table, a Spring Data repository generates CRUD methods from an interface, and derived queries turn method names like findByName into SQL.'
pubDate: '2026-12-23T12:00:00Z'
section: spring
topic: spring-data-jpa
relatedVideos:
  - id: T9.1
    title: Entities, repositories and derived queries with Hibernate 7 in Spring Boot 4
    youtubeId: CMZvBfrT7Og
    pubDate: '2026-11-16T12:00:00Z'
relatedShorts: []
codeUrl: https://github.com/mnafshin/springuniverse-code/tree/main/module-09-shop
draft: false
---

Spring Data JPA lets a Spring Boot application store and read database rows as Java objects without writing repetitive SQL by hand. You map a Java class to a table as an entity, declare a repository interface for that entity, and Spring Data generates the implementation at startup. For common lookups, Spring Data even builds the query directly from a method's name. Under the hood, Hibernate 7 handles the translation between Java objects and SQL tables.

## Map a Java class to a table with @Entity

An entity is a Java class that Hibernate maps to a database table, one object per row. Hibernate is the library inside `spring-boot-starter-data-jpa` that turns table rows into Java objects and back.

Our coffee shop catalog stores each item as a `Product` with an `id` and a `name`, backed by an embedded H2 database. Annotating the class with `@Entity`, `@Table`, and `@Id` tells Hibernate how to map it:

```java
@Entity
@Table(name = "products")
public class Product {

    @Id
    private Long id;

    private String name;

    protected Product() {
    }

    public Product(Long id, String name) {
        this.id = id;
        this.name = name;
    }
}
```

[Product.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-shop/src/main/java/info/mnafshin/springuniverse/shop/Product.java)

`@Table(name = "products")` names the database table explicitly, and `@Id` marks the primary key column. The `protected` no-argument constructor is required by JPA so Hibernate can create a `Product` instance when reading rows back from the database.

With `spring.jpa.show-sql=true` in [application.properties](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-shop/src/main/resources/application.properties), Hibernate logs every SQL statement it runs. For an embedded database like H2, Spring Boot defaults Hibernate's schema mode to `create-drop`, so on startup Hibernate runs `create table products (id bigint not null, name varchar(255), primary key (id))` automatically. That default is convenient for local examples and tests; production databases should manage schema changes with a migration tool such as Flyway instead, as described in the [Spring Boot JPA reference](https://docs.spring.io/spring-boot/reference/data/sql.html#data.sql.jpa-and-spring-data).

## Save and list rows through a Spring Data repository

A repository is an interface that reads and saves one kind of entity, and Spring Data writes its implementation for you. You never write a class or SQL for standard CRUD operations.

Extending `JpaRepository<Product, Long>` tells Spring Data that this repository manages `Product` entities whose `@Id` field is a `Long`:

```java
interface ProductRepository extends JpaRepository<Product, Long> {

    List<Product> findByName(String name);
}
```

[ProductRepository.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-shop/src/main/java/info/mnafshin/springuniverse/shop/ProductRepository.java)

Because `ProductRepository` extends `JpaRepository`, methods such as `saveAll`, `findAll`, and `findById` are ready to inject anywhere in the application.

When the coffee shop starts, an `ApplicationRunner` bean seeds two rows through `saveAll`:

```java
@Bean
ApplicationRunner seed(ProductRepository repository) {
    return args -> repository.saveAll(List.of(
            new Product(1L, "Coffee"),
            new Product(2L, "Tea")));
}
```

[ShopApp.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-shop/src/main/java/info/mnafshin/springuniverse/shop/ShopApp.java)

Hibernate inserts both rows into `products`. Then `GET /catalog` asks the repository for every row and returns them as JSON:

```java
@GetMapping("/catalog")
List<Product> all() {
    return repository.findAll();
}
```

[CatalogController.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-shop/src/main/java/info/mnafshin/springuniverse/shop/CatalogController.java)

Calling `GET /catalog` triggers `select p1_0.id,p1_0.name from products p1_0` and answers `200` with `[{"id":1,"name":"Coffee"},{"id":2,"name":"Tea"}]`.

## Fetch one row by ID and answer 404 when it is missing

Looking up a single product may find a row or find nothing. `findById(id)` returns an `Optional<Product>`, a Java container that holds one product or is empty.

Passing that `Optional` straight to `ResponseEntity.of()` turns presence into `200` and absence into `404`:

```java
@GetMapping("/catalog/{id}")
ResponseEntity<Product> one(@PathVariable Long id) {
    return ResponseEntity.of(repository.findById(id));
}
```

[CatalogController.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-shop/src/main/java/info/mnafshin/springuniverse/shop/CatalogController.java)

A request to `/catalog/1` returns `200` with `{"id":1,"name":"Coffee"}`. A request to `/catalog/99` returns `404` with an empty body. In this small example the controller injects `ProductRepository` directly; in a larger application, place business rules in a service bean between the controller and the repository.

## Build a query from a method name

A derived query is a query that Spring Data builds from a method's name. You declare the method signature on the repository interface, and Spring Data parses the name at startup.

In `ProductRepository`, `List<Product> findByName(String name)` combines the `findBy` prefix with the entity field `name`. The controller exposes it on `/catalog` when a `name` query parameter is present:

```java
@GetMapping(path = "/catalog", params = "name")
List<Product> byName(@RequestParam String name) {
    return repository.findByName(name);
}
```

[CatalogController.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-shop/src/main/java/info/mnafshin/springuniverse/shop/CatalogController.java)

Calling `GET /catalog?name=Tea` makes Hibernate run `select p1_0.id,p1_0.name from products p1_0 where p1_0.name=?` and return `200` with `[{"id":2,"name":"Tea"}]`. Searching for an unknown name such as `Juice` returns an empty list `[]`.

Derived queries work best for short lookups on one or two fields. Once a query needs several conditions or custom joins, an explicit `@Query` is easier to read; see the [Spring Data JPA Query Methods](https://docs.spring.io/spring-data/jpa/reference/jpa/query-methods.html) reference for the full list of supported keywords and custom query options.

## Recap

- Annotate a Java class with `@Entity`, `@Table`, and `@Id`, and give it a `protected` no-argument constructor so Hibernate can map rows to objects.
- Extend `JpaRepository<Entity, IdType>` on an interface to get `saveAll`, `findAll`, and `findById` without writing an implementation class.
- Wrap `repository.findById(id)` in `ResponseEntity.of()` so a found row answers `200` and a missing row answers `404`.
- Declare a derived query such as `findByName(String name)` on the repository interface when a simple lookup matches an entity field name; switch to `@Query` when method names grow long.
- Let `create-drop` build tables only for local embedded databases; use migrations such as Flyway in production.

## Sources

- [Spring Boot Reference: JPA and Spring Data JPA](https://docs.spring.io/spring-boot/reference/data/sql.html#data.sql.jpa-and-spring-data)
- [Spring Data JPA Reference: Core Concepts](https://docs.spring.io/spring-data/jpa/reference/repositories/core-concepts.html)
- [Spring Data JPA Reference: JPA Query Methods](https://docs.spring.io/spring-data/jpa/reference/jpa/query-methods.html)
- [Spring.io Getting Started: Accessing Data with JPA](https://spring.io/guides/gs/accessing-data-jpa/)
- [Baeldung: Introduction to Spring Data JPA](https://www.baeldung.com/the-persistence-layer-with-spring-data-jpa)
- [Thorben Janssen: Derived Queries with Spring Data JPA – The Ultimate Guide](https://thorben-janssen.com/ultimate-guide-derived-queries-with-spring-data-jpa/)
