---
title: 'Sessions, Cookies and Tokens'
description: 'HTTP is stateless, so web apps use sessions, cookies, or tokens to remember who signed in. Learn when to choose server-side sessions vs. JWTs, how to lock down cookies, and why rotation and server-side expiry matter.'
summary: "A session keeps a user signed in across stateless HTTP requests after authentication. Most web apps with their own backend are safest with a server-side session: a random, opaque session ID stored in a hardened cookie that can be revoked immediately. Self-contained tokens such as signed JWTs avoid a per-request lookup across distributed services, but they are not encrypted by default and cannot be revoked early without extra server state. Protect browser session cookies with HttpOnly, Secure, SameSite, and the __Host- prefix instead of localStorage, rotate the session ID on every login or privilege change, and enforce both idle and absolute timeouts on the server."
pubDate: '2026-12-23T14:05:00+01:00'
section: security
topic: sessions
draft: false
---

A **session** is how a web application remembers who you are from one HTTP request to the next after [authentication](/security/authentication-passwords-hashing-mfa-passkeys/). Because HTTP is stateless, each request arrives with no memory of the previous one. Once a user signs in to TeamNotes, the browser needs a small credential it sends back on every request so the server knows which account is asking.

## Server-side sessions vs. self-contained tokens

There are two main ways to represent a logged-in state: a **server-side session** or a **self-contained token** (most commonly a signed JSON Web Token, or JWT).

With a **server-side session**, TeamNotes generates a random, meaningless **session ID** using a cryptographically secure random generator (CSPRNG) with at least 64 bits of entropy (128 bits is a common modern default). The server saves the session record—user ID, creation time, and last activity—in its database or cache, and sends only the opaque ID to the browser. On each request, TeamNotes looks up that ID. Because the server owns the record, ending a session is instant: delete the row, and the ID stops working right away.

With a **self-contained token**, the token itself carries signed claims such as the user ID and expiration time. Any backend service with the verification key can validate the signature without querying a central session store. That helps when many separate services share one identity provider, which is why tokens are common in OAuth 2 and OpenID Connect. Two limits matter, though: a signed JWT is **not encrypted** (anyone who holds it can decode its payload, so never put secrets in it), and it stays valid until it expires unless you add a server-side denylist or keep lifetimes very short.

| Question | Server-side session | Self-contained token (signed JWT) |
|---|---|---|
| Where state lives | On the server (database or cache) | Inside the token payload |
| Per-request check | Session store lookup | Cryptographic signature check |
| Immediate sign-out | Delete the server record | Valid until expiry unless tracked server-side |
| Default fit | Web apps with their own backend | Short-lived calls across separate services |

For a standard web application like TeamNotes, start with a **server-side session**. Reach for self-contained tokens only when separate services genuinely need to verify identity without sharing a session store.

## Lock down session cookies with the right attributes

Once TeamNotes issues a session ID, the browser has to store it somewhere. **Never store session IDs, JWTs, or refresh tokens in `localStorage` or `sessionStorage`.** Any JavaScript running on the page can read Web Storage, so a single script-injection bug exposes every stored credential.

Instead, send the session ID in an HTTP cookie hardened with four attributes and a browser-enforced name prefix:

- **`HttpOnly`** — hides the cookie from `document.cookie`, so client-side JavaScript cannot read it.
- **`Secure`** — tells the browser to send the cookie only over HTTPS, never plain HTTP.
- **`SameSite=Lax` or `SameSite=Strict`** — limits when the browser attaches the cookie to cross-site requests, reducing cross-site request forgery risk. Use `Strict` for high-sensitivity apps, or `Lax` when external links should keep the user signed in.
- **Narrow scope and the `__Host-` prefix** — omit the `Domain` attribute so the cookie stays bound to the exact host, set `Path=/`, and name the cookie with `__Host-`. Modern browsers reject a `__Host-` cookie unless it uses `Secure`, `Path=/`, and no `Domain`, preventing a compromised subdomain from overwriting it.

```http
Set-Cookie: __Host-session=<random-id>; Secure; HttpOnly; SameSite=Lax; Path=/
```

## Rotate session IDs and enforce expiry on the server

A session credential is as powerful as the password or passkey that created it, so TeamNotes must manage its full lifecycle on the server—across the same [trust boundaries](/security/trust-boundaries/) that protect every other request.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as TeamNotes Server
  B->>S: 1. Sign in (verified credentials)
  S->>S: 2. Destroy old ID, generate fresh CSPRNG ID
  S-->>B: 3. Set-Cookie: __Host-session (HttpOnly, Secure, SameSite)
  B->>S: 4. Request with __Host-session cookie
  S->>S: 5. Check server idle & absolute timeouts
  B->>S: 6. Sign out
  S->>S: 7. Delete server session record
  S-->>B: 8. Clear cookie (Max-Age=0)
```

Three lifecycle rules close the most common session flaws:

- **Rotate the session ID on every privilege change.** When a user signs in, changes their password, or gains new permissions, discard any existing session ID and generate a brand-new one. Reusing a pre-login identifier allows **session fixation** (CWE-384), where an identifier known beforehand becomes an authenticated session.
- **Enforce both idle and absolute timeouts on the server.** An **idle timeout** (such as 15–30 minutes of inactivity) closes forgotten sessions on shared machines. An **absolute timeout** (such as 8–24 hours from sign-in) caps how long a session can live even if activity keeps resetting the idle timer. Enforce both in your server store, not only in the cookie's `Max-Age`, because clients control their own cookies.
- **Delete server state on sign-out and re-authenticate on risky actions.** Clearing the browser cookie alone is not enough if the old ID still works on the server. Delete the server record first, then clear the cookie. Require fresh authentication before sensitive changes like updating an email address or password.

```ts
// TeamNotes illustrative server-side session lifecycle
async function completeSignIn(oldSessionId: string | undefined, userId: string) {
  if (oldSessionId) await sessionStore.delete(oldSessionId); // rotate away from pre-login ID
  const newId = cryptoRandomBytes(16).toHex(); // 128 bits of CSPRNG entropy
  const now = Date.now();
  await sessionStore.save(newId, { userId, createdAt: now, lastSeenAt: now });
  return newId;
}

async function signOut(sessionId: string) {
  await sessionStore.delete(sessionId); // revoke server-side before clearing cookie
}
```

## Recap

- **HTTP is stateless**, so applications maintain logged-in state with either a server-side session ID or a self-contained signed token.
- **Default to server-side sessions** for standard web apps: a CSPRNG opaque ID (at least 64 bits of entropy) lets you revoke access immediately. Remember that signed JWTs are not encrypted by default.
- **Store session credentials in hardened cookies**, never in `localStorage` or `sessionStorage`, using `HttpOnly`, `Secure`, `SameSite`, and the `__Host-` prefix.
- **Rotate session IDs** at login and privilege changes to prevent session fixation, and **enforce idle and absolute timeouts on the server**.
- **Delete the server session record on sign-out** instead of relying on clearing the browser cookie alone.

## Sources

- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [MDN Web Docs — Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
- [MDN Web Docs — Session management](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Session_management)
- [MITRE CWE-384: Session Fixation](https://cwe.mitre.org/data/definitions/384.html)
