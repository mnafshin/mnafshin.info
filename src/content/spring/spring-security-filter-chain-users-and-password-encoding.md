---
title: 'Spring Security 7: The Filter Chain, SecurityFilterChain, Users, and Password Encoding'
description: 'How Spring Security 7 intercepts requests through DelegatingFilterProxy, FilterChainProxy, and SecurityFilterChain, how to configure rules with a SecurityFilterChain bean, and how UserDetailsService and DelegatingPasswordEncoder handle accounts and passwords.'
summary: 'Adding spring-boot-starter-security intercepts requests in a Servlet filter chain before they reach your controllers; you customize access rules with a SecurityFilterChain bean, load users through UserDetailsService, and hash passwords with PasswordEncoder.'
pubDate: '2026-12-23T15:30:00Z'
section: spring
topic: security
relatedVideos: []
relatedShorts: []
draft: false
---

Spring Security 7 protects a Spring Boot 4 web application by inspecting every incoming HTTP request before it ever reaches a controller. Adding `spring-boot-starter-security` locks down all endpoints by default, and you customize that behavior with three core building blocks: a `SecurityFilterChain` bean for HTTP rules, a `UserDetailsService` bean for loading user accounts, and a `PasswordEncoder` bean for hashing and verifying passwords. Understanding how those three pieces fit into the Servlet filter chain makes Spring Security predictable instead of mysterious.

## How requests pass through the Spring Security filter chain

A Servlet filter is a component that intercepts an HTTP request on its way to Spring MVC's `DispatcherServlet`—and can reject unauthenticated traffic before any controller runs.

Just adding `spring-boot-starter-security` turns on Spring Boot's default security configuration: every endpoint (including `/error`) requires authentication, HTTP Basic and form login are available based on the client, and Spring Boot creates a single in-memory `user` account with a random password printed at `WARN` level on startup for local development.

Under the hood, every request flows through three cooperating pieces:

1. `DelegatingFilterProxy` sits in the Servlet container (such as Tomcat) and bridges container-managed filters to Spring's `ApplicationContext`.
2. `FilterChainProxy` is the Spring Security bean that receives the request from `DelegatingFilterProxy` and chooses which security chain matches the URL.
3. `SecurityFilterChain` holds the ordered list of security filters—checking authentication, CSRF tokens, and authorization rules—before handing the request off to `DispatcherServlet`.

See the official [Spring Security Architecture](https://docs.spring.io/spring-security/reference/servlet/architecture.html) and [Spring Boot Security](https://docs.spring.io/spring-boot/reference/web/spring-security.html) references for the full filter list and default settings.

## Configure access rules with a SecurityFilterChain bean

In Spring Security 7, you customize HTTP security by declaring a `@Bean SecurityFilterChain` method using the `HttpSecurity` lambda DSL (the old `WebSecurityConfigurerAdapter` base class was removed in Spring Security 6). Declaring your own `SecurityFilterChain` bean replaces Spring Boot's default chain.

In our coffee-shop API, anyone should be able to browse `/menu/**`, while placing or viewing `/orders/**` requires authentication:

```java
@Configuration
class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/menu/**").permitAll()
                        .anyRequest().authenticated())
                .httpBasic(Customizer.withDefaults())
                .build();
    }
}
```

Rules are evaluated from top to bottom: requests to `/menu/**` pass straight through without credentials, while `/orders/**` and every other path require a valid user authenticated via HTTP Basic.

## Load users through UserDetailsService and hash passwords with PasswordEncoder

`UserDetailsService` is the Spring Security interface that looks up a user account by username and returns their encoded password and authorities. `PasswordEncoder` is the interface that hashes raw passwords and checks a submitted password against the stored hash.

Spring Security recommends `PasswordEncoderFactories.createDelegatingPasswordEncoder()` rather than hardcoding a single algorithm forever. It hashes new passwords with bcrypt by default, stores an algorithm prefix such as `{bcrypt}` alongside the hash, and lets your app verify older hashes or upgrade algorithms later without forcing every user to reset their password. For the security theory behind adaptive password hashing and salts, see [Authentication: Passwords, Hashing, MFA, and Passkeys](/security/authentication-passwords-hashing-mfa-passkeys/).

For a small demo or local prototype, you can wire `DelegatingPasswordEncoder` together with `InMemoryUserDetailsManager`:

```java
@Bean
PasswordEncoder passwordEncoder() {
    return PasswordEncoderFactories.createDelegatingPasswordEncoder();
}

@Bean
UserDetailsService users(PasswordEncoder encoder) {
    UserDetails customer = User.builder()
            .username("customer")
            .password(encoder.encode("coffee-pass"))
            .roles("CUSTOMER")
            .build();
    return new InMemoryUserDetailsManager(customer);
}
```

Never store plaintext passwords or `{noop}` prefixes in production. In a real application, you keep the same `PasswordEncoder` bean and replace `InMemoryUserDetailsManager` with a `UserDetailsService` that loads users from your database (for example, through a Spring Data JPA repository). See [Spring Security Password Storage](https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html) for custom encoder maps and algorithm upgrades.

## Recap

- Adding `spring-boot-starter-security` protects every endpoint by default and creates a development-only `user` account with a generated password logged at `WARN` level.
- Incoming HTTP requests pass through `DelegatingFilterProxy` → `FilterChainProxy` → `SecurityFilterChain` before reaching `DispatcherServlet` and your controllers.
- Declare a `@Bean SecurityFilterChain` with the `HttpSecurity` lambda DSL to permit public routes (such as `/menu/**`) and require authentication on everything else.
- Expose a `PasswordEncoder` bean via `PasswordEncoderFactories.createDelegatingPasswordEncoder()` so passwords are stored with an algorithm prefix like `{bcrypt}`, and load accounts through `UserDetailsService`.

## Sources

- [Spring Boot Reference: Spring Security](https://docs.spring.io/spring-boot/reference/web/spring-security.html)
- [Spring Security Reference: Servlet Architecture](https://docs.spring.io/spring-security/reference/servlet/architecture.html)
- [Spring Security Reference: Password Storage](https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html)
- [Marco Behler: Spring Security: Authentication and Authorization In-Depth](https://www.marcobehler.com/guides/spring-security)
- [Baeldung: Introduction to Java Config for Spring Security](https://www.baeldung.com/java-config-spring-security)
- [Baeldung: Default Password Encoder in Spring Security](https://www.baeldung.com/spring-security-5-default-password-encoder)
