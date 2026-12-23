---
title: 'OAuth Security Pitfalls: PKCE, Exact Redirect URIs, and Sender-Constrained Tokens'
description: 'Learn the four core rules of modern OAuth 2.0 security (RFC 9700 and OAuth 2.1): PKCE for every client, exact redirect URI matching, retiring the implicit and password flows, and sender-constrained tokens.'
summary: "Modern OAuth 2.0 security, codified in IETF RFC 9700 and consolidated in OAuth 2.1, replaces fragile 2012 defaults with four concrete rules. Every client using the authorization code flow should use PKCE with S256 so an intercepted code cannot be exchanged without the original verifier. Authorization servers must validate redirect URIs with exact string matching, while legacy flows that expose tokens or passwords—the implicit grant and the resource owner password grant—are retired. Finally, sender-constrained tokens (such as DPoP or mTLS) and refresh-token rotation reduce the impact of stolen tokens by binding them to a specific client."
pubDate: '2026-12-23T16:40:00+01:00'
section: security
topic: oauth-security
draft: false
---

**OAuth 2.0 security hardening** is the set of modern rules—codified in IETF **RFC 9700** (the OAuth 2.0 Security Best Current Practice) and consolidated in **OAuth 2.1**—that close the gaps left open in the original 2012 specification.

In [What OAuth 2 and OpenID Connect Are](/security/oauth2-and-openid-connect/), TeamNotes used the authorization code flow to connect a user's calendar and sign in employees. That flow is only safe when four classic pitfalls are locked down: unprotected authorization codes, loose redirect URLs, retired legacy grants, and plain bearer tokens.

## Require PKCE on every authorization code flow

The authorization code flow keeps tokens off the browser URL, but the short-lived authorization code still travels through a browser redirect. On mobile devices, shared machines, or browser-based apps, another process can sometimes observe that redirect.

**PKCE (Proof Key for Code Exchange)** closes that gap by binding the authorization request to the token exchange with a one-time secret:

1. Before redirecting the user, TeamNotes creates a random `code_verifier` and keeps it local.
2. TeamNotes hashes that verifier with SHA-256 (`S256`) into a `code_challenge` and sends only the challenge to `/authorize`.
3. When exchanging the authorization code at `/token`, TeamNotes sends the original `code_verifier`.
4. The Authorization Server hashes the `code_verifier` and verifies it matches the earlier `code_challenge`.

```mermaid
sequenceDiagram
  participant App as TeamNotes (Client)
  participant AS as Authorization Server
  Note over App: Generate random code_verifier<br/>Hash with S256 -> code_challenge
  App->>AS: /authorize + code_challenge (S256)
  AS-->>App: Redirect back with short-lived code
  App->>AS: POST /token (code + code_verifier)
  Note over AS: Hash code_verifier == code_challenge?
  AS-->>App: Issue access token
```

Because the verifier never appears in the browser redirect, someone who only sees the code cannot exchange it. Always use `S256` rather than `plain`, which would expose the verifier in the request. RFC 9700 requires PKCE for public clients and recommends it for confidential server-side clients; OAuth 2.1 requires PKCE for every client because it also blocks authorization code injection and callback cross-site request forgery.

## Match redirect URIs with exact string comparison

The `redirect_uri` parameter tells the Authorization Server where to send the authorization code. If the server checks that URL loosely—with wildcards, prefix matching, or open redirects on the same domain—an attacker can steer the code to an unintended page.

RFC 9700 and OAuth 2.1 require **exact string matching** against pre-registered HTTPS redirect URIs:

```text
Registered for TeamNotes:
  https://app.teamnotes.example/oauth/callback

Accepted:
  https://app.teamnotes.example/oauth/callback

Rejected:
  https://app.teamnotes.example/oauth/callback/extra
  https://teamnotes.example/oauth/callback
  http://app.teamnotes.example/oauth/callback
```

