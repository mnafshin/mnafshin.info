---
title: 'Spring Security 7: Authorization, Roles vs. Authorities, and Method Security'
description: 'How Spring Security 7 enforces URL authorization rules in order with authorizeHttpRequests, how ROLE_-prefixed roles differ from GrantedAuthority permissions, and how @EnableMethodSecurity and @PreAuthorize protect service methods.'
summary: 'Spring Security 7 enforces authorization at two layers: top-to-bottom URL rules in authorizeHttpRequests and proxy-based method security with @EnableMethodSecurity and @PreAuthorize, built on GrantedAuthority and ROLE_-prefixed roles.'
pubDate: '2026-12-23T16:00:00Z'
section: spring
topic: security
relatedVideos: []
relatedShorts: []
draft: false
---

Authentication proves who a caller is; authorization decides what that caller is allowed to do. In Spring Security 7, authorization works at two complementary layers: URL rules inside your `SecurityFilterChain` bean and method-level checks inside your service beans. Both layers evaluate the same underlying `GrantedAuthority` permissions attached to the signed-in user (for the broader deny-by-default and RBAC design principles, see [Authorization: Deny by Default](/security/authorization-deny-by-default/)).

## Match URLs and HTTP methods from top to bottom

Inside `authorizeHttpRequests`, Spring Security evaluates `requestMatchers` rules from top to bottom and stops at the **first match**. Specific paths and HTTP methods therefore go at the top, and a catch-all `anyRequest().authenticated()` rule goes last.

In our coffee-shop API, anyone can read the menu, only a `BARISTA` can add menu items, only callers with the `ORDER_REFUND` authority can issue refunds, and every other endpoint requires a signed-in user:

```java
@Bean
SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
    return http
            .authorizeHttpRequests(auth -> auth
                    .requestMatchers(HttpMethod.GET, "/menu/**").permitAll()
                    .requestMatchers(HttpMethod.POST, "/menu/**").hasRole("BARISTA")
                    .requestMatchers(HttpMethod.POST, "/orders/*/refund").hasAuthority("ORDER_REFUND")
                    .anyRequest().authenticated())
            .httpBasic(Customizer.withDefaults())
            .build();
}
```

Order matters: if `.requestMatchers("/menu/**").permitAll()` appeared above the `POST` rule, it would match every HTTP method first and accidentally make `POST /menu` public. With the specific `GET` and `POST` rules ordered cleanly, an unauthenticated caller hitting `POST /menu` receives `401 Unauthorized`. If an authenticated `CUSTOMER` without the `BARISTA` role hits the same endpoint, Spring Security answers `403 Forbidden`. See the official [Authorize HttpServletRequests](https://docs.spring.io/spring-security/reference/servlet/authorization/authorize-http-requests.html) reference for regex matchers and dispatch types.

## Understand roles versus authorities

A `GrantedAuthority` is a single permission string stored on a user's `Authentication` object—such as `ORDER_REFUND` or `ROLE_BARISTA`.

In Spring Security, a **role** is simply a `GrantedAuthority` whose name starts with the `ROLE_` prefix:

- Calling `.roles("BARISTA")` on `User.builder()` stores `ROLE_BARISTA`, and `hasRole("BARISTA")` automatically adds the `ROLE_` prefix when checking.
- Calling `.authorities("ORDER_REFUND")` stores `ORDER_REFUND` as-is, and `hasAuthority("ORDER_REFUND")` checks for that exact string with no prefix added.

A common mistake is mixing the two—storing `BARISTA` via `.authorities("BARISTA")` and then checking `hasRole("BARISTA")`, which looks for `ROLE_BARISTA` and denies access with `403`. In practice, use roles (`CUSTOMER`, `BARISTA`, `ADMIN`) for broad user groups and authorities (`ORDER_REFUND`, `MENU_WRITE`) for fine-grained capabilities so permission checks stay stable even when job roles evolve.

## Protect service methods with @EnableMethodSecurity and @PreAuthorize

URL rules check paths and HTTP methods, not domain data—they cannot easily verify whether the signed-in customer actually owns a specific order. Method security fills that gap by enforcing authorization directly on Spring service beans.

Spring Boot Starter Security does **not** activate method security by default. Add `@EnableMethodSecurity` to a `@Configuration` class (replacing the older deprecated `@EnableGlobalMethodSecurity`), which enables `@PreAuthorize` and `@PostAuthorize` immediately.

With `@PreAuthorize`, you can combine roles, authorities, and method parameters using Spring Expression Language (SpEL):

```java
@Service
class OrderService {

    @PreAuthorize("hasRole('ADMIN') or #customerUsername == authentication.name")
    List<OrderView> findOrdersFor(String customerUsername) {
        return orders.findByCustomerUsername(customerUsername);
    }

    @PreAuthorize("hasAuthority('ORDER_REFUND')")
    void refundOrder(Long orderId) {
        // issue refund
    }
}
```

`@PreAuthorize` runs before the method body executes, blocking unauthorized callers before any database work happens. When ownership is only known after loading an entity from the database, `@PostAuthorize` lets you check the returned object (for example, `returnObject.customerUsername() == authentication.name`) before returning it to the caller.

Because method security runs through Spring AOP proxies, it obeys the same proxy rule as `@Transactional` and `@Async`: an internal self-call via `this` bypasses the proxy and skips `@PreAuthorize` (see [How Spring Proxies Work](/spring/how-spring-proxies-work/)). Keep `@PreAuthorize` expressions short and readable—Spring Security's own guidance is to grant focused authorities like `ORDER_REFUND` rather than piling complex SpEL logic onto every method. See the official [Method Security](https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html) reference for `@PreFilter`, `@PostFilter`, and custom meta-annotations.

## Recap

- Order `requestMatchers` rules inside `authorizeHttpRequests` from most specific to most general, ending with `anyRequest().authenticated()`; missing credentials return `401` and insufficient permissions return `403`.
- Remember that a role is just a `GrantedAuthority` with a `ROLE_` prefix: `hasRole("BARISTA")` checks for `ROLE_BARISTA`, while `hasAuthority("ORDER_REFUND")` matches the exact string.
- Turn on method-level authorization explicitly with `@EnableMethodSecurity` on a `@Configuration` class.
- Use `@PreAuthorize` (and `@PostAuthorize` when inspecting return values) for domain-level ownership and capability checks, and always call secured methods through their Spring proxy rather than `this`.

## Sources

- [Spring Security Reference: Authorize HttpServletRequests](https://docs.spring.io/spring-security/reference/servlet/authorization/authorize-http-requests.html)
- [Spring Security Reference: Method Security](https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html)
- [Baeldung: Granted Authority Versus Role in Spring Security](https://www.baeldung.com/spring-security-granted-authority-vs-role)
- [Baeldung: Introduction to Spring Method Security](https://www.baeldung.com/spring-security-method-security)
- [Baeldung: Intro to Spring Security Expressions](https://www.baeldung.com/spring-security-expressions)
