---
title: 'Spring Security 7: Stateless JWT Resource Servers and OAuth 2.0 Login'
description: 'How Spring Security 7 validates stateless Bearer JWTs with spring-boot-starter-oauth2-resource-server and SCOPE_ authorities, and how that differs from cookie-based browser sign-in with spring-boot-starter-oauth2-client and oauth2Login.'
summary: 'In Spring Security 7, spring-boot-starter-oauth2-resource-server validates stateless Bearer JWTs and maps scopes to SCOPE_ authorities, while spring-boot-starter-oauth2-client handles browser sign-in with OAuth 2.0 sessions and CSRF protection.'
pubDate: '2026-12-23T16:30:00Z'
section: spring
topic: security
relatedVideos: []
relatedShorts: []
draft: false
---

Modern Spring applications rarely manage user passwords themselves when an external identity provider already exists. Spring Security 7 splits that integration into two distinct roles: a **resource server** that validates stateless Bearer JWTs on API requests, and an **OAuth 2.0 client** that signs browser users in through an identity provider. Keeping those two roles separate—especially their session and CSRF rules—prevents common security misconfigurations (for the protocol concepts behind OAuth 2, OIDC, and cookies vs. tokens, see [OAuth 2 and OpenID Connect](/security/oauth2-and-openid-connect/) and [Sessions, Cookies, and Tokens](/security/sessions-cookies-and-tokens/)).

## Protect a stateless API as an OAuth 2.0 resource server

A resource server is a backend API that delegates authentication to an authorization server and verifies a signed Bearer JWT on every incoming HTTP request without storing server-side sessions.

To protect our coffee-shop API's `/orders/**` endpoints with JWTs, add `spring-boot-starter-oauth2-resource-server` and point Spring Boot to the identity provider's issuer URL in `application.yml`:

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://idp.example.com/issuer
```

Spring Boot uses `issuer-uri` to discover the provider's public JSON Web Keys (or you can configure `jwk-set-uri` directly), rotates keys automatically, and validates each token's signature, `exp`/`nbf` timestamps, and `iss` claim.

Next, configure your `SecurityFilterChain` bean for stateless Bearer-token requests:

```java
@Bean
SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
    return http
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                    .requestMatchers(HttpMethod.GET, "/orders/**").hasAuthority("SCOPE_orders:read")
                    .requestMatchers(HttpMethod.POST, "/orders/**").hasAuthority("SCOPE_orders:write")
                    .anyRequest().authenticated())
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(Customizer.withDefaults()))
            .build();
}
```

Setting `SessionCreationPolicy.STATELESS` tells Spring Security never to create an HTTP session, so every request must carry a valid `Authorization: Bearer <token>` header. Disabling CSRF is standard here only because this API authenticates exclusively via Bearer headers rather than browser-managed cookies.

## Read JWT scopes and claims in controllers

When Spring Security validates a JWT, it reads the token's `scope` (or `scp`) claim and maps each scope to a `GrantedAuthority` with the `SCOPE_` prefix—so a token with `orders:read` grants `SCOPE_orders:read`. If your identity provider stores roles inside a custom claim such as `roles`, register a `JwtAuthenticationConverter` bean to translate that claim into `ROLE_` authorities.

Inside a controller, inject the verified token directly with `@AuthenticationPrincipal Jwt` to read claims such as the caller's subject (`sub`):

```java
@GetMapping("/orders/me")
List<OrderView> myOrders(@AuthenticationPrincipal Jwt jwt) {
    return orders.findByCustomerId(jwt.getSubject());
}
```

Because the token was already cryptographically verified in the filter chain, `jwt.getSubject()` gives you the trusted user identifier without parsing JWT strings by hand. See the official [OAuth 2.0 Resource Server JWT](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html) reference for audience validation and custom `JwtDecoder` beans.

## Use OAuth 2.0 login for browser apps—and keep CSRF enabled

A browser-facing web portal—such as a coffee-shop customer website—has a different job: it needs to redirect a human user to sign in with Google, GitHub, or an enterprise identity provider and remember them across page loads.

For that role, add `spring-boot-starter-oauth2-client`, register your provider credentials in `application.yml`, and enable `.oauth2Login(Customizer.withDefaults())` on your `SecurityFilterChain`:

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          github:
            client-id: ${GITHUB_CLIENT_ID}
            client-secret: ${GITHUB_CLIENT_SECRET}
```

For well-known providers such as GitHub, Google, and Okta, Spring Security fills in the authorization and token endpoints automatically through `CommonOAuth2Provider`, runs the OAuth 2.0 Authorization Code flow, and stores the signed-in user in an HTTP session cookie.

That session cookie creates a critical security difference: unlike a stateless Bearer-token API, a browser app using `oauth2Login` **must keep CSRF protection enabled**, because browsers attach session cookies automatically to cross-site requests. If one Spring Boot application serves both a stateless `/api/**` resource server and a browser UI, define two separate `@Order`-ed `SecurityFilterChain` beans with distinct `securityMatcher` paths so each keeps the right session and CSRF policy. See [OAuth 2.0 Login Core Configuration](https://docs.spring.io/spring-security/reference/servlet/oauth2/login/core.html) for provider setup details.

## Recap

- Use `spring-boot-starter-oauth2-resource-server` with `issuer-uri` and `oauth2ResourceServer(oauth2 -> oauth2.jwt(Customizer.withDefaults()))` to validate Bearer JWTs on stateless APIs.
- Spring Security maps JWT `scope` / `scp` claims to `SCOPE_`-prefixed authorities (such as `SCOPE_orders:read`); use `JwtAuthenticationConverter` for custom role claims and `@AuthenticationPrincipal Jwt` to read claims in controllers.
- Use `spring-boot-starter-oauth2-client` with `oauth2Login(Customizer.withDefaults())` for browser sign-in through an external identity provider.
- Disable CSRF only on purely stateless Bearer-token APIs (`SessionCreationPolicy.STATELESS`); always keep CSRF protection enabled on cookie-based `oauth2Login` browser apps.

## Sources

- [Spring Security Reference: OAuth 2.0 Resource Server JWT](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html)
- [Spring Security Reference: OAuth 2.0 Login Core Configuration](https://docs.spring.io/spring-security/reference/servlet/oauth2/login/core.html)
- [Baeldung: OAuth 2.0 Resource Server With Spring Security](https://www.baeldung.com/spring-security-oauth-resource-server)
- [Baeldung: Spring Security – OAuth2 Login](https://www.baeldung.com/spring-security-5-oauth2-login)
- [JavaBrahman: Spring Security OAuth2 Resource Server with JWT](https://www.javabrahman.com/spring/spring-security-oauth2-resource-server-jwt/)