The only narrow exception in RFC 9700 is native apps using a loopback `localhost` redirect, where the port number may vary. Pair exact redirect matching with a per-request `state` value (or PKCE and, for OpenID Connect, `nonce`) tied to the user's browser session so your callback rejects unexpected redirects.

## Retire the implicit and password grants

Two 2012-era grants have been removed from OAuth 2.1 and are discouraged or forbidden by RFC 9700:

- **Implicit grant (`response_type=token`):** Returns the access token directly in the browser redirect URL fragment. Tokens in a URL can leak into browser history, referrer headers, logs, or scripts, and cannot be bound to a client on a back channel. Use the authorization code flow with PKCE instead.
- **Resource Owner Password Credentials (ROPC) grant:** Asks the user to type their password directly into the client app. That undermines delegated access and blocks modern [authentication](/security/authentication-passwords-hashing-mfa-passkeys/) such as MFA and passkeys.

Treat either grant in an older TeamNotes integration as legacy debt to replace with authorization code plus PKCE.

## Move beyond bearer tokens with sender-constrained tokens

Most OAuth access tokens are **bearer tokens**, like the session tokens in [Sessions, Cookies and Tokens](/security/sessions-cookies-and-tokens/). Anyone who copies a bearer token can call the API until it expires.

A **sender-constrained token** ties the token to a cryptographic key held only by the legitimate client. When TeamNotes calls the calendar API, it presents both the token and fresh proof that it holds the matching private key. A leaked token string alone cannot be replayed elsewhere.

Two standard mechanisms provide this protection:

- **DPoP (Demonstrating Proof of Possession, RFC 9449):** Works at the HTTP header layer. TeamNotes signs a short-lived proof JWT for each request, binding it to the HTTP method and target URL. Because it rides in HTTP headers, DPoP works cleanly through proxies and load balancers.
- **Mutual TLS (mTLS, RFC 8705):** Works at the transport layer by binding the token to a client TLS certificate, which fits server-to-server integrations.

When sender-constraining is not yet feasible for public-client refresh tokens, RFC 9700 requires **refresh token rotation**: each use issues a new refresh token and invalidates the old one so reuse is detected immediately. Combine that with short access-token lifetimes and audience checks (`aud`) so each token works only at its intended Resource Server.

| Pitfall | Modern RFC 9700 / OAuth 2.1 defense |
| --- | --- |
| Intercepted or injected authorization code | Use **PKCE (`S256`)** on every authorization code flow |
| Code sent to an unintended URL | Enforce **exact string matching** on HTTPS `redirect_uri` values |
| Tokens in URLs or passwords typed into clients | Drop **implicit** and **password (ROPC)** grants |
| Stolen bearer tokens replayed elsewhere | Use **sender-constrained tokens** (DPoP or mTLS), short lifetimes, and refresh-token rotation |

## Recap

- **RFC 9700** and **OAuth 2.1** define the current security baseline for OAuth 2.0 deployments.
- Use **PKCE with `S256`** on every authorization code flow so a code cannot be exchanged without the client's `code_verifier`.
- Validate **`redirect_uri`** values with exact string matching over HTTPS (never wildcards or prefixes).
- Retire the **implicit** and **resource owner password** grants; use authorization code plus PKCE instead.
- Limit token theft with **sender-constrained tokens** (DPoP or mTLS), short access-token lifetimes, audience checks, and refresh-token rotation.

## Sources

- [IETF RFC 9700: Best Current Practice for OAuth 2.0 Security (BCP 240)](https://datatracker.ietf.org/doc/html/rfc9700)
- [OAuth 2.1 Overview](https://oauth.net/2.1/)
- [IETF RFC 7636: Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636)
- [IETF RFC 9449: OAuth 2.0 Demonstrating Proof of Possession (DPoP)](https://datatracker.ietf.org/doc/html/rfc9449)
- [OWASP OAuth 2.0 Protocol Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html)
