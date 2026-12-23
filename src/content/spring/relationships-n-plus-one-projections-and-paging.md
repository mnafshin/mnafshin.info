---
title: 'Spring Data JPA: Relationships, the N+1 Problem, Projections, and Paging'
description: 'How @ManyToOne links entities with FetchType.LAZY, how @EntityGraph eliminates the N+1 query problem with a join, how a record projection reads only the columns you show, and how Pageable with PagedModel returns one page at a time.'
summary: 'Link JPA entities with lazy @ManyToOne associations, fix N+1 queries with @EntityGraph, read only displayed columns into a record projection, and paginate responses with Pageable and PagedModel.'
pubDate: '2026-12-23T12:30:00Z'
section: spring
topic: spring-data-jpa
relatedVideos:
  - id: T9.2
    title: Relationships, the N+1 problem, projections and paging with Spring Data JPA in Spring Boot 4
    youtubeId: FcugImCtMOo
    pubDate: '2026-11-24T12:00:00Z'
relatedShorts:
  - title: 'What is Eager Loading? | Glossary'
    youtubeId: VFbG6Ikyr4s
  - title: 'What is Lazy Loading? | Glossary'
    youtubeId: Ed0r5jnmzRo
  - title: 'Eager Loading vs. Lazy Loading | Glossary'
    youtubeId: fgosjIxYUao
codeUrl: https://github.com/mnafshin/springuniverse-code/tree/main/module-09-catalog
draft: false
---

Real database tables rarely stand alone: rows point to other rows, and careless queries can multiply database round-trips without any obvious error. In Spring Data JPA, controlling how associations load prevents the N+1 query problem, projections let you select only the columns a response needs, and paging keeps large lists bounded. Together, these four tools keep a JPA-backed API fast and predictable as data grows.

## Link entities with @ManyToOne and FetchType.LAZY

A relationship is a link between two entities, stored in the database as a foreign key column holding the related row's id. A fetch type decides when Hibernate loads that related row: immediately (`FetchType.EAGER`) or only when code first accesses it (`FetchType.LAZY`).

Our coffee shop catalog now has three categories (`Drinks`, `Bakery`, `Beans`) and four products (`Coffee`, `Tea`, `Croissant`, `Espresso beans`). Because many products share one category, `Product` marks its `category` field with `@ManyToOne`—and explicitly sets `FetchType.LAZY`, since `@ManyToOne` defaults to `EAGER` in JPA:

```java
@Entity
@Table(name = "products")
public class Product {

    @Id
    private Long id;

    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    private Category category;
}
```

[Product.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-catalog/src/main/java/info/mnafshin/springuniverse/shop/Product.java)

On startup, Hibernate creates `categories` and `products`, adding a `category_id` foreign key column on `products` that points to `categories`. Keeping the association lazy ensures unrelated code that only needs product fields never pulls category rows unnecessarily.

## Fix the N+1 problem with @EntityGraph

The N+1 problem happens when one query loads a list of rows, and then one extra query runs for each related row your code touches. If a controller calls `findAll()` for the four products and reads `product.getCategory().getName()` on each one, Hibernate runs one `SELECT` for the products and three more `SELECT` queries—one for each distinct category (`1 + 3 = 4` queries). With a thousand categories, that becomes 1,001 queries for one request.

An entity graph tells one repository method which lazy associations to load together in the same query. Overriding `findAll()` on `ProductRepository` with `@EntityGraph(attributePaths = "category")` fixes the N+1 problem for that method:

```java
interface ProductRepository extends JpaRepository<Product, Long> {

    @Override
    @EntityGraph(attributePaths = "category")
    List<Product> findAll();
}
```

[ProductRepository.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-catalog/src/main/java/info/mnafshin/springuniverse/shop/ProductRepository.java)

