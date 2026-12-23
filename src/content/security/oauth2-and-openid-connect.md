---
title: 'What OAuth 2 and OpenID Connect Are'
description: 'Understand what OAuth 2 and OpenID Connect each do, the four OAuth roles, how the authorization code flow works step by step, and how access tokens, refresh tokens, ID tokens, and scopes fit together.'
summary: "OAuth 2 is a delegated authorization framework that lets a user grant one application limited access to their data on another service without sharing their password. OpenID Connect (OIDC) is a thin identity layer built on top of OAuth 2 that adds user authentication, letting an application verify who signed in via a signed ID token. Modern applications use the authorization code flow so tokens are exchanged on a secure server-to-server back channel instead of passing through the browser URL. Each token has one job—access tokens call APIs, refresh tokens renew expired access tokens, and ID tokens prove identity to the client—while scopes restrict access to the minimum permissions needed."
pubDate: '2026-12-23T16:10:00+01:00'
section: security
topic: oauth-oidc
draft: false
---

**OAuth 2** is a delegated [authorization](/security/authorization-deny-by-default/) framework: it lets a user grant one application limited access to their data on another service without handing over their password. **OpenID Connect (OIDC)** is an identity layer built on top of OAuth 2 that adds [authentication](/security/authentication-passwords-hashing-mfa-passkeys/), letting an application verify who the user is.

Developers often mix the two up because both use the same redirects and tokens. Keeping their jobs separate makes every login button and API integration much easier to reason about.

## OAuth 2 vs. OpenID Connect: access versus identity

Suppose TeamNotes adds two features:

1. **Calendar sync:** TeamNotes wants to read a user's upcoming meeting titles from their calendar service so it can pre-fill meeting notes.
2. **Company sign-in:** TeamNotes lets employees sign in with their company identity provider instead of creating a separate TeamNotes password.

The first feature is **OAuth 2**. TeamNotes does not need to know the user's calendar password; it only needs a scoped permission slip to read calendar events. OAuth 2 answers *"What is this application allowed to access?"*

The second feature is **OpenID Connect**. Because OAuth 2 alone only proves that *someone* approved API access—not *who* they are—OIDC adds a standard **ID token** and identity scopes (starting with `openid`) so TeamNotes can verify the user's identity and start a local [session](/security/sessions-cookies-and-tokens/). OIDC answers *"Who is this user?"*

## The four roles in OAuth 2

Every OAuth 2 exchange involves four distinct roles:

- **Resource Owner:** The user who owns the data and decides whether to grant access (a TeamNotes user).
- **Client:** The application requesting access on the user's behalf (TeamNotes itself).
- **Authorization Server:** The trusted server that authenticates the user, shows the consent screen, and issues tokens (in OIDC, called the **OpenID Provider**).
- **Resource Server:** The API that holds the protected data and accepts valid access tokens (the calendar API).

Separating the Authorization Server from the Resource Server is deliberate: the calendar API never sees the user's password, and TeamNotes never sees it either.

## How the authorization code flow works

In modern OAuth 2 (and the consolidated **OAuth 2.1** draft), the **authorization code flow** is the standard flow for interactive users. Instead of returning tokens directly through the browser address bar, the Authorization Server returns a short-lived, single-use **authorization code**, which the client swaps for tokens over a direct HTTPS call.

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant C as Client (TeamNotes)
    participant AS as Authorization Server
    participant RS as Resource Server (Calendar API)

    U->>C: 1. Click "Connect Calendar" or "Sign in"
    C->>U: 2. Redirect to /authorize (client_id, redirect_uri, scope, state)
    U->>AS: 3. User signs in and approves requested scopes
    AS->>U: 4. Redirect back to TeamNotes with short-lived code + state
    U->>C: 5. Browser delivers code to TeamNotes callback
    C->>AS: 6. Back-channel POST /token (code + client credentials / PKCE)
    AS-->>C: 7. Returns access_token (+ refresh_token, + id_token if OIDC)
    C->>RS: 8. Call API with Authorization: Bearer <access_token>
    RS-->>C: 9. Return only data permitted by the token's scopes
