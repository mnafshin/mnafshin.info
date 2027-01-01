// Check-yourself questions for every published article and weekly review.
// Keys are `{section}/{id}` (Spring weekly videos use the public `spring/` path).
// Each entry must have 2 or 3 questions. `scripts/check-quizzes.mjs` fails the
// build if a published page is missing them.

export type CheckQuestion = {
  prompt: string;
  choices: string[];
  answer: number;
  explain: string;
};

export const CHECK_QUESTIONS: Record<string, CheckQuestion[]> = {
  'security/what-secure-software-means': [
    {
      prompt: 'TeamNotes checks that you are signed in, but not that a note belongs to your team. What is that missing check?',
      choices: ['A threat', 'A vulnerability', 'An asset'],
      answer: 1,
      explain: 'A vulnerability is a weakness in your own software that a threat can use. The curious outsider is the threat; the notes are the asset.',
    },
    {
      prompt: 'What does a control such as the team check do to a risk?',
      choices: ['Removes the threat from the world', 'Brings the risk down, usually not to zero', 'Moves the risk to the browser'],
      answer: 1,
      explain: 'A control reduces the chance or the harm. The threat still exists, so controls bring risk down to an acceptable level rather than to zero.',
    },
    {
      prompt: 'Why is security called a quality rather than a final gate?',
      choices: ['Because a scan before release cannot add a check nobody designed', 'Because security tools are too slow to run', 'Because only security teams can test it'],
      answer: 0,
      explain: 'A scan looks at code that exists. A missing control has to be designed, written and tested like any other part of the feature.',
    },
  ],
  'security/secure-by-design-lifecycle': [
    {
      prompt: 'What are the four groups of practices in the NIST SSDF?',
      choices: ['Plan, build, scan, ship', 'Prepare the organization, protect the software, produce well-secured software, respond to vulnerabilities', 'Identify, protect, detect, recover'],
      answer: 1,
      explain: 'The SSDF (SP 800-218) groups its practices as prepare, protect, produce and respond.',
    },
    {
      prompt: 'Where does the "produce" group show up inside one feature?',
      choices: ['Only in a scan before release', 'In the design, the code, the review and the test', 'Only after customers report a bug'],
      answer: 1,
      explain: 'Producing well-secured software means the security requirement is designed, written, reviewed and tested as part of the feature.',
    },
    {
      prompt: 'How does NIST describe the SSDF?',
      choices: ['A certification checklist every team must complete', 'A basis for a risk-based approach that each team scales to its own risks', 'A tool that scans code'],
      answer: 1,
      explain: 'NIST says the SSDF is not a checklist; it is a basis for planning a risk-based approach to secure development.',
    },
  ],
  'security/threat-modeling-in-30-minutes': [
    {
      prompt: 'Which four questions does a threat model answer?',
      choices: ['Who, what, when, where', 'What are we working on, what can go wrong, what are we going to do about it, did we do a good enough job', 'Plan, do, check, act'],
      answer: 1,
      explain: 'These are the four questions of the Threat Modeling Manifesto, also used by the OWASP cheat sheet and MDN.',
    },
    {
      prompt: 'Where is the trust boundary in the TeamNotes sketch?',
      choices: ['Between the server and the database', 'Between the browser and the server', 'Inside the database'],
      answer: 1,
      explain: 'The browser and user input are untrusted; the server and database are the team\'s own. Arrows that cross that line are checked first.',
    },
    {
      prompt: 'An outsider could read a team\'s notes. Which STRIDE prompt is that?',
      choices: ['Repudiation', 'Information disclosure', 'Denial of service'],
      answer: 1,
      explain: 'Information disclosure means data reaching the wrong people. It breaks confidentiality.',
    },
  ],
  'security/trust-boundaries': [
    {
      prompt: 'What does the rule "validate on the way in, encode on the way out" mean?',
      choices: ['Check incoming data against your rules, and write outgoing data so the destination reads it as data', 'Encode data before storing it, then check it when it is read back', 'Remove every special character from input so nothing needs encoding later'],
      answer: 0,
      explain: 'Validation checks that incoming data is what you expect. Encoding happens later, for the exact place the data goes, so that place treats it as plain data.',
    },
    {
      prompt: 'A note title is valid and contains punctuation such as & and quotes. How should TeamNotes store it?',
      choices: ['Already HTML-encoded, so every page is safe', 'With the punctuation removed', 'Exactly as the user typed it'],
      answer: 2,
      explain: 'Stored data should stay in its original form. Encoding belongs on the way out, matched to each destination; storing it encoded leads to double encoding.',
    },
    {
      prompt: 'Why can input validation not replace output encoding?',
      choices: ['Because validation only runs in the browser', 'Because a valid value can still contain characters that are special at a destination, and each destination has its own rules', 'Because validation is slower than encoding'],
      answer: 1,
      explain: 'Validation protects your app\'s rules. Whether a value is read as data or as instructions depends on where it goes, so each destination needs its own encoding or safe API.',
    },
  ],
  'security/sql-injection-and-parameterized-queries': [
    {
      prompt: 'Why does a parameterized query prevent SQL injection?',
      choices: [
        'It removes all punctuation from user input before the query runs',
        'It sends the SQL structure and the data values separately, so the database always treats the bound values as plain data',
        'It encrypts the SQL string so the database skips parsing',
      ],
      answer: 1,
      explain: 'The database parses and plans the fixed SQL template first, then fills the bound values into data-only slots. Bound values cannot introduce SQL keywords or change the query structure.',
    },
    {
      prompt: 'TeamNotes lets users choose which column to sort by in ORDER BY. How should the server handle that choice?',
      choices: [
        'Pass the column name through a ? placeholder',
        'Escape single quotes in the column name and append it to the SQL string',
        'Map the user\'s choice to a fixed allowlist of application-owned column names and reject anything else',
      ],
      answer: 2,
      explain: 'SQL placeholders only work for data values, not table names, column names, or keywords like ASC and DESC. Map user choices to a small, fixed allowlist in your code.',
    },
    {
      prompt: 'Does using an ORM or stored procedures automatically protect an application from SQL injection?',
      choices: [
        'Yes, as long as an ORM library is installed',
        'No — concatenating untrusted text into raw SQL, JPQL/HQL strings, or dynamic SQL inside a stored procedure still allows injection',
        'Only if manual string escaping is also enabled',
      ],
      answer: 1,
      explain: 'ORMs and stored procedures protect you only when you bind parameters instead of concatenating untrusted text into query strings.',
    },
  ],
  'security/command-and-other-injection': [
    {
      prompt: 'TeamNotes needs to zip a folder of exported notes. What is the safest way to implement this?',
      choices: [
        'Build a shell command string and escape spaces and semicolons in the folder name',
        'Use the programming language\'s built-in archive library instead of invoking an OS shell command',
        'Run the shell command as a background task so the user cannot see its output',
      ],
      answer: 1,
      explain: 'Avoiding OS commands altogether with a built-in library removes the shell interpreter from the path, so there is no shell grammar for untrusted input to manipulate.',
    },
    {
      prompt: 'Even when an application runs an external binary with an argument list and shell disabled, why is allowlist validation (and -- where supported) still important?',
      choices: [
        'Because an argument starting with a hyphen can still be interpreted by the binary as a command-line flag (argument injection)',
        'Because argument lists automatically re-enable the system shell when inputs contain spaces',
        'Because allowlists are required to compile the external binary',
      ],
      answer: 0,
      explain: 'Disabling the shell stops shell metacharacters from chaining commands, but the target program still parses its own flags. Allowlist validation and an end-of-options marker (--) prevent argument injection.',
    },
    {
      prompt: 'How do you prevent server-side template injection when rendering a personalized message?',
      choices: [
        'Concatenate the user\'s name into the template string and remove curly braces',
        'Keep the template fixed in your codebase and pass the user\'s name only as a bound data variable',
        'Pass the combined string through eval() before handing it to the template engine',
      ],
      answer: 1,
      explain: 'Template engines separate trusted template syntax from untrusted data only when the template itself is fixed and user input is supplied solely through the data context.',
    },
  ],
  'security/authentication-passwords-hashing-mfa-passkeys': [
    {
      prompt: 'TeamNotes needs to store user passwords for sign-in. Which approach is safest?',
      choices: [
        'Encrypt each password with AES-256 so the server can decrypt and compare it on login',
        'Hash each password with SHA-256 and a fixed application-wide salt',
        'Hash each password with a unique random salt and an adaptive algorithm such as Argon2id',
      ],
      answer: 2,
      explain: 'Password storage should be one-way and deliberately slow. A unique random salt stops lookup tables, and an adaptive algorithm like Argon2id makes offline guessing expensive in both memory and CPU.',
    },
    {
      prompt: 'Under NIST SP 800-63B-4, which password policy actually improves security?',
      choices: [
        'Force users to change passwords every 90 days and require at least one symbol, digit, and uppercase letter',
        'Favor length (15+ characters alone, or 8+ with MFA), allow password managers, and reject known breached passwords',
        'Block spaces and pasting in the password field so users type their password by hand',
      ],
      answer: 1,
      explain: 'Long passwords screened against known breached-password lists are much stronger than short passwords forced through arbitrary symbol rules or scheduled rotation.',
    },
    {
      prompt: 'Why are WebAuthn passkeys resistant to phishing compared to passwords and TOTP codes?',
      choices: [
        'The passkey private key stays on the user\'s device and the browser binds the signature to the exact site origin, so a look-alike domain cannot use it',
        'Passkeys send a longer random password over HTTPS so attackers cannot read it in transit',
        'Passkeys automatically rotate the user\'s password every 30 seconds on the server',
      ],
      answer: 0,
      explain: 'Passkeys use public-key cryptography tied to the site\'s relying party ID. The browser verifies the real origin before signing the challenge, so a fake domain cannot replay or capture the credential.',
    },
  ],
  'security/sessions-cookies-and-tokens': [
    {
      prompt: 'TeamNotes is a standard web app with its own backend and needs immediate sign-out when an account is locked. Which session design fits best?',
      choices: [
        'A server-side session with a random opaque session ID stored in a hardened cookie',
        'A long-lived signed JWT stored in localStorage with no server-side tracking',
        'A Base64-encoded user ID in a cookie, because Base64 hides the value from users',
      ],
      answer: 0,
      explain: 'Server-side sessions let you revoke access immediately by deleting the server record. Signed JWTs are readable when Base64-decoded and stay valid until expiry unless you add extra server state.',
    },
    {
      prompt: 'Where should a browser store a session ID, and which settings protect it?',
      choices: [
        'In localStorage so the browser never sends it automatically',
        'In a cookie with HttpOnly, Secure, SameSite, Path=/, no Domain attribute, and the __Host- prefix',
        'In a URL query parameter so every link keeps the user signed in',
      ],
      answer: 1,
      explain: 'Web Storage is readable by any JavaScript on the page, and URLs leak into logs and referrers. An HttpOnly, Secure, SameSite cookie with the __Host- prefix protects the session ID from scripts, plain HTTP, cross-site sends, and subdomain overwrites.',
    },
    {
      prompt: 'Why should TeamNotes rotate the session ID on sign-in and enforce both idle and absolute timeouts on the server?',
      choices: [
        'To reduce the size of the cookie header on slow networks',
        'To prevent session fixation and cap how long a session can stay active even under continuous requests',
        'Because browsers ignore the Secure flag unless the ID changes every hour',
      ],
      answer: 1,
      explain: 'Regenerating the session ID on login stops a pre-login ID from becoming authenticated (session fixation). Server-side idle and absolute timeouts close abandoned sessions and limit total session lifetime regardless of client-side cookie settings.',
    },
  ],
  'security/authorization-deny-by-default': [
    {
      prompt: 'TeamNotes hides the "Delete workspace" button from non-admin users in the browser. Is that enough to protect the delete action?',
      choices: [
        'Yes, because users cannot click a button that is not rendered in HTML',
        'No; the browser is outside the trust boundary, so the server must enforce authorization on every request',
        'Yes, as long as the user has a valid session cookie',
      ],
      answer: 1,
      explain: 'Client-side UI hiding improves usability, not security. Any client can call the server endpoint directly, so every authorization check must run on the server.',
    },
    {
      prompt: 'What does "deny by default" mean for a centralized authorization gate?',
      choices: [
        'Allow requests unless a blocklist rule explicitly rejects them',
        'Block every request unless an explicit allow rule matches, and fail closed if the check errors',
        'Deny all requests from browsers and only allow internal API clients',
      ],
      answer: 1,
      explain: 'Deny by default means no access is granted unless an explicit rule permits it. If a new endpoint is missing a rule or a policy check throws an error, the server denies the request.',
    },
    {
      prompt: 'Why is checking concrete permissions and attributes better than scattering role-name checks like user.role === "admin" across handlers?',
      choices: [
        'Role names cannot be stored in a relational database',
        'Checking capabilities and resource attributes lets you add new roles or context rules without rewriting handlers across the codebase',
        'Permissions remove the need to authenticate users first',
      ],
      answer: 1,
      explain: 'Decoupling handlers from raw role names and evaluating resource attributes (such as workspace membership or archived status) keeps access control maintainable as roles and rules evolve.',
    },
  ],
  'security/object-level-access-and-mass-assignment': [
    {
      prompt: 'A TeamNotes endpoint checks that the caller has the note:write permission, then loads the note using only req.params.noteId. What is still missing?',
      choices: [
        'Switching the note ID from an integer to a UUID',
        'An object-level authorization check confirming the note belongs to a workspace the caller is authorized to edit',
        'Returning HTTP 403 instead of HTTP 404 when a note is not found',
      ],
      answer: 1,
      explain: 'Route- or function-level checks only verify that the user can edit notes in general. Without an object-level ownership or workspace check on the specific record, the endpoint is vulnerable to IDOR / BOLA.',
    },
    {
      prompt: 'Why are random UUIDs not a substitute for object-level authorization checks?',
      choices: [
        'UUIDs cannot be indexed in a relational database',
        'UUIDs are not secrets and can leak via shared links, browser history, or logs—anyone who obtains one still gains access if the server skips the ownership check',
        'UUIDs only protect GET requests and do not work on POST or PUT endpoints',
      ],
      answer: 1,
      explain: 'Random identifiers are useful defense in depth against sequential enumeration, but they do not replace verifying on the server that the caller is permitted to access that specific object.',
    },
    {
      prompt: 'Why is an allowlisted input DTO safer against mass assignment than a denylist that strips fields like isAdmin?',
      choices: [
        'A denylist silently exposes any new sensitive column added to the database model later, whereas an allowlist keeps every unlisted field unreachable by default',
        'Denylists cannot inspect JSON request bodies',
        'Input DTOs automatically encrypt every field in the database',
      ],
      answer: 0,
      explain: 'With an explicit allowlist DTO, only the exact fields a caller is allowed to edit are copied from the request; newly added internal fields stay protected until explicitly permitted.',
    },
  ],
  'security/file-uploads-and-path-traversal': [
    {
      prompt: 'Why is stripping parent-directory sequences from a user-supplied filename not a reliable defense against path traversal?',
      choices: [
        'String filters only work on Windows servers and not on Linux',
        'Denylist string filters miss alternate separators, encoding differences, absolute paths, and OS quirks; avoiding user input in paths or verifying canonical path containment is reliable',
        'Parent-directory sequences cannot appear in HTTP multipart uploads',
      ],
      answer: 1,
      explain: 'Denylist filters only catch patterns you remembered to list. The reliable defense is to keep user input out of filesystem paths altogether, or resolve the canonical path and verify it stays inside the intended base directory.',
    },
    {
      prompt: 'What is the safest way for TeamNotes to name and store a user-uploaded note attachment?',
      choices: [
        'Keep the user\'s original filename inside the public web root so browsers can fetch it directly',
        'Trust the HTTP Content-Type header and block only .exe and .php extensions',
        'Validate size, extension, and magic bytes against an allowlist, save under a server-generated random ID outside the web root (or in object storage), and store the original name only as database metadata',
      ],
      answer: 2,
      explain: 'Allowlisting real file types, replacing the filename with a random server-generated ID, and storing files outside the web root closes both path traversal and unsafe-upload execution risks.',
    },
    {
      prompt: 'Why should a server send X-Content-Type-Options: nosniff and Content-Disposition: attachment when serving user-uploaded files?',
      choices: [
        'nosniff prevents browsers from guessing a different type and rendering an attachment as active HTML or script, while Content-Disposition: attachment forces a download instead of inline execution in your origin',
        'They compress the uploaded file automatically so downloads use less bandwidth',
        'They replace the need for checking whether the caller is authorized to access the attachment',
      ],
      answer: 0,
      explain: 'Safe download headers stop browsers from sniffing or executing untrusted attachments in your site\'s origin, complementing server-side object-level authorization.',
    },
  ],
  'security/oauth2-and-openid-connect': [
    {
      prompt: 'How do OAuth 2 and OpenID Connect (OIDC) differ?',
      choices: [
        'OAuth 2 is for delegated authorization (what an app may access), while OpenID Connect is an identity layer on top of OAuth 2 for user authentication (who the user is)',
        'OAuth 2 replaces HTTPS encryption, while OpenID Connect replaces database passwords',
        'OAuth 2 is only for mobile apps, while OpenID Connect is only for browser cookies',
      ],
      answer: 0,
      explain: 'OAuth 2 grants scoped API access without sharing passwords; OpenID Connect builds on OAuth 2 to verify user identity with an ID token.',
    },
    {
      prompt: 'Which token is meant for calling a protected API on a Resource Server, and which token tells the Client who signed in?',
      choices: [
        'The ID token calls the API, and the refresh token identifies the user to the Client',
        'The access token calls the Resource Server API, and the ID token proves user identity to the Client',
        'Both the ID token and the access token are interchangeable and can be sent anywhere',
      ],
      answer: 1,
      explain: 'Each token has one job: access tokens are for Resource Servers (APIs), ID tokens are for the Client to verify who authenticated, and refresh tokens obtain new access tokens from the Authorization Server.',
    },
    {
      prompt: 'Why does the authorization code flow return a short-lived code to the browser instead of returning the access token directly in the redirect URL?',
      choices: [
        'Because browsers cannot parse JSON responses from HTTPS servers',
        'So the Client can exchange the short-lived code for tokens over a direct server-to-server back channel, keeping tokens out of browser history and referrer headers',
        'So the Resource Server never has to verify token signatures or scopes',
      ],
      answer: 1,
      explain: 'Splitting the flow into a front-channel code redirect and a back-channel token exchange keeps actual access and refresh tokens out of the browser URL.',
    },
  ],
  'security/oauth-security-pitfalls': [
    {
      prompt: 'How does PKCE with S256 protect the OAuth 2.0 authorization code flow?',
      choices: [
        'It encrypts the user\'s password inside the redirect URL so the client can store it',
        'It binds the authorization request to the token exchange using a one-time code_verifier and its SHA-256 code_challenge, so an intercepted code cannot be exchanged without the original verifier',
        'It removes the need for HTTPS on the Authorization Server endpoints',
      ],
      answer: 1,
      explain: 'Only the SHA-256 code_challenge travels on the browser redirect; the original code_verifier stays local and is verified on the back-channel /token request.',
    },
    {
      prompt: 'Why do RFC 9700 and OAuth 2.1 require exact string matching for redirect_uri values?',
      choices: [
        'Because loose wildcard or prefix matching can let an open redirect or path variation steer authorization codes to an unintended page',
        'Because browsers reject any URL containing more than one slash',
        'Because exact matching automatically rotates expired refresh tokens',
      ],
      answer: 0,
      explain: 'Exact string matching against pre-registered HTTPS redirect URIs prevents authorization codes from being redirected to untrusted paths or subdomains.',
    },
    {
      prompt: 'What makes a sender-constrained token (such as a DPoP-bound token) safer than a plain bearer token?',
      choices: [
        'It never expires, so clients do not need refresh tokens',
        'It is sent in the URL query string so proxies can cache it',
        'It is cryptographically bound to a client\'s private key, so a copied token string cannot be replayed without fresh proof of key possession',
      ],
      answer: 2,
      explain: 'A plain bearer token works for anyone who holds the string, whereas a sender-constrained token requires both the token and proof of possession of the bound key.',
    },
  ],
  'security/same-origin-policy-cors-and-csrf': [
    {
      prompt: 'Which part of a cross-origin interaction does the same-origin policy mainly block?',
      choices: [
        'Sending requests to another site, such as submitting a form',
        'Embedding images or scripts from another site',
        'A script reading the response or page content that belongs to another origin',
      ],
      answer: 2,
      explain: 'The same-origin policy mainly blocks cross-origin reading. Cross-origin sending and embedding are usually allowed, which is why forged requests can still reach a server.',
    },
    {
      prompt: 'Why does a correctly configured CORS policy not protect TeamNotes against CSRF?',
      choices: [
        'CORS only decides whether a browser lets a script from another origin read a response; a forged request can still be sent with the user\'s cookies',
        'CORS encrypts responses, which slows down every request',
        'CORS works only for GET requests and never for POST requests',
      ],
      answer: 0,
      explain: 'CORS relaxes the same-origin policy for reading. CSRF does not need to read the response, so it needs its own defenses such as SameSite cookies and CSRF tokens.',
    },
    {
      prompt: 'How does a CSRF token protect a state-changing form in TeamNotes?',
      choices: [
        'It encrypts the session cookie so other sites cannot read it',
        'It is a random value tied to the user\'s session that the server checks on submission; another site cannot read TeamNotes pages, so it cannot learn the token',
        'It tells the browser to block every request that uses the POST method',
      ],
      answer: 1,
      explain: 'The server accepts the change only when the request carries the session\'s CSRF token, which another site cannot obtain because the same-origin policy blocks reading TeamNotes pages.',
    },
  ],
  'db/01-relational-model-and-sql': [
    {
      prompt: 'In the relational model, what are tables, rows and columns?',
      choices: ['Tables are queries, rows are indexes, columns are joins', 'A table holds one kind of fact; rows are facts, columns are properties, and shared ids are the relationships', 'A table is only a file, with no structure'],
      answer: 1,
      explain: 'A table holds one kind of fact; rows are facts, columns are properties, and shared ids are the relationships.',
    },
    {
      prompt: 'What is the difference between an inner join and a left join?',
      choices: ['There is no difference', 'An inner join keeps only matching pairs; a left join keeps every left row and fills the gaps with NULL', 'A left join drops every left row that has a match'],
      answer: 1,
      explain: 'An inner join keeps only matching pairs; a left join keeps every left row and fills the gaps with NULL. Put filters on the right table in ON, not WHERE.',
    },
    {
      prompt: 'When should you use EXISTS rather than a join?',
      choices: ['When you need the other table\'s columns in the result', 'When you only need a yes or no about the other table', 'When you are grouping with HAVING'],
      answer: 1,
      explain: 'Use a join when you need the other table\'s columns, and EXISTS / NOT EXISTS when you only need a yes or no. WHERE filters rows before grouping; HAVING filters groups after aggregates.',
    },
  ],
  'db/02-keys-constraints-normalization': [
    {
      prompt: 'How should you treat a surrogate primary key and a natural value such as email?',
      choices: ['Use the email as the only primary key, and never add a surrogate', 'Use a surrogate primary key, and keep natural values like email and SKU as UNIQUE', 'Store emails without any uniqueness'],
      answer: 1,
      explain: 'Use a surrogate primary key, and keep natural values like email and SKU as UNIQUE.',
    },
    {
      prompt: 'Why do NOT NULL, UNIQUE and CHECK belong in the database, not only in the app?',
      choices: ['The database is slower, so it should do less', 'The database sees every write and handles simultaneous requests', 'The app never sees those constraints anyway'],
      answer: 1,
      explain: 'NOT NULL, UNIQUE and CHECK belong in the database, because it sees every write and handles simultaneous requests. Foreign keys stop references to missing rows; cascade only for parts of a whole.',
    },
    {
      prompt: 'What does 3NF ask, in one line?',
      choices: ['Duplicate every column for speed first', 'One value per cell, and every column depends on the key, the whole key, and nothing but the key', 'Store all facts in a single wide table'],
      answer: 1,
      explain: '1NF to 3NF in one line: one value per cell, and every column depends on the key, the whole key, and nothing but the key. A snapshot like unit_price is a separate fact, not a duplicate.',
    },
  ],
  'db/03-indexes-btree-composite-covering': [
    {
      prompt: 'Which columns does PostgreSQL index automatically, and which common column is NOT auto-indexed?',
      choices: [
        'It auto-indexes foreign keys, but not primary keys',
        'It auto-indexes PRIMARY KEY and UNIQUE constraints, but NOT foreign-key columns like orders.customer_id',
        'It auto-indexes every column used in a WHERE clause',
      ],
      answer: 1,
      explain: 'PostgreSQL creates a unique B-tree index behind every PRIMARY KEY and UNIQUE constraint, but leaves foreign-key columns unindexed unless you add an index yourself.',
    },
    {
      prompt: 'For a query with WHERE customer_id = 1 AND status = \'paid\' AND placed_at >= \'2026-05-01+02\', which composite index column order fits best?',
      choices: [
        '(placed_at, customer_id, status)',
        '(status, placed_at, customer_id)',
        '(customer_id, status, placed_at DESC)',
      ],
      answer: 2,
      explain: 'Put equality (=) columns first and range or sort columns after them; once a range opens up, values of columns to its right are no longer grouped together.',
    },
    {
      prompt: 'Why might PostgreSQL ignore a plain index on customers(email) for WHERE lower(email) = \'lena@example.com\'?',
      choices: [
        'Because the index stores raw email values, not lower(email) — you need an expression index on (lower(email))',
        'Because B-tree indexes do not support text columns',
        'Because UNIQUE indexes cannot be used for SELECT queries',
      ],
      answer: 0,
      explain: 'Wrapping an indexed column in a function prevents a direct seek into a plain column index. A unique expression index on (lower(email)) speeds up the query and enforces case-insensitive uniqueness.',
    },
  ],
  'db/04-reading-query-plans-explain': [
    {
      prompt: 'What is the crucial difference between EXPLAIN and EXPLAIN (ANALYZE, BUFFERS) on an UPDATE or DELETE?',
      choices: [
        'Neither command executes the statement',
        'EXPLAIN only estimates a plan; EXPLAIN (ANALYZE, BUFFERS) actually executes the statement and modifies data unless you wrap it in BEGIN; ... ROLLBACK;',
        'EXPLAIN (ANALYZE, BUFFERS) only works on SELECT statements and always errors on UPDATE',
      ],
      answer: 1,
      explain: 'ANALYZE really runs the query to measure actual timings, row counts, and buffer hits/reads, so always wrap write statements in a rolled-back transaction.',
    },
    {
      prompt: 'A plan node shows (actual time=0.200..0.500 rows=10.00 loops=100). How much total time did that node spend?',
      choices: [
        '0.5 ms total, because actual time is already summed across all loops',
        'About 50 ms total, because actual time and actual rows are per-loop averages and must be multiplied by loops',
        '0.2 ms total, because only startup time counts inside a loop',
      ],
      answer: 1,
      explain: 'PostgreSQL reports actual time and actual rows per loop. Multiply 0.500 ms by 100 loops to get the node\'s real total of about 50 ms.',
    },
    {
      prompt: 'You see a Seq Scan with estimated rows=50, actual rows=50000, and Rows Removed by Filter: 49500. What are the two most useful things this tells you?',
      choices: [
        'The table is small and no changes are needed',
        'Table statistics are likely stale (run ANALYZE) and a missing or mismatched index is forcing PostgreSQL to scan and discard most rows',
        'PostgreSQL is using an Index Only Scan with a cold visibility map',
      ],
      answer: 1,
      explain: 'A huge gap between estimated and actual rows points to stale statistics, and heavy Rows Removed by Filter on a Seq Scan points to a missing or poorly ordered index.',
    },
  ],
  'db/05-transactions-and-acid': [
    {
      prompt: 'What happens in PostgreSQL if a statement fails inside an explicit BEGIN ... COMMIT transaction?',
      choices: [
        'PostgreSQL skips only the failing statement and lets later statements commit normally',
        'The transaction enters an aborted state and rejects all further commands until you ROLLBACK (or roll back to a SAVEPOINT)',
        'PostgreSQL automatically commits the statements that ran before the error',
      ],
      answer: 1,
      explain: 'PostgreSQL preserves atomicity by putting the transaction into an aborted state after any error until you ROLLBACK or ROLLBACK TO SAVEPOINT.',
    },
    {
      prompt: 'How does PostgreSQL guarantee Durability when COMMIT returns success?',
      choices: [
        'By flushing sequential change records to the Write-Ahead Log (WAL) on disk before confirming COMMIT',
        'By writing every modified table and index page synchronously to disk in random order before COMMIT',
        'By keeping changes only in RAM until the next scheduled backup',
      ],
      answer: 0,
      explain: 'PostgreSQL appends change records sequentially to the WAL and flushes them before acknowledging COMMIT, so it can replay committed work after a crash.',
    },
    {
      prompt: 'Why should you avoid calling an external payment gateway HTTP API while holding an open database transaction?',
      choices: [
        'Because PostgreSQL forbids HTTP calls on the same machine as the database',
        'Because an open transaction holds row locks and pins a pooled connection for the entire network call, blocking other shoppers if the gateway is slow',
        'Because WAL durability stops working if a transaction lasts longer than one second',
      ],
      answer: 1,
      explain: 'Holding a transaction open across slow network I/O ties up database connections and row locks on tables like inventory and orders.',
    },
  ],
  'db/06-isolation-levels-and-anomalies': [
    {
      prompt: 'What happens in PostgreSQL if you request the READ UNCOMMITTED isolation level?',
      choices: [
        'PostgreSQL allows dirty reads so queries can see uncommitted changes',
        'PostgreSQL treats it as READ COMMITTED and never allows dirty reads',
        'PostgreSQL rejects the transaction with an error',
      ],
      answer: 1,
      explain: 'Because of its MVCC snapshot architecture, PostgreSQL implements three real isolation levels and silently maps READ UNCOMMITTED to READ COMMITTED.',
    },
    {
      prompt: 'What anomaly can still happen under PostgreSQL\'s REPEATABLE READ that SERIALIZABLE (SSI) catches?',
      choices: [
        'Dirty reads of uncommitted rows',
        'Write skew, where two transactions read overlapping data and update different rows, breaking a shared invariant',
        'Non-repeatable reads of the same row inside one transaction',
      ],
      answer: 1,
      explain: 'PostgreSQL\'s REPEATABLE READ prevents dirty, non-repeatable, and phantom reads plus same-row lost updates, but cross-row write skew requires SERIALIZABLE.',
    },
    {
      prompt: 'Your app runs a REPEATABLE READ or SERIALIZABLE transaction and PostgreSQL returns SQLSTATE 40001. What should your application do?',
      choices: [
        'Ignore the error and continue executing statements in the same transaction',
        'Roll back and retry the entire transaction from the beginning',
        'Switch the connection to READ UNCOMMITTED automatically',
      ],
      answer: 1,
      explain: 'SQLSTATE 40001 signals a serialization conflict; the aborted transaction must be rolled back and retried cleanly from the start.',
    },
  ],
  'db/07-locking-optimistic-pessimistic-deadlocks': [
    {
      prompt: 'In optimistic locking with a version column, what does 0 affected rows on UPDATE ... WHERE product_id = 5 AND version = 1 mean, and what HTTP status fits a REST API using If-Match?',
      choices: [
        'The update succeeded silently; return 200 OK',
        'Another writer changed the row first (or deleted it); return 412 Precondition Failed so the client reloads',
        'PostgreSQL deadlocked; return 503 Service Unavailable',
      ],
      answer: 1,
      explain: 'Zero affected rows signals a version mismatch: another transaction updated the row first, so an API using ETag/If-Match returns HTTP 412 Precondition Failed.',
    },
    {
      prompt: 'How does UPDATE inventory SET quantity_on_hand = quantity_on_hand - 3 WHERE product_id = 5 AND quantity_on_hand >= 3 prevent oversell?',
      choices: [
        'It locks the entire database until checkout finishes',
        'PostgreSQL locks the matching row for the statement and re-checks quantity_on_hand >= 3 against the latest committed value, returning 0 rows if stock is gone',
        'It disables ACID isolation so only one user can connect at a time',
      ],
      answer: 1,
      explain: 'A single conditional UPDATE locks the row automatically, evaluates the stock predicate on the latest committed row, and updates 0 rows if stock is insufficient.',
    },
    {
      prompt: 'What is the simplest way to prevent deadlocks (SQLSTATE 40P01) when two transactions need to lock multiple inventory rows?',
      choices: [
        'Always lock rows in the same deterministic order, such as ORDER BY product_id',
        'Use READ UNCOMMITTED so PostgreSQL never takes row locks',
        'Avoid BEGIN/COMMIT blocks altogether',
      ],
      answer: 0,
      explain: 'Deadlocks happen when transactions acquire locks in opposite orders; locking rows in a consistent sorted order (like ORDER BY product_id) eliminates the wait cycle.',
    },
  ],
  'db/08-choosing-a-concurrency-strategy': [
    {
      prompt: 'Which concurrency strategy fits staff editing product descriptions across separate HTTP requests with low contention?',
      choices: [
        'Pessimistic SELECT ... FOR UPDATE held open while the browser form is open',
        'Optimistic locking with a version column and HTTP 412 Precondition Failed on mismatch',
        'A Redis distributed lock with a 30-minute TTL',
      ],
      answer: 1,
      explain: 'Optimistic locking holds no database lock across human think-time and cleanly catches rare concurrent edits with HTTP 412.',
    },
    {
      prompt: 'Why can a TTL-based distributed lock alone fail to guarantee correctness?',
      choices: [
        'Because a paused or slow worker can outlive the lock TTL, letting a second worker acquire the lock while the first still writes unless the storage layer checks a fencing token or UNIQUE constraint',
        'Because distributed locks cannot work on Linux servers',
        'Because PostgreSQL ignores UNIQUE constraints whenever Redis is used',
      ],
      answer: 0,
      explain: 'A TTL lease is great for efficiency, but GC pauses or network delays can expire the lease while the holder is still running; pair it with a fencing token or UNIQUE key for correctness.',
    },
    {
      prompt: 'You have 10 background workers claiming pending orders from PostgreSQL without blocking one another. Which pattern fits best?',
      choices: [
        'SELECT ... FOR UPDATE SKIP LOCKED inside a short transaction',
        'READ UNCOMMITTED with no locks',
        'Holding a table-level ACCESS EXCLUSIVE lock for the entire batch',
      ],
      answer: 0,
      explain: 'FOR UPDATE SKIP LOCKED lets each worker lock and claim an unlocked pending order immediately without waiting behind other workers.',
    },
  ],
  'db/09-orm-concepts': [
    {
      prompt: 'What does an ORM\'s Identity Map guarantee inside a single transaction or session?',
      choices: [
        'Every SQL query bypasses PostgreSQL and reads from disk directly',
        'Loading the same (table, primary key) row twice returns the same in-memory object instance and avoids conflicting copies',
        'Foreign-key constraints are disabled for the duration of the session',
      ],
      answer: 1,
      explain: 'An Identity Map maps (table, primary key) to one object instance per session so two references to the same row stay consistent.',
    },
    {
      prompt: 'What causes the N+1 query problem when loading orders and their order_items, and what are the two main fixes?',
      choices: [
        'Missing primary keys; fix it by adding more indexes',
        'Lazy-loading a child collection inside a loop over N parent rows; fix it with a single JOIN fetch or a 2-query batch using ANY(ARRAY[...])',
        'Using READ COMMITTED isolation; fix it by switching to SERIALIZABLE',
      ],
      answer: 1,
      explain: 'Looping over N orders and lazily fetching each order\'s items runs 1 + N queries. Replace it with a JOIN projection or a 2-query batch fetch.',
    },
    {
      prompt: 'You need to cancel 10,000 expired pending orders in a nightly job. Which approach fits best?',
      choices: [
        'Load all 10,000 Order entities into the ORM persistence context and mutate each in a loop',
        'Run a single plain SQL bulk UPDATE statement directly in PostgreSQL',
        'Switch the relationship to eager loading and fetch all customers too',
      ],
      answer: 1,
      explain: 'Loading 10,000 entities wastes memory and dirty-checking CPU; a single bulk SQL UPDATE handles the job cleanly in one round trip.',
    },
  ],
  'db/10-connection-pools': [
    {
      prompt: 'Your PostgreSQL server has max_connections = 100 and your shop runs 6 API pods plus 2 background workers. What happens if each API pod uses a pool of 20 connections?',
      choices: [
        'Throughput doubles because PostgreSQL scales linearly to any number of connections',
        'During a traffic spike the 6 pods alone can request 120 connections, exhausting max_connections and leaving no room for workers or migrations',
        'PostgreSQL automatically increases max_connections to 200 at runtime',
      ],
      answer: 1,
      explain: 'Always check the fleet math: pool_size × app_instances + workers + migrations must stay safely below max_connections.',
    },
    {
      prompt: 'Why is holding a database transaction open across an external payment-gateway HTTP call dangerous for a connection pool?',
      choices: [
        'It pins a pooled connection idle in transaction for the entire network call, so a few slow requests can drain the pool and block other shoppers',
        'PostgreSQL closes every connection automatically after 50 milliseconds',
        'Connection pools only allow SELECT statements inside transactions',
      ],
      answer: 0,
      explain: 'Idle-in-transaction connections tie up pool slots, hold row locks, and block VACUUM; guard against them with short transactions and idle_in_transaction_session_timeout.',
    },
    {
      prompt: 'Which pattern is safe when running behind PgBouncer in transaction pooling mode?',
      choices: [
        'Setting session-level parameters with plain SET and relying on session advisory locks (pg_advisory_lock)',
        'Using transaction-scoped SET LOCAL and pg_try_advisory_xact_lock so no state leaks across transactions',
        'Creating permanent session temporary tables and reading them in later transactions',
      ],
      answer: 1,
      explain: 'In transaction pooling mode, a backend connection returns to the pool on COMMIT/ROLLBACK, so only transaction-scoped state like SET LOCAL and pg_try_advisory_xact_lock is safe.',
    },
  ],
  'db/11-versioned-schema-migrations': [
    {
      prompt: 'Why should you never edit a Flyway migration file that has already been applied to staging or production?',
      choices: [
        'Because Flyway validates checksums in flyway_schema_history, so editing an applied file breaks validation and leaves environments out of sync',
        'Because PostgreSQL deletes the SQL file from disk after running it',
        'Because Flyway only allows one migration per database',
      ],
      answer: 0,
      explain: 'Flyway records each migration\'s checksum in flyway_schema_history. Always ship a new forward-fix migration instead of editing applied files.',
    },
    {
      prompt: 'Why can a fast ALTER TABLE still cause a production outage if you do not set lock_timeout?',
      choices: [
        'ALTER TABLE always deletes existing indexes automatically',
        'ALTER TABLE waits in a queue for an ACCESS EXCLUSIVE lock behind an active query, blocking every new SELECT, INSERT, and UPDATE behind it',
        'PostgreSQL restarts the server after every ALTER TABLE',
      ],
      answer: 1,
      explain: 'A waiting ACCESS EXCLUSIVE lock forms a lock queue that blocks all subsequent reads and writes; SET lock_timeout fails fast instead.',
    },
    {
      prompt: 'How do you add a CHECK constraint to a large live PostgreSQL table without holding an exclusive lock during the full table scan?',
      choices: [
        'Run ADD CONSTRAINT ... NOT VALID first, then run VALIDATE CONSTRAINT in a second step',
        'Drop all rows, add the constraint, and re-insert them',
        'Use READ UNCOMMITTED during ALTER TABLE',
      ],
      answer: 0,
      explain: 'ADD CONSTRAINT ... NOT VALID records the rule immediately without scanning existing rows, and VALIDATE CONSTRAINT scans under a lighter lock that allows concurrent reads and writes.',
    },
  ],
  'db/12-pagination-sorting-sparse-fields': [
    {
      prompt: 'Why do deep OFFSET pages get slower, and what can go wrong while new orders are inserted?',
      choices: [
        'OFFSET is always free; inserts never change page contents',
        'PostgreSQL still produces and discards the skipped rows, and inserts at the top can shift later rows so a client sees duplicates or misses an order',
        'OFFSET disables indexes on every table',
      ],
      answer: 1,
      explain: 'OFFSET walks past earlier rows, so deep pages cost more, and concurrent inserts can make offset pages drift.',
    },
    {
      prompt: 'For newest-first orders, why use WHERE (placed_at, order_id) < ($1, $2) with ORDER BY placed_at DESC, order_id DESC?',
      choices: [
        'Because row-value comparison continues exactly after the last row, using order_id as a unique tie-breaker',
        'Because PostgreSQL cannot sort by timestamps',
        'Because it counts every row with COUNT(*)',
      ],
      answer: 0,
      explain: 'The row comparison matches the sort order, and order_id breaks ties so pages do not skip or repeat rows.',
    },
    {
      prompt: 'A client sends ?sort= with a column name. What should the API do?',
      choices: [
        'Concatenate the raw value into ORDER BY',
        'Map it through a fixed allowlist of known columns and directions, and append order_id as a tie-breaker',
        'Pass the column name as a bind parameter',
      ],
      answer: 1,
      explain: 'Bind parameters cannot be column names. An allowlist avoids SQL injection and unindexed sorts.',
    },
  ],
  'k8s/containers-images-and-orchestration': [
    {
      prompt: 'What is a container, in this article\'s terms?',
      choices: ['A full virtual machine with its own kernel', 'An ordinary process with its own files, network view and resource limits, sharing the host\'s kernel', 'A Git repository'],
      answer: 1,
      explain: 'A container is an ordinary process with its own files, network view and resource limits, sharing the host\'s kernel.',
    },
    {
      prompt: 'What is an image, relative to a container?',
      choices: ['The running process itself', 'The read-only, layered package a container starts from; one image can start many containers', 'The host\'s kernel'],
      answer: 1,
      explain: 'An image is the read-only, layered package a container starts from; one image can start many containers. Tags can move; a digest always means the same content.',
    },
    {
      prompt: 'Why do we need an orchestrator such as Kubernetes?',
      choices: ['A single docker run already schedules work across many machines', 'Many containers on many machines need scheduling, self-healing, scaling, rollouts and service discovery', 'Orchestrators replace images entirely'],
      answer: 1,
      explain: 'Many containers on many machines need scheduling, self-healing, scaling, rollouts and service discovery: the job of an orchestrator like Kubernetes.',
    },
  ],
  'k8s/cluster-architecture-control-plane-and-nodes': [
    {
      prompt: 'Which component is the only one that reads from and writes directly to etcd?',
      choices: ['kubelet', 'kube-apiserver', 'kube-scheduler'],
      answer: 1,
      explain: 'kube-apiserver is the single front door to the cluster and the only component that talks directly to etcd; every other component goes through the API server.',
    },
    {
      prompt: 'What happens differently when a single order-service container crashes versus when its whole worker node goes offline?',
      choices: [
        'The local kubelet restarts a crashed container on the same node, whereas the control plane creates and schedules a replacement Pod on another healthy node when a node dies',
        'kube-scheduler restarts crashed containers directly on the same node, whereas kubelet moves Pods to a new node',
        'Both cases are handled only after you run kubectl apply again',
      ],
      answer: 0,
      explain: 'kubelet watches containers on its own node and restarts a crashed container locally; when a whole node is lost, the control plane controllers and scheduler replace the Pod on a healthy node.',
    },
    {
      prompt: 'When kubectl apply returns "deployment.apps/order-service configured", what has actually happened?',
      choices: [
        'All new containers have already started and passed health checks',
        'The API server validated and saved the desired state in etcd; controllers, the scheduler and kubelet still reconcile it asynchronously',
        'kubectl connected directly to each worker node and started the containers',
      ],
      answer: 1,
      explain: 'kubectl apply is asynchronous: it confirms that kube-apiserver validated and stored your desired state in etcd, while the reconciliation loops still need time to schedule Pods and start containers.',
    },
  ],
  'k8s/local-setup-kind-minikube-kubectl-basics': [
    {
      prompt: 'When is kind usually a better fit than minikube for a backend developer?',
      choices: [
        'When you want fast, Docker-based, throwaway or multi-node clusters that mirror CI workflows',
        'When you specifically need a full virtual machine with built-in one-command add-ons like dashboard',
        'When you want to deploy directly to a production cloud cluster',
      ],
      answer: 0,
      explain: 'kind runs each Kubernetes node as a Docker container, making startup, multi-node configs and teardown fast and repeatable—ideal for quick experiments and CI.',
    },
    {
      prompt: 'What three pieces does a kubectl context combine inside your kubeconfig file?',
      choices: [
        'A Docker image, a Pod name and a port number',
        'A cluster, a user and an optional default namespace',
        'A control plane, a kubelet and a container runtime',
      ],
      answer: 1,
      explain: 'A context is a named tuple of cluster, user and optional namespace. Checking kubectl config current-context ensures your commands hit the cluster you intend.',
    },
    {
      prompt: 'Why might a freshly built local image fail to start in kind until you run kind load docker-image?',
      choices: [
        'kind only runs Java JAR files without container images',
        'The container runtime inside the kind node cannot see images stored only in your laptop\'s local Docker daemon unless they are loaded or pushed to a registry',
        'kubectl apply deletes local Docker images before scheduling Pods',
      ],
      answer: 1,
      explain: 'Each kind node runs its own container runtime inside a container, separate from your host Docker daemon, so local images must be loaded with kind load docker-image (or pushed to a registry).',
    },
  ],
  'k8s/pods': [
    {
      prompt: 'Which two resources do containers inside the same Pod share?',
      choices: [
        'A single IP address / localhost port space and any declared Pod volumes',
        'The same read-only container image and identical TCP ports',
        'Separate IP addresses on different worker nodes',
      ],
      answer: 0,
      explain: 'All containers in a Pod share one network namespace (one IP and localhost port space) and can mount the same Pod volumes, while each keeps its own image and filesystem.',
    },
    {
      prompt: 'Why is "one main application container per Pod" the default rule for backend services?',
      choices: [
        'Kubernetes technically forbids running more than one container in a Pod',
        'Containers in a Pod scale, deploy and restart together, so separate services should live in separate Pods to scale independently',
        'Multi-container Pods cannot mount volumes or use environment variables',
      ],
      answer: 1,
      explain: 'Because a Pod is the unit of scaling and scheduling, putting unrelated services in one Pod forces them to scale together; multi-container Pods are for tightly coupled init or sidecar helpers.',
    },
    {
      prompt: 'What happens if the worker node running a bare Pod dies permanently?',
      choices: [
        'Kubernetes moves that exact Pod with its original IP address onto a healthy node',
        'kubelet on another node automatically restarts the bare Pod from etcd',
        'That Pod is gone for good—Pods are ephemeral, so a controller such as a Deployment is needed to create a replacement Pod',
      ],
      answer: 2,
      explain: 'Pods are mortal and never moved across nodes once lost. In production you use a controller like a Deployment to watch for missing Pods and create fresh replacements.',
    },
  ],
  'k8s/deployments-replicasets-rolling-updates-and-rollback': [
    {
      prompt: 'Which change to a Deployment manifest triggers a new rollout and creates a new ReplicaSet?',
      choices: [
        'Increasing spec.replicas from 3 to 5',
        'Updating spec.template, such as changing the container image from order-service:1.2.0 to 1.3.0',
        'Running kubectl get rs to inspect the Deployment',
      ],
      answer: 1,
      explain: 'A Deployment starts a new rollout only when spec.template changes. Changing spec.replicas simply scales the current ReplicaSet up or down without creating a new revision.',
    },
    {
      prompt: 'With replicas: 3, maxSurge: 1, and maxUnavailable: 0, what does Kubernetes do first during a rolling update?',
      choices: [
        'Terminates all three old Pods immediately before starting any new Pods',
        'Terminates one old Pod first so the cluster temporarily drops to two running Pods',
        'Starts one new Pod first (bringing the temporary total to four) and waits for it to become Ready before terminating an old Pod',
      ],
      answer: 2,
      explain: 'maxUnavailable: 0 guarantees all three desired replicas stay available during the update, while maxSurge: 1 allows one extra Pod above the desired count so the new Pod can become Ready before an old one is removed.',
    },
    {
      prompt: 'Why is kubectl rollout undo fast, and what is a key limitation backend developers must keep in mind?',
      choices: [
        'Kubernetes keeps old ReplicaSets scaled to 0 (default 10) so it scales the previous one back up, but rollback restores only the Pod template—not backward-incompatible database schema migrations',
        'Kubernetes snapshots the entire database automatically with each revision and rolls back both Pods and SQL tables together',
        'Kubernetes rebuilds the old container image from Git history, which takes several minutes',
      ],
      answer: 0,
      explain: 'Old ReplicaSets are retained at 0 replicas (controlled by revisionHistoryLimit, default 10), making Pod-level rollback quick, but external state such as destructive Flyway or Liquibase migrations is untouched.',
    },
  ],
  'k8s/services-and-dns': [
    {
      prompt: 'How does a Kubernetes Service know which Pods should receive traffic as Pods are replaced during a rolling update?',
      choices: [
        'It reads a static list of Pod IP addresses that you update manually in the Service manifest',
        'It matches Pods by label selector and tracks live, Ready Pod IPs automatically in EndpointSlices',
        'It asks every container to register its own IP address with kube-apiserver at startup',
      ],
      answer: 1,
      explain: 'A Service selects Pods dynamically via spec.selector, and Kubernetes keeps EndpointSlices updated with the IP addresses of Ready matching Pods only.',
    },
    {
      prompt: 'Your checkout-service runs in the checkout namespace and needs to call order-service in the orders namespace on its Service port 80. Which URL works via CoreDNS?',
      choices: [
        'http://order-service.orders.svc.cluster.local',
        'http://order-service',
        'http://orders.order-service.cluster.local:8080',
      ],
      answer: 0,
      explain: 'Short names like http://order-service only resolve within the same namespace. Across namespaces, CoreDNS resolves <service>.<namespace>.svc.cluster.local (or <service>.<namespace>) on the Service port.',
    },
    {
      prompt: 'Why can a single order-service Pod become overloaded even after scaling to 10 replicas when checkout-service calls it over a ClusterIP Service using gRPC or HTTP/2?',
      choices: [
        'CoreDNS caches only one Pod IP per namespace for 24 hours',
        'ClusterIP load-balances at Layer 4 (per TCP connection), so thousands of requests multiplexed over one long-lived HTTP/2 or gRPC connection all stick to the same Pod',
        'ClusterIP Services do not support more than one replica unless spec.type is set to NodePort',
      ],
      answer: 1,
      explain: 'kube-proxy chooses a backing Pod when a TCP connection opens. Long-lived multiplexed protocols like HTTP/2 and gRPC reuse that single connection, requiring Layer 7 (per-request) load balancing to spread traffic evenly.',
    },
  ],
  'k8s/ingress-and-gateway-api': [
    {
      prompt: 'You apply an Ingress manifest routing api.shop.example/orders to order-service, but external requests never reach your Pods. What is the most fundamental requirement for an Ingress manifest to actually route traffic?',
      choices: [
        'Changing order-service from ClusterIP to a LoadBalancer Service',
        'Running an Ingress Controller in the cluster that matches the Ingress ingressClassName and programs the proxy or load balancer',
        'Hardcoding your Pod IP addresses inside the Ingress spec.rules list',
      ],
      answer: 1,
      explain: 'An Ingress object is declarative configuration only. An Ingress Controller must watch it and configure the underlying reverse proxy or load balancer to forward traffic to your ClusterIP Service.',
    },
    {
      prompt: 'In Kubernetes Gateway API, which resource do application developers typically own and commit alongside their Deployment and Service to define URL path and traffic-splitting rules?',
      choices: [
        'GatewayClass',
        'Gateway',
        'HTTPRoute',
      ],
      answer: 2,
      explain: 'Gateway API separates responsibilities by role: infrastructure providers define GatewayClass, platform teams manage the shared Gateway listeners and TLS, and application developers own HTTPRoute manifests attached via parentRefs.',
    },
    {
      prompt: 'Why is splitting 10% of /orders traffic to order-service-v2 cleaner in Gateway API than in Ingress?',
      choices: [
        'HTTPRoute has a native, portable weight field in backendRefs instead of relying on controller-specific metadata.annotations',
        'Gateway API automatically creates a separate cloud LoadBalancer for every weighted backend',
        'Ingress cannot route traffic to ClusterIP Services at all',
      ],
      answer: 0,
      explain: 'Ingress only models basic host and path rules, forcing teams to use non-portable controller annotations for canary weights. Gateway API expresses weighted splits natively in HTTPRoute backendRefs.',
    },
  ],
  'k8s/configmaps-and-secrets': [
    {
      prompt: 'You update an environment-variable key inside a ConfigMap that your running order-service Deployment loads with envFrom. What happens to the already-running Pods?',
      choices: [
        'Kubernetes automatically updates the environment variables inside the running containers within a minute',
        'Nothing changes in the running Pods until they are restarted or replaced by a new rollout',
        'Kubernetes immediately terminates and recreates all Pods referencing that ConfigMap',
      ],
      answer: 1,
      explain: 'Container environment variables are read only once at container startup. Editing a ConfigMap does not change env vars in running Pods until the Pods restart or the Deployment rolls.',
    },
    {
      prompt: 'Why should you never commit a raw Kubernetes Secret manifest containing real credentials to a Git repository?',
      choices: [
        'Kubernetes rejects Secrets that were applied from YAML files instead of kubectl create secret',
        'Base64 in a Secret is plain encoding rather than encryption, so anyone with access to the file can decode the credentials instantly',
        'Secret manifests expire after 24 hours unless managed by a Deployment',
      ],
      answer: 1,
      explain: 'Base64 only encodes bytes into ASCII text—it provides no cryptographic protection. Anyone who can read the YAML or the Secret object can recover the original value with base64 -d.',
    },
    {
      prompt: 'You mount a ConfigMap into order-service as a volume so Kubernetes can refresh the file on disk automatically. Which mount option prevents automatic updates from reaching the container?',
      choices: [
        'Setting readOnly: true on the volumeMount',
        'Mounting a single key with subPath on the volumeMount',
        'Loading the mounted directory with Spring Boot configtree:',
      ],
      answer: 1,
      explain: 'Kubernetes refreshes directory-mounted ConfigMap and Secret volumes automatically after a short sync delay, but a volumeMount that uses subPath does not receive updates until the Pod restarts.',
    },
  ],
  'k8s/probes-and-graceful-shutdown': [
    {
      prompt: 'Why should you avoid checking an external database like Postgres inside a Kubernetes liveness probe?',
      choices: [
        'Kubernetes blocks outbound network connections from liveness probes',
        'A brief database blip would cause kubelet to restart every application Pod at once, triggering a restart storm instead of fixing the database',
        'Liveness probes only support TCP sockets and cannot query a database',
      ],
      answer: 1,
      explain: 'A failed liveness probe tells kubelet to restart the container. If Postgres hiccups, restarting every order-service replica will not fix Postgres and makes recovery worse with cold JVM starts.',
    },
    {
      prompt: 'Your order-service writes orders to Postgres synchronously and publishes events to Kafka asynchronously via a transactional outbox. Kafka becomes degraded, while HTTP order requests still succeed. What should the readiness probe report?',
      choices: [
        'Ready (UP), because order-service can still serve incoming HTTP requests while Kafka events wait to be relayed',
        'Not ready (DOWN), so every Pod is pulled from Service traffic until Kafka fully recovers',
        'Failed liveness, so kubelet restarts the Pods to reset their Kafka connections',
      ],
      answer: 0,
      explain: 'Readiness should reflect whether a Pod can usefully handle incoming requests. Failing readiness for a degraded asynchronous dependency like Kafka takes a working synchronous API offline unnecessarily.',
    },
    {
      prompt: 'Why do backend Services in Kubernetes often pair a short preStop sleep with application graceful shutdown (such as Spring Boot server.shutdown=graceful)?',
      choices: [
        'Because kubelet will not send SIGTERM unless a preStop hook is defined',
        'Because EndpointSlice/proxy updates and SIGTERM happen in parallel, so a brief preStop sleep gives traffic routing rules time to stop sending new requests before the app closes its listening socket',
        'Because preStop automatically extends terminationGracePeriodSeconds by 30 seconds',
      ],
      answer: 1,
      explain: 'When a Pod enters Terminating, kube-proxy and Ingress controllers update asynchronously while kubelet sends SIGTERM. A short preStop sleep keeps the app serving straggler requests while routing rules catch up, and terminationGracePeriodSeconds must cover both preStop and in-flight draining.',
    },
  ],
  'k8s/debugging-apps-in-the-cluster': [
    {
      prompt: 'Your order-service Pod is in CrashLoopBackOff, and running kubectl logs <pod> only shows the first few startup lines of the newest restart. Which flag shows the stack trace from the container that just crashed?',
      choices: [
        'kubectl logs --previous <pod> (or -p)',
        'kubectl logs --events <pod>',
        'kubectl logs --follow <pod> (or -f)',
      ],
      answer: 0,
      explain: 'Without --previous (-p), kubectl logs reads the currently starting container. Adding --previous fetches stdout and stderr from the last terminated container instance, where the crash stack trace lives.',
    },
    {
      prompt: 'You need to test DNS resolution and inspect network connections from inside a running order-service Pod, but it uses a distroless image with no sh, bash, or curl. What is the cleanest Kubernetes-native way to debug it?',
      choices: [
        'Use kubectl exec -it <pod> -- bash and install curl with apt-get',
        'Attach an ephemeral container with kubectl debug -it <pod> --image=... --target=order-service',
        'Edit the live Deployment to replace the production image with busybox',
      ],
      answer: 1,
      explain: 'kubectl debug attaches a temporary ephemeral container that shares the Pod network namespace (and target process namespace with --target) without restarting the Pod or modifying the Deployment.',
    },
    {
      prompt: 'Why should you check kubectl describe pod and kubectl get events early in triage, and what limitation do Kubernetes Events have?',
      choices: [
        'They separate cluster-side issues (Pending, ImagePullBackOff, failed probes) from app crashes, but Events expire after a short TTL (~1 hour by default)',
        'They stream live application stdout and keep a permanent 30-day audit history in etcd',
        'They automatically restart unhealthy containers and clear CrashLoopBackOff state',
      ],
      answer: 0,
      explain: 'Events and describe show what Kubernetes itself did—scheduling, image pulls, volume mounts, and probe results—but the API server purges Events after about an hour by default, so they are for live triage rather than historical debugging.',
    },
  ],
  'k8s/resource-requests-and-limits-and-qos': [
    {
      prompt: 'An order-service container reaches its CPU limit during a traffic spike. What happens to it?',
      choices: [
        'The kernel kills it with OOMKilled and exit code 137, and the kubelet restarts it',
        'The kernel throttles it: it keeps running but gets less CPU time, so requests take longer',
        'The scheduler moves the Pod to another node that has more free CPU',
      ],
      answer: 1,
      explain: 'CPU is compressible. A CPU limit is enforced by throttling, so the container slows down (latency spikes, slow startup, probe timeouts) but is not killed. Being killed with OOMKilled is what happens when a container exceeds its memory limit.',
    },
    {
      prompt: 'A Pod has one container with a memory request of 512Mi, a memory limit of 512Mi, a CPU request of 250m, and no CPU limit. Which QoS class does Kubernetes assign?',
      choices: [
        'Guaranteed, because the memory request equals the memory limit',
        'BestEffort, because no CPU limit is set',
        'Burstable, because some resources are set but CPU request and limit are not equal',
      ],
      answer: 2,
      explain: 'Guaranteed requires every container to have CPU and memory requests and limits, with each request equal to its limit. Here some values are set, so the Pod is not BestEffort, but the missing CPU limit means it is Burstable.',
    },
    {
      prompt: 'Why should a Spring Boot container not set its JVM heap to 100% of the container memory limit?',
      choices: [
        'Because the JVM also uses memory outside the heap, such as metaspace, thread stacks, and native memory, and all of it counts toward the container limit',
        'Because Kubernetes reserves half of every memory limit for the kubelet',
        'Because a heap above 50% of the limit automatically changes the Pod to BestEffort',
      ],
      answer: 0,
      explain: 'The container memory limit covers the whole process, not just the heap. If the heap plus metaspace, thread stacks, compiled code, and other native memory passes the limit, the kernel kills the container with OOMKilled, so leave headroom, for example with -XX:MaxRAMPercentage below 100.',
    },
  ],
  'spring/auto-configuration': [
    {
      prompt: 'How does auto-configuration decide which beans to build?',
      choices: ['It always builds every possible bean', 'It builds the usual beans from what is on the classpath', 'It reads your @RestController methods'],
      answer: 1,
      explain: 'Auto-configuration builds the usual beans from what is on the classpath; --debug prints why each one applied or was skipped.',
    },
    {
      prompt: 'When does your own bean replace Boot\'s auto-configured one?',
      choices: ['Always, for every auto-configured type', 'Only where Boot\'s bean has @ConditionalOnMissingBean', 'Never; you must exclude the class first'],
      answer: 1,
      explain: 'Prefer a property, then a customizer. Your own bean wins only where Boot\'s bean has @ConditionalOnMissingBean.',
    },
    {
      prompt: 'How do you turn one auto-configuration off?',
      choices: ['Delete the starter from the internet', 'Use spring.autoconfigure.exclude or exclude with the exact class name', 'Set @Lazy on your main class'],
      answer: 1,
      explain: 'Turn one auto-configuration off with spring.autoconfigure.exclude or exclude, using the exact class name.',
    },
  ],
  'spring/bean-lifecycle': [
    {
      prompt: 'When should you do setup that needs the finished, injected bean?',
      choices: ['In the constructor, before injection finishes', 'In @PostConstruct, after the bean is constructed and injected', 'Only in @PreDestroy'],
      answer: 1,
      explain: 'Don\'t do setup in a constructor that needs injected fields. Prefer constructor injection, and @PostConstruct for work that needs the finished bean.',
    },
    {
      prompt: 'What does @Lazy change?',
      choices: ['It skips injection', 'It delays creation, so a broken lazy bean fails only when first used', 'It prevents the bean from ever being destroyed'],
      answer: 1,
      explain: '@Lazy delays creation, so a broken lazy bean fails only when first used.',
    },
    {
      prompt: 'When do destroy callbacks run?',
      choices: ['Whenever a request ends', 'When the container closes; a kill -9 skips that cleanup', 'At a random interval'],
      answer: 1,
      explain: 'Destroy callbacks run only when the container closes. Spring Boot registers a shutdown hook, but kill -9 skips cleanup.',
    },
  ],
  'spring/circular-dependencies': [
    {
      prompt: 'What is a circular dependency in Spring?',
      choices: ['Two beans that need each other to be created', 'A bean that depends on a property file', 'A starter that imports another starter'],
      answer: 0,
      explain: 'A circular dependency is two beans that need each other to be created. Spring Boot refuses it by default.',
    },
    {
      prompt: 'What is the first fix you should try?',
      choices: ['Set allow-circular-references and use field injection', 'Extract the shared part into its own bean', 'Add @Lazy on every constructor'],
      answer: 1,
      explain: 'First choice: extract the shared part into its own bean. The flag and @Lazy only hide the cycle.',
    },
    {
      prompt: 'Why is allow-circular-references a poor fix for a constructor cycle?',
      choices: ['It cannot break a constructor cycle, and with field injection it can hand out a half-built bean', 'It always works and is the recommended default', 'It only fails in tests'],
      answer: 0,
      explain: 'allow-circular-references cannot break a constructor cycle, and with field injection it can hand out a half-built bean.',
    },
  ],
  'spring/configuration-properties-profiles-and-spel': [
    {
      prompt: 'How should you bind a group of settings in Spring Boot?',
      choices: ['Read System.getProperty in every class', 'Bind a group of keys to a @ConfigurationProperties record and validate it at startup', 'Parse application.yml by hand with a YAML library'],
      answer: 1,
      explain: 'Keep settings outside the code. Bind a group of keys to a @ConfigurationProperties record and validate it at startup.',
    },
    {
      prompt: 'Which sources beat values in committed files?',
      choices: ['Nothing; the file always wins', 'Environment variables and command-line arguments, key by key', 'Only @Value annotations'],
      answer: 1,
      explain: 'Stronger sources override weaker ones; environment variables and command-line arguments beat files.',
    },
    {
      prompt: 'Does @ConfigurationProperties evaluate SpEL?',
      choices: ['Yes, every ${} and #{} expression is evaluated', 'No; use SpEL sparingly, and not here', 'Only for secrets'],
      answer: 1,
      explain: 'Use SpEL sparingly. @ConfigurationProperties does not evaluate it. Also keep secrets out of committed files.',
    },
  ],
  'spring/dependency-injection-and-the-container': [
    {
      prompt: 'What does dependency injection ask a class to do?',
      choices: ['Build the objects it needs inside the constructor', 'Ask for what it needs in its constructor, and not build those objects itself', 'Look up beans from a static registry in every method'],
      answer: 1,
      explain: 'A class asks for what it needs in its constructor; it does not build those objects itself.',
    },
    {
      prompt: 'When does a single constructor need @Autowired?',
      choices: ['Always', 'Never; a single constructor needs no @Autowired', 'Only if the class is a @RestController'],
      answer: 1,
      explain: 'The container creates the beans and passes them in. A single constructor needs no @Autowired.',
    },
    {
      prompt: 'When should you use a @Bean method instead of @Component?',
      choices: ['For every class you write', 'For library types, or anything that needs setup, rather than your own simple classes', 'Only for tests'],
      answer: 1,
      explain: 'Use @Component for your own classes and a @Bean method for library types or anything that needs setup.',
    },
  ],
  'spring/how-a-java-web-app-works': [
    {
      prompt: 'In a typical web app, who starts the conversation?',
      choices: ['The server calls the client first', 'The client asks and the server answers', 'The database sends the first request'],
      answer: 1,
      explain: 'A client asks and a server answers. The server never calls first.',
    },
    {
      prompt: 'In a REST API, what does the URL usually name, and what does the HTTP method name?',
      choices: ['The URL names the action; the method names the resource', 'The URL names the resource; the method names the action', 'Both name the status code'],
      answer: 1,
      explain: 'REST gives each resource a URL and uses the HTTP method as the action.',
    },
    {
      prompt: 'What does an HTTP response start with?',
      choices: ['A status code, and it may also carry a body such as JSON', 'Only a JSON body', 'The client\'s method and path, repeated'],
      answer: 0,
      explain: 'The response starts with a status code and may carry a JSON body.',
    },
  ],
  'spring/how-spring-proxies-work': [
    {
      prompt: 'Why does a self-call on this skip @Transactional or similar advice?',
      choices: ['Annotations never work on public methods', 'The call does not go through the proxy', 'CGLIB deletes the method'],
      answer: 1,
      explain: 'When an annotation seems to do nothing, ask: did this call go through the proxy? A self-call on this skips the proxy.',
    },
    {
      prompt: 'Which methods can a CGLIB proxy not reach?',
      choices: ['Public methods on a non-final class', 'Final methods, final classes, or private methods', 'Package-private methods only'],
      answer: 1,
      explain: 'A CGLIB proxy cannot reach final methods, final classes or private methods. Keep proxied methods public and not final.',
    },
    {
      prompt: 'Spring Boot uses CGLIB by default. What is different about a JDK proxy?',
      choices: ['It subclasses the class', 'It implements interfaces, so you should ask for the interface, not the class', 'It can proxy private methods'],
      answer: 1,
      explain: 'A JDK proxy implements interfaces, so ask for the interface, not the class.',
    },
  ],
  'spring/jdbcclient-and-flyway': [
    {
      prompt: 'Where should a Flyway migration file live, and how should it be named?',
      choices: ['Anywhere, with any name', 'In db/migration, named like V1__create_products.sql', 'In src/main/resources/static as migration.json'],
      answer: 1,
      explain: 'Put a numbered SQL file in db/migration, named like V1__create_products.sql. Flyway runs it when the app starts.',
    },
    {
      prompt: 'How do you map each row to a record with JdbcClient?',
      choices: ['Call sql(), then query(YourRecord.class), then list()', 'Parse the ResultSet in a static method', 'Return a String and split it yourself'],
      answer: 0,
      explain: 'Inject the JdbcClient Spring Boot builds. Call sql(), then query(YourRecord.class), then list() to map each row to a record.',
    },
    {
      prompt: 'What does Spring do if the SQL fails?',
      choices: ['It returns null and logs nothing', 'It translates the database error into a DataAccessException', 'It restarts the JVM'],
      answer: 1,
      explain: 'If the SQL fails, Spring translates the database error into a DataAccessException.',
    },
  ],
  'spring/entities-repositories-and-derived-queries': [
    {
      prompt: 'Why does a JPA @Entity class need a protected no-argument constructor?',
      choices: [
        'So Spring can serialize it to XML',
        'So Hibernate can create an instance when reading rows from the database',
        'So Java can use the class as a record',
      ],
      answer: 1,
      explain:
        'JPA requires a no-argument constructor so Hibernate can instantiate the entity when reading rows back from the database; marking it protected keeps application code from calling it directly.',
    },
    {
      prompt: 'What do you get by declaring an interface that extends JpaRepository<Product, Long>?',
      choices: [
        'Ready-to-use methods like saveAll, findAll, and findById without writing an implementation class',
        'A Flyway migration file generated in db/migration',
        'An HTTP controller on /catalog',
      ],
      answer: 0,
      explain:
        'Spring Data generates the repository implementation at startup, giving you saveAll, findAll, and findById for Product entities with a Long @Id.',
    },
    {
      prompt: 'How does Spring Data handle a method named findByName(String name) on ProductRepository?',
      choices: [
        'It requires a hand-written SQL file named findByName.sql',
        'It parses the method name and builds a query filtering on the name field',
        'It loads every row into memory and filters in Java',
      ],
      answer: 1,
      explain:
        'findByName is a derived query: Spring Data parses the findBy prefix and the entity field name, so Hibernate runs a SELECT with WHERE name = ?.',
    },
  ],
  'spring/relationships-n-plus-one-projections-and-paging': [
    {
      prompt: 'How does @EntityGraph(attributePaths = "category") on ProductRepository.findAll() fix the N+1 problem?',
      choices: [
        'It caches every table in memory permanently',
        'It tells Hibernate to load products and their categories together in one joined SELECT query',
        'It switches every association in the entire application to FetchType.EAGER',
      ],
      answer: 1,
      explain:
        '@EntityGraph loads the named lazy association in a single LEFT JOIN query for that repository method while keeping category lazy everywhere else.',
    },
    {
      prompt: 'Why use a record projection like CatalogItem(String name, String category) with @Query instead of returning full Product entities?',
      choices: [
        'It selects only the two needed columns straight into a record with zero JPA entity loads',
        'JPA entities cannot be serialized to JSON',
        'Projections skip the database and read from application.properties',
      ],
      answer: 0,
      explain:
        'A projection selects only the columns the response needs and constructs CatalogItem directly, avoiding loading full managed entities.',
    },
    {
      prompt: 'When calling GET /catalog?page=1&size=2 with Pageable and PagedModel, which page is returned and how many SQL queries run?',
      choices: [
        'The first page, in 1 query',
        'The second page (since pages are zero-based), in 2 queries: one for the page rows and one to count total rows',
        'All rows at once, in 4 queries',
      ],
      answer: 1,
      explain:
        'Pages count from zero, so page=1 is the second page. Hibernate runs one query for the slice of rows and one COUNT query for totalElements and totalPages.',
    },
  ],
  'spring/transactional-and-rollback-rules': [
    {
      prompt: 'Without @Transactional on OrderService.placeOrder, what happens if payment fails after products.save() and orders.save()?',
      choices: [
        'Spring Data JPA automatically rolls back both saves',
        'Each save() already committed in its own transaction, so the reduced stock and unpaid order remain in the database',
        'Neither save runs until the HTTP response is sent',
      ],
      answer: 1,
      explain:
        'Spring Data JPA repository save() methods are transactional on their own, so without an outer @Transactional boundary each save commits immediately.',
    },
    {
      prompt: 'By default, which exceptions cause a Spring @Transactional method to roll back?',
      choices: [
        'Unchecked exceptions (RuntimeException and Error) only; checked exceptions commit by default',
        'Checked exceptions only',
        'Every Throwable, including checked exceptions',
      ],
      answer: 0,
      explain:
        'Spring rolls back by default only for RuntimeException (and subclasses) and Error; checked exceptions commit unless you configure rollbackFor.',
    },
    {
      prompt: 'How do you make placeOrder roll back when the checked PaymentDeclinedException is thrown?',
      choices: [
        'Annotate the method with @Transactional(rollbackFor = PaymentDeclinedException.class)',
        'Call placeOrder from another method in the same class using this',
        'Remove the throws clause from the method signature',
      ],
      answer: 0,
      explain:
        'Adding rollbackFor = PaymentDeclinedException.class tells Spring to roll back the transaction whenever that checked exception or a subclass escapes the method.',
    },
  ],
  'spring/transactional-propagation-isolation-and-readonly': [
    {
      prompt: 'When does Propagation.REQUIRES_NEW behave differently from the default Propagation.REQUIRED?',
      choices: [
        'It disables rollback for RuntimeException',
        'It suspends any active outer transaction and starts a separate physical transaction that can commit even if the outer one rolls back',
        'It forces the method to run without a database connection',
      ],
      answer: 1,
      explain:
        'REQUIRES_NEW suspends the outer transaction and opens an independent transaction, so writes like an audit log can commit even if the outer order transaction rolls back.',
    },
    {
      prompt: 'What does @Transactional(readOnly = true) allow Hibernate to skip during a query?',
      choices: [
        'SQL WHERE clauses',
        'Connection pooling',
        'Storing loaded-state snapshots for dirty checking and automatic flushing',
      ],
      answer: 2,
      explain:
        'With readOnly = true, Hibernate avoids keeping loaded-state snapshots for dirty checking and sets flush mode to manual, reducing memory and CPU overhead on read queries.',
    },
    {
      prompt: 'What pitfall can happen when a JPA test method is annotated with @Transactional?',
      choices: [
        'Spring rolls back the test transaction automatically without flushing, which can hide database constraint or lazy-loading failures',
        'Spring commits every write permanently and never rolls back',
        'Spring disables JUnit assertions inside the method',
      ],
      answer: 0,
      explain:
        'Because test-managed transactions roll back instead of committing, Hibernate may discard pending SQL without flushing unless you flush explicitly or let the service commit without a test transaction.',
    },
  ],
  'spring/spring-boot-testing-pyramid-slices-and-resttestclient': [
    {
      prompt: 'How does @WebMvcTest differ from @SpringBootTest?',
      choices: [
        '@WebMvcTest starts only the Spring MVC web slice instead of loading the entire ApplicationContext',
        '@WebMvcTest requires a production PostgreSQL database',
        '@WebMvcTest cannot test @ExceptionHandler methods',
      ],
      answer: 0,
      explain:
        '@WebMvcTest is a web test slice from spring-boot-webmvc-test that loads only MVC components like controllers and exception handlers without booting services or repositories.',
    },
    {
      prompt: 'Why use @MockitoBean instead of Mockito’s plain @Mock inside a @WebMvcTest class?',
      choices: [
        '@MockitoBean automatically starts an embedded H2 database',
        '@MockitoBean registers the Mockito mock inside Spring’s ApplicationContext so Spring injects it into the controller',
        '@MockitoBean disables JSON serialization',
      ],
      answer: 1,
      explain:
        '@MockitoBean replaces or adds a Mockito mock bean inside Spring’s ApplicationContext so the controller under test receives the mock automatically.',
    },
    {
      prompt: 'Where can Spring Framework 7’s RestTestClient be used?',
      choices: [
        'Only in plain unit tests with no HTTP layer',
        'Only against external production URLs',
        'Both against a running server in @SpringBootTest(RANDOM_PORT) and without a running server over MockMvc in @WebMvcTest',
      ],
      answer: 2,
      explain:
        'RestTestClient exposes one fluent testing API backed by RestClient that works both against a live random-port server and over MockMvc in web slice tests.',
    },
  ],
  'spring/testcontainers-and-service-connection': [
    {
      prompt: 'What does @ServiceConnection do on a Testcontainers PostgreSQLContainer bean in Spring Boot 4?',
      choices: [
        'It replaces PostgreSQL with an embedded H2 database',
        'It reads the container’s dynamic port, URL, and credentials and feeds them straight into Spring Boot auto-configuration',
        'It deploys the container to production automatically',
      ],
      answer: 1,
      explain:
        '@ServiceConnection automatically supplies the running container’s connection details to Spring Boot auto-configuration, overriding static connection properties without @DynamicPropertySource boilerplate.',
    },
    {
      prompt: 'Why does Spring Boot recommend declaring a Testcontainers container as a Spring @Bean instead of using @Testcontainers and @Container?',
      choices: [
        'Spring starts container beans before all other beans and stops them after all other beans are destroyed, preventing shutdown-order errors on cached contexts',
        '@Testcontainers cannot start Docker containers on Linux',
        'Spring @Bean containers do not require Docker',
      ],
      answer: 0,
      explain:
        'Spring-managed container beans start before other application beans and shut down after them, avoiding connection errors when an ApplicationContext is cached across tests.',
    },
    {
      prompt: 'Which Maven artifact and package name does Testcontainers 2 use for PostgreSQL?',
      choices: [
        'org.testcontainers:postgresql and org.testcontainers.containers.PostgreSQLContainer<?>',
        'org.springframework.boot:spring-boot-starter-postgres and javax.sql.PostgresContainer',
        'org.testcontainers:testcontainers-postgresql and org.testcontainers.postgresql.PostgreSQLContainer',
      ],
      answer: 2,
      explain:
        'Testcontainers 2 renamed the artifact to org.testcontainers:testcontainers-postgresql and moved the class to org.testcontainers.postgresql.PostgreSQLContainer without the generic wildcard.',
    },
  ],
  'spring/spring-aop-aspects-pointcuts-and-advice': [
    {
      prompt: 'Which starter enables AspectJ-based AOP auto-configuration in Spring Boot 4?',
      choices: [
        'spring-boot-starter-aspectj',
        'spring-boot-starter-proxy-only',
        'spring-boot-starter-bytecode-weaving',
      ],
      answer: 0,
      explain:
        'Spring Boot 4 uses spring-boot-starter-aspectj (renamed from Spring Boot 3’s spring-boot-starter-aop) and enables @AspectJ auto-proxying automatically.',
    },
    {
      prompt: 'Which advice annotation wraps a target method call via ProceedingJoinPoint so you can measure elapsed time before and after joinPoint.proceed()?',
      choices: [
        '@Before',
        '@AfterReturning',
        '@Around',
      ],
      answer: 2,
      explain:
        '@Around advice receives a ProceedingJoinPoint and controls when—or whether—joinPoint.proceed() runs, making it ideal for timing or wrapping the full call.',
    },
    {
      prompt: 'Why does a self-call using this.someMethod() bypass a Spring AOP aspect?',
      choices: [
        'Because Spring AOP is proxy-based and self-calls do not enter the bean through its proxy',
        'Because @Aspect classes cannot intercept methods on @Service beans',
        'Because CGLIB proxies only intercept static methods',
      ],
      answer: 0,
      explain:
        'Spring AOP intercepts calls through runtime proxies around Spring beans, so internal calls via this bypass the proxy and skip the aspect.',
    },
  ],
  'spring/spring-security-filter-chain-users-and-password-encoding': [
    {
      prompt: 'In what order do incoming HTTP requests pass through Spring Security’s Servlet architecture before reaching DispatcherServlet?',
      choices: [
        'DispatcherServlet → UserDetailsService → FilterChainProxy',
        'DelegatingFilterProxy → FilterChainProxy → SecurityFilterChain',
        'SecurityFilterChain → PasswordEncoder → DelegatingFilterProxy',
      ],
      answer: 1,
      explain:
        'DelegatingFilterProxy bridges the Servlet container to Spring, FilterChainProxy selects the matching chain, and SecurityFilterChain runs the ordered security filters before DispatcherServlet.',
    },
    {
      prompt: 'How do you customize HTTP access rules in Spring Security 7?',
      choices: [
        'Extend WebSecurityConfigurerAdapter and override configure(HttpSecurity)',
        'Put all URL rules in pom.xml',
        'Declare a @Bean SecurityFilterChain method that configures HttpSecurity with the lambda DSL and calls http.build()',
      ],
      answer: 2,
      explain:
        'WebSecurityConfigurerAdapter was removed in Spring Security 6; declaring a @Bean SecurityFilterChain with the HttpSecurity lambda DSL replaces Spring Boot’s default chain.',
    },
    {
      prompt: 'Why does Spring Security recommend PasswordEncoderFactories.createDelegatingPasswordEncoder()?',
      choices: [
        'It encodes new passwords with bcrypt and stores an algorithm prefix like {bcrypt}, allowing legacy verification and future algorithm upgrades',
        'It stores passwords as plaintext using {noop} for faster logins',
        'It bypasses UserDetailsService completely',
      ],
      answer: 0,
      explain:
        'DelegatingPasswordEncoder encodes new passwords with bcrypt by default and stores an algorithm ID prefix so applications can verify older hashes and upgrade algorithms safely.',
    },
  ],
  'spring/spring-security-authorization-roles-authorities-and-method-security': [
    {
      prompt: 'How does Spring Security evaluate requestMatchers rules inside authorizeHttpRequests?',
      choices: [
        'From bottom to top, applying the last matching rule',
        'From top to bottom, stopping at the first matching rule',
        'In alphabetical order by URL path',
      ],
      answer: 1,
      explain:
        'Spring Security checks requestMatchers from top to bottom and applies the first match, so specific path and HTTP method rules must come before broader matchers and anyRequest().authenticated().',
    },
    {
      prompt: 'What is the difference between hasRole("BARISTA") and hasAuthority("ORDER_REFUND") in Spring Security?',
      choices: [
        'hasRole("BARISTA") automatically checks for ROLE_BARISTA, while hasAuthority("ORDER_REFUND") matches the exact string with no prefix',
        'hasAuthority automatically adds the ROLE_ prefix, while hasRole does not',
        'hasRole only works on controllers and hasAuthority only works on repositories',
      ],
      answer: 0,
      explain:
        'In Spring Security, a role is a GrantedAuthority prefixed with ROLE_; hasRole adds ROLE_ automatically, whereas hasAuthority checks the exact authority string.',
    },
    {
      prompt: 'What must you add in Spring Boot to activate @PreAuthorize and @PostAuthorize on service beans?',
      choices: [
        'Nothing—Spring Boot Starter Security enables method security by default',
        '@EnableMethodSecurity on a @Configuration class',
        '@EnableAutoConfiguration on every controller',
      ],
      answer: 1,
      explain:
        'Spring Boot Starter Security does not enable method security by default; adding @EnableMethodSecurity activates @PreAuthorize and @PostAuthorize through Spring AOP proxies.',
    },
  ],
  'spring/spring-security-jwt-resource-server-and-oauth2-login': [
    {
      prompt: 'How does Spring Security map a JWT scope claim such as "orders:read" into a GrantedAuthority by default?',
      choices: [
        'It adds the ROLE_ prefix, producing ROLE_orders:read',
        'It adds the SCOPE_ prefix, producing SCOPE_orders:read',
        'It ignores scope claims unless you disable JWT validation',
      ],
      answer: 1,
      explain:
        'Spring Security maps each entry in a JWT’s scope or scp claim to a GrantedAuthority prefixed with SCOPE_, so hasAuthority("SCOPE_orders:read") matches it.',
    },
    {
      prompt: 'How can a Spring MVC controller access claims like the subject (sub) from a verified JWT?',
      choices: [
        'Inject @AuthenticationPrincipal Jwt jwt as a controller method parameter and call jwt.getSubject()',
        'Read the raw password from application.yml',
        'Decode the token manually with Base64 without verifying the signature',
      ],
      answer: 0,
      explain:
        'Once the resource server filter chain verifies the JWT, @AuthenticationPrincipal Jwt exposes the validated token and its claims directly to your controller.',
    },
    {
      prompt: 'Why is CSRF typically disabled on a stateless Bearer-token API but kept enabled on a browser app using oauth2Login?',
      choices: [
        'Because Spring Security does not support CSRF with OAuth 2.0',
        'Because oauth2Login relies on session cookies that browsers send automatically, whereas Bearer headers are never attached automatically by browsers',
        'Because SessionCreationPolicy.STATELESS blocks GET requests if CSRF is on',
      ],
      answer: 1,
      explain:
        'Browsers attach session cookies automatically to cross-site requests, so cookie-based oauth2Login apps must keep CSRF enabled; purely stateless Bearer-token APIs do not rely on cookies.',
    },
  ],
  'spring/rest-apis-crud-errors-and-versioning': [
    {
      prompt: 'Which status codes fit a successful GET, a successful POST that created something, and a successful DELETE with no body?',
      choices: ['200, 201, 204', '200, 200, 200', '201, 204, 404'],
      answer: 0,
      explain: 'Answer with the right status code: 200, 201, 204, and 404 when the resource is missing.',
    },
    {
      prompt: 'How should a Spring Boot 4 API report a useful error body?',
      choices: ['Return a plain string from every catch block', 'Use ProblemDetail and one @RestControllerAdvice so error bodies name what went wrong', 'Put the stack trace in the URL'],
      answer: 1,
      explain: 'Use ProblemDetail and one @RestControllerAdvice so error bodies name what went wrong. Validate input so a bad request gets 400 first.',
    },
    {
      prompt: 'When a response must change, what should you keep?',
      choices: ['Only the new contract; old clients should break', 'The old contract, and choose the response with an API version in the path or a header', 'A new port for every version'],
      answer: 1,
      explain: 'When a response must change, keep the old contract. An API version, in the path or a header, chooses which response the caller gets.',
    },
  ],
  'spring/restclient-and-http-service-clients': [
    {
      prompt: 'How do you build a RestClient in Spring Boot?',
      choices: ['Call new RestClient() and pass a URL each time', 'Inject the RestClient.Builder Spring Boot provides, set a base URL, and call build()', 'Open a raw socket'],
      answer: 1,
      explain: 'Inject the RestClient.Builder Spring Boot provides, set a base URL, and call build().',
    },
    {
      prompt: 'For later calls, where should the base URL live when you use @GetExchange?',
      choices: ['On every method of the interface', 'Off the interface; set it on a named group with spring.http.serviceclient.<group>.base-url', 'In a system property only'],
      answer: 1,
      explain: 'Leave the address off the interface. Register the interface with @ImportHttpServices in a named group, and set that group\'s base URL with the property.',
    },
    {
      prompt: 'What does the client throw when the other app answers 404?',
      choices: ['A plain NullPointerException', 'HttpClientErrorException.NotFound', 'A checked SQLException'],
      answer: 1,
      explain: 'When the other app answers 404, the client throws HttpClientErrorException.NotFound. Catch it if you want to pass that 404 along.',
    },
  ],
  'spring/spring-boot-4-from-zero': [
    {
      prompt: 'What does @SpringBootApplication turn on?',
      choices: ['Only the embedded server', 'Auto-configuration, component scanning and configuration', 'A database and a security filter'],
      answer: 1,
      explain: '@SpringBootApplication turns on auto-configuration, component scanning and configuration.',
    },
    {
      prompt: 'Where should your @RestController class live so component scanning finds it?',
      choices: ['In any package on the classpath', 'In the main class\'s package or a package below it', 'Only in a package named "controller"'],
      answer: 1,
      explain: 'Keep your classes in the main class\'s package or below, or component scanning will not find them.',
    },
    {
      prompt: 'How do you run the app after ./mvnw package?',
      choices: ['With java -jar on the executable jar it built', 'By deploying a WAR to an external Tomcat first', 'Only from the IDE'],
      answer: 0,
      explain: './mvnw package builds one executable jar that runs with java -jar.',
    },
  ],
  'spring/starters-and-the-bom': [
    {
      prompt: 'What is a Spring Boot starter, really?',
      choices: ['A library full of your application code', 'A list of dependencies that decides which libraries arrive, not code of its own', 'A tool that writes your controllers'],
      answer: 1,
      explain: 'A starter is a list of dependencies, not code; it decides which libraries arrive.',
    },
    {
      prompt: 'Who decides the versions of those libraries?',
      choices: ['You must type a version on every dependency', 'The BOM, through dependency management rules', 'Maven Central picks them at download time'],
      answer: 1,
      explain: 'The BOM decides the versions. Dependency management is a set of rules, not downloads.',
    },
    {
      prompt: 'If you need to override one managed version, what should you do?',
      choices: ['Hand-write versions on every managed dependency', 'Override it through its property, and only for a while', 'Copy the library source into your project'],
      answer: 1,
      explain: 'Override one version through its property, and only for a while. Never hand-write versions on managed dependencies.',
    },
  ],
  'system-design/sd01-sync-vs-async': [
    {
      prompt: 'What is the difference between a synchronous call and an asynchronous message?',
      choices: ['There is no difference', 'A synchronous call waits for an answer; an asynchronous message is sent and the sender moves on', 'Asynchronous messages are always faster and simpler'],
      answer: 1,
      explain: 'A synchronous call waits for an answer; an asynchronous message is sent and the sender moves on.',
    },
    {
      prompt: 'When should you use a call rather than an event?',
      choices: ['Whenever work can finish a little later', 'When the caller needs the result to give its own answer', 'When you want to hide failures'],
      answer: 1,
      explain: 'Use a call when the caller needs the result to give its own answer. Use an event when the work only needs to know that something happened and can finish a little later.',
    },
    {
      prompt: 'What should an event state?',
      choices: ['A command telling a specific service what to do next', 'A past fact', 'A future hope'],
      answer: 1,
      explain: 'An event states a past fact. If you need a specific service to act, send a command. Events also add delay, harder tracing, a broker, and duplicates.',
    },
  ],
  'system-design/sd02-rest-vs-grpc-part1': [
    {
      prompt: 'How do REST and gRPC differ at the modelling level?',
      choices: ['They are the same protocol with different names', 'REST models resources over plain HTTP with JSON; gRPC models function calls with protobuf over HTTP/2', 'gRPC only works in browsers'],
      answer: 1,
      explain: 'REST models resources over plain HTTP with JSON; gRPC models function calls with protobuf over HTTP/2.',
    },
    {
      prompt: 'When is gRPC the better fit?',
      choices: ['For public APIs aimed at browsers', 'For fast, frequent calls between services you own', 'For a simple service with few callers and no contract needs'],
      answer: 1,
      explain: 'For fast, frequent calls between services you own, gRPC gives a strict contract, smaller messages, streaming and deadlines. REST is still better for browsers, public APIs and simple services with few callers.',
    },
    {
      prompt: 'What should you always set on a gRPC call?',
      choices: ['Nothing; there is a default deadline', 'A deadline; there is none by default', 'A JSON content type'],
      answer: 1,
      explain: 'Always set a deadline on a gRPC call; there is none by default. Version the package, use _UNSPECIFIED = 0, and never reuse field numbers.',
    },
  ],
  'system-design/sd02-rest-vs-grpc-part2': [
    {
      prompt: 'What is the edge in this article?',
      choices: ['The database replica farthest from the writer', 'Where outside traffic enters; outside callers usually speak HTTP/JSON', 'The last gRPC hop inside the mesh'],
      answer: 1,
      explain: 'The edge is where outside traffic enters; outside callers usually speak HTTP/JSON.',
    },
    {
      prompt: 'How can one gRPC service also serve HTTP/JSON?',
      choices: ['By rewriting every client in protobuf', 'With gRPC-JSON transcoding, using HTTP rules in the .proto file, often through a proxy such as Envoy or grpc-gateway', 'By opening a second port that ignores the contract'],
      answer: 1,
      explain: 'gRPC-JSON transcoding lets one gRPC service also serve HTTP/JSON, using HTTP rules in the .proto file. A proxy such as Envoy or grpc-gateway does the translation.',
    },
    {
      prompt: 'Where should an event bridge sit?',
      choices: ['Before the commit, in every service, with an informal shape', 'After the commit, in one owned place, with its event shape treated as a contract', 'Only in the browser'],
      answer: 1,
      explain: 'Put the bridge after the commit, in one owned place, with its event shape treated as a contract. An event bridge turns facts from call-based services into events, and can turn events back into calls.',
    },
  ],
  'system-design/sd03-queues-vs-logs': [
    {
      prompt: 'What is the core difference between a queue and a log?',
      choices: ['A queue keeps records forever; a log deletes each message after one read', 'A queue holds work until one consumer handles and deletes it; a log keeps records, and each reader tracks its own offset', 'They are two names for the same thing'],
      answer: 1,
      explain: 'A queue holds work until one consumer handles and deletes it; a log keeps records, and each reader tracks its own offset.',
    },
    {
      prompt: 'When should you pick a log such as Kafka?',
      choices: ['For jobs that only one team works through', 'For shared facts that many teams read or replay', 'Whenever you want SNS + SQS filters'],
      answer: 1,
      explain: 'Use a log for shared facts that many teams read or replay; use a queue for jobs one team works through. Kafka keeps order inside a partition, chosen by key.',
    },
    {
      prompt: 'Do queues or logs remove duplicates for you?',
      choices: ['Yes, both guarantee exactly-once delivery', 'No; neither removes duplicates for you, so readers must handle the same event arriving twice', 'Only Kafka does, always'],
      answer: 1,
      explain: 'Neither removes duplicates for you; readers must handle the same event arriving twice.',
    },
  ],
  'system-design/sd04-dual-write-problem': [
    {
      prompt: 'What happens if a service commits an order to Postgres and crashes right before publishing OrderAccepted to Kafka?',
      choices: [
        'Postgres automatically rolls the committed order back',
        'The order stays saved in Postgres while Kafka never receives the event, and any in-memory retry is lost',
        'Kafka pulls the missing row directly from Postgres',
      ],
      answer: 1,
      explain:
        'Once Postgres commits, a crash before the Kafka write leaves a saved order with no event. In-memory retries die with the process.',
    },
    {
      prompt: 'Why is publishing to Kafka inside the database transaction (before COMMIT) still unsafe?',
      choices: [
        'If the database commit fails or rolls back after Kafka accepts the event, consumers see a phantom event for an order that does not exist',
        'Kafka rejects any message sent from inside a @Transactional method',
        'It makes the event arrive twice as slowly but guarantees atomicity',
      ],
      answer: 0,
      explain:
        'Kafka cannot roll back a message once published, so a failed DB commit creates a phantom event, and calling the broker inside the transaction also holds DB locks open.',
    },
    {
      prompt: 'What is the core idea behind the transactional outbox fix introduced at the end of SD04?',
      choices: [
        'Use two-phase commit (2PC) between Postgres and Kafka on every request',
        'Write both the order and an event record in one local database transaction, then let a separate relay publish it to the broker',
        'Skip the database and store orders only in Kafka',
      ],
      answer: 1,
      explain:
        'Writing the business row and the event record in one local database transaction makes them atomic; a separate relay then publishes committed events to Kafka (covered in SD05).',
    },
  ],
  'system-design/sd05-transactional-outbox-and-relay': [
    {
      prompt: 'How does the transactional outbox avoid the dual-write gap without using 2PC?',
      choices: [
        'It writes the order and the outgoing event row inside one local database transaction, then lets a separate relay publish the event',
        'It sends the event to Kafka first and deletes it if Postgres rolls back',
        'It keeps a database transaction open until every Kafka consumer finishes processing the event',
      ],
      answer: 0,
      explain:
        'Saving both the business row and the outbox row in one local transaction gives atomicity from the database itself, with no distributed transaction or broker call on the request path.',
    },
    {
      prompt: 'When comparing a polling publisher against transaction log tailing (CDC such as Debezium), what is the main trade-off?',
      choices: [
        'Polling guarantees exactly-once delivery while CDC does not',
        'Polling is simpler and database-agnostic but adds DB query load and poll delay; CDC gives near real-time delivery and commit order at the cost of extra connector infrastructure',
        'CDC only works with Amazon SQS, whereas polling only works with Kafka',
      ],
      answer: 1,
      explain:
        'Polling runs on any SQL database with minimal setup but adds query load and interval latency; log tailing reads WAL/binlog for low latency and commit order but requires operating a CDC pipeline.',
    },
    {
      prompt: 'Why does a transactional outbox plus relay still require idempotent consumers?',
      choices: [
        'Because Postgres can commit the outbox row without committing the order row',
        'Because the relay can crash after publishing an event to the broker and before marking the row sent or saving its log offset, causing a duplicate on restart',
        'Because outbox tables cannot store an event_id column',
      ],
      answer: 1,
      explain:
        'A crash between broker acknowledgement and offset/row update causes the relay to republish the same event on restart, making delivery at-least-once rather than exactly-once.',
    },
  ],
  'system-design/sd06-delivery-guarantees-ordering-partitions': [
    {
      prompt: 'Why is "effectively once" across Kafka and a downstream service like Portfolio Ledger built on at-least-once delivery plus an idempotent consumer?',
      choices: [
        'Because Kafka cannot replicate messages to more than one broker',
        'Because Kafka transactions only span Kafka-to-Kafka reads and writes and cannot roll back an external database write or API call',
        'Because at-least-once delivery automatically removes all duplicate messages on the broker',
      ],
      answer: 1,
      explain:
        'Broker-level exactly-once semantics only coordinate internal broker state; once a consumer mutates an external database or calls an API, idempotent consumer handling is required to absorb redeliveries.',
    },
    {
      prompt: 'What is the main trade-off between keying orders.events by orderId versus accountId?',
      choices: [
        'orderId spreads load evenly and keeps each order lifecycle in order, whereas accountId also orders across an account\'s multiple orders but risks hot keys on high-volume accounts',
        'accountId guarantees global ordering across all accounts, whereas orderId disables ordering',
        'orderId only works in Amazon SQS FIFO, whereas accountId only works in Kafka',
      ],
      answer: 0,
      explain:
        'High-cardinality orderId keys avoid partition skew while preserving per-order order; coarser accountId keys can saturate one partition when a single institutional account drives a large share of traffic.',
    },
    {
      prompt: 'Which implementation mistake breaks per-key ordering even when every event carries the right partition key?',
      choices: [
        'Setting acks=all and enable.idempotence=true on the Kafka producer',
        'Assigning one consumer per partition in a consumer group',
        'Dispatching records polled from one partition to an unordered multi-threaded worker pool, or forwarding a failed event to a retry topic while advancing past later events for the same key',
      ],
      answer: 2,
      explain:
        'Unordered worker pools and non-blocking retry topics let later events for the same key finish ahead of earlier ones, violating per-key sequence.',
    },
  ],
  'system-design/sd07-idempotency-end-to-end': [
    {
      prompt: 'A client retries POST /orders using the same Idempotency-Key but changes quantity from 100 to 200. What should the server do?',
      choices: [
        'Process it as a new order because the payload is different',
        'Reject the request (e.g., HTTP 422 Unprocessable Content) because the payload fingerprint does not match the original key',
        'Silently return the stored response from the first 100-share order',
      ],
      answer: 1,
      explain:
        'Reusing an idempotency key with a changed payload is a client bug. Comparing a stored request fingerprint lets the server reject the mismatch with 422 instead of silently hiding it or creating a second order.',
    },
    {
      prompt: 'Why is checking a separate Redis SETNX key before updating Postgres not enough to make an event consumer idempotent?',
      choices: [
        'Because Redis cannot store UUID strings as keys',
        'Because a crash between the Redis write and the Postgres commit can either skip an unprocessed event or apply the update twice',
        'Because Kafka automatically deduplicates messages before Redis is called',
      ],
      answer: 1,
      explain:
        'Using Redis outside the database transaction reintroduces a dual-write gap. Writing processed_events inside the same local database transaction as the business update ensures both commit or roll back together.',
    },
    {
      prompt: 'Which of these consumer operations is naturally idempotent without needing a processed_events table?',
      choices: [
        'UPDATE cash_accounts SET balance = balance - 100 WHERE account_id = ?',
        'UPDATE orders SET status = \'CANCELLED\' WHERE order_id = ?',
        'INSERT INTO audit_log (event_type, created_at) VALUES (\'ORDER_ACCEPTED\', NOW())',
      ],
      answer: 1,
      explain:
        'Setting a field to a fixed target state (status = CANCELLED) produces the same result whether run once or ten times, unlike subtracting from a balance or appending unkeyed rows.',
    },
  ],
  'system-design/sd08-retries-dlq-and-replay': [
    {
      prompt: 'Booking receives an OrderAccepted event with an invalid ISIN (XX0000000000) that fails validation. What should the consumer do?',
      choices: [
        'Retry it with exponential backoff for up to 24 hours in case validation starts passing',
        'Route it straight to the dead-letter queue with diagnostic metadata, because it is a non-retryable poison pill',
        'Drop the event silently and commit the offset so the partition keeps moving',
      ],
      answer: 1,
      explain:
        'A payload that violates schema or domain rules will fail on every retry. Routing poison pills directly to an alerted DLQ with error and trace metadata avoids wasting retries while preserving the event for triage.',
    },
    {
      prompt: 'What is the main trade-off of moving failed Kafka events to non-blocking retry topics instead of retrying in place?',
      choices: [
        'Other partitions stop receiving messages until the retry topic drains',
        'Events for the same partition key can be processed out of order while an earlier event waits in a retry topic',
        'Kafka disables consumer group commits whenever a retry topic is used',
      ],
      answer: 1,
      explain:
        'Non-blocking retry topics avoid head-of-line blocking on the main partition, but a newer event (such as OrderCancelled) can arrive and run before an older OrderAccepted returns from the retry topic.',
    },
    {
      prompt: 'Which combination makes replaying messages from a dead-letter queue safe for live traffic and data integrity?',
      choices: [
        'Replaying all parked events at maximum speed and disabling idempotency checks during recovery',
        'Idempotent consumers, a throttled redrive rate, and filtering out stale or superseded events before replay',
        'Deleting the original trace metadata and replaying straight into a new database without the broker',
      ],
      answer: 1,
      explain:
        'Safe replay relies on idempotent consumers (so partial prior work is never doubled), rate limiting (so redrive does not overwhelm live traffic), and skipping events whose state has already been superseded.',
    },
  ],
  'system-design/sd09-event-schemas-and-schema-registry': [
    {
      prompt: 'Why is BACKWARD the default compatibility mode in a Schema Registry for log-based event streams?',
      choices: [
        'It allows producers to deploy before consumers without ever adding default values',
        'It guarantees that newly deployed consumers can still read and replay older events already stored in the log',
        'It automatically rewrites historical records on disk whenever a producer registers a new schema',
      ],
      answer: 1,
      explain:
        'Event logs retain historical records. With BACKWARD compatibility, you upgrade consumers first and producers second, so new consumers can always rewind and read older events safely.',
    },
    {
      prompt: 'Order Intake adds an optional executionVenue field to the OrderAccepted Avro schema under BACKWARD compatibility. Which change is safe?',
      choices: [
        'Add { "name": "executionVenue", "type": ["null", "string"], "default": null }',
        'Add { "name": "executionVenue", "type": "string" } with no default value',
        'Rename the existing orderId field to executionVenue in place',
      ],
      answer: 0,
      explain:
        'Under BACKWARD compatibility, any newly added field must include a default value so Avro can fill it in when reading older events. For a union, pairing ["null", "string"] with "default": null is the standard safe pattern.',
    },
    {
      prompt: 'What gap do async contract tests in CI close that Schema Registry compatibility checks alone miss?',
      choices: [
        'They replace binary Avro serialization with raw JSON on the wire',
        'They catch semantic breaks—such as changing units or string casing—before merge without needing a shared staging environment',
        'They let producers bypass compatibility rules and force breaking edits into production',
      ],
      answer: 1,
      explain:
        'A Schema Registry enforces structural compatibility, not business semantics. Consumer-driven contract tests verify field usage and example values in pull requests across independent teams.',
    },
  ],
  'system-design/sd10-sagas-and-long-running-workflows': [
    {
      prompt: 'In the Securities Order Intake saga, Exchange Routing rejects an order after Cash/Margin Reservation already committed a cash hold. How does the saga undo the hold?',
      choices: [
        'It rolls back the committed database transaction inside Cash/Margin Reservation using two-phase commit',
        'It runs a compensating transaction (releaseFunds) that writes a new local commit freeing the cash while keeping the audit trail',
        'It deletes the original hold row directly from the Cash/Margin Reservation database table',
      ],
      answer: 1,
      explain:
        'Once a local transaction commits, there is no cross-service database rollback. A compensating transaction is a new forward commit that semantically reverses the business effect and preserves the audit trail.',
    },
    {
      prompt: 'When should a platform team prefer orchestration over choreography for a saga?',
      choices: [
        'When the workflow spans more than two or three steps, needs explicit per-step timeouts, and crosses multiple teams',
        'Whenever two services share the same database and want a single ACID transaction',
        'Only when services cannot emit events through a transactional outbox',
      ],
      answer: 0,
      explain:
        'Choreography works well for short 2–3 step flows, but longer multi-team workflows benefit from an orchestrator (or durable workflow engine) that centralizes state visibility, timeouts, retries, and reverse compensation.',
    },
    {
      prompt: 'Why do sagas need semantic locks like PENDING and RESERVED states?',
      choices: [
        'To replace database primary keys across microservices',
        'To prevent concurrent requests from misreading or overwriting half-finished work because sagas lack automatic ACID isolation',
        'To make compensating transactions unnecessary when a pivot step fails',
      ],
      answer: 1,
      explain:
        'Because each local transaction commits immediately, sagas have no automatic isolation. Semantic locks mark in-flight records so other requests avoid dirty reads or lost updates until the saga settles.',
    },
  ],
  'system-design/sd11-cdc-bulk-migration-and-backfill': [
    {
      prompt: 'Why should a platform team prefer a transactional outbox over raw table CDC for services they own and actively develop?',
      choices: [
        'Log-based CDC cannot capture DELETE statements from PostgreSQL or MySQL',
        'Raw table CDC exposes internal column names and table layouts, coupling downstream consumers to schema changes',
        'Kafka Connect cannot run alongside a relational database in production',
      ],
      answer: 1,
      explain:
        'Log-based CDC captures inserts, updates, and deletes reliably, but raw table events leak internal persistence models. For services you own, deliberate domain events via a transactional outbox protect encapsulation; reserve raw table CDC for legacy or acquired databases you cannot easily modify.',
    },
    {
      prompt: 'How do incremental (watermarked) snapshots improve large table backfills compared to a classic blocking initial snapshot?',
      choices: [
        'They copy the table in resumable primary-key chunks while live log streaming continues, using watermarks to drop stale snapshot rows overwritten by newer live events',
        'They disable the database transaction log until the entire historical table is copied',
        'They eliminate the need for idempotent upserts on the sink side',
      ],
      answer: 0,
      explain:
        'Incremental snapshots divide historical data into primary-key chunks interleaved with live WAL/binlog streaming. Open and close watermarks reconcile live updates against the active chunk, avoiding long locks and allowing pause/resume, while sinks still use idempotent upserts.',
    },
    {
      prompt: 'In the acquired brokerage scenario, where is CDC eventual consistency acceptable versus where is strong consistency required?',
      choices: [
        'Eventual consistency fits pre-trade risk checks and cash holds; strong consistency is only for analytics warehouses',
        'Both search indexes and cash holds should rely on asynchronous CDC mirrors to reduce database load',
        'Eventual consistency fits search indexes, reporting, and analytics; pre-trade risk checks and cash holds require strong consistency on the owning database',
      ],
      answer: 2,
      explain:
        'CDC always carries replication lag (milliseconds normally, seconds or minutes during spikes or backfills). That stale-read window is fine for search, reporting, and analytics, but unsafe for pre-trade risk checks, cash holds, and live order-book state.',
    },
  ],
  'system-design/sd12-concurrency-control-across-services': [
    {
      prompt: 'Two services read order ord-4821 with ETag "7". The first updates it successfully. What happens when the second sends PATCH with If-Match: "7"?',
      choices: [
        'The server queues the second request until the first finishes, then overwrites the order',
        'The server rejects the stale write with 412 Precondition Failed so the caller can reload and decide whether to retry',
        'HTTP automatically merges both JSON payloads without telling either caller',
      ],
      answer: 1,
      explain:
        'If-Match enforces optimistic concurrency: when the stored version no longer matches "7", the owning service returns 412 Precondition Failed to prevent a lost update.',
    },
    {
      prompt: 'Why is a TTL-based distributed lock alone unsafe when correctness requires only one writer at a time?',
      choices: [
        'A worker can hit a GC pause or network stall longer than the TTL, wake up after another worker takes the lock, and overwrite the newer work',
        'TTL leases cannot be stored in Redis or etcd',
        'Locks with a TTL never expire if a worker crashes',
      ],
      answer: 0,
      explain:
        'Expiring a lease frees the lock for another worker, but it cannot freeze a paused process that still believes it holds the lock when it wakes up.',
    },
    {
      prompt: 'What makes a fencing token stop a stale lock holder from corrupting shared state?',
      choices: [
        'The lock server kills the old worker process over SSH before granting the next lease',
        'The client refreshes its own local clock before every write',
        'Each lease receives a strictly increasing token, and the target service or store rejects any write carrying a token lower than the highest one it has seen',
      ],
      answer: 2,
      explain:
        'Because the target resource itself checks the monotonic fencing token, any delayed write from an earlier lock holder is rejected even after a long pause.',
    },
  ],
  'system-design/sd13-resilience-patterns': [
    {
      prompt: 'Three services in a synchronous call chain each retry three times with no retry budget when Risk slows down. What happens first?',
      choices: [
        'Retries cancel each other out so total load on Risk stays flat',
        'Load multiplies up to 27x at Risk, turning a partial slowdown into a retry storm',
        'HTTP automatically converts synchronous retries into a dead-letter queue',
      ],
      answer: 1,
      explain:
        'Unbounded retries across multiple layers amplify traffic exponentially. Retry only idempotent calls at one layer with backoff, jitter, and a strict retry budget.',
    },
    {
      prompt: 'In Order Intake, slow calls to Risk fill the shared worker pool and freeze healthy Quote lookups too. Which pattern isolates those two paths?',
      choices: [
        'A bulkhead that assigns separate concurrency pools or semaphores to Risk and Quote',
        'Increasing the default request timeout from 5 seconds to 60 seconds',
        'Removing connect timeouts so sockets stay open longer',
      ],
      answer: 0,
      explain:
        'A bulkhead partitions concurrency per dependency so a slowdown in Risk saturates only Risk slots while Quote lookups keep serving traffic.',
    },
    {
      prompt: 'How does load shedding differ from per-tenant rate limiting?',
      choices: [
        'Rate limiting always returns 503 while load shedding returns 200',
        'Rate limiting enforces fair per-client quotas (429), whereas load shedding protects server health under global overload by dropping low-priority work first (503)',
        'Load shedding only applies to asynchronous Kafka consumers',
      ],
      answer: 1,
      explain:
        'Even when every tenant stays within its rate limit, combined traffic can saturate CPU or queues; load shedding drops lower-priority requests first so critical work survives.',
    },
  ],

  'terms/agent-vs-agentic-vs-chatbot': [
    {
      prompt: 'How does a chatbot behave?',
      choices: ['It picks its own tools and acts in a loop', 'It talks: text in, text out, then it waits for you', 'It always follows a written workflow of tools'],
      answer: 1,
      explain: 'A chatbot talks: text in, text out, then it waits for you.',
    },
    {
      prompt: 'What does an agent do that a workflow does not?',
      choices: ['It only fills in blanks in steps a developer wrote', 'It picks its own steps and acts, in a think, act, observe loop', 'It never uses tools'],
      answer: 1,
      explain: 'A workflow follows steps a developer wrote; an agent picks its own steps and acts, in a think, act, observe loop.',
    },
    {
      prompt: 'What is agentic AI, in this article\'s terms?',
      choices: ['A brand name for one chatbot', 'The umbrella for systems that act; you should still ask how much it decides on its own', 'Any model with a large parameter count'],
      answer: 1,
      explain: 'Agentic AI is the umbrella for systems that act; ask how much it decides on its own.',
    },
  ],
  'terms/ai-vs-ml-vs-dl-vs-genai': [
    {
      prompt: 'Which statement about AI is right?',
      choices: ['Every AI system learns from data', 'AI is the broad field; some AI systems reason from written knowledge and learn nothing', 'AI is a smaller circle inside deep learning'],
      answer: 1,
      explain: 'AI is the broad field; some AI systems reason from written knowledge and learn nothing.',
    },
    {
      prompt: 'What is deep learning, relative to machine learning?',
      choices: ['A completely separate field', 'Machine learning with a neural network of many layers', 'Any program that generates text'],
      answer: 1,
      explain: 'Deep learning is machine learning with a neural network of many layers. Machine learning is AI that improves at a task from data.',
    },
    {
      prompt: 'What does generative AI name?',
      choices: ['A smaller circle inside deep learning', 'The job of producing new content; it is not a smaller circle inside deep learning', 'Only systems that never use layers'],
      answer: 1,
      explain: 'Generative AI names the job, producing new content; it is not a smaller circle inside deep learning.',
    },
  ],
  'terms/fine-tuning-vs-rag-vs-prompting': [
    {
      prompt: 'What should you usually try first?',
      choices: ['Fine-tuning the model', 'Changing the prompt: what you tell the model', 'Building a new model from scratch'],
      answer: 1,
      explain: 'A prompt changes what you tell the model; start there.',
    },
    {
      prompt: 'When is RAG the right lever?',
      choices: ['When you want to change the model\'s tone forever', 'When you need facts, especially facts that change', 'When you have no documents at all'],
      answer: 1,
      explain: 'RAG changes what the model reads; use it for facts, especially facts that change. Fine-tuning is for habits such as tone and format.',
    },
    {
      prompt: 'Why is training a changing fact into the model a bad idea?',
      choices: ['It is always cheaper than lookup', 'A fact trained into a model goes stale and can even beat a fresh page in the prompt', 'Fine-tuning cannot change a model at all'],
      answer: 1,
      explain: 'A fact trained into a model goes stale and can even beat a fresh page in the prompt. Train the habits, look up the facts.',
    },
  ],
  'terms/grounding-and-citations': [
    {
      prompt: 'Does having the right page make an answer grounded?',
      choices: ['Yes, that is enough', 'No; having the right page does not make an answer grounded by itself', 'Yes, if the page is long'],
      answer: 1,
      explain: 'Having the right page does not make an answer grounded. A rule in the prompt helps, but you cannot take it on trust.',
    },
    {
      prompt: 'What do citations need to show?',
      choices: ['Only that a source list exists at the end', 'Which line each sentence came from', 'The model\'s training cutoff date'],
      answer: 1,
      explain: 'Citations show which line each sentence came from; the app can add them in code. A check should block sentences with no line behind them.',
    },
    {
      prompt: 'What should you do before you trust a citation?',
      choices: ['Assume the link is correct', 'Keep sources owned and dated, and open citations before you trust them', 'Ask the model if it is sure'],
      answer: 1,
      explain: 'A grounded answer is only as good as its page: keep sources owned and dated, and open citations before you trust them.',
    },
  ],
  'terms/how-ai-learns-from-data': [
    {
      prompt: 'What is the difference that defines the three classic ways of learning?',
      choices: ['The brand of the chip', 'What comes with the data: marked answers, no answers, or a score for each try', 'Whether the model can speak'],
      answer: 1,
      explain: 'Supervised learning uses examples with the right answers marked; unsupervised finds groups with no answers; reinforcement learning learns from a score for each try.',
    },
    {
      prompt: 'What does unsupervised learning not do for you?',
      choices: ['Find groups in the examples', 'Name those groups; a person still chooses how many groups, and the program names none of them', 'Run without labelled answers'],
      answer: 1,
      explain: 'Unsupervised learning finds groups in examples with no answers; a person still chooses how many groups, and the program names none of them.',
    },
    {
      prompt: 'Do real systems pick only one of the three?',
      choices: ['Yes, a system must use exactly one', 'No; real systems often mix all three', 'Only reinforcement learning is used in production'],
      answer: 1,
      explain: 'Real systems, from music apps to chatbots, often mix all three.',
    },
  ],
  'terms/mixture-of-experts': [
    {
      prompt: 'In a normal dense model, which parameters does each token use?',
      choices: ['Almost all of them', 'Only one expert, chosen at random', 'None of the parameters'],
      answer: 0,
      explain: 'In a normal model, every token uses almost all of the parameters.',
    },
    {
      prompt: 'What does the router in an MoE model do?',
      choices: ['Deletes unused experts from memory', 'Picks a few experts for each token, so only those experts do the math', 'Trains a smaller model from scratch'],
      answer: 1,
      explain: 'An MoE model splits many parameters into experts, and a router picks a few experts for each token. Only the picked experts do the math.',
    },
    {
      prompt: 'Does mixture of experts mean a smaller model in memory?',
      choices: ['Yes; unused experts are unloaded', 'No; any expert can be needed next, so all of them stay in memory. It means less math per token, not a smaller model', 'Yes, the total parameter count shrinks automatically'],
      answer: 1,
      explain: 'Any expert can be needed next, so all of them stay in memory: the total sets the memory. Mixture of experts means less math for every token, not a smaller model.',
    },
  ],
  'terms/what-is-a-context-window': [
    {
      prompt: 'What is a context window?',
      choices: ['The model\'s long-term memory of every chat you have ever had', 'All the text a model can look at while it writes one answer, measured in tokens', 'The size of your screen'],
      answer: 1,
      explain: 'The context window is the model\'s working memory for one answer, measured in tokens.',
    },
    {
      prompt: 'What happens when the window is full?',
      choices: ['The model remembers everything forever', 'The app resends the chat each turn, and old parts are dropped or summarised', 'The app refuses to answer ever again'],
      answer: 1,
      explain: 'The app resends the chat every turn; when the window is full, old parts are dropped or summarised.',
    },
    {
      prompt: 'What is a practical habit when the window is tight?',
      choices: ['Paste the whole archive and hope', 'Start a new chat for a new task, restate key facts near your question, and paste only the part you need', 'Raise temperature to 2'],
      answer: 1,
      explain: 'Start a new chat for a new task, restate key facts near your question, and paste only the part of a document you need. Bigger windows help, but the middle of a long input is read less reliably.',
    },
  ],
  'terms/what-is-a-system-prompt': [
    {
      prompt: 'What is a system prompt?',
      choices: ['The question you type', 'The briefing the app gives the AI before your first message', 'A secret key stored in the model'],
      answer: 1,
      explain: 'Your prompt is the question you type; the system prompt is the briefing the app gave the AI before you arrived.',
    },
    {
      prompt: 'Is a system prompt a hard switch that always wins?',
      choices: ['Yes, it cannot be overridden', 'No; it is a strong request, and it can lose a clash with the user\'s message', 'Yes, but only on small models'],
      answer: 1,
      explain: 'It shapes tone, length, role and format, but it is a strong request, not a switch. It can lose a clash with the user\'s message, especially on small models.',
    },
    {
      prompt: 'Should you put secrets and access rules in the system prompt?',
      choices: ['Yes, that is the safe place for them', 'No; keep secrets and access rules out of it and enforce them in code', 'Yes, if you mark them as confidential in the text'],
      answer: 1,
      explain: 'It is not a safe: keep secrets and access rules out of it and enforce them in code.',
    },
  ],
  'terms/what-is-a-token': [
    {
      prompt: 'What is a token?',
      choices: ['Always exactly one English word', 'A chunk of text, often a piece of a word, that a model treats as one unit', 'A password the API checks'],
      answer: 1,
      explain: 'A token is a chunk of text, often a piece of a word; in English, about three quarters of a word.',
    },
    {
      prompt: 'How do models bill you?',
      choices: ['Per word, in every language', 'In tokens; input and output are billed separately, and output usually costs more', 'A flat fee per question, with no count'],
      answer: 1,
      explain: 'Models read, write and bill in tokens. Input and output are billed separately, and output usually costs more.',
    },
    {
      prompt: 'Is the token count of the same text always the same?',
      choices: ['Yes, every tokenizer agrees', 'No; it differs by language and by tokenizer', 'It differs only for punctuation'],
      answer: 1,
      explain: 'The same text gives a different count in different languages and with different tokenizers. Run a sample through the provider\'s token counter before you budget.',
    },
  ],
  'terms/what-is-ai-governance': [
    {
      prompt: 'What is AI governance?',
      choices: ['A single law that bans all AI', 'The rules, roles and routines that decide which AI a company uses, for what, and who answers for it', 'A vendor\'s brand name'],
      answer: 1,
      explain: 'AI governance is the rules, roles and routines that decide which AI a company uses, for what, and who answers for it.',
    },
    {
      prompt: 'Why start with an inventory?',
      choices: ['It is required only by marketing', 'You cannot manage a tool you do not know exists', 'Inventories replace the need for owners'],
      answer: 1,
      explain: 'Start with an inventory: you cannot manage a tool you do not know exists. Give every tool an accountable owner.',
    },
    {
      prompt: 'How should the checks relate to risk?',
      choices: ['Every tool gets the same heavy process', 'Match the checks to the risk; the EU AI Act sorts AI the same way', 'Only banned tools need any checks'],
      answer: 1,
      explain: 'Match the checks to the risk; the EU AI Act sorts AI the same way. Governance makes a clear yes possible, with limits and a way to switch a tool off.',
    },
  ],
  'terms/what-is-ai-slop': [
    {
      prompt: 'What is AI slop?',
      choices: ['Any text a person wrote with help from AI', 'Low-quality AI content made in bulk, unchecked and unasked for', 'A kind of neural network'],
      answer: 1,
      explain: 'AI slop is low-quality AI content made in bulk, unchecked and unasked for. AI use alone does not make content slop; a human standing behind it is the difference.',
    },
    {
      prompt: 'Who pays the cost of slop?',
      choices: ['Only the author, because it is expensive to make', 'The receiver: it is cheap to make and expensive to read', 'Nobody; slop is free for everyone'],
      answer: 1,
      explain: 'It is cheap to make and expensive to read: the work moves to the receiver.',
    },
    {
      prompt: 'What should you do before sending AI-assisted work?',
      choices: ['Send it as soon as it looks polished', 'Read it all, check every name, number and source, and trim it', 'Raise the temperature and generate more of it'],
      answer: 1,
      explain: 'Before sending AI-assisted work: read it all, check every name, number and source, and trim it.',
    },
  ],
  'terms/what-is-an-ai-copilot': [
    {
      prompt: 'What does Copilot with a capital C refer to?',
      choices: ['One single product that does everything', 'A brand that covers many different products', 'Any AI that takes several steps on its own'],
      answer: 1,
      explain: 'Copilot with a capital C is a brand that covers many different products. Microsoft 365 Copilot is for office work; GitHub Copilot is a separate coding tool with its own licence.',
    },
    {
      prompt: 'As an idea, what does a copilot mean?',
      choices: ['The AI takes several steps on its own without asking', 'The AI suggests and a human decides each step', 'The AI replaces the human entirely'],
      answer: 1,
      explain: 'As an idea, a copilot means the AI suggests and a human decides each step. When the AI takes several steps on its own, it has become an agent, even if the name stays.',
    },
    {
      prompt: 'What should you ask at work when someone says "we have a copilot"?',
      choices: ['Only whether the logo is official', 'Whether they mean a product or the idea, which product, who approves each action, what it can see, and who checks the output', 'Only the price'],
      answer: 1,
      explain: 'At work, ask: product or idea, which product, who approves each action, what can it see, and who checks the output.',
    },
  ],
  'terms/what-is-an-ai-hallucination': [
    {
      prompt: 'What is an AI hallucination?',
      choices: ['A hardware fault in the GPU', 'A confident answer that is false', 'Any answer that is longer than one sentence'],
      answer: 1,
      explain: 'A hallucination is a confident answer that is false. The model predicts likely words; a guess can sound as sure as a fact.',
    },
    {
      prompt: 'Is asking "are you sure?" a reliable check?',
      choices: ['Yes, the model will always correct itself', 'No, it is not a reliable check', 'Yes, but only at temperature 0'],
      answer: 1,
      explain: 'Asking "are you sure?" is not a reliable check. Check names, numbers, quotes and sources yourself.',
    },
    {
      prompt: 'Can grounding and "I don\'t know" end hallucinations?',
      choices: ['Yes, they make them impossible', 'They make hallucinations rarer, not impossible', 'They make hallucinations more common'],
      answer: 1,
      explain: 'Sources, permission to say "I don\'t know" and a quote per claim make hallucinations rarer, not impossible.',
    },
  ],
  'terms/what-is-an-llm': [
    {
      prompt: 'What is an LLM, at heart?',
      choices: ['A search engine that looks up every answer', 'A giant next-token predictor that learned how language usually goes', 'A database of true facts'],
      answer: 1,
      explain: 'An LLM is a giant next-token predictor that learned how language usually goes from huge amounts of text.',
    },
    {
      prompt: 'How does it write an answer?',
      choices: ['It plans the whole paragraph, then types it', 'It writes one token at a time, always picking a likely next token', 'It copies a document word for word'],
      answer: 1,
      explain: 'It writes an answer one token at a time, always picking a likely next token.',
    },
    {
      prompt: 'Why must you still check facts, numbers and recent events?',
      choices: ['The model looks everything up on the live web by default', 'It predicts what sounds likely, not what is true, and does not look anything up on its own', 'It is only trained on numbers, not text'],
      answer: 1,
      explain: 'It predicts what sounds likely, not what is true, and does not look anything up on its own.',
    },
  ],
  'terms/what-is-mcp': [
    {
      prompt: 'What is MCP?',
      choices: ['A new language model from one vendor', 'An open standard plug between AI apps and outside tools and data, not a model', 'A replacement for every API'],
      answer: 1,
      explain: 'MCP is an open standard plug between AI apps and outside tools and data, not a model. It does not replace APIs; it gives them one common description.',
    },
    {
      prompt: 'In MCP, what are hosts, servers and clients?',
      choices: ['Hosts are models, servers are GPUs, clients are users', 'Hosts are the apps, servers offer tools, resources and prompts, and clients connect the two', 'All three words mean the same process'],
      answer: 1,
      explain: 'Hosts are the apps, servers offer tools, resources and prompts, and clients connect the two.',
    },
    {
      prompt: 'Does MCP make a connection safe on its own?',
      choices: ['Yes; any MCP server is safe to connect', 'No; connect only servers you trust, and check what each one may do', 'Yes, if the server has a logo'],
      answer: 1,
      explain: 'It does not make anything safe on its own: connect only servers you trust, and check what each one may do.',
    },
  ],
  'terms/what-is-rag': [
    {
      prompt: 'What does RAG do, and what does it not change?',
      choices: ['It retrains the model on your documents', 'It looks documents up first, then answers from what was found; the model itself does not change', 'It raises temperature so the model guesses more'],
      answer: 1,
      explain: 'RAG means look it up first, then answer from what was found; the model itself does not change.',
    },
    {
      prompt: 'How do you update what a RAG system knows?',
      choices: ['Retrain the model from scratch', 'Update the documents; no retraining is needed', 'Change the system prompt only'],
      answer: 1,
      explain: 'To update what it knows, update the documents; no retraining needed. Documents are cut into chunks and searched by meaning with embeddings.',
    },
    {
      prompt: 'Does RAG end hallucinations?',
      choices: ['Yes, completely', 'It makes them rarer, not impossible; when it is wrong, check the search step and the documents first', 'No, it makes them more common'],
      answer: 1,
      explain: 'It makes hallucinations rarer, not impossible: when it is wrong, check the search step and the documents first.',
    },
  ],
  'terms/what-is-temperature': [
    {
      prompt: 'What does temperature decide?',
      choices: ['How hard the model tries', 'How often a language model takes a less likely word', 'How many tokens it may write'],
      answer: 1,
      explain: 'Every next word is a weighted dice roll; temperature decides how weighted it is. It is not a creativity or effort dial.',
    },
    {
      prompt: 'What happens at temperature 0?',
      choices: ['The model refuses to answer', 'The model takes the top choice, so the favourite almost always wins', 'The model picks entirely at random'],
      answer: 1,
      explain: 'Low temperature is predictable: the favourite almost always wins. At 0, the model takes the top choice.',
    },
    {
      prompt: 'What should you do past about 1.5?',
      choices: ['Expect cleaner factual answers', 'Expect answers to start slipping into nonsense; keep it low for facts and code', 'Turn it up further for legal advice'],
      answer: 1,
      explain: 'High temperature is varied, and past about 1.5 answers start to slip into nonsense. Keep it low for facts and code.',
    },
  ],
  'terms/what-parameters-mean': [
    {
      prompt: 'What does the B in 8B or 70B count?',
      choices: ['Billions of documents in the training set', 'Billions of parameters, each one a number set during training', 'Billions of tokens in one answer'],
      answer: 1,
      explain: 'A parameter is one number in a model that is set during training; the B counts them in billions.',
    },
    {
      prompt: 'What does a bigger B mainly set, at about two bytes per knob?',
      choices: ['How true the answers are', 'The memory you need, and more math per token', 'The length of the context window only'],
      answer: 1,
      explain: 'At about two bytes per knob, the B sets the memory you need, and more knobs mean more math per token.',
    },
    {
      prompt: 'Does a bigger B promise a better model?',
      choices: ['Yes, always', 'No; enough training data matters too', 'Only if the B is a multiple of 8'],
      answer: 1,
      explain: 'A bigger B does not promise a better model; enough training data matters too.',
    },
  ],
  'terms/ai-assistants-agents-and-bots-map': [
    {
      prompt: 'How do an assistant, an agent and a bot differ?',
      choices: ['They are three names for the same thing', 'An assistant answers, an agent acts, and a bot is the chat-app face of either', 'A bot is always smarter than an agent'],
      answer: 1,
      explain: 'They sit on one scale: an assistant answers, an agent takes actions, and a bot is just how either one shows up in a chat app.',
    },
    {
      prompt: 'Which two questions place any AI helper on the map?',
      choices: ['Who made it, and what colour is its logo?', 'How many languages it speaks, and how fast it types', 'Does it answer or act, and whose computer does it run on?'],
      answer: 2,
      explain: 'Ask whether it only answers, acts when asked or acts on its own schedule, and whether it runs on the company\'s cloud, your computer, your server or your code editor.',
    },
    {
      prompt: 'Why are OpenRouter and Copilot not on the agent map as agents?',
      choices: ['OpenRouter is plumbing that connects you to models, and Copilot is a brand name for several products', 'Both are banned in Europe', 'Both only work offline'],
      answer: 0,
      explain: 'OpenRouter routes your requests to many models, and Copilot is a name used for several different products. Neither is one agent.',
    },
  ],
  'terms/what-is-an-ai-agent-made-of': [
    {
      prompt: 'What turns a language model into an agent?',
      choices: ['A bigger model', 'A loop (harness) that calls the model, runs tools and repeats until the task is done', 'A longer system prompt'],
      answer: 1,
      explain: 'The model only produces text. The loop around it reads that text, runs the tools it asks for, feeds the results back and repeats.',
    },
    {
      prompt: 'What is a file such as AGENTS.md or SKILL.md?',
      choices: ['Plain-text instructions the loop reads', 'The agent itself', 'A secret key for the model'],
      answer: 0,
      explain: 'These files are instructions in plain text. The loop reads them to know how to behave; changing them changes behaviour, but they are not the program.',
    },
    {
      prompt: 'How is a subagent different from a multi-agent setup?',
      choices: ['They are the same', 'A multi-agent setup is just one agent with more memory', 'A subagent is a helper for one side task; a multi-agent setup is a team of agents with a lead'],
      answer: 2,
      explain: 'A subagent does one side job and hands back a summary. A multi-agent setup has several named agents with their own jobs, coordinated by a lead.',
    },
  ],
  'terms/hosted-ai-agents': [
    {
      prompt: 'Why can a hosted agent keep working when your laptop is off?',
      choices: ['It runs on the company\'s cloud computer, not on your device', 'It saves battery by pausing', 'It only works while your laptop is on'],
      answer: 0,
      explain: 'A hosted agent has its own computer in the company\'s cloud, so it keeps going while your devices sleep.',
    },
    {
      prompt: 'What is the main trade-off of a hosted agent?',
      choices: ['You must update the software yourself every week', 'No upkeep for you, but shared usage limits and trusting the company with your data', 'It can never use the web'],
      answer: 1,
      explain: 'You pay a subscription and maintain nothing, but you live within the plan\'s limits and the company handles your data.',
    },
    {
      prompt: 'ChatGPT dots and OpenDot do a similar job. What is the key difference?',
      choices: ['OpenDot only answers questions', 'dots is free software you install', 'dots is a managed cloud service; OpenDot is free software that runs on your own computer'],
      answer: 2,
      explain: 'Same idea, opposite trade-offs: dots is run for you in the cloud, while OpenDot runs on your machine and you look after it.',
    },
  ],
  'terms/what-is-an-api-key': [
    {
      prompt: 'Why does a self-hosted agent usually ask you for an API key?',
      choices: ['It brings the loop but not the model, so it needs your key to use a model on your account', 'To prove you are over 18', 'Because it cannot work without the internet'],
      answer: 0,
      explain: 'The agent is the program around the model. The key lets it call a model provider and charge the usage to your account.',
    },
    {
      prompt: 'Sara pays for a chat subscription. Does that cover API use?',
      choices: ['Yes, every subscription includes unlimited API use', 'Usually not; API use is billed separately, though some higher plans include API credits', 'Only on weekends'],
      answer: 1,
      explain: 'Chat plans and the API are billed separately. Some tools let you sign in with your subscription instead, and some higher plans include credits.',
    },
    {
      prompt: 'A key was pasted into a public chat by mistake. What should Sara do?',
      choices: ['Nothing; keys cannot be misused', 'Change its name', 'Delete it and make a new one (rotate it), and check the spending limits'],
      answer: 2,
      explain: 'Treat a key like a password. If it leaks, revoke it and create a new one; spending limits cap the damage.',
    },
  ],
  'terms/which-ai-model-should-i-use': [
    {
      prompt: 'What is the best way to judge which model is good for you?',
      choices: ['Pick whatever tops a public ranking', 'Test a few models on your own real tasks, using rankings only as a shortlist', 'Always pick the newest model'],
      answer: 1,
      explain: 'Rankings measure general tests. Your own tasks show which model actually works for you.',
    },
    {
      prompt: 'Which is a sensible starting rule?',
      choices: ['Start with a mid-priced model, move up for hard work and down for simple, high-volume work', 'Always use the most expensive model', 'Always use the cheapest model'],
      answer: 0,
      explain: 'A mid-priced model handles most jobs. Spend more only where quality matters, and use small models where volume matters.',
    },
    {
      prompt: 'Why might someone run an open-weights model on their own computer?',
      choices: ['It is always smarter than closed models', 'It needs no computer at all', 'For privacy and no per-token cost, at the price of using their own hardware'],
      answer: 2,
      explain: 'Tools like Ollama run open-weights models locally, so your text stays at home and there is no token bill, but your hardware limits speed and size.',
    },
  ],
  'terms/self-hosted-ai-agents': [
    {
      prompt: 'Why might Sara move her self-hosted agent from her PC to a small server?',
      choices: ['Servers are always free', 'Her PC sleeps or turns off, while a small server runs all day', 'A PC cannot run software'],
      answer: 1,
      explain: 'An agent on your PC stops when the PC sleeps. A small rented server keeps it running around the clock.',
    },
    {
      prompt: 'The software is free. What are the real costs?',
      choices: ['The model, the server and your time', 'Nothing at all', 'Only a one-time licence fee'],
      answer: 0,
      explain: 'You pay for model use, maybe a server, and the time you spend on setup and upkeep.',
    },
    {
      prompt: 'With a self-hosted agent, who handles updates, keys and approvals?',
      choices: ['The company that made the chat app', 'Nobody; it handles itself', 'You do'],
      answer: 2,
      explain: 'Control comes with responsibility: you update the software, guard the keys, set up a sandbox and decide what needs approval.',
    },
  ],
  'terms/what-is-openrouter': [
    {
      prompt: 'What problem does OpenRouter solve?',
      choices: ['It writes your prompts for you', 'It gives you one account, one key and one balance for hundreds of models', 'It makes every model free'],
      answer: 1,
      explain: 'Instead of separate accounts and keys for each provider, you use one key and one balance to reach many models.',
    },
    {
      prompt: 'What is a fallback?',
      choices: ['A backup: if one provider fails, the request is retried with another provider or model', 'A cheaper copy of a model', 'A way to delete old chats'],
      answer: 0,
      explain: 'Fallbacks keep requests working when a provider errors or slows down.',
    },
    {
      prompt: 'What should you keep in mind about privacy?',
      choices: ['OpenRouter never sees your prompts', 'Privacy only matters for images', 'Your prompts pass through OpenRouter, so check its settings and the provider\'s policy too'],
      answer: 2,
      explain: 'A router sits in the middle. Use its privacy settings and check what each provider does with your data.',
    },
  ],
  'terms/openrouter-vs-litellm-vs-vercel-ai-gateway': [
    {
      prompt: 'What is the main difference between LiteLLM and OpenRouter?',
      choices: ['LiteLLM only works with one model', 'LiteLLM is software you run yourself with your own provider keys; OpenRouter is a hosted service with one key and one balance', 'LiteLLM is a chat app for phones'],
      answer: 1,
      explain: 'Both give one address for many models. OpenRouter runs the gateway and sells model access; with LiteLLM you run the gateway and bring a key from each provider.',
    },
    {
      prompt: 'Which Vercel product is the gateway in this comparison?',
      choices: ['The AI SDK', 'Vercel AI Gateway', 'Vercel website hosting'],
      answer: 1,
      explain: 'Vercel AI Gateway is the hosted gateway. The AI SDK is a TypeScript library for writing AI code; it can call the gateway but is not a router itself.',
    },
    {
      prompt: 'Sara wants to keep her keys on her laptop and put a local Ollama model and one paid model behind one address. Which option fits?',
      choices: ['LiteLLM', 'OpenRouter', 'A direct key from one company'],
      answer: 0,
      explain: 'LiteLLM runs on your own machine, uses your own keys and can include local models. The trade-off is that she has to install and maintain it.',
    },
  ],
  'terms/coding-agents-app-builders-and-workflow-agents': [
    {
      prompt: 'How does a coding agent usually hand back its work?',
      choices: ['It changes the live website straight away', 'As a pull request that a person reviews before merging', 'It emails a zip file'],
      answer: 1,
      explain: 'The agent works on a copy and proposes a pull request. A person reviews it and decides whether to merge.',
    },
    {
      prompt: 'Sara wants a booking page but does not code. Which kind of tool fits best?',
      choices: ['An app builder that turns a description into a hosted app', 'A workflow tool', 'A coding agent in a terminal'],
      answer: 0,
      explain: 'App builders let non-coders describe an app and get a working, hosted one. She should still review anything important.',
    },
    {
      prompt: 'When is a workflow tool with only a little AI a better choice than a full agent?',
      choices: ['Never', 'When the job needs creative writing', 'When it is the same steps every time, with judgement needed only at one point'],
      answer: 2,
      explain: 'Plain automation is cheaper and more predictable for repeated steps. Add an AI step only where judgement is needed.',
    },
  ],
  'terms/how-to-choose-an-ai-agent': [
    {
      prompt: 'Sara mostly asks questions and drafts text. What does she need?',
      choices: ['A chat assistant is enough', 'A self-hosted agent on a server', 'A coding agent'],
      answer: 0,
      explain: 'The first question is answers or actions. If you only want answers, a chat assistant does the job.',
    },
    {
      prompt: 'Which choice fits someone who wants zero maintenance?',
      choices: ['A self-hosted agent', 'A hosted agent, ideally from a company whose plan they already pay for', 'Building their own agent from scratch'],
      answer: 1,
      explain: 'Hosted agents need no upkeep. Self-hosting gives control but costs time.',
    },
    {
      prompt: 'Which of these is a common trap?',
      choices: ['Reading prices on the official page', 'Giving an agent only the access it needs', 'Paying twice for overlapping tools, or forgetting a server that keeps billing'],
      answer: 2,
      explain: 'Watch for overlapping subscriptions, too much access, forgotten servers, usage limits and regions. Most people need one assistant and at most one agent.',
    },
  ],
  'terms/copilot-explained-microsoft-vs-github': [
    {
      prompt: 'What does the name Copilot refer to?',
      choices: ['One tool that does everything', 'A brand covering several different products', 'Only a coding tool'],
      answer: 1,
      explain: 'Copilot is a brand. Microsoft Copilot, Copilot in Microsoft 365 and GitHub Copilot are different products.',
    },
    {
      prompt: 'Sara wants help inside Word and Outlook with her own documents. Which Copilot fits?',
      choices: ['GitHub Copilot', 'Any of them; they are identical', 'Copilot in Microsoft 365'],
      answer: 2,
      explain: 'Copilot in Microsoft 365 works inside Word, Excel, Outlook and Teams. GitHub Copilot is for code.',
    },
    {
      prompt: 'Is Copilot an assistant or an agent?',
      choices: ['Partly both: most features suggest and wait, but some, like GitHub Copilot\'s coding agent, work through many steps on their own', 'Always a fully independent agent', 'Neither; it is a search engine'],
      answer: 0,
      explain: 'The name stays the same while products move along the scale from assistant to agent.',
    },
  ],
  'terms/r01-ai-news-oct-24-30': [
    {
      prompt: 'What is GPT-6.1 Terra built to do?',
      choices: ['Only write long essays', 'Look at a screen and click, type and scroll like a person would (computer use)', 'Train other models overnight'],
      answer: 1,
      explain: 'Terra is a fast model for computer use: it looks at a screen and clicks, types and scrolls. OpenAI still reported wrong answers on about one prompt in six at low effort.',
    },
    {
      prompt: 'How can Mistral Large 4 have about a trillion parameters but only around 49 billion work on each token?',
      choices: ['It deletes the rest of the weights at boot', 'It is a mixture of experts: a router picks a few experts per token, plus one shared expert that always runs', 'The extra parameters are only used for images'],
      answer: 1,
      explain: 'Inside are 128 expert networks. A router picks 4 of them per token, and 1 shared expert always runs. That is a mixture of experts.',
    },
    {
      prompt: 'What does the proposed robots.txt group User-Agent: __usage_ai-training do?',
      choices: ['It encrypts the site so crawlers cannot read it', 'It is a shared preference signal for whether a site may be used as AI training data, not a technical lock', 'It blocks all search-engine crawlers, including Google Search'],
      answer: 1,
      explain: 'The IETF draft adds one shared signal for training-data consent. Disallow and Allow work as usual, a wildcard User-Agent group must not be read as this signal, and it remains a preference rather than a lock.',
    },
  ],
  'terms/r02-ai-news-oct-31-nov-6': [
    {
      prompt: 'What does authorized scope mean for GPT-6 Cyber?',
      choices: ['The model may act on any system it can reach', 'The model may act, but only inside the job and systems the researcher named', 'The model may only answer questions, never act'],
      answer: 1,
      explain: 'OpenAI trained the model to stay in scope: the list of systems the researcher named. That is authorized scope.',
    },
    {
      prompt: 'What is provable inference, as FlashProve uses the term?',
      choices: ['A watermark stamped into the prose of a reply', 'A check that this answer came from a committed set of weights, without showing those weights', 'A promise that the answer is factually true'],
      answer: 1,
      explain: 'FlashProve builds a small proof that a reply came from a committed set of weights. It does not by itself prove the answer is true.',
    },
    {
      prompt: 'What is a coding agent in the dsh-superagent write-up?',
      choices: ['A chatbot that only explains code and never changes it', 'An AI that changes code and hands the work back for a person to review', 'A compiler plugin that rewrites bytecode'],
      answer: 1,
      explain: 'dsh-superagent is described as a coding agent: it does the job when asked, and may open a pull request for a person to review before it is merged.',
    },
  ],
  'spring/w44-this-week-in-java-and-spring': [
    {
      prompt: 'Why does updating Chrome not, by itself, fix a Java app that may still trust the compromised eMudhra certificates?',
      choices: ['Java shares Chrome\'s certificate list automatically', 'A Java runtime has its own trust store (cacerts), and by default Java does not check whether a certificate was revoked', 'The certificates only affect Android, not the JDK'],
      answer: 1,
      explain: 'Java keeps its own list of trusted roots in cacerts, and revocation checking is off by default. Updating the browser does not update the JDK.',
    },
    {
      prompt: 'What does JEP 544 add to the AOT cache in JDK 28?',
      choices: ['A new garbage collector', 'The native code the JIT produced during the training run, so the next start can begin with compiled code', 'A replacement for the jar format'],
      answer: 1,
      explain: 'The AOT file can now store compiled native code as well as what earlier caches stored. The production machine needs the same CPU features and the same garbage collector, or the JVM compiles as usual.',
    },
    {
      prompt: 'What is the first thing this week\'s recap asks you to do?',
      choices: ['Upgrade Kotlin and Maven immediately', 'Check your Java trust store and update your JDK', 'Turn off HTTPS in production'],
      answer: 1,
      explain: 'The recap leads with the trust-store work: check cacerts and update the JDK. Temurin had already shipped fixed builds for several current LTS and current lines.',
    },
  ],
  'spring/w45-this-week-in-java-and-spring': [
    {
      prompt: 'What changed for Redis in Spring Boot 4.2 RC2?',
      choices: ['Redis support was removed', 'The database setting (or the database segment of the Redis URL) is now applied to master and replica connections; before, the factory silently used database 0', 'Redis is now the only supported session store'],
      answer: 1,
      explain: 'The spring data redis database setting was previously ignored, so the factory always used database 0. RC2 applies it to master and replica connections.',
    },
    {
      prompt: 'What is HTTP QUERY in Spring Framework 7.1?',
      choices: ['A SQL dialect Spring runs for you', 'The new idempotent HTTP method with a body, defined in RFC 10008, which you can map like any other method', 'Another name for GET with query parameters'],
      answer: 1,
      explain: 'QUERY is an idempotent HTTP method with a body. Framework 7.1 lets you map it like the other methods and call it with curl.',
    },
    {
      prompt: 'What happens to RestTemplate in Framework 7.1, and what should you move to?',
      choices: ['It becomes the default client for new apps', 'It is formally deprecated for removal in Framework 8; the migration path is RestClient or the HTTP Interface Client', 'It replaces WebClient'],
      answer: 1,
      explain: 'RestTemplate and related types are deprecated for removal in Framework 8. The write-up points you to RestClient, or the HTTP Interface Client.',
    },
  ],
  'devtools/01-installing-neovim-lazyvim-and-a-jdk': [
    {
      prompt: 'What is LazyVim in this setup?',
      choices: [
        'A Java compiler that replaces the JDK',
        'A ready-made Neovim configuration on lazy.nvim, with defaults, key bindings and optional extras',
        'A Maven plugin that downloads Spring Boot',
      ],
      answer: 1,
      explain:
        'Neovim is the editor and does not know Java by itself. LazyVim configures it and lets you switch on language support one extra at a time.',
    },
    {
      prompt: 'Which extras does the first part enable, and which Neovim version does the later Spring Boot plugin need?',
      choices: [
        'lang.python and dap.core, on Neovim 0.9',
        'lang.java and dap.core, on Neovim 0.12 or newer',
        'lang.sql and lang.yaml, on any Neovim',
      ],
      answer: 1,
      explain:
        'Enable lang.java and dap.core in :LazyExtras. The Spring Boot plugin in part 4 needs Neovim 0.12, so the article installs 0.12 or newer. The Java language server itself runs on Java 21 or newer.',
    },
  ],
  'devtools/02-java-language-support-with-jdtls': [
    {
      prompt: 'What is jdtls?',
      choices: [
        'A Neovim color scheme',
        'The Eclipse JDT Language Server, which answers the editor about Java code',
        'The Maven Wrapper script',
      ],
      answer: 1,
      explain:
        'jdtls is the Java language server, built on the same compiler and project model as Eclipse. nvim-jdtls starts it, and LazyVim’s lang.java extra wires both up, including Lombok.',
    },
    {
      prompt: 'Which key shows hover, and which command re-reads the build after you change a dependency?',
      choices: [
        'K shows hover, and :JdtUpdateConfig re-reads the build',
        'gd shows hover, and :Mason re-reads pom.xml',
        'gr shows hover, and :LazyHealth re-imports Maven',
      ],
      answer: 0,
      explain:
        'K shows the signature. gd goes to the definition and gr lists references. :JdtUpdateConfig makes jdtls read the build again. :JdtWipeDataAndRestart throws away the cached workspace, not your code.',
    },
  ],
  'devtools/03-diagnostics-and-quick-fixes': [
    {
      prompt: 'When does LazyVim refresh diagnostics?',
      choices: [
        'On every keystroke while you are in insert mode',
        'When you leave insert mode, or when you save',
        'Only after a full Maven build',
      ],
      answer: 1,
      explain:
        'LazyVim waits until you leave insert mode so half-typed code does not flash red. Saving with :w runs the same check.',
    },
    {
      prompt: 'What does <leader>ca offer on an error such as a call to findCatalogs?',
      choices: [
        'Only a project-wide list in Trouble',
        'Quick fixes and other code actions, such as changing the call back to findCatalog',
        'A new JDK download',
      ],
      answer: 1,
      explain:
        'LSP calls these code actions; jdtls calls the fixes quick fixes. <leader>co organizes imports. <leader>xx lists problems for the whole project in Trouble.',
    },
  ],
  'devtools/04-spring-boot-language-support': [
    {
      prompt: 'What does the Spring Boot language server understand that jdtls does not?',
      choices: [
        'Ordinary Java syntax',
        'Beans, request mappings, and whether an application property key is real',
        'Dockerfile instructions',
      ],
      answer: 1,
      explain:
        'jdtls understands Java. The Spring Boot language server, from Spring Tools, finds Spring symbols and checks application.properties and application.yml.',
    },
    {
      prompt: 'Why does the plugin load for application*.yml rather than every YAML file?',
      choices: [
        'Neovim cannot open other YAML files',
        'Loading it for every YAML file would also start jdtls for Compose and Kubernetes files',
        'spring-boot.nvim supports properties files only',
      ],
      answer: 1,
      explain:
        'The event line limits YAML to application*.yml so Compose and Kubernetes files stay light. :SpringBoot Beans and :SpringBoot RequestMappings send the @+ and @/ symbol queries.',
    },
  ],
  'devtools/05-refactoring-java': [
    {
      prompt: 'What does a refactoring change?',
      choices: [
        'The structure of the code, without changing what it does',
        'Only the comments',
        'The behaviour of the program, on purpose',
      ],
      answer: 0,
      explain:
        'jdtls can extract, inline, rename, move and change a signature, and it updates every file that uses the changed Java code. Most of these are code actions on <leader>ca.',
    },
    {
      prompt: 'What does rename leave untouched?',
      choices: [
        'Java callers in other files',
        'The file name when you rename a class',
        'Text inside strings, such as a JPQL query',
      ],
      answer: 2,
      explain:
        'Renaming findCatalog updated the repository, the controller and the tests. Renaming a class renames its file. A JPQL query is text inside a string, so jdtls does not rewrite it.',
    },
  ],
  'devtools/06-intellij-features-in-neovim': [
    {
      prompt: 'How does IntelliJ’s Search Everywhere map in LazyVim?',
      choices: [
        'One picker that mixes files, symbols and text',
        'Separate pickers: <leader><space> for files, <leader>sS for symbols and <leader>/ for text',
        'Only the command :JdtUpdateConfig',
      ],
      answer: 1,
      explain:
        'Recent files are <leader>fr. File structure is <leader>ss or <leader>cs. Go to declaration is gd, go to implementation is gI, and find usages is gr.',
    },
    {
      prompt: 'Which gaps does this part state plainly?',
      choices: [
        'Go to declaration and find usages have no equivalent',
        'Dialogs and previews, Spring diagrams, and a built-in profiler UI',
        'The JDK cannot be installed',
      ],
      answer: 1,
      explain:
        'Navigation, refactoring, debugging and tests have equivalents. Refactorings apply at once with generated names. There is no bean graph, and flame graphs stay outside Neovim.',
    },
  ],
  'devtools/07-debugging-spring-boot': [
    {
      prompt: 'What does <leader>dB do?',
      choices: [
        'Ends the debug session and stops the app',
        'Sets a conditional breakpoint: a Java expression checked each time the line runs',
        'Opens a Maven tool window',
      ],
      answer: 1,
      explain:
        'The article uses pageable.getPageNumber() == 1 so only the second page stops. <leader>db is a plain breakpoint that stops on every request. <leader>dc launches or continues.',
    },
    {
      prompt: 'Why does the attach configuration in this repository need projectName?',
      choices: [
        'JDWP requires a password in the JSON file',
        'The same class name exists in several modules, so the built-in remote attach entry is not unique',
        'nvim-dap cannot attach to a JVM',
      ],
      answer: 1,
      explain:
        'The built-in “Debug (Attach) - Remote” entry failed because the main class is not unique in the workspace. A launch.json entry with projectName module-09-catalog connected.',
    },
  ],
  'devtools/08-running-java-tests': [
    {
      prompt: 'Which keys run JUnit tests from the Java extra?',
      choices: [
        '<leader>tt runs the class, <leader>tr the nearest method, and <leader>tT picks a test',
        '<leader>dc is the only test key',
        '<leader>oo runs a single test method',
      ],
      answer: 0,
      explain:
        'The extra uses jdtls, the java-test extension and nvim-dap, and it adds these keys only when dap.core and java-test are installed. A notification gives the count, and <leader>dr shows each test in the debug console.',
    },
    {
      prompt: 'Where does a failing test show its cause?',
      choices: [
        'In a green-and-red test tree, as in IntelliJ IDEA',
        'In the debug console, with a cross, the exception and its causes',
        'Only in the browser',
      ],
      answer: 1,
      explain:
        'A failed run uses a cross instead of a check. The console lists the exception and the Caused by chain. LazyVim’s Java extra does not use neotest, and this series did not test that plugin.',
    },
  ],
  'devtools/09-run-configurations-and-maven-tasks': [
    {
      prompt: 'Where does nvim-dap read a saved run configuration?',
      choices: [
        '.vscode/launch.json',
        'pom.xml only',
        'lazyvim.json',
      ],
      answer: 0,
      explain:
        'The Java debug adapter fields include mainClass, projectName, args and vmArgs. <leader>dc lists the saved entry next to the main classes jdtls found on its own. <leader>da asks for one-off program arguments.',
    },
    {
      prompt: 'What runs a saved Maven goal inside Neovim?',
      choices: [
        'jdtls, in a Maven tool window of lifecycle phases',
        'overseer.nvim, from a task in .vscode/tasks.json',
        'The Spring Boot language server',
      ],
      answer: 1,
      explain:
        'Enable the editor.overseer extra. <leader>oo runs a task and <leader>ow shows its status and output. After you edit pom.xml, run :JdtUpdateConfig. There is no Maven tool window.',
    },
  ],
  'devtools/10-java-flight-recorder': [
    {
      prompt: 'Which JDK tools does this part use for a recording?',
      choices: [
        'jcmd controls a running recording, and jfr reads a .jfr file',
        'hadolint records CPU samples, and yamlls draws the flame graph',
        'Only JDK Mission Control, from inside Neovim',
      ],
      answer: 0,
      explain:
        'jcmd sends JFR.start, JFR.check, JFR.dump and JFR.stop. jfr summary and jfr view print text. The text views need JDK 21 or newer. Flame graphs need JDK Mission Control or another viewer.',
    },
    {
      prompt: 'How does the article read a garbage-collection view inside Neovim?',
      choices: [
        ':read !jfr view gc on the recording file, into a buffer',
        'A built-in flame-graph panel',
        'The Spring Boot language server’s hover',
      ],
      answer: 0,
      explain:
        'Neovim has no JFR plugin. A text view such as gc or hot-methods can be read straight into a buffer. jfr view with no view name lists the views.',
    },
  ],
  'devtools/11-database-tool-dadbod': [
    {
      prompt: 'How can vim-dadbod reach the H2 database this series uses?',
      choices: [
        'With a built-in H2 adapter',
        'Only through H2’s PostgreSQL server mode, because dadbod has no H2 adapter',
        'By reading the in-memory database inside the application JVM',
      ],
      answer: 1,
      explain:
        ':DB jdbc:h2:... fails with “no adapter for h2”. The tested path is an H2 server that speaks PostgreSQL, with MODE=PostgreSQL and DATABASE_TO_LOWER=TRUE. An in-memory database inside the app stays unreachable.',
    },
    {
      prompt: 'What does the lang.sql extra install?',
      choices: [
        'vim-dadbod, vim-dadbod-ui and vim-dadbod-completion',
        'Only the psql binary',
        'The Spring Boot language server',
      ],
      answer: 0,
      explain:
        'dadbod runs the query through the database’s own client, such as psql. The UI adds the sidebar, opened with <leader>D, and completion offers table names from the live database.',
    },
  ],
  'devtools/12-docker-and-kubernetes-files': [
    {
      prompt: 'What checks a Dockerfile in this setup?',
      choices: [
        'kubectl',
        'dockerls and hadolint, from the lang.docker extra',
        'jdtls',
      ],
      answer: 1,
      explain:
        'hadolint reported a COPY without WORKDIR and the deprecated MAINTAINER instruction. lang.yaml adds yamlls, which checks compose.yaml by file name and Kubernetes YAML once you map a glob to the kubernetes schema.',
    },
    {
      prompt: 'What does this setup not do?',
      choices: [
        'Show a type error when a Deployment replica count is a string',
        'Build images, start containers, read logs or talk to a cluster',
        'Validate compose.yaml against the Compose schema',
      ],
      answer: 1,
      explain:
        'The article tested editing and schema checks only. The test machine had neither the Docker CLI nor kubectl. A terminal split can run those commands, but that was not part of the tested setup.',
    },
  ],
  'devtools/13-clipboard': [
    {
      prompt: 'What does LazyVim set so yank and paste use the system clipboard on your own machine?',
      choices: [
        'clipboard=unnamedplus, which uses the + register',
        'It disables yank',
        'It always sends OSC 52, even when a local clipboard tool exists',
      ],
      answer: 0,
      explain:
        'The + register is the system clipboard and * is the X11 primary selection. On Linux, Neovim still needs a tool such as wl-clipboard or xclip. :checkhealth provider shows which one it found.',
    },
    {
      prompt: 'What does LazyVim do when it detects an SSH session?',
      choices: [
        'It keeps unnamedplus and writes to the server’s clipboard',
        'It leaves the clipboard option empty',
        'It refuses to start Neovim',
      ],
      answer: 1,
      explain:
        'Detection uses the SSH_CONNECTION variable. y and p then stay inside Neovim, and "+y can reach your local clipboard through OSC 52 when the terminal supports it. The article could not test that path on this machine.',
    },
  ],
  'devtools/14-neovim-inside-tmux': [
    {
      prompt: 'Which tmux settings does the article set so Neovim’s health check passes?',
      choices: [
        'A mouse-only config, a status bar, a long history and a custom prefix',
        'escape-time 10, focus-events on, default-terminal tmux-256color, and an RGB terminal feature',
        'A plugin that moves between Neovim splits and tmux panes with the same keys',
      ],
      answer: 1,
      explain:
        'Those four lines are what :checkhealth vim.health looks at. mouse on and set-clipboard on are extra, for resizing and for clipboard forwarding. The article did not test shared-key plugins or session managers.',
    },
    {
      prompt: 'When does the article say tmux is worth using?',
      choices: [
        'It is required before jdtls will start',
        'When you edit over SSH, or when you want the editor, the app and a shell to survive a disconnect',
        'Only to copy text on a laptop that is not using SSH',
      ],
      answer: 1,
      explain:
        'Neovim does not need tmux, and the rest of the series works with or without it. Skip it if one local terminal window is enough. Ctrl-b d detaches, and tmux attach brings the session back.',
    },
  ],
  'devtools/15-ready-made-config': [
    {
      prompt: 'How is nvim-spring-ide related to LazyVim?',
      choices: [
        'It is a fork that copies LazyVim’s source into the repository',
        'It loads LazyVim as a plugin and contains only the extras and plugins this series tested',
        'It replaces the Neovim binary',
      ],
      answer: 1,
      explain:
        'lua/config/lazy.lua imports lazyvim.plugins and then the files in lua/plugins. :Lazy update updates LazyVim. lazy-lock.json pins the versions that were tested, and :Lazy restore returns to that lock file.',
    },
    {
      prompt: 'How can you try the configuration without replacing your own?',
      choices: [
        'Clone it to ~/.config/nvim-spring-ide and start Neovim with NVIM_APPNAME=nvim-spring-ide',
        'Delete ~/.config/nvim with no backup',
        'Set the article draft flag',
      ],
      answer: 0,
      explain:
        'Plugins, Mason tools and caches then live in separate folders, such as ~/.local/share/nvim-spring-ide. Copy extras/vscode into a project’s .vscode directory for the launch and task files.',
    },
  ],
  'devtools/16-ide-trainer': [
    {
      prompt: 'What does :IdeTrainer do with your files?',
      choices: [
        'It commits every practice edit',
        'It times rounds until you reach the goal, and the IDE rounds never write a file',
        'It installs LazyVim',
      ],
      answer: 1,
      explain:
        'Vim rounds use a scratch buffer that holds the controller’s text. IDE rounds change real buffers, but the game refuses to start while you have unsaved work, never writes, and reloads each buffer from disk afterwards.',
    },
    {
      prompt: 'What did the headless test run cover?',
      choices: [
        'A reading of the source, with no rounds played',
        'All 14 Vim rounds, 13 short IDE rounds and 4 long rounds',
        'Only the menu, with the rounds left untested',
      ],
      answer: 1,
      explain:
        'The Vim rounds were played with real keys and the IDE rounds through the same calls their keys make. The menu, corner window, hint and results screen were also checked inside tmux. Four bugs found by those tests were fixed before the article was written.',
    },
  ],
  'devtools/17-flame-graphs-from-jfr': [
    {
      prompt: 'What does the width of a box in a flame graph show?',
      choices: [
        'How long the method took in a single call',
        'The share of the samples whose stacks included that method',
        'How many lines the method has',
      ],
      answer: 1,
      explain:
        'A flame graph is built from sampled stacks. Each box is a method, the boxes above it are the methods it called, and a wider box was in more of the samples.',
    },
    {
      prompt: 'Which converter flags did the article leave out for a recording made by the JDK itself, and why?',
      choices: [
        '-I and -o, because they are slow',
        '--cpu and --cpu-time, because they produced an empty graph',
        '--alloc, because it needs a desktop session',
      ],
      answer: 1,
      explain:
        'With jfr-converter 4.6, --cpu and --cpu-time gave an empty graph on a recording made by the JDK; the run without a mode flag gave real stacks. We did not find out why.',
    },
    {
      prompt: 'Why is the filter written as -I \'.*springuniverse.*\'?',
      choices: [
        'The dots are needed to open the HTML page',
        'The converter only accepts package names',
        'The expression has to match the whole frame name, so a bare word matches nothing',
      ],
      answer: 2,
      explain:
        '-I keeps stacks that contain a frame matching the expression. -I springuniverse matched nothing and gave an empty graph; with .* on both sides it kept 192 samples through the companion code.',
    },
  ],
  'devtools/18-observing-a-running-app': [
    {
      prompt: 'Which Actuator endpoint answered over HTTP when no management properties were set?',
      choices: [
        'health',
        'loggers',
        'env',
      ],
      answer: 0,
      explain:
        'Only health is exposed on the web by default. info, metrics, env, loggers, beans and mappings answered 404 until management.endpoints.web.exposure.include listed them.',
    },
    {
      prompt: 'How does the article change a log level while the app runs?',
      choices: [
        'It edits application.properties and runs :checktime',
        'It POSTs {"configuredLevel":"DEBUG"} to /actuator/loggers/<logger name>',
        'It restarts the app with --debug',
      ],
      answer: 1,
      explain:
        'The loggers endpoint answers 204 and the new level applies at once. Posting {"configuredLevel":null} resets the logger.',
    },
    {
      prompt: 'Does spring-boot.nvim show live data from the running app?',
      choices: [
        'Yes, as hovers over beans',
        'Only together with kulala.nvim',
        'No; the plugin has no equivalent of the server\u2019s live information, so use the endpoints',
      ],
      answer: 2,
      explain:
        'The plugin\u2019s own source says it has no equivalent for live-information. The VS Code extension has it over JMX. In Neovim, read the Actuator endpoints with curl and jq.',
    },
  ],
  'devtools/19-a-complete-development-loop': [
    {
      prompt: 'Where do the dev and pg profile files live, and how does Spring Boot find them?',
      choices: [
        'Inside module-09-catalog, found automatically',
        'In ~/shop-config/, outside the repository, through spring.config.additional-location',
        'In Mason\u2019s data folder',
      ],
      answer: 1,
      explain:
        'Module 9 has no profile files and was not changed. The start script passes --spring.config.additional-location and --spring.profiles.active.',
    },
    {
      prompt: 'Which settings do the Maven tests use in the article\u2019s loop?',
      choices: [
        'dev,pg',
        'A test profile kept in ~/shop-config',
        'The module\u2019s own H2 defaults, because the profile folder is not passed to them',
      ],
      answer: 2,
      explain:
        './mvnw -B -pl module-09-catalog test ran six tests with no failures. There is no test profile.',
    },
    {
      prompt: 'How was the whole loop tested?',
      choices: [
        'As one continuous recorded Neovim session',
        'Each step was run separately against the same app; it was not recorded as one session',
        'Only the debug step was run',
      ],
      answer: 1,
      explain:
        'The article says so: every step ran on a Linux box, the debug step used the attach test from Part 7, and macOS and Windows were not tested.',
    },
  ],
  'db/13-soft-delete': [
    {
      prompt: 'What does a soft delete do to a product row?',
      choices: [
        'Removes the row and cascades to order items',
        'Sets deleted_at and keeps the row so history and references remain',
        'Moves the row to another database',
      ],
      answer: 1,
      explain: 'Soft delete marks the row. The row and its key stay, so past order lines can still point at it.',
    },
    {
      prompt: 'Why add a partial unique index on sku WHERE deleted_at IS NULL?',
      choices: [
        'So deleted rows can never be read',
        'So a live SKU stays unique while a soft-deleted SKU can be reused',
        'So PostgreSQL skips the primary key',
      ],
      answer: 1,
      explain: 'A table-wide unique rule still sees the hidden row. The partial index covers only live rows.',
    },
    {
      prompt: 'Is setting deleted_at the same as erasing personal data?',
      choices: [
        'Yes, hidden rows are gone from backups',
        'No, the row remains until a retention job hard-deletes it',
        'Yes, if the query filter is in a view',
      ],
      answer: 1,
      explain: 'Soft delete hides the row. Erasure needs a real delete after retention rules allow it.',
    },
  ],
  'db/14-multi-tenant-data': [
    {
      prompt: 'Why is SELECT ... FROM orders WHERE order_id = 42 unsafe in a shared tenant table?',
      choices: [
        'order_id is never unique',
        'The id can belong to another tenant, so the lookup must also include tenant_id',
        'PostgreSQL ignores primary keys on shared tables',
      ],
      answer: 1,
      explain: 'Ids are unique, but uniqueness does not prove the caller owns the row.',
    },
    {
      prompt: 'Where should the application take tenant_id from?',
      choices: [
        'From a field in the request body',
        'From the signed-in session or token',
        'From the order id prefix',
      ],
      answer: 1,
      explain: 'A client-supplied tenant field can be changed. The session is the authority.',
    },
    {
      prompt: 'Tenant 7 asks for an order that belongs to tenant 9. What should the API return?',
      choices: [
        '403, so the caller knows the order exists',
        '200 with an empty body',
        '404, so the response does not confirm the other tenant\'s row',
      ],
      answer: 2,
      explain: '404 covers both a missing order and an order this tenant does not own.',
    },
  ],
  'db/15-postgresql-row-level-security': [
    {
      prompt: 'What does a row-level security policy add?',
      choices: [
        'A second database',
        'A condition PostgreSQL applies so a role sees only allowed rows',
        'An automatic tenant_id column',
      ],
      answer: 1,
      explain: 'RLS filters rows. The application still has to set which tenant the transaction is for.',
    },
    {
      prompt: 'Why use SET LOCAL for app.tenant_id?',
      choices: [
        'It lasts for the whole pooled connection',
        'It lasts only for the current transaction, so the next request cannot inherit it',
        'It disables row-level security',
      ],
      answer: 1,
      explain: 'Pooled connections are reused. A session setting can leak to the next borrower.',
    },
    {
      prompt: 'The web app connects as the role that owns the orders table. What happens to RLS by default?',
      choices: [
        'The owner bypasses the policy',
        'The owner is always forced through the policy',
        'PostgreSQL refuses the connection',
      ],
      answer: 0,
      explain: 'Table owners bypass RLS unless FORCE ROW LEVEL SECURITY is set. The app should use a non-owner role.',
    },
  ],
  'db/16-tenant-backfill': [
    {
      prompt: 'What is the safe first schema step when adding tenant_id to a live orders table?',
      choices: [
        'Add tenant_id as NOT NULL immediately',
        'Add tenant_id as a nullable column, then backfill',
        'Drop the table and recreate it',
      ],
      answer: 1,
      explain: 'A nullable column lets old and new writers overlap while rows are filled.',
    },
    {
      prompt: 'Why backfill in small batches?',
      choices: [
        'PostgreSQL cannot update more than 1000 rows',
        'One huge update can hold locks and keep a long transaction open',
        'Flyway rejects updates without LIMIT',
      ],
      answer: 1,
      explain: 'Small committed batches keep locks short so normal traffic can continue.',
    },
    {
      prompt: 'When is it safe to set tenant_id NOT NULL?',
      choices: [
        'Before the backfill starts',
        'After a count shows no NULL rows remain and writers already send tenant_id',
        'Only after sharding the table',
      ],
      answer: 1,
      explain: 'The constraint should match data that is already complete.',
    },
  ],
  'db/17-outbox-table-mechanics': [
    {
      prompt: 'When is the outbox row inserted?',
      choices: [
        'After the broker acknowledges the event',
        'In the same transaction as the business change',
        'By the consumer, after it processes the event',
      ],
      answer: 1,
      explain: 'The order and the outbox row commit or roll back together.',
    },
    {
      prompt: 'Why index outbox rows WHERE published_at IS NULL?',
      choices: [
        'Published rows are the ones the relay must scan',
        'The relay repeatedly looks for unpublished rows, which become the minority',
        'PostgreSQL requires a partial index on every uuid',
      ],
      answer: 1,
      explain: 'A partial index stays small as published history grows.',
    },
    {
      prompt: 'The broker accepted the event and the relay crashed before setting published_at. What should consumers expect?',
      choices: [
        'The event can be published again, so consumers must tolerate duplicates',
        'PostgreSQL rolls back the broker write',
        'The outbox row is deleted automatically',
      ],
      answer: 0,
      explain: 'Publish and the published_at update are not one atomic action.',
    },
  ],
  'db/18-integration-testing-real-database': [
    {
      prompt: 'Why run the shop database tests on PostgreSQL rather than only on an in-memory substitute?',
      choices: [
        'PostgreSQL tests do not need migrations',
        'Constraints, locking, partial indexes, and error codes differ from a stand-in engine',
        'H2 cannot store text',
      ],
      answer: 1,
      explain: 'The test should exercise the engine production uses.',
    },
    {
      prompt: 'What should a tenant-isolation test assert?',
      choices: [
        'Only that the HTTP call returned 200',
        'That tenant 7 cannot read tenant 9\'s order, including the API 404',
        'That Redis contains the order',
      ],
      answer: 1,
      explain: 'A success status can hide a query that forgot tenant_id.',
    },
    {
      prompt: 'When is a rolled-back test transaction a poor fit?',
      choices: [
        'When the test checks a foreign-key error',
        'When the test depends on another connection seeing a committed row',
        'When the test inserts one customer',
      ],
      answer: 1,
      explain: 'Uncommitted rows are invisible to other connections.',
    },
  ],
  'db/19-logical-replication-cdc': [
    {
      prompt: 'What does logical replication send to a subscriber?',
      choices: [
        'Raw disk pages only',
        'Decoded row changes such as inserts, updates, and deletes',
        'Only a nightly dump',
      ],
      answer: 1,
      explain: 'Logical decoding turns WAL into row changes.',
    },
    {
      prompt: 'Why is an abandoned replication slot dangerous?',
      choices: [
        'It deletes the primary key',
        'The primary retains WAL the slot still needs, and disk can fill',
        'It disables all indexes',
      ],
      answer: 1,
      explain: 'A slot is a bookmark. If nobody consumes it, WAL is kept.',
    },
    {
      prompt: 'A table has no primary key and no other replica identity. What fails?',
      choices: [
        'Inserts cannot be stored',
        'Logical updates and deletes cannot identify the row',
        'SELECT statements stop working',
      ],
      answer: 1,
      explain: 'Replica identity, usually the primary key, identifies the changed row.',
    },
  ],
  'db/20-redis-cache-and-consistency': [
    {
      prompt: 'In cache-aside, when should the application delete the cached key after a price change?',
      choices: [
        'Before the database transaction starts',
        'After the database commit',
        'Only when Redis restarts',
      ],
      answer: 1,
      explain: 'Deleting before commit lets another request refill the cache from the old committed row.',
    },
    {
      prompt: 'What stays the source of truth for an order?',
      choices: [
        'Redis, because it is faster',
        'PostgreSQL',
        'The TTL value',
      ],
      answer: 1,
      explain: 'The cache is a recent copy. The database remains authoritative.',
    },
    {
      prompt: 'Why is a Redis lock not the same as SELECT ... FOR UPDATE?',
      choices: [
        'Redis cannot store keys',
        'A Redis lock is a lease that can expire while the worker is still running',
        'PostgreSQL locks always expire after 10 seconds',
      ],
      answer: 1,
      explain: 'Database locks follow the transaction. A Redis lock is time-bounded coordination.',
    },
  ],
  'db/21-replication-replicas-partitioning-sharding': [
    {
      prompt: 'A customer updates an address and immediately reads it from an asynchronous replica. What can happen?',
      choices: [
        'The replica always has the new address',
        'The read can still see the old address until the replica replays the commit',
        'The primary rolls back the update',
      ],
      answer: 1,
      explain: 'Asynchronous replication can lag. Read-your-writes traffic should use the primary.',
    },
    {
      prompt: 'Why must a partitioned orders table include placed_at in the primary key if it is partitioned by placed_at?',
      choices: [
        'PostgreSQL requires the partition key in primary and unique keys',
        'Timestamps cannot be stored otherwise',
        'Replicas refuse tables without that key',
      ],
      answer: 0,
      explain: 'Unique constraints on a partitioned table must include the partition key.',
    },
    {
      prompt: 'What does sharding add that partitioning does not?',
      choices: [
        'A second copy of every row on one server',
        'A split of rows across database servers by a shard key',
        'Automatic backups',
      ],
      answer: 1,
      explain: 'Partitioning stays on one server. Sharding places rows on different servers.',
    },
  ],
  'db/22-nosql-families': [
    {
      prompt: 'Which store fits a lookup that already knows the key, such as a session id?',
      choices: [
        'A graph store',
        'A key-value store',
        'A wide-column store designed for a different query',
      ],
      answer: 1,
      explain: 'Key-value stores return a value for a known key.',
    },
    {
      prompt: 'When should the shop keep PostgreSQL as the system of record?',
      choices: [
        'Only when there are no foreign keys',
        'When orders, customers, and products share facts that constraints must protect',
        'Only after sharding',
      ],
      answer: 1,
      explain: 'Relational data with shared facts and rules fits PostgreSQL.',
    },
    {
      prompt: 'Why is a wide-column store a poor default for ad hoc reporting?',
      choices: [
        'It cannot store numbers',
        'Tables are designed around known queries, and an unplanned query may be impractical',
        'It always requires Redis',
      ],
      answer: 1,
      explain: 'The access pattern has to be designed in advance.',
    },
  ],
  'k8s/autoscaling-hpa-and-cluster-autoscaler': [
    {
      prompt: 'What does CPU utilization in an HPA compare against?',
      choices: [
        'The CPU limit only',
        'The CPU request',
        'The node\'s total CPU, ignoring requests',
      ],
      answer: 1,
      explain: 'Resource utilization for the HPA is measured against the request.',
    },
    {
      prompt: 'The HPA raises replicas to 12, and the new Pods stay Pending because nodes are full. What should add capacity?',
      choices: [
        'The HPA, by deleting old Pods',
        'The Cluster Autoscaler, because Pods cannot be scheduled',
        'A liveness probe',
      ],
      answer: 1,
      explain: 'The Cluster Autoscaler reacts to unschedulable Pods, not to CPU percentage inside running Pods.',
    },
    {
      prompt: 'Why is memory a weak HPA signal for a JVM service?',
      choices: [
        'Kubernetes cannot measure memory',
        'The heap often stays grown after traffic falls, so utilization does not follow load',
        'Memory requests are ignored by the scheduler',
      ],
      answer: 1,
      explain: 'JVM memory does not drop just because request traffic drops.',
    },
  ],
  'k8s/storage-pv-pvc-and-statefulsets': [
    {
      prompt: 'What does a PersistentVolumeClaim do?',
      choices: [
        'It names a specific disk on one node',
        'It requests storage, which then binds to a PersistentVolume',
        'It restarts the Pod',
      ],
      answer: 1,
      explain: 'The claim is the request. The volume is the storage that binds to it.',
    },
    {
      prompt: 'Why use a StatefulSet for the shop database rather than a Deployment?',
      choices: [
        'StatefulSets cannot mount volumes',
        'Each database Pod needs a stable name and its own claim',
        'Deployments cannot run PostgreSQL images',
      ],
      answer: 1,
      explain: 'A Deployment treats Pods as interchangeable. A database member needs stable identity and storage.',
    },
    {
      prompt: 'What does ReadWriteOnce usually mean?',
      choices: [
        'Every node can write the volume at once',
        'The volume can be mounted read-write by a single node',
        'The volume is read-only',
      ],
      answer: 1,
      explain: 'ReadWriteOnce is the usual mode for one database Pod.',
    },
  ],
  'k8s/jobs-and-cronjobs': [
    {
      prompt: 'Which restartPolicy is valid for a Job Pod?',
      choices: [
        'Always',
        'OnFailure',
        'UnlessStopped',
      ],
      answer: 1,
      explain: 'Jobs use OnFailure or Never. Always is for long-running services.',
    },
    {
      prompt: 'What does concurrencyPolicy: Forbid do on a CronJob?',
      choices: [
        'It deletes failed Jobs immediately',
        'It skips a new run if the previous Job is still running',
        'It runs the Job on every node',
      ],
      answer: 1,
      explain: 'Forbid avoids overlapping runs of a job that updates orders.',
    },
    {
      prompt: 'A Job retries after a failure. What must the expire-unpaid task do?',
      choices: [
        'Assume it runs only once',
        'Be safe to run again, changing only orders that are still unpaid',
        'Disable the backoff limit',
      ],
      answer: 1,
      explain: 'Retries repeat the work. The task must tolerate that.',
    },
  ],
  'security/cross-site-scripting-and-output-encoding': [
    {
      prompt: 'When does XSS happen in TeamNotes?',
      choices: [
        'When a note is stored as the user typed it',
        'When untrusted note text is written into a page as HTML or script',
        'When a teammate signs in',
      ],
      answer: 1,
      explain: 'The bug is treating untrusted text as code in the browser.',
    },
    {
      prompt: 'What should a plain-text note use when it is shown in HTML?',
      choices: [
        'innerHTML, so line breaks look nicer',
        'HTML encoding or textContent, so the browser shows characters',
        'A script block built from the note',
      ],
      answer: 1,
      explain: 'Text APIs and template encoding keep the note as text.',
    },
    {
      prompt: 'Does a Content Security Policy replace output encoding?',
      choices: [
        'Yes, if the policy is report-only',
        'No, CSP is a second layer',
        'Yes, for signed-in users',
      ],
      answer: 1,
      explain: 'Encoding is the primary fix. CSP limits what a remaining bug can do.',
    },
  ],
  'security/csp-security-headers-and-sri': [
    {
      prompt: 'What does script-src \'self\' do?',
      choices: [
        'It allows any inline script',
        'It allows script files from TeamNotes and does not allow inline script',
        'It disables HTTPS',
      ],
      answer: 1,
      explain: 'self allows same-origin script files. Inline script needs a nonce or hash, not a silent default.',
    },
    {
      prompt: 'Why start a new CSP with Content-Security-Policy-Report-Only?',
      choices: [
        'Report-only encrypts the page',
        'The browser reports violations without blocking yet, so the team can fix them',
        'It replaces output encoding',
      ],
      answer: 1,
      explain: 'Report-only is a rehearsal before enforcement.',
    },
    {
      prompt: 'What does Subresource Integrity check?',
      choices: [
        'That the user is signed in',
        'That a loaded script or stylesheet matches the expected hash',
        'That the database query used tenant_id',
      ],
      answer: 1,
      explain: 'If the file contents change, the hash fails and the browser refuses the file.',
    },
  ],
  'terms/neural-network': [
    {
      prompt: 'What does a neural network adjust while it learns?',
      choices: [
        'The training examples themselves',
        'Its weights',
        'The user\'s question',
      ],
      answer: 1,
      explain: 'Training nudges weights. The examples are the input to that process.',
    },
    {
      prompt: 'What is inference?',
      choices: [
        'Changing the weights from a new chat',
        'Running the trained network on a new input without changing the weights',
        'Deleting old layers',
      ],
      answer: 1,
      explain: 'Inference uses the frozen weights to produce an output.',
    },
    {
      prompt: 'Why does a network need an activation step?',
      choices: [
        'To store facts in a table',
        'Without it, stacked layers collapse into one linear formula',
        'To connect to the internet',
      ],
      answer: 1,
      explain: 'The non-linear step is what lets layers learn more complicated patterns.',
    },
  ],
  'terms/training-vs-inference': [
    {
      prompt: 'What changes during training?',
      choices: [
        'Only the chat window',
        'The model\'s weights',
        'The user\'s password',
      ],
      answer: 1,
      explain: 'Training adjusts weights from examples.',
    },
    {
      prompt: 'Does a chat reply, by itself, retrain the model?',
      choices: [
        'Yes, every answer updates the weights',
        'No, answering is inference; the weights stay fixed during that call',
        'Only if the answer is long',
      ],
      answer: 1,
      explain: 'A product might save chats for later training, but the reply itself is inference.',
    },
    {
      prompt: 'You want the model to read a new company policy right now, without retraining. What do you change?',
      choices: [
        'The saved weights',
        'The input around inference, such as the prompt or retrieved documents',
        'The activation function by hand',
      ],
      answer: 1,
      explain: 'Inference-time inputs can change what the model reads. The base weights change only with more training.',
    },
  ],
  'spring/actuator-health-metrics-and-tracing': [
    {
      prompt: 'Which Actuator endpoint is exposed over HTTP by default?',
      choices: [
        'env',
        'health',
        'beans',
      ],
      answer: 1,
      explain: 'Only health is exposed on the web by default.',
    },
    {
      prompt: 'A required database is down. Which probe should stop traffic to the instance?',
      choices: [
        'Liveness, so Kubernetes restarts the process in a loop',
        'Readiness, so the instance stops receiving traffic while it cannot serve',
        'Neither, probes ignore dependencies',
      ],
      answer: 1,
      explain: 'A dependency outage belongs in readiness. Liveness is for a stuck process that a restart can fix.',
    },
    {
      prompt: 'What does Micrometer do?',
      choices: [
        'It replaces Spring Security',
        'It records metrics through a common facade so a registry can export them',
        'It builds the container image',
      ],
      answer: 1,
      explain: 'Micrometer is the metrics facade used by Actuator.',
    },
  ],
  'system-design/sd14-read-models-and-cqrs': [
    {
      prompt: 'What does CQRS separate?',
      choices: [
        'Two copies of the same write',
        'The model that changes data from the model that reads it',
        'REST from gRPC',
      ],
      answer: 1,
      explain: 'The write model protects rules. The read model is shaped for queries.',
    },
    {
      prompt: 'Why should Order Intake avoid writing Postgres and the search index in the same request?',
      choices: [
        'Search indexes cannot store versions',
        'That is a dual write: one side can succeed and the other fail',
        'Kafka refuses search documents',
      ],
      answer: 1,
      explain: 'Feed the read model from the outbox and event stream instead.',
    },
    {
      prompt: 'A projector sees an older order event after a newer one. What stops the document from moving backwards?',
      choices: [
        'Deleting the search index',
        'A version check, such as Elasticsearch external versioning',
        'Turning off the relay',
      ],
      answer: 1,
      explain: 'The write succeeds only when the event version is newer than the stored version.',
    },
  ],
  'system-design/sd15-four-ids-and-distributed-tracing': [
    {
      prompt: 'Which ID answers "whose data is this?"',
      choices: [
        'Request id',
        'Tenant id',
        'Span id',
      ],
      answer: 1,
      explain: 'The tenant id is the data boundary. It comes from the session.',
    },
    {
      prompt: 'Which ID follows one distributed operation across Order Intake and Risk?',
      choices: [
        'Correlation id only',
        'Trace id',
        'Tenant id',
      ],
      answer: 1,
      explain: 'The trace id is carried in trace context. Each service still creates its own request id.',
    },
    {
      prompt: 'Why also keep a correlation id?',
      choices: [
        'It replaces authentication',
        'Async steps such as the outbox relay may be separate traces and still belong to one business flow',
        'It encrypts the trace header',
      ],
      answer: 1,
      explain: 'A business conversation can span more than one trace.',
    },
  ],
};

export function questionsFor(section: string, id: string): CheckQuestion[] | undefined {
  return CHECK_QUESTIONS[`${section}/${id}`];
}

