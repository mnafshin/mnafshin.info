---
title: 'Spring AOP: Aspects, Pointcuts, Advice Types, and Where Spring Uses It'
description: 'How Spring AOP separates cross-cutting concerns into reusable aspects using pointcuts and advice types, how Spring Boot 4 configures it with spring-boot-starter-aspectj, and where Spring already uses AOP under the hood.'
summary: 'Spring AOP separates cross-cutting concerns such as timing, logging, and transactions into reusable aspects that intercept Spring bean methods through proxies using pointcuts and advice.'
pubDate: '2026-12-23T15:00:00Z'
section: spring
topic: aop
relatedVideos: []
relatedShorts: []
draft: false
---

Aspect-Oriented Programming (AOP) lets you extract behavior that repeats across many unrelated classes—such as timing, audit logging, security checks, or transaction boundaries—into one reusable place. Instead of copying the same boilerplate into every service method, you declare an aspect that intercepts matching method calls automatically through Spring proxies. Understanding aspects, pointcuts, advice types, and proxy limits also demystifies how Spring's own annotations work under the hood.

## Separate cross-cutting concerns into an aspect

A cross-cutting concern is logic that cuts across multiple layers or features—like measuring how long coffee-shop service calls take in `OrderService` and `PaymentService`. Putting `System.nanoTime()` and log statements directly inside every method buries business rules under repetitive infrastructure code.

An aspect is a Spring bean annotated with `@Aspect` that holds that shared behavior in one class. A join point is a point during execution where an aspect can intervene; in Spring AOP, a join point is always a method execution on a Spring bean.

In Spring Boot 4, add the `spring-boot-starter-aspectj` starter (renamed from Spring Boot 3's `spring-boot-starter-aop`). Once AspectJ is on the classpath, Spring Boot enables `@AspectJ` auto-proxying automatically, so you do not need to add `@EnableAspectJAutoProxy` yourself.

## Pick target methods with pointcuts

A pointcut is an expression that selects which join points—which bean methods—an aspect should intercept. Two pointcut designators cover most real applications:

- `execution(...)` matches methods by signature, package, or naming pattern, such as `execution(* info.mnafshin.springuniverse.shop.*Service.*(..))` for every method on any `*Service` bean in that package.
- `@annotation(...)` matches only methods marked with a specific custom annotation, which stays clear and resilient when classes or packages are renamed.

You can give a pointcut a reusable name with `@Pointcut` or inline it directly on an advice annotation:

```java
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface TimedCall {
}
```

Marking `OrderService.placeOrder` with `@TimedCall` makes the intent visible right on the method without coupling the pointcut to a fragile package name. See the official [Declaring a Pointcut](https://docs.spring.io/spring-framework/reference/core/aop/ataspectj/pointcuts.html) reference for additional designators such as `within` and `args`.

## Run code before, after, or around a method with advice

Advice is the code an aspect runs at a matched join point. Spring AOP supports five advice annotations:

- `@Before`: runs before the target method starts.
- `@AfterReturning`: runs after the target method returns normally, with access to the return value.
- `@AfterThrowing`: runs only when the target method throws an exception.
- `@After`: runs after the target method finishes whether it succeeded or threw, like a `finally` block.
- `@Around`: wraps the entire method call via `ProceedingJoinPoint`, letting you run code before and after `joinPoint.proceed()`, measure elapsed time, or even replace the return value.

Here, a `TimingAspect` bean uses `@Around` to log how long any `@TimedCall` method takes:

```java
@Aspect
@Component
class TimingAspect {

    private static final Logger log = LoggerFactory.getLogger(TimingAspect.class);

    @Around("@annotation(TimedCall)")
    Object measure(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.nanoTime();
        try {
            return joinPoint.proceed();
        } finally {
            long elapsedMs = (System.nanoTime() - start) / 1_000_000;
            log.info("{} took {} ms", joinPoint.getSignature().toShortString(), elapsedMs);
        }
    }
}
```

Calling `joinPoint.proceed()` invokes the underlying `OrderService.placeOrder` method, and the `finally` block ensures the duration is logged even if payment fails and throws an exception. See [Declaring Advice](https://docs.spring.io/spring-framework/reference/core/aop/ataspectj/advice.html) for binding method arguments and return values.

## Know proxy limits and where Spring already uses AOP

Spring AOP is proxy-based, not full compile-time AspectJ bytecode weaving. By default, Spring Boot creates CGLIB subclass proxies around advised beans (set `spring.aop.proxy-target-class=false` to prefer JDK interface proxies; see [Spring Boot AOP](https://docs.spring.io/spring-boot/reference/features/aop.html)).

Because interception happens in the proxy, only external calls entering a Spring bean pass through the aspect. Internal self-calls using `this`, `private` methods, and objects constructed with `new` bypass the proxy—the same rule explained in [How Spring Proxies Work](/spring/how-spring-proxies-work/).

Even if you rarely write custom `@Aspect` classes, you rely on Spring AOP every day. Spring itself uses AOP proxies to power `@Transactional`, `@Async`, `@Cacheable`, and Spring Security's `@PreAuthorize`.

## Recap

- Use Spring AOP to keep cross-cutting concerns—such as timing, logging, and auditing—out of business methods by moving them into an `@Aspect` bean.
- In Spring Boot 4, add `spring-boot-starter-aspectj`; Spring Boot enables `@AspectJ` auto-proxying automatically with CGLIB proxies by default.
- Select target methods with pointcuts: use `execution(...)` for package/signature patterns or `@annotation(...)` for explicit opt-in annotations.
- Choose the simplest advice type for the job (`@Before`, `@AfterReturning`, `@AfterThrowing`, `@After`), and reach for `@Around` with `ProceedingJoinPoint` when you need to wrap the whole call.
- Remember that Spring AOP is proxy-based (self-calls via `this` bypass it), and powers Spring's own `@Transactional`, `@Async`, `@Cacheable`, and `@PreAuthorize` annotations.

## Sources

- [Spring Boot Reference: Aspect-Oriented Programming](https://docs.spring.io/spring-boot/reference/features/aop.html)
- [Spring Framework Reference: Declaring a Pointcut](https://docs.spring.io/spring-framework/reference/core/aop/ataspectj/pointcuts.html)
- [Spring Framework Reference: Declaring Advice](https://docs.spring.io/spring-framework/reference/core/aop/ataspectj/advice.html)
- [Baeldung: Introduction to Advice Types in Spring](https://www.baeldung.com/spring-aop-advice-tutorial)
- [Baeldung: Introduction to Pointcut Expressions in Spring](https://www.baeldung.com/spring-aop-pointcut-tutorial)
- [GeeksforGeeks: Spring AOP: Aspect, JoinPoint, Advice](https://www.geeksforgeeks.org/java/spring-aop-aspect-joinpoint-advice/)