Now Hibernate fetches the products and their categories in a single `SELECT` with a `LEFT JOIN` on `categories` (verified as 1 prepared statement in [CatalogTest.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-catalog/src/test/java/info/mnafshin/springuniverse/shop/CatalogTest.java)), while `category` remains lazy everywhere else. See the [Spring Data JPA EntityGraph reference](https://docs.spring.io/spring-data/jpa/reference/jpa/query-methods.html#jpa.entity-graph) for named graphs and nested paths.

## Read only the columns you need with a projection

Even with one joined query, `findAll()` still loads every column of `Product` and `Category` and builds managed JPA entities—only for the API to return two strings. A projection is a query result that selects only the fields you ask for, straight into a small value object instead of full entities.

Here, the catalog response needs only a product name and a category name, represented by a Java record:

```java
record CatalogItem(String name, String category) {
}
```

[CatalogItem.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-catalog/src/main/java/info/mnafshin/springuniverse/shop/CatalogItem.java)

A `@Query` method on `ProductRepository` selects just those two fields from the joined entities and returns `CatalogItem` directly:

```java
@Query("select p.name, c.name from Product p join p.category c order by p.id")
Page<CatalogItem> findCatalog(Pageable pageable);
```

[ProductRepository.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-catalog/src/main/java/info/mnafshin/springuniverse/shop/ProductRepository.java)

Spring Data maps each pair of selected columns straight into a `CatalogItem` record in one SQL query with zero JPA entity loads. The [Spring Data JPA Projections reference](https://docs.spring.io/spring-data/jpa/reference/repositories/projections.html) also covers interface-based and dynamic projections.

## Return one page at a time with Pageable and PagedModel

Paging reads a list one slice at a time using a zero-based page number and a page size, along with a count of total rows. A real catalog can hold hundreds or thousands of products, and one HTTP response should not return them all.

In `CatalogController`, Spring binds `page` and `size` query parameters into a `Pageable`, and `PagedModel` wraps the resulting `Page<CatalogItem>`:

```java
@GetMapping("/catalog")
PagedModel<CatalogItem> catalog(Pageable pageable) {
    return new PagedModel<>(repository.findCatalog(pageable));
}
```

[CatalogController.java](https://github.com/mnafshin/springuniverse-code/blob/main/module-09-catalog/src/main/java/info/mnafshin/springuniverse/shop/CatalogController.java)

Spring Data recommends `PagedModel` over returning `Page` directly because `PagedModel` guarantees a stable JSON structure (see [Spring Data Web Support](https://docs.spring.io/spring-data/jpa/reference/repositories/core-extensions.html#core.web.pageables)). Requesting `GET /catalog?page=1&size=2` skips the first two items (since page `0` is the first page) and returns `Croissant` and `Espresso beans` along with `page.totalElements: 4` and `page.totalPages: 2`. Under the hood, Hibernate runs two queries: one with offset and fetch-first for the page's rows, and one `COUNT` query for the total.

## Recap

- Set `@ManyToOne(fetch = FetchType.LAZY)` explicitly so related rows are not fetched eagerly by default.
- Watch for the N+1 problem when iterating over entities and touching a lazy association; add `@EntityGraph(attributePaths = "...")` on the repository method to load both tables in one joined query.
- Use a record DTO projection with `@Query` when an endpoint only needs a few columns, avoiding full entity loads.
- Accept `Pageable` on repository and controller methods and wrap `Page<T>` in `PagedModel<T>` for stable paginated JSON (one query for the page rows, one for the total count).

## Sources

- [Spring Data JPA Reference: JPA Query Methods & Entity Graphs](https://docs.spring.io/spring-data/jpa/reference/jpa/query-methods.html#jpa.entity-graph)
- [Spring Data JPA Reference: Projections](https://docs.spring.io/spring-data/jpa/reference/repositories/projections.html)
- [Spring Data JPA Reference: Web Support & PagedModel](https://docs.spring.io/spring-data/jpa/reference/repositories/core-extensions.html#core.web.pageables)
- [Baeldung: N+1 Problem in Hibernate and Spring Data JPA](https://www.baeldung.com/spring-hibernate-n1-problem)
- [Vlad Mihalcea: N+1 query problem with JPA and Hibernate](https://vladmihalcea.com/n-plus-1-query-problem/)
- [Baeldung: Spring Data JPA Projections](https://www.baeldung.com/spring-data-jpa-projections)
