import type { SectionId } from '../lib/site';

/** One glossary term, always pointing at a published article in that section. */
export type CuratedTerm = {
  term: string;
  definition: string;
  articleId: string;
};

/**
 * Key terms for sections that do not use one article per term.
 * Termsplained is built from published concept articles instead
 * (see `loadSectionGlossary` in `src/lib/glossary.ts`).
 * Channel bots should add a row here when they publish an article
 * that introduces a named term; the build drops any row whose
 * article is missing, a draft, or a weekly review.
 */
export const CURATED_GLOSSARIES: Partial<Record<SectionId, CuratedTerm[]>> = {
  spring: [
    {
      term: 'Auto-configuration',
      articleId: 'auto-configuration',
      definition:
        'Spring Boot builds the usual beans from what is on the classpath. Start with --debug to see why each one applied or was skipped.',
    },
    {
      term: '@ConditionalOnMissingBean',
      articleId: 'auto-configuration',
      definition:
        'A condition that tells Boot to create its bean only if you have not already defined one, so your own bean wins in that place.',
    },
    {
      term: 'Bean lifecycle',
      articleId: 'bean-lifecycle',
      definition:
        'The path a Spring bean follows: the container constructs it, injects its dependencies, runs setup, hands it out, and runs cleanup when the container closes.',
    },
    {
      term: '@PostConstruct',
      articleId: 'bean-lifecycle',
      definition:
        'The usual place for setup that needs the finished bean. It runs after injection, not in a constructor that still has null fields.',
    },
    {
      term: 'Circular dependency',
      articleId: 'circular-dependencies',
      definition:
        'Two beans that need each other to be created. Spring Boot refuses the loop at startup; the sound fix is to extract the shared part or publish an event.',
    },
    {
      term: '@ConfigurationProperties',
      articleId: 'configuration-properties-profiles-and-spel',
      definition:
        'A type-safe way to bind a group of external settings to a record or class and validate them at startup, instead of reading keys one by one.',
    },
    {
      term: 'Profile',
      articleId: 'configuration-properties-profiles-and-spel',
      definition:
        'A named set of settings and beans, such as for tests or production. Profile files hold only what changes, and @Profile switches beans without an if in the code.',
    },
    {
      term: 'SpEL',
      articleId: 'configuration-properties-profiles-and-spel',
      definition:
        'The Spring Expression Language. Use it sparingly; @ConfigurationProperties does not evaluate it.',
    },
    {
      term: 'Dependency injection',
      articleId: 'dependency-injection-and-the-container',
      definition:
        'A class asks for the helpers it needs, usually in its constructor, instead of building them itself. The container creates those objects and passes them in.',
    },
    {
      term: 'Spring container',
      articleId: 'dependency-injection-and-the-container',
      definition:
        'The part of Spring that creates beans, injects their collaborators, and manages their lifecycle. A missing or duplicate bean fails at startup.',
    },
    {
      term: 'HTTP request',
      articleId: 'how-a-java-web-app-works',
      definition:
        'A client message that names a method and a path. The server answers with a status code and, often, a body such as JSON; the server never calls first.',
    },
    {
      term: 'REST API',
      articleId: 'rest-apis-crud-errors-and-versioning',
      definition:
        'An HTTP API where the URL picks the resource and the method picks the action, with status codes such as 200, 201, 204 and 404.',
    },
    {
      term: 'ProblemDetail',
      articleId: 'rest-apis-crud-errors-and-versioning',
      definition:
        'The standard JSON shape for an HTTP error body. One @RestControllerAdvice can turn exceptions into ProblemDetail responses that name what went wrong.',
    },
    {
      term: 'API versioning',
      articleId: 'rest-apis-crud-errors-and-versioning',
      definition:
        'Keeping the old contract when a response must change, and choosing the new one with a version in the path or a header.',
    },
    {
      term: 'Spring proxy',
      articleId: 'how-spring-proxies-work',
      definition:
        'A stand-in object Spring puts in front of a bean so annotations such as @Transactional and @Async can run. A call that does not go through the proxy skips that behaviour.',
    },
    {
      term: 'Self-call trap',
      articleId: 'how-spring-proxies-work',
      definition:
        'When a method on a bean calls another method on the same object with this, the call never goes through the proxy, so the annotation on the second method does not run.',
    },
    {
      term: 'JdbcClient',
      articleId: 'jdbcclient-and-flyway',
      definition:
        'The fluent SQL client Spring Boot builds for you. You write the SQL, bind parameters, and map each row to a record.',
    },
    {
      term: 'Flyway',
      articleId: 'jdbcclient-and-flyway',
      definition:
        'A tool that runs numbered SQL migration files, such as V1__create_products.sql in db/migration, when the application starts.',
    },
    {
      term: 'RestClient',
      articleId: 'restclient-and-http-service-clients',
      definition:
        'The HTTP client Spring Boot provides for calling another API. You set a base URL on the builder, then send requests with get(), uri() and retrieve().',
    },
    {
      term: 'HTTP Service Client',
      articleId: 'restclient-and-http-service-clients',
      definition:
        'An interface that describes HTTP calls with annotations such as @GetExchange. You register it in a named group and set that group\'s base URL in configuration.',
    },
    {
      term: '@SpringBootApplication',
      articleId: 'spring-boot-4-from-zero',
      definition:
        'The annotation on a Spring Boot main class that turns on auto-configuration, component scanning and configuration. Keep your classes in that package or below.',
    },
    {
      term: 'Starter',
      articleId: 'starters-and-the-bom',
      definition:
        'A list of dependencies, not code. Adding a starter, such as the web starter, decides which libraries arrive on the classpath.',
    },
    {
      term: 'BOM',
      articleId: 'starters-and-the-bom',
      definition:
        'The bill of materials: a list of version rules. With the Spring Boot BOM, you usually write no versions on managed dependencies, and one Boot upgrade moves the tested stack together.',
    },
    {
      term: 'JPA entity',
      articleId: 'entities-repositories-and-derived-queries',
      definition:
        'A Java class annotated with @Entity that Hibernate maps to a database table, one object per row.',
    },
    {
      term: 'JpaRepository',
      articleId: 'entities-repositories-and-derived-queries',
      definition:
        'A Spring Data interface that generates standard CRUD methods such as saveAll, findAll, and findById for an entity without writing an implementation class.',
    },
    {
      term: 'Derived query',
      articleId: 'entities-repositories-and-derived-queries',
      definition:
        'A repository query that Spring Data builds automatically from a method name, such as findByName(String name).',
    },
    {
      term: 'N+1 problem',
      articleId: 'relationships-n-plus-one-projections-and-paging',
      definition:
        'A query pattern where one SELECT loads a list of rows and then one extra SELECT runs for each related row your code touches.',
    },
    {
      term: '@EntityGraph',
      articleId: 'relationships-n-plus-one-projections-and-paging',
      definition:
        'A Spring Data JPA annotation that tells one repository method which lazy associations to load together in a single joined query.',
    },
    {
      term: 'JPA projection',
      articleId: 'relationships-n-plus-one-projections-and-paging',
      definition:
        'A query result that selects only the fields you ask for, such as into a Java record, instead of loading full managed entities.',
    },
    {
      term: '@Transactional',
      articleId: 'transactional-and-rollback-rules',
      definition:
        'A Spring annotation that wraps a method in one database transaction through a proxy so all writes commit together or roll back together.',
    },
    {
      term: 'Rollback rule',
      articleId: 'transactional-and-rollback-rules',
      definition:
        'A setting on @Transactional—such as rollbackFor—that decides which thrown exceptions undo a transaction instead of committing it.',
    },
    {
      term: 'Checked exception',
      articleId: 'transactional-and-rollback-rules',
      definition:
        'A Java exception extending Exception (not RuntimeException) that the compiler requires you to catch or declare with throws; Spring commits transactions on checked exceptions by default.',
    },
    {
      term: 'Transaction propagation',
      articleId: 'transactional-propagation-isolation-and-readonly',
      definition:
        'The @Transactional rule that decides whether a method joins an active outer transaction (REQUIRED) or opens an independent one (REQUIRES_NEW).',
    },
    {
      term: 'Isolation level',
      articleId: 'transactional-propagation-isolation-and-readonly',
      definition:
        'A transaction setting such as READ_COMMITTED or REPEATABLE_READ that controls how strongly a running transaction is shielded from concurrent changes by other transactions.',
    },
    {
      term: 'Read-only transaction',
      articleId: 'transactional-propagation-isolation-and-readonly',
      definition:
        'A transaction marked with @Transactional(readOnly = true), allowing Hibernate to skip dirty checking and loaded-state snapshots on query-only methods.',
    },
    {
      term: 'Test slice',
      articleId: 'spring-boot-testing-pyramid-slices-and-resttestclient',
      definition:
        'A Spring Boot test annotation such as @WebMvcTest or @DataJpaTest that starts only one layer of the ApplicationContext instead of the full application.',
    },
    {
      term: '@MockitoBean',
      articleId: 'spring-boot-testing-pyramid-slices-and-resttestclient',
      definition:
        'A Spring Framework test annotation that registers a Mockito mock for a bean inside the test ApplicationContext, replacing Spring Boot’s older @MockBean.',
    },
    {
      term: 'RestTestClient',
      articleId: 'spring-boot-testing-pyramid-slices-and-resttestclient',
      definition:
        'Spring Framework 7’s fluent HTTP test client built on RestClient that verifies endpoints both against a running server and over MockMvc in web slices.',
    },
    {
      term: 'Testcontainers',
      articleId: 'testcontainers-and-service-connection',
      definition:
        'A Java testing library that starts and removes disposable Docker containers for real backing services such as PostgreSQL during integration tests.',
    },
    {
      term: '@ServiceConnection',
      articleId: 'testcontainers-and-service-connection',
      definition:
        'A Spring Boot annotation on a Testcontainers container bean or field that feeds the container’s dynamic host, port, and credentials directly into auto-configuration.',
    },
    {
      term: '@DynamicPropertySource',
      articleId: 'testcontainers-and-service-connection',
      definition:
        'A Spring test annotation on a static method that registers runtime values—such as a custom container’s port—into the Spring Environment when @ServiceConnection is not available.',
    },
    {
      term: 'Cross-cutting concern',
      articleId: 'spring-aop-aspects-pointcuts-and-advice',
      definition:
        'Shared infrastructure behavior—such as timing, logging, security checks, or transactions—that spans many unrelated classes and can be extracted into an @Aspect.',
    },
    {
      term: 'Pointcut',
      articleId: 'spring-aop-aspects-pointcuts-and-advice',
      definition:
        'An expression such as execution(...) or @annotation(...) that selects which Spring bean methods an AOP aspect should intercept.',
    },
    {
      term: '@Around advice',
      articleId: 'spring-aop-aspects-pointcuts-and-advice',
      definition:
        'Spring AOP advice that wraps a matched method call with a ProceedingJoinPoint so you can run logic before and after joinPoint.proceed().',
    },
    {
      term: 'SecurityFilterChain',
      articleId: 'spring-security-filter-chain-users-and-password-encoding',
      definition:
        'The ordered list of Spring Security Servlet filters that inspects HTTP requests for authentication, CSRF, and authorization before they reach DispatcherServlet.',
    },
    {
      term: 'UserDetailsService',
      articleId: 'spring-security-filter-chain-users-and-password-encoding',
      definition:
        'The Spring Security interface that loads a user account by username, returning its encoded password and granted authorities.',
    },
    {
      term: 'DelegatingPasswordEncoder',
      articleId: 'spring-security-filter-chain-users-and-password-encoding',
      definition:
        'Spring Security’s recommended PasswordEncoder that stores an algorithm prefix such as {bcrypt} with each hash so password algorithms can be upgraded safely over time.',
    },
    {
      term: 'GrantedAuthority',
      articleId: 'spring-security-authorization-roles-authorities-and-method-security',
      definition:
        'A single permission string attached to a signed-in user’s Authentication in Spring Security, such as ORDER_REFUND or a ROLE_-prefixed role like ROLE_BARISTA.',
    },
    {
      term: '@EnableMethodSecurity',
      articleId: 'spring-security-authorization-roles-authorities-and-method-security',
      definition:
        'A Spring Security configuration annotation that activates method-level authorization annotations such as @PreAuthorize and @PostAuthorize on Spring beans.',
    },
    {
      term: '@PreAuthorize',
      articleId: 'spring-security-authorization-roles-authorities-and-method-security',
      definition:
        'A Spring Security method-security annotation that evaluates a SpEL expression—using roles, authorities, or method arguments—before allowing a bean method to run.',
    },
    {
      term: 'OAuth 2.0 resource server',
      articleId: 'spring-security-jwt-resource-server-and-oauth2-login',
      definition:
        'A Spring Security API configured with spring-boot-starter-oauth2-resource-server that validates Bearer JWTs issued by an external authorization server on every request.',
    },
    {
      term: 'JwtAuthenticationConverter',
      articleId: 'spring-security-jwt-resource-server-and-oauth2-login',
      definition:
        'A Spring Security component that converts a verified Jwt into an Authentication, customizable to extract roles or authorities from non-standard JWT claims.',
    },
    {
      term: 'SessionCreationPolicy.STATELESS',
      articleId: 'spring-security-jwt-resource-server-and-oauth2-login',
      definition:
        'A Spring Security session setting that prevents creating or using HTTP sessions, requiring every API request to authenticate itself with credentials such as a Bearer JWT.',
    },
    {
      term: 'Micrometer',
      articleId: 'actuator-health-metrics-and-tracing',
      definition:
        'The metrics facade Spring Boot Actuator uses. Application meters are recorded once and exported by a registry such as Prometheus.',
    },
    {
      term: 'Health endpoint',
      articleId: 'actuator-health-metrics-and-tracing',
      definition:
        'The Actuator endpoint at /actuator/health. It is the only Actuator endpoint exposed over HTTP by default.',
    },
    {
      term: 'OpenTelemetry starter',
      articleId: 'actuator-health-metrics-and-tracing',
      definition:
        'spring-boot-starter-opentelemetry, which lets a Boot application export traces to a collector.',
    },
  ],
  security: [
    { term: 'Asset', articleId: 'what-secure-software-means', definition: 'Something worth protecting in the software, such as a team\'s notes or a user\'s login.' },
    { term: 'Threat', articleId: 'what-secure-software-means', definition: 'Something that could harm an asset. It exists outside your code; you cannot fix it, only close the ways in.' },
    { term: 'Vulnerability', articleId: 'what-secure-software-means', definition: 'A weakness in your own software that a threat can use to reach an asset.' },
    { term: 'Risk', articleId: 'what-secure-software-means', definition: 'The chance that a threat will use a weakness, together with the harm that would follow.' },
    { term: 'Control', articleId: 'what-secure-software-means', definition: 'A measure that reduces a risk, usually to an acceptable level rather than to zero.' },
    { term: 'Broken access control', articleId: 'what-secure-software-means', definition: 'Letting a user read or change data they should not, such as another team\'s record. Number one in the OWASP Top 10:2025.' },
    { term: 'Secure by design', articleId: 'secure-by-design-lifecycle', definition: 'Building security into how software is planned, written, reviewed and maintained, instead of checking it at the end.' },
    { term: 'SSDF', articleId: 'secure-by-design-lifecycle', definition: 'NIST\'s Secure Software Development Framework (SP 800-218): four groups of practices, prepare, protect, produce and respond, added to any development process.' },
    { term: 'Definition of done', articleId: 'secure-by-design-lifecycle', definition: 'The team\'s list of what makes a feature finished. Adding a security line means no feature is done without it.' },
    { term: 'Threat modeling', articleId: 'threat-modeling-in-30-minutes', definition: 'A structured way to ask what could go wrong in a system and what to do about it, following four questions.' },
    { term: 'Data-flow diagram', articleId: 'threat-modeling-in-30-minutes', definition: 'A simple sketch of a system: boxes for its parts and arrows for the data that moves between them.' },
    { term: 'Trust boundary', articleId: 'threat-modeling-in-30-minutes', definition: 'The point where data crosses from places you do not control, such as the browser, into your own trusted code.' },
    { term: 'STRIDE', articleId: 'threat-modeling-in-30-minutes', definition: 'Six threat prompts: spoofing, tampering, repudiation, information disclosure, denial of service and elevation of privilege.' },
    { term: 'Input validation', articleId: 'trust-boundaries', definition: 'Checking that incoming data meets the application\'s rules for form (type, format, length) and meaning before the application uses it.' },
    { term: 'Allowlist', articleId: 'trust-boundaries', definition: 'A validation rule that describes what is accepted and rejects everything else. The opposite, a denylist, tries to name everything bad and is easier to get around.' },
    { term: 'Output encoding', articleId: 'trust-boundaries', definition: 'Rewriting special characters so that the destination, such as a web page, treats data as ordinary text rather than as instructions. The right encoding depends on the destination.' },
    { term: 'Parameterized query', articleId: 'trust-boundaries', definition: 'A database query in which the query and the values are sent separately, so the database always treats the values as data.' },
    { term: 'SQL injection', articleId: 'sql-injection-and-parameterized-queries', definition: 'A flaw where untrusted data becomes part of a SQL statement\'s structure instead of staying a value, letting outside input change what the database does.' },
    { term: 'Prepared statement', articleId: 'sql-injection-and-parameterized-queries', definition: 'A database API feature that compiles a fixed SQL template with placeholders and binds data values separately, implementing a parameterized query.' },
    { term: 'Least privilege', articleId: 'sql-injection-and-parameterized-queries', definition: 'Giving an account or service only the minimum permissions it needs to do its job, limiting the damage if another control fails.' },
    { term: 'OS command injection', articleId: 'command-and-other-injection', definition: 'A flaw where untrusted data is mixed into an operating system command sent to a shell, letting outside input run unintended system commands.' },
    { term: 'Argument injection', articleId: 'command-and-other-injection', definition: 'A flaw where untrusted input passed to an external program is interpreted as a command-line flag or option, even when no shell is used.' },
    { term: 'Server-side template injection', articleId: 'command-and-other-injection', definition: 'A flaw where untrusted data is concatenated into template source code instead of passed as a data variable, letting the template engine evaluate it as instructions.' },
    { term: 'Authentication', articleId: 'authentication-passwords-hashing-mfa-passkeys', definition: 'Verifying that a person or client really is who they claim to be, using proof such as a password, a second factor, or a passkey.' },
    { term: 'Adaptive password hashing', articleId: 'authentication-passwords-hashing-mfa-passkeys', definition: 'One-way password hashing using algorithms like Argon2id or scrypt whose memory and CPU cost can be increased over time to keep offline guessing expensive.' },
    { term: 'Salt', articleId: 'authentication-passwords-hashing-mfa-passkeys', definition: 'A unique random value combined with each password before hashing so identical passwords produce different stored hashes and defeat precomputed lookup tables.' },
    { term: 'Passkey', articleId: 'authentication-passwords-hashing-mfa-passkeys', definition: 'A WebAuthn public-key credential whose private key stays on the user\'s device while the server stores only the public key, providing phishing-resistant sign-in bound to the real site origin.' },
    { term: 'Session', articleId: 'sessions-cookies-and-tokens', definition: 'A server-tracked or token-backed state that remembers an authenticated user across stateless HTTP requests.' },
    { term: 'HttpOnly cookie', articleId: 'sessions-cookies-and-tokens', definition: 'An HTTP cookie with the HttpOnly attribute set, preventing client-side JavaScript from reading its value via document.cookie.' },
    { term: 'Session fixation', articleId: 'sessions-cookies-and-tokens', definition: 'A flaw where an application reuses an existing session identifier across login instead of issuing a fresh one, letting a previously known ID become authenticated.' },
    { term: 'Authorization', articleId: 'authorization-deny-by-default', definition: 'The server-side decision about whether an authenticated caller is permitted to perform a requested action on a specific resource.' },
    { term: 'Deny by default', articleId: 'authorization-deny-by-default', definition: 'An access-control principle where every request is rejected unless an explicit allow rule matches, including when an authorization check fails or encounters an unknown state.' },
    { term: 'RBAC (Role-Based Access Control)', articleId: 'authorization-deny-by-default', definition: 'An authorization model that groups permissions into named roles (such as viewer, editor, or admin) and assigns those roles to users.' },
    { term: 'ABAC (Attribute-Based Access Control)', articleId: 'authorization-deny-by-default', definition: 'An authorization model that evaluates attributes of the user, action, resource, and context together to decide whether to allow a request.' },
    { term: 'IDOR (Insecure Direct Object Reference)', articleId: 'object-level-access-and-mass-assignment', definition: 'An access-control flaw where an application uses a client-supplied identifier to fetch or modify a record without verifying that the caller is authorized to access that specific object.' },
    { term: 'BOLA (Broken Object Level Authorization)', articleId: 'object-level-access-and-mass-assignment', definition: 'The OWASP API Security Top 10 (#1) name for missing object-level ownership or permission checks when an API endpoint accesses a record by a caller-supplied ID.' },
    { term: 'Mass assignment', articleId: 'object-level-access-and-mass-assignment', definition: 'A flaw where a server automatically binds raw request parameters directly to an internal model or database entity, letting a caller overwrite fields they are not allowed to change.' },
    { term: 'BOPLA (Broken Object Property Level Authorization)', articleId: 'object-level-access-and-mass-assignment', definition: 'The OWASP API Security Top 10 (API3:2023) category covering missing authorization on individual object fields, combining both mass assignment on writes and excessive data exposure on reads.' },
    { term: 'Path traversal', articleId: 'file-uploads-and-path-traversal', definition: 'A flaw where untrusted input influences a filesystem path and causes the application to read, write, or overwrite files outside the intended base directory (CWE-22).' },
    { term: 'Canonical path', articleId: 'file-uploads-and-path-traversal', definition: 'A single, fully resolved absolute filesystem path with relative segments and symbolic links expanded, used to verify that a target stays inside an allowed base directory.' },
    { term: 'Magic bytes', articleId: 'file-uploads-and-path-traversal', definition: 'The fixed sequence of leading bytes at the start of a file that identifies its actual binary format (such as PNG or PDF), independently of its filename extension or HTTP Content-Type header.' },
    { term: 'Web root', articleId: 'file-uploads-and-path-traversal', definition: 'The directory from which a web server directly serves or executes files in response to HTTP requests; user-uploaded files should be stored outside it.' },
    { term: 'OAuth 2', articleId: 'oauth2-and-openid-connect', definition: 'A delegated authorization framework that lets a user grant one application limited access to their data on another service without sharing their password.' },
    { term: 'OpenID Connect (OIDC)', articleId: 'oauth2-and-openid-connect', definition: 'An identity layer built on top of OAuth 2 that lets an application verify who a user is and receive basic profile claims in a signed ID token.' },
    { term: 'ID token', articleId: 'oauth2-and-openid-connect', definition: 'A signed JSON Web Token (JWT) issued by an OpenID Connect provider to the client application as proof that the user authenticated and who they are; it is meant for the client, not for calling APIs.' },
    { term: 'OAuth scope', articleId: 'oauth2-and-openid-connect', definition: 'A named permission string (such as openid or calendar:read) that a client requests during an OAuth 2 flow to limit what an issued access token is allowed to do.' },
    { term: 'PKCE (Proof Key for Code Exchange)', articleId: 'oauth-security-pitfalls', definition: 'An OAuth 2.0 extension (RFC 7636) that binds an authorization request to its token exchange using a one-time random code_verifier and its SHA-256 code_challenge, preventing intercepted authorization codes from being redeemed.' },
    { term: 'Implicit grant', articleId: 'oauth-security-pitfalls', definition: 'A retired OAuth 2.0 flow (response_type=token) that returned access tokens directly in the browser redirect URL fragment; deprecated by RFC 9700 and removed from OAuth 2.1 in favor of authorization code with PKCE.' },
    { term: 'Sender-constrained token', articleId: 'oauth-security-pitfalls', definition: 'An OAuth token cryptographically bound to a specific client key or certificate so that presenting a copied token without proof of possession is rejected.' },
    { term: 'DPoP (Demonstrating Proof of Possession)', articleId: 'oauth-security-pitfalls', definition: 'An application-layer OAuth 2.0 mechanism (RFC 9449) that sender-constrains tokens by having the client sign a short-lived HTTP proof JWT with its private key on each request.' },
    { term: 'Same-origin policy', articleId: 'same-origin-policy-cors-and-csrf', definition: 'The browser rule that stops a page from one origin (scheme, host and port) from reading responses or page content that belong to another origin, while usually still allowing cross-origin sending and embedding.' },
    { term: 'CORS (Cross-Origin Resource Sharing)', articleId: 'same-origin-policy-cors-and-csrf', definition: 'A set of HTTP response headers, such as Access-Control-Allow-Origin, by which a server lets chosen other origins read its responses; a controlled relaxation of the same-origin policy, not an access-control or CSRF defense.' },
    { term: 'CSRF (Cross-Site Request Forgery)', articleId: 'same-origin-policy-cors-and-csrf', definition: 'A forged request from another site that makes a signed-in user\'s browser send a state-changing request, with the user\'s cookies attached, that the user did not intend.' },
    { term: 'CSRF token', articleId: 'same-origin-policy-cors-and-csrf', definition: 'A random, unguessable value tied to the user\'s session that the server puts in its own forms or expects in a custom header and checks on state-changing requests, so another site cannot forge them.' },
    {
      term: 'Cross-site scripting',
      articleId: 'cross-site-scripting-and-output-encoding',
      definition:
        'A flaw where untrusted text is written into a page so the browser treats it as HTML or script.',
    },
    {
      term: 'HTML encoding',
      articleId: 'cross-site-scripting-and-output-encoding',
      definition:
        'Rewriting special characters so the browser shows them as text instead of treating them as markup.',
    },
    {
      term: 'Content Security Policy',
      articleId: 'csp-security-headers-and-sri',
      definition:
        'A response header that tells the browser which sources of script, style, and other content a page may use.',
    },
    {
      term: 'Subresource Integrity',
      articleId: 'csp-security-headers-and-sri',
      definition:
        'A hash on a script or stylesheet tag so the browser refuses the file if its contents do not match.',
    },
    {
      term: 'HSTS',
      articleId: 'csp-security-headers-and-sri',
      definition:
        'The Strict-Transport-Security header, which tells the browser to use HTTPS for this host for a set time.',
    },
  ],
  db: [
    {
      term: 'Relational model',
      articleId: '01-relational-model-and-sql',
      definition:
        'Facts live in tables. A table holds one kind of fact, rows are the facts, columns are properties, and shared ids are the relationships between tables.',
    },
    {
      term: 'SQL',
      articleId: '01-relational-model-and-sql',
      definition:
        'The language you use to ask questions across those tables, including filters, joins and aggregates.',
    },
    {
      term: 'Join',
      articleId: '01-relational-model-and-sql',
      definition:
        'A way to combine rows from two tables. An inner join keeps only matching pairs; a left join keeps every left row and fills the gaps with NULL.',
    },
    {
      term: 'EXISTS',
      articleId: '01-relational-model-and-sql',
      definition:
        'A test that asks only whether a matching row exists in another table. Use a join when you need that table\'s columns, and EXISTS or NOT EXISTS when you only need a yes or no.',
    },
    {
      term: 'Primary key',
      articleId: '02-keys-constraints-normalization',
      definition:
        'The column, or columns, that uniquely identify a row. A surrogate key is a value created for that job; natural values such as email stay UNIQUE.',
    },
    {
      term: 'Constraint',
      articleId: '02-keys-constraints-normalization',
      definition:
        'A rule the database enforces on every write, such as NOT NULL, UNIQUE, CHECK or a foreign key. The database sees every write, including ones that skip the app.',
    },
    {
      term: 'Normalization',
      articleId: '02-keys-constraints-normalization',
      definition:
        'Designing tables so that, up to third normal form, each cell holds one value and every column depends on the key, the whole key, and nothing but the key.',
    },
    {
      term: 'B-tree index',
      articleId: '03-indexes-btree-composite-covering',
      definition:
        'PostgreSQL\'s default balanced-tree index. It keeps key values sorted so the database can handle equality, ranges, ORDER BY, and prefix searches without scanning the whole table.',
    },
    {
      term: 'Composite index',
      articleId: '03-indexes-btree-composite-covering',
      definition:
        'An index over more than one column, sorted by the first column, then the second, and so on. Match leftmost prefixes and place equality columns before range columns.',
    },
    {
      term: 'Covering index',
      articleId: '03-indexes-btree-composite-covering',
      definition:
        'An index that contains every column a query needs — often via INCLUDE payload columns — so PostgreSQL can answer the query with an index-only scan instead of reading the heap.',
    },
    {
      term: 'Expression index',
      articleId: '03-indexes-btree-composite-covering',
      definition:
        'An index built on the result of a function or expression, such as lower(email), so queries filtering on that expression can seek the index and enforce computed uniqueness.',
    },
    {
      term: 'Query plan',
      articleId: '04-reading-query-plans-explain',
      definition:
        'The tree of scan, join, and sort steps PostgreSQL\'s planner chooses before running a SQL statement, ordered from innermost child nodes up to the root.',
    },
    {
      term: 'EXPLAIN (ANALYZE, BUFFERS)',
      articleId: '04-reading-query-plans-explain',
      definition:
        'A PostgreSQL command that runs a query and prints its plan with real timings, actual row counts, loop counts, and 8 KB buffer cache hits and reads. Wrap writes in BEGIN; ... ROLLBACK;.',
    },
    {
      term: 'Bitmap scan',
      articleId: '04-reading-query-plans-explain',
      definition:
        'A two-step scan (Bitmap Index Scan + Bitmap Heap Scan) that gathers matching row locations from one or more indexes into a bitmap, then reads each heap page once in physical order.',
    },
    {
      term: 'Hash join',
      articleId: '04-reading-query-plans-explain',
      definition:
        'A join strategy that builds an in-memory hash table from the smaller input and probes it with rows from the larger input — PostgreSQL\'s common choice for medium-to-large equality joins.',
    },
    {
      term: 'Transaction',
      articleId: '05-transactions-and-acid',
      definition:
        'A unit of work that bundles one or more SQL statements with BEGIN, COMMIT, and ROLLBACK so they succeed together or leave no partial changes behind.',
    },
    {
      term: 'ACID',
      articleId: '05-transactions-and-acid',
      definition:
        'The four core transaction guarantees: Atomicity (all or nothing), Consistency (valid state to valid state), Isolation (hiding uncommitted work from concurrent sessions), and Durability (surviving crashes after COMMIT).',
    },
    {
      term: 'Savepoint',
      articleId: '05-transactions-and-acid',
      definition:
        'A named marker inside a transaction that lets you undo only the work after it with ROLLBACK TO SAVEPOINT without aborting the entire outer transaction.',
    },
    {
      term: 'Write-Ahead Logging (WAL)',
      articleId: '05-transactions-and-acid',
      definition:
        'PostgreSQL\'s sequential crash-recovery log. Change records are flushed to the WAL before COMMIT returns, allowing PostgreSQL to replay committed transactions after a crash.',
    },
    {
      term: 'MVCC',
      articleId: '06-isolation-levels-and-anomalies',
      definition:
        'Multi-Version Concurrency Control: PostgreSQL keeps multiple row versions so each query reads a consistent snapshot without readers blocking writers or writers blocking readers.',
    },
    {
      term: 'Isolation level',
      articleId: '06-isolation-levels-and-anomalies',
      definition:
        'The setting that controls when a transaction takes its MVCC snapshot and which concurrency anomalies are prevented. PostgreSQL implements Read Committed, Repeatable Read, and Serializable.',
    },
    {
      term: 'Write skew',
      articleId: '06-isolation-levels-and-anomalies',
      definition:
        'A concurrency anomaly where two transactions read overlapping data and each updates a different row, leaving a multi-row business invariant broken even though neither wrote the same row.',
    },
    {
      term: 'SQLSTATE 40001',
      articleId: '06-isolation-levels-and-anomalies',
      definition:
        'PostgreSQL\'s serialization-failure error code under Repeatable Read or Serializable. Applications must catch 40001, roll back, and retry the transaction from the start.',
    },
    {
      term: 'Optimistic locking',
      articleId: '07-locking-optimistic-pessimistic-deadlocks',
      definition:
        'A concurrency pattern that holds no database lock across reads and instead checks a version column in the UPDATE WHERE clause, returning HTTP 412 Precondition Failed when 0 rows match.',
    },
    {
      term: 'Pessimistic locking',
      articleId: '07-locking-optimistic-pessimistic-deadlocks',
      definition:
        'Acquiring explicit row locks up front with SELECT ... FOR UPDATE (or FOR NO KEY UPDATE) inside a transaction so competing writers wait until COMMIT or ROLLBACK.',
    },
    {
      term: 'SKIP LOCKED',
      articleId: '07-locking-optimistic-pessimistic-deadlocks',
      definition:
        'A SELECT ... FOR UPDATE modifier that skips rows already locked by other transactions, commonly used by worker queues to claim jobs without blocking.',
    },
    {
      term: 'Deadlock',
      articleId: '07-locking-optimistic-pessimistic-deadlocks',
      definition:
        'A wait cycle where two or more transactions each hold a lock the other needs. PostgreSQL aborts one with SQLSTATE 40P01; prevent deadlocks by locking rows in a consistent sorted order.',
    },
    {
      term: 'Advisory lock',
      articleId: '08-choosing-a-concurrency-strategy',
      definition:
        'An application-defined PostgreSQL lock (such as pg_try_advisory_xact_lock) not tied to a table row, useful for coordinating singleton jobs across nodes sharing Postgres.',
    },
    {
      term: 'Distributed lock',
      articleId: '08-choosing-a-concurrency-strategy',
      definition:
        'A coordination lease (often in Redis or via PostgreSQL advisory locks) used when mutual exclusion must span multiple app nodes or external calls outside a single DB transaction.',
    },
    {
      term: 'Fencing token',
      articleId: '08-choosing-a-concurrency-strategy',
      definition:
        'A monotonically increasing number issued with each distributed lock grant and verified by the storage layer (WHERE fence_token < $token) so a paused stale holder cannot overwrite newer work.',
    },
    {
      term: 'ORM',
      articleId: '09-orm-concepts',
      definition:
        'Object-Relational Mapper: a library that maps relational database rows to in-memory application objects and generates SQL for reads and writes.',
    },
    {
      term: 'Identity Map',
      articleId: '09-orm-concepts',
      definition:
        'A per-session ORM cache keyed by (table, primary key) that ensures loading the same row twice inside a transaction returns one shared object instance.',
    },
    {
      term: 'Unit of Work',
      articleId: '09-orm-concepts',
      definition:
        'A session workspace (persistence context) that tracks loaded and modified objects, detects changes via dirty checking, and flushes the resulting SQL at commit.',
    },
    {
      term: 'N+1 query problem',
      articleId: '09-orm-concepts',
      definition:
        'A performance pitfall where 1 query fetches N parent rows and a lazy-loaded collection triggers N extra queries inside a loop; fixed with a JOIN or 2-query batch fetch.',
    },
    {
      term: 'Connection pool',
      articleId: '10-connection-pools',
      definition:
        'A bounded set of warm, reusable database connections borrowed for queries or transactions so applications avoid paying TCP, TLS, auth, and process-fork overhead on every request.',
    },
    {
      term: 'PgBouncer',
      articleId: '10-connection-pools',
      definition:
        'A lightweight external connection pooler for PostgreSQL that multiplexes many client connections onto a small pool of real PostgreSQL backend processes, commonly in session or transaction mode.',
    },
    {
      term: 'idle in transaction',
      articleId: '10-connection-pools',
      definition:
        'A PostgreSQL session state where BEGIN ran but neither COMMIT nor ROLLBACK has finished. Left open, it pins a pool slot, holds locks, and blocks VACUUM.',
    },
    {
      term: 'Schema migration',
      articleId: '11-versioned-schema-migrations',
      definition:
        'An immutable, versioned SQL script (such as Flyway V1__..., V2__...) tracked in a history table with checksums so every environment evolves through the same ordered schema changes.',
    },
    {
      term: 'Expand-and-contract',
      articleId: '11-versioned-schema-migrations',
      definition:
        'A zero-downtime deployment pattern that splits breaking schema changes into three steps: add the new structure (expand), dual-write and backfill, then drop the old structure (contract) once old app instances are gone.',
    },
    {
      term: 'CREATE INDEX CONCURRENTLY',
      articleId: '11-versioned-schema-migrations',
      definition:
        'A PostgreSQL index build that allows concurrent writes while the index is built; it must run outside a transaction block.',
    },
    {
      term: 'lock_timeout',
      articleId: '11-versioned-schema-migrations',
      definition:
        'A PostgreSQL setting that aborts a statement if it cannot acquire its lock within the limit, preventing an ALTER TABLE from stalling live traffic behind a lock queue.',
    },
    {
      term: 'Offset pagination',
      articleId: '12-pagination-sorting-sparse-fields',
      definition:
        'Paging with LIMIT and OFFSET. It can jump to a page number, but deep pages discard earlier rows and live inserts can shift which rows appear on later pages.',
    },
    {
      term: 'Keyset pagination',
      articleId: '12-pagination-sorting-sparse-fields',
      definition:
        'Paging by seeking past the last row already returned, using the sort keys plus a unique tie-breaker, often compared as a row value such as (placed_at, order_id).',
    },
    {
      term: 'Sparse fields',
      articleId: '12-pagination-sorting-sparse-fields',
      definition:
        'Returning only an allowlisted set of columns instead of SELECT *, which shrinks list responses and can allow an index-only scan.',
    },
    {
      term: 'Soft delete',
      articleId: '13-soft-delete',
      definition:
        'Marking a row with deleted_at so the app hides it, while the row and its references stay until a later hard delete.',
    },
    {
      term: 'Partial unique index',
      articleId: '13-soft-delete',
      definition:
        'A unique index that covers only rows matching a WHERE clause, such as live products whose deleted_at is null.',
    },
    {
      term: 'Tenant id',
      articleId: '14-multi-tenant-data',
      definition:
        'The identifier of the customer organization that owns a row. Every tenant-scoped query includes it, and it comes from the session.',
    },
    {
      term: 'Row-level security',
      articleId: '15-postgresql-row-level-security',
      definition:
        'A PostgreSQL feature that applies a policy so a role can read or write only the rows the policy allows.',
    },
    {
      term: 'SET LOCAL',
      articleId: '15-postgresql-row-level-security',
      definition:
        'A setting that lasts only until the current transaction ends, used so a pooled connection does not keep the previous tenant.',
    },
    {
      term: 'Tenant backfill',
      articleId: '16-tenant-backfill',
      definition:
        'Filling a new tenant_id column on existing rows in small batches before the column is made NOT NULL.',
    },
    {
      term: 'Outbox table',
      articleId: '17-outbox-table-mechanics',
      definition:
        'A table that stores events in the same transaction as the business change, until a relay publishes them.',
    },
    {
      term: 'Replication slot',
      articleId: '19-logical-replication-cdc',
      definition:
        'A PostgreSQL bookmark that remembers how far a logical consumer has read, and that retains WAL until the consumer confirms it.',
    },
    {
      term: 'Cache-aside',
      articleId: '20-redis-cache-and-consistency',
      definition:
        'The application reads the cache first, loads the database on a miss, and deletes the cached key after a committed write.',
    },
    {
      term: 'Read replica',
      articleId: '21-replication-replicas-partitioning-sharding',
      definition:
        'A standby database that replays changes from the primary and can serve reads that tolerate a short delay.',
    },
    {
      term: 'Partition pruning',
      articleId: '21-replication-replicas-partitioning-sharding',
      definition:
        'Skipping table partitions that cannot match the query filter, such as a date range.',
    },
    {
      term: 'Shard key',
      articleId: '21-replication-replicas-partitioning-sharding',
      definition:
        'The column that decides which database server stores a row, such as tenant_id.',
    },
    {
      term: 'Document store',
      articleId: '22-nosql-families',
      definition:
        'A database that keeps a record as a document, often JSON-like, so data read together can live in one place.',
    },
  ],
  k8s: [
    {
      term: 'Container',
      articleId: 'containers-images-and-orchestration',
      definition:
        'An ordinary process with its own files, network view and resource limits, sharing the host\'s kernel.',
    },
    {
      term: 'Image',
      articleId: 'containers-images-and-orchestration',
      definition:
        'The read-only, layered package a container starts from. One image can start many containers. Tags can move; a digest always means the same content.',
    },
    {
      term: 'Orchestrator',
      articleId: 'containers-images-and-orchestration',
      definition:
        'A system, such as Kubernetes, that schedules, heals, scales and rolls out many containers across many machines, and helps them find each other.',
    },
    {
      term: 'Control plane',
      articleId: 'cluster-architecture-control-plane-and-nodes',
      definition:
        'The half of a Kubernetes cluster that stores desired state and makes global decisions through the API server, etcd, controller manager and scheduler.',
    },
    {
      term: 'etcd',
      articleId: 'cluster-architecture-control-plane-and-nodes',
      definition:
        'The consistent key-value store that holds all Kubernetes cluster state. Only kube-apiserver reads from and writes to it directly.',
    },
    {
      term: 'kubelet',
      articleId: 'cluster-architecture-control-plane-and-nodes',
      definition:
        'The agent on each worker node that watches for Pods assigned to its machine, ensures their containers stay running via the container runtime, and reports status back.',
    },
    {
      term: 'kind',
      articleId: 'local-setup-kind-minikube-kubectl-basics',
      definition:
        'Kubernetes IN Docker: a tool that runs local Kubernetes nodes as Docker containers, ideal for fast, throwaway or multi-node clusters and CI.',
    },
    {
      term: 'kubeconfig',
      articleId: 'local-setup-kind-minikube-kubectl-basics',
      definition:
        'The configuration file (by default ~/.kube/config) that tells kubectl which clusters, user credentials and contexts it can connect to.',
    },
    {
      term: 'kubectl context',
      articleId: 'local-setup-kind-minikube-kubectl-basics',
      definition:
        'A named combination of a cluster, a user and an optional default namespace in a kubeconfig file. The current context determines where kubectl sends commands.',
    },
    {
      term: 'Pod',
      articleId: 'pods',
      definition:
        'The smallest deployable unit in Kubernetes: a logical host wrapping one or more tightly coupled containers with a shared IP address, localhost port space and optional shared volumes.',
    },
    {
      term: 'Init container',
      articleId: 'pods',
      definition:
        'A specialized container in a Pod that runs to completion before the main application container starts, used for one-shot setup tasks like fetching config or waiting on a dependency.',
    },
    {
      term: 'Sidecar container',
      articleId: 'pods',
      definition:
        'A helper container (declared in initContainers with restartPolicy: Always in modern Kubernetes) that starts before and runs alongside the main application container for the lifetime of the Pod.',
    },
    {
      term: 'Deployment',
      articleId: 'deployments-replicasets-rolling-updates-and-rollback',
      definition:
        'A Kubernetes controller for stateless workloads that manages ReplicaSets to provide self-healing, scaling, declarative rolling updates and revision rollbacks.',
    },
    {
      term: 'ReplicaSet',
      articleId: 'deployments-replicasets-rolling-updates-and-rollback',
      definition:
        'A Kubernetes controller that maintains a desired number of identical Pods matching its label selector, usually created and managed automatically by a Deployment.',
    },
    {
      term: 'Rolling update',
      articleId: 'deployments-replicasets-rolling-updates-and-rollback',
      definition:
        'The default Deployment update strategy that replaces old Pods with new ones incrementally—controlled by maxSurge and maxUnavailable—so the service stays available during a release.',
    },
    {
      term: 'Service',
      articleId: 'services-and-dns',
      definition:
        'A Kubernetes object that gives a changing set of Pods a stable virtual IP address and DNS name, routing traffic to Ready Pods matched by its label selector.',
    },
    {
      term: 'ClusterIP',
      articleId: 'services-and-dns',
      definition:
        'The default Kubernetes Service type, assigning an internal virtual IP reachable only inside the cluster—used by most backend microservices.',
    },
    {
      term: 'CoreDNS',
      articleId: 'services-and-dns',
      definition:
        'The cluster DNS server in Kubernetes that automatically publishes DNS records for Services so Pods can call each other by name instead of IP address.',
    },
    {
      term: 'EndpointSlice',
      articleId: 'services-and-dns',
      definition:
        'A Kubernetes object that tracks the live IP addresses and readiness state of the Pods backing a Service, updated automatically as Pods start, stop, or fail.',
    },
    {
      term: 'Ingress',
      articleId: 'ingress-and-gateway-api',
      definition:
        'A Kubernetes API object (networking.k8s.io/v1) that defines Layer 7 HTTP/HTTPS host and path routing rules and TLS settings, enforced by an Ingress Controller.',
    },
    {
      term: 'Gateway API',
      articleId: 'ingress-and-gateway-api',
      definition:
        'Kubernetes’s modern, portable, role-oriented successor to Ingress that splits traffic routing into GatewayClass, Gateway, and Route resources such as HTTPRoute.',
    },
    {
      term: 'HTTPRoute',
      articleId: 'ingress-and-gateway-api',
      definition:
        'The Gateway API resource owned by application teams that attaches to a shared Gateway via parentRefs and defines HTTP path, header, and weighted backend routing rules.',
    },
    {
      term: 'ConfigMap',
      articleId: 'configmaps-and-secrets',
      definition:
        'A Kubernetes API object that stores non-sensitive configuration as key-value pairs or files, injected into Pods at runtime as environment variables or mounted volumes.',
    },
    {
      term: 'Secret',
      articleId: 'configmaps-and-secrets',
      definition:
        'A Kubernetes API object for sensitive data such as passwords, tokens, or TLS keys. Its data field uses Base64 encoding (not encryption), so real Secrets should be kept out of Git.',
    },
    {
      term: 'Startup probe',
      articleId: 'probes-and-graceful-shutdown',
      definition:
        'A kubelet health check that runs when a container first starts and pauses liveness and readiness probes until the application finishes booting, preventing premature restarts of slow-starting apps.',
    },
    {
      term: 'Readiness probe',
      articleId: 'probes-and-graceful-shutdown',
      definition:
        'A kubelet health check that controls whether a Pod IP is marked ready in a Service EndpointSlice; failing it removes the Pod from traffic without restarting the container.',
    },
    {
      term: 'Liveness probe',
      articleId: 'probes-and-graceful-shutdown',
      definition:
        'A kubelet health check that detects a stuck or deadlocked process; when it fails repeatedly, kubelet restarts the container.',
    },
    {
      term: 'Graceful shutdown',
      articleId: 'probes-and-graceful-shutdown',
      definition:
        'Coordinating Pod termination—typically a short preStop sleep, draining in-flight requests on SIGTERM, and sizing terminationGracePeriodSeconds—so rolling updates and scale-downs do not drop active requests.',
    },
    {
      term: 'Kubernetes Event',
      articleId: 'debugging-apps-in-the-cluster',
      definition:
        'A short-lived cluster record (default TTL ~1 hour) emitted by Kubernetes components when something notable happens to an object—such as scheduling, image pulls, volume mounts, or probe failures.',
    },
    {
      term: 'Port forwarding',
      articleId: 'debugging-apps-in-the-cluster',
      definition:
        'A developer troubleshooting tunnel opened with kubectl port-forward that routes a local port through the Kubernetes API server straight to a Pod or Service without exposing it through Ingress.',
    },
    {
      term: 'Ephemeral container',
      articleId: 'debugging-apps-in-the-cluster',
      definition:
        'A temporary troubleshooting container attached to a running Pod with kubectl debug; it shares the Pod network namespace (and optionally a target container process namespace) so you can debug minimal or distroless images without restarting the Pod.',
    },
    {
      term: 'Resource request',
      articleId: 'resource-requests-and-limits-and-qos',
      definition:
        'The minimum amount of CPU or memory a container is guaranteed. The scheduler uses requests to choose a node, and a Pod that fits on no node stays Pending.',
    },
    {
      term: 'Resource limit',
      articleId: 'resource-requests-and-limits-and-qos',
      definition:
        'The maximum amount of CPU or memory a container may use at runtime, enforced by the Linux kernel with cgroups. Exceeding a CPU limit throttles the container; exceeding a memory limit gets it killed.',
    },
    {
      term: 'CPU throttling',
      articleId: 'resource-requests-and-limits-and-qos',
      definition:
        'What happens when a container uses up the CPU time its CPU limit allows in a short period: the kernel pauses it until the next period, so it keeps running but responds more slowly.',
    },
    {
      term: 'OOMKilled',
      articleId: 'resource-requests-and-limits-and-qos',
      definition:
        'The termination reason Kubernetes reports when the kernel kills a container that went beyond its memory limit (exit code 137); the kubelet then restarts it according to its restart policy.',
    },
    {
      term: 'QoS class',
      articleId: 'resource-requests-and-limits-and-qos',
      definition:
        'The Quality of Service class Kubernetes infers for each Pod from its CPU and memory requests and limits—Guaranteed, Burstable, or BestEffort—used as a guide for eviction order when a node runs low on memory.',
    },
    {
      term: 'HPA',
      articleId: 'autoscaling-hpa-and-cluster-autoscaler',
      definition:
        'The Horizontal Pod Autoscaler. It changes a workload\'s replica count from a metric such as CPU utilization against the request.',
    },
    {
      term: 'Cluster Autoscaler',
      articleId: 'autoscaling-hpa-and-cluster-autoscaler',
      definition:
        'A cluster component that adds nodes when Pods cannot be scheduled and can remove nodes whose Pods can move elsewhere.',
    },
    {
      term: 'PersistentVolumeClaim',
      articleId: 'storage-pv-pvc-and-statefulsets',
      definition:
        'A request for storage. Kubernetes binds it to a PersistentVolume, often created by a StorageClass.',
    },
    {
      term: 'StatefulSet',
      articleId: 'storage-pv-pvc-and-statefulsets',
      definition:
        'A controller for Pods that need stable names and, usually, their own persistent storage.',
    },
    {
      term: 'Kubernetes Job',
      articleId: 'jobs-and-cronjobs',
      definition:
        'A controller that runs Pods until a task completes successfully, then stops.',
    },
    {
      term: 'CronJob',
      articleId: 'jobs-and-cronjobs',
      definition:
        'A controller that creates Jobs on a schedule, with a concurrency policy for overlapping runs.',
    },
  ],
  'system-design': [
    {
      term: 'Synchronous call',
      articleId: 'sd01-sync-vs-async',
      definition:
        'A request that waits for an answer before the caller can continue. Use it when the caller needs the result to give its own answer.',
    },
    {
      term: 'Asynchronous message',
      articleId: 'sd01-sync-vs-async',
      definition:
        'A message the sender hands off and then moves on, without waiting for a reply. Use it when the work only needs to know that something happened and can finish a little later.',
    },
    {
      term: 'Event',
      articleId: 'sd01-sync-vs-async',
      definition:
        'A record of a past fact, such as OrderAccepted. If you need a specific service to act, send a command instead.',
    },
    {
      term: 'REST',
      articleId: 'sd02-rest-vs-grpc-part1',
      definition:
        'An HTTP style that models resources, usually with JSON. It still fits browsers, public APIs and simple services with few callers.',
    },
    {
      term: 'gRPC',
      articleId: 'sd02-rest-vs-grpc-part1',
      definition:
        'A way to model function calls between services you own, with protobuf over HTTP/2, smaller messages, streaming and deadlines. Always set a deadline; there is none by default.',
    },
    {
      term: 'Protocol buffer',
      articleId: 'sd02-rest-vs-grpc-part1',
      definition:
        'The contract language for gRPC. Version the package, never reuse field numbers, keep _UNSPECIFIED = 0, and check breaking changes in CI.',
    },
    {
      term: 'gRPC-JSON transcoding',
      articleId: 'sd02-rest-vs-grpc-part2',
      definition:
        'A way for one gRPC service to also serve HTTP/JSON, using HTTP rules in the .proto file. A proxy such as Envoy or grpc-gateway does the translation.',
    },
    {
      term: 'Event bridge',
      articleId: 'sd02-rest-vs-grpc-part2',
      definition:
        'A component that turns facts from call-based services into events, and can turn events back into calls. Put it after the commit, in one owned place, with its event shape treated as a contract.',
    },
    {
      term: 'Queue',
      articleId: 'sd03-queues-vs-logs',
      definition:
        'A buffer that holds work until one consumer handles it and deletes it. Use a queue for jobs one team works through. It does not remove duplicates for you.',
    },
    {
      term: 'Log',
      articleId: 'sd03-queues-vs-logs',
      definition:
        'An append-only record of messages that many readers can replay, each tracking its own offset. Kafka is the usual example; use a log for shared facts that several teams read.',
    },
    {
      term: 'Dual-write problem',
      articleId: 'sd04-dual-write-problem',
      definition:
        'Updating two separate systems (such as a database and a message broker) in one request without a shared transaction, so a failure or race can leave them out of sync.',
    },
    {
      term: 'Two-phase commit (2PC)',
      articleId: 'sd04-dual-write-problem',
      definition:
        'A distributed transaction protocol where a coordinator asks multiple systems to prepare and then commit together. Rarely used between a database and a broker due to missing support, locking, and shared downtime.',
    },
    {
      term: 'Transactional outbox',
      articleId: 'sd05-transactional-outbox-and-relay',
      definition:
        'A pattern that writes business state and an outgoing event record in one local database transaction, then relies on a separate relay to publish the event to the broker.',
    },
    {
      term: 'Message relay',
      articleId: 'sd05-transactional-outbox-and-relay',
      definition:
        'A background process that reads committed outbox rows (via polling or transaction log tailing/CDC) and publishes them to a message broker with at-least-once delivery.',
    },
    {
      term: 'At-least-once delivery',
      articleId: 'sd06-delivery-guarantees-ordering-partitions',
      definition:
        'A messaging guarantee where committed events are never lost, but failures and retries can deliver the same event more than once, requiring idempotent consumers.',
    },
    {
      term: 'Partition key',
      articleId: 'sd06-delivery-guarantees-ordering-partitions',
      definition:
        'A value attached to a message (such as orderId) that the broker hashes to route related events to the same ordered partition or FIFO message group.',
    },
    {
      term: 'Idempotency key',
      articleId: 'sd07-idempotency-end-to-end',
      definition:
        'A client-generated unique token sent in the Idempotency-Key header so the server can recognize retries of a mutating request and replay the saved response instead of repeating the write.',
    },
    {
      term: 'Idempotent consumer',
      articleId: 'sd07-idempotency-end-to-end',
      definition:
        'An event handler that produces the same final state even if the broker delivers the same message more than once, using natural idempotency or a processed_events table in the same database transaction.',
    },
    {
      term: 'Poison pill',
      articleId: 'sd08-retries-dlq-and-replay',
      definition:
        'A message that fails processing every time—such as corrupt JSON, a schema break, or an invalid field—and must be routed straight to a dead-letter queue instead of retried.',
    },
    {
      term: 'Dead-letter queue (DLQ)',
      articleId: 'sd08-retries-dlq-and-replay',
      definition:
        'A dedicated queue or topic that stores poison pills and events that exhaust their retry limit, along with diagnostic metadata for alerting, triage, and controlled replay.',
    },
    {
      term: 'Exponential backoff with jitter',
      articleId: 'sd08-retries-dlq-and-replay',
      definition:
        'A retry schedule that doubles the wait after each failed attempt and adds a random delay so recovering services are not hit by a synchronized retry storm.',
    },
    {
      term: 'Schema Registry',
      articleId: 'sd09-event-schemas-and-schema-registry',
      definition:
        'A central service that stores versioned event schemas, assigns compact schema IDs for binary wire payloads, and enforces compatibility rules before producers can publish new versions.',
    },
    {
      term: 'Backward compatibility',
      articleId: 'sd09-event-schemas-and-schema-registry',
      definition:
        'A schema compatibility mode guaranteeing that consumers using a newer schema can still read and replay events written with an older schema; consumers upgrade before producers.',
    },
    {
      term: 'Expand-and-contract',
      articleId: 'sd09-event-schemas-and-schema-registry',
      definition:
        'A multi-step pattern for breaking schema changes: add new optional fields alongside old ones, migrate all consumers to the new fields, then remove the old fields once unused.',
    },
    {
      term: 'Saga pattern',
      articleId: 'sd10-sagas-and-long-running-workflows',
      definition:
        'A workflow pattern that coordinates a sequence of local database transactions across services without two-phase commit, using compensating transactions to undo earlier steps if a later step fails.',
    },
    {
      term: 'Compensating transaction',
      articleId: 'sd10-sagas-and-long-running-workflows',
      definition:
        'A new forward local transaction that semantically reverses the business effect of an earlier committed saga step—such as releasing a cash hold—while preserving the audit trail.',
    },
    {
      term: 'Semantic lock',
      articleId: 'sd10-sagas-and-long-running-workflows',
      definition:
        'An application-level provisional state (such as PENDING or RESERVED) on an in-flight record that warns concurrent transactions not to rely on or overwrite it until the saga finishes.',
    },
    {
      term: 'Change data capture (CDC)',
      articleId: 'sd11-cdc-bulk-migration-and-backfill',
      definition:
        'A technique that streams committed row inserts, updates, and deletes from a database transaction log (such as PostgreSQL WAL or MySQL binlog) into an event log without polling tables.',
    },
    {
      term: 'Incremental snapshot',
      articleId: 'sd11-cdc-bulk-migration-and-backfill',
      definition:
        'A resumable CDC backfill method that reads historical rows in primary-key chunks while live log streaming continues, using watermark signals to reconcile concurrent updates.',
    },
    {
      term: 'Anti-corruption layer (ACL)',
      articleId: 'sd11-cdc-bulk-migration-and-backfill',
      definition:
        'A translation boundary placed between a legacy or acquired system and newer services so cryptic source schemas are mapped into clean canonical domain events.',
    },
    {
      term: 'Optimistic concurrency control',
      articleId: 'sd12-concurrency-control-across-services',
      definition:
        'A lock-free way to prevent lost updates by carrying a version or HTTP ETag on reads and rejecting writes with 412 Precondition Failed or 409 Conflict when the version has changed.',
    },
    {
      term: 'Distributed lease',
      articleId: 'sd12-concurrency-control-across-services',
      definition:
        'A time-bounded lock held in a shared coordinator (such as Redis, etcd, or ZooKeeper) with a TTL so a crashed worker does not hold the lock forever.',
    },
    {
      term: 'Fencing token',
      articleId: 'sd12-concurrency-control-across-services',
      definition:
        'A monotonically increasing number issued by a lock service on each lease grant and checked by the target store or service to reject late writes from paused earlier lock holders.',
    },
    {
      term: 'Circuit breaker',
      articleId: 'sd13-resilience-patterns',
      definition:
        'A guardrail that tracks recent failures or slow calls to a dependency and switches from Closed to Open so new calls fail fast until Half-Open probes confirm recovery.',
    },
    {
      term: 'Bulkhead',
      articleId: 'sd13-resilience-patterns',
      definition:
        'Isolating concurrency into separate thread pools, connection pools, or semaphores per dependency so one slow peer cannot starve unrelated paths.',
    },
    {
      term: 'Load shedding',
      articleId: 'sd13-resilience-patterns',
      definition:
        'Dropping excess or low-priority requests early (typically with HTTP 503) when a server nears CPU, memory, or queue saturation so critical work stays healthy.',
    },
    {
      term: 'Retry budget',
      articleId: 'sd13-resilience-patterns',
      definition:
        'A cap on the share of outbound requests that may be retries (for example, 10% of total traffic per client) to prevent retry storms against a struggling dependency.',
    },
    {
      term: 'CQRS',
      articleId: 'sd14-read-models-and-cqrs',
      definition:
        'Command Query Responsibility Segregation: one model changes data, and a different model serves reads.',
    },
    {
      term: 'Read model',
      articleId: 'sd14-read-models-and-cqrs',
      definition:
        'A copy of data shaped for queries, such as a search index, that can be rebuilt from the write side.',
    },
    {
      term: 'Projection lag',
      articleId: 'sd14-read-models-and-cqrs',
      definition:
        'The delay from a committed write until the read model shows that change.',
    },
    {
      term: 'Trace id',
      articleId: 'sd15-four-ids-and-distributed-tracing',
      definition:
        'The identifier of one distributed operation, carried across services in trace context.',
    },
    {
      term: 'Correlation id',
      articleId: 'sd15-four-ids-and-distributed-tracing',
      definition:
        'An identifier for one business conversation, copied onto later work that may span several traces.',
    },
    {
      term: 'Request id',
      articleId: 'sd15-four-ids-and-distributed-tracing',
      definition:
        'An identifier for one HTTP or RPC hop, created again by each service that receives the call.',
    },
  ],
  devtools: [
    {
      term: 'LazyVim',
      articleId: '01-installing-neovim-lazyvim-and-a-jdk',
      definition:
        'A ready-made Neovim configuration built on the lazy.nvim plugin manager. It brings defaults, key bindings and optional extras such as lang.java.',
    },
    {
      term: 'Mason',
      articleId: '01-installing-neovim-lazyvim-and-a-jdk',
      definition:
        'A Neovim plugin that downloads external tools, such as the Java language server and the Java debugger, into Neovim\'s own data folder.',
    },
    {
      term: 'jdtls',
      articleId: '02-java-language-support-with-jdtls',
      definition:
        'The Eclipse JDT Language Server. It gives Neovim Java completion, hover, navigation and symbol search, and nvim-jdtls starts it for each project.',
    },
    {
      term: 'Code action',
      articleId: '03-diagnostics-and-quick-fixes',
      definition:
        'An LSP fix or refactoring offered at the cursor. jdtls calls the fixes quick fixes; LazyVim opens the menu with <leader>ca.',
    },
    {
      term: 'spring-boot.nvim',
      articleId: '04-spring-boot-language-support',
      definition:
        'The plugin that runs the Spring Boot language server beside jdtls, so beans, request mappings and application property keys are available in Neovim.',
    },
    {
      term: 'nvim-dap',
      articleId: '07-debugging-spring-boot',
      definition:
        'Neovim\'s debugger client. With the Java debug adapter from jdtls it can launch a Spring Boot app or attach to a JVM that is already running.',
    },
    {
      term: 'Java Flight Recorder',
      articleId: '10-java-flight-recorder',
      definition:
        'A profiler built into the JDK. It records events from a running JVM, such as methods that use the CPU and garbage collections. jcmd controls a recording and jfr reads it.',
    },
    {
      term: 'vim-dadbod',
      articleId: '11-database-tool-dadbod',
      definition:
        'A Neovim plugin that runs SQL against a database URL and shows the result in a buffer. It has adapters for PostgreSQL and others, and no adapter for H2.',
    },
    {
      term: 'hadolint',
      articleId: '12-docker-and-kubernetes-files',
      definition:
        'A Dockerfile linter installed by LazyVim\'s lang.docker extra. It reports problems such as a COPY without WORKDIR or the deprecated MAINTAINER instruction.',
    },
    {
      term: 'tmux',
      articleId: '14-neovim-inside-tmux',
      definition:
        'A terminal multiplexer. It splits one terminal into panes and keeps the session, the editor and a running app alive when you disconnect.',
    },
    {
      term: 'nvim-spring-ide',
      articleId: '15-ready-made-config',
      definition:
        'A Neovim configuration built on LazyVim that contains only the extras and plugins this series tested, including Java, the debugger, SQL, Docker, YAML and the Spring Boot language server.',
    },
    {
      term: 'IdeTrainer',
      articleId: '16-ide-trainer',
      definition:
        'A practice game in the nvim-spring-ide configuration. :IdeTrainer times rounds for core Vim keys and for the Java and Spring Boot IDE keys of this series, and it never writes files.',
    },
    {
      term: 'Flame graph',
      articleId: '17-flame-graphs-from-jfr',
      definition:
        'A picture of sampled call stacks. Each box is a method, its width is the share of samples that included it, and the boxes above it are what it called. The async-profiler converter builds one from a .jfr file.',
    },
    {
      term: 'Actuator',
      articleId: '18-observing-a-running-app',
      definition:
        'Spring Boot\'s production-ready endpoints under /actuator, such as health, metrics, loggers and mappings. Only health is exposed on the web by default.',
    },
    {
      term: 'Structured logging',
      articleId: '18-observing-a-running-app',
      definition:
        'Logging as one JSON object per line. Spring Boot writes it with logging.structured.format.console or .file set to ecs, logstash or gelf, and jq can filter it.',
    },
    {
      term: 'spring.config.additional-location',
      articleId: '19-a-complete-development-loop',
      definition:
        'A Spring Boot property that reads extra configuration files, such as application-dev.properties, from another folder, so profile settings can stay outside the repository.',
    },
  ],
};