```

Two channels keep secrets safe here. The **front channel** (the user's browser) handles login and consent, where only a short-lived code appears. The **back channel** (direct HTTPS from TeamNotes to the Authorization Server) exchanges that code for actual tokens, so long-lived credentials stay out of browser history and referrer headers. In OAuth 2.1, **PKCE** (Proof Key for Code Exchange) is required alongside this flow so that an intercepted code cannot be exchanged by another client; we will cover PKCE and other OAuth hardening rules in the next article.

## Access tokens, refresh tokens, and ID tokens

An OIDC + OAuth 2 sign-in can return up to three different tokens. Treating them as interchangeable is one of the most common integration bugs:

| Token | Issued by | Intended for | Purpose | Typical lifetime |
| --- | --- | --- | --- | --- |
| **ID token** | OIDC provider | The **Client** (TeamNotes) | Signed JWT proving who authenticated and when | Short (minutes) |
| **Access token** | Authorization Server | The **Resource Server** (API) | Permission slip sent as a Bearer token to call protected APIs | Short (minutes to an hour) |
| **Refresh token** | Authorization Server | The **Authorization Server** | Obtains a fresh access token without making the user sign in again | Longer (days to weeks, revocable) |

Two rules keep token boundaries clean:

- **Never use an ID token to call an API.** The Resource Server expects an access token whose audience and scopes match that API.
- **Never trust an access token as proof of login inside your client.** In OAuth 2, an access token is opaque to the client (even if it happens to be formatted as a JWT); only a verified **ID token** tells TeamNotes who signed in.

## Scopes: asking for only what the app needs

A **scope** is a space-separated permission label the client requests when redirecting the user to `/authorize`. In TeamNotes, asking for sign-in plus read-only calendar titles looks like this:

```text
GET /authorize?
  response_type=code&
  client_id=teamnotes-web&
  redirect_uri=https://teamnotes.example/auth/callback&
  scope=openid%20profile%20calendar:read&
  state=<random-per-request-value>
```

Notice how each scope maps directly to [least privilege](/security/sql-injection-and-parameterized-queries/): `openid` activates OpenID Connect so an ID token is returned, `profile` requests basic display claims, and `calendar:read` asks for read-only calendar access rather than full write permissions.

On the receiving side, the Resource Server enforces those scopes on every request—it never assumes that any valid access token may perform every action:

```text
// Calendar Resource Server (defensive check)
verifyAccessTokenSignatureAndExpiry(token)
require(token.audience == "https://calendar.example/api")
require(token.scopes.contains("calendar:read"))
```

At the same time, TeamNotes validates the ID token's signature, issuer, audience (`teamnotes-web`), and expiry before creating the user's TeamNotes session.

## Recap

- **OAuth 2 is delegated authorization; OpenID Connect is authentication:** OAuth 2 grants scoped API access without sharing passwords, while OIDC adds an identity layer on top.
- **Four roles separate trust:** Resource Owner, Client, Authorization Server, and Resource Server each handle only their own responsibility.
- **Use the authorization code flow:** a short-lived code travels through the browser, and actual tokens are fetched over a direct HTTPS back channel.
- **Keep the three token types in their lanes:** ID tokens identify the user to the client, access tokens call APIs, and refresh tokens renew access tokens.
- **Request narrow scopes and enforce them on the Resource Server:** ask only for the permissions a feature genuinely needs.

## Sources

- IETF, *The OAuth 2.0 Authorization Framework (RFC 6749)* — https://datatracker.ietf.org/doc/html/rfc6749
- OAuth.net, *OAuth 2.1 Overview* — https://oauth.net/2.1/
- OpenID Foundation, *How OpenID Connect Works* — https://openid.net/developers/how-connect-works/
- OpenID Foundation, *OpenID Connect Core 1.0* — https://openid.net/specs/openid-connect-core-1_0.html
- OWASP Cheat Sheet Series, *OAuth 2.0 Protocol Cheat Sheet* — https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html
