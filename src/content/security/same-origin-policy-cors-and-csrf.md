---
title: 'Same-Origin Policy, CORS and CSRF: What the Browser Protects, and What It Does Not'
description: 'Learn what an origin is, why the same-origin policy blocks reading but not sending, how CORS relaxes that rule safely, and how CSRF tokens, SameSite cookies and fetch metadata stop forged cross-site requests.'
summary: "The same-origin policy is the browser rule that stops a page from one origin (scheme, host and port) from reading responses that belong to another origin. It does not stop a page from sending requests to other sites, and browsers attach cookies to many of those requests, which is why cross-site request forgery (CSRF) is possible. CORS is the server's controlled way to let chosen other origins read responses, so it is a sharing tool, not a CSRF defense. To stop CSRF, TeamNotes combines SameSite cookies, an unguessable CSRF token tied to the session, and checks on the Origin and Sec-Fetch-Site headers, and it never changes data on a GET request."
pubDate: '2026-12-23T21:35:00+01:00'
section: security
topic: browser-security
draft: false
---

The **same-origin policy** is a browser rule that limits how a page from one website can interact with data that belongs to another website.

An **origin** is the combination of three parts of a URL: the scheme (`https`), the host (`teamnotes.example`), and the port (`443` by default for HTTPS). Two URLs have the same origin only when all three parts match. The path does not matter.

Compared with `https://teamnotes.example/notes`:

| URL | Same origin? | Why |
| --- | :---: | --- |
| `https://teamnotes.example/settings` | Yes | Only the path differs |
| `http://teamnotes.example/notes` | No | Different scheme |
| `https://admin.teamnotes.example/notes` | No | Different host |
| `https://teamnotes.example:8443/notes` | No | Different port |

## The browser blocks reading, not sending

The same-origin policy mainly controls what a page can **read**. It does not stop a page from **sending** requests to other sites. MDN groups cross-origin interactions into three kinds:

- **Sending (writes):** links, redirects and form submissions to other sites are usually allowed.
- **Embedding:** images, scripts, stylesheets and iframes from other sites are usually allowed.
- **Reading:** a script reading the response of a cross-origin `fetch()` call, or the content of another site's page, is blocked unless that site opts in.

But a request sent across sites can still change data on the server, even when the sending page never sees the reply.

## CORS: a controlled exception for reading

**CORS (Cross-Origin Resource Sharing)** is a set of HTTP headers that lets a server name other origins that may read its responses. It relaxes the same-origin policy on purpose, under the server's control.

Suppose the TeamNotes web app at `https://app.teamnotes.example` calls the API at `https://api.teamnotes.example`. The API can answer with:

```http
Access-Control-Allow-Origin: https://app.teamnotes.example
Access-Control-Allow-Credentials: true
Vary: Origin
```

Safe CORS rules for TeamNotes:

- **List exact origins.** Keep an [allowlist](/security/trust-boundaries/) of trusted origins and return only a matching one. Never copy any incoming `Origin` header into the response.
- **Never combine `*` with credentials.** `*` means "any origin" and is only for public data. Browsers reject `*` when a request carries cookies.
- **Remember CORS is not access control.** CORS only tells the *browser* whether a script may read a response. Other clients, such as `curl`, ignore it. Every API endpoint still needs its own [authentication](/security/authentication-passwords-hashing-mfa-passkeys/) and [authorization](/security/authorization-deny-by-default/) checks.

Some cross-origin requests are sent only after a **preflight**: the browser first sends an `OPTIONS` request asking whether the real request is allowed. This happens, for example, when the request uses a method such as `PUT` or `DELETE`, sends JSON (`Content-Type: application/json`), or adds a custom header. Plain HTML forms cannot do any of these things, which matters for the next section.

## Why CSRF is possible

**CSRF (cross-site request forgery)** happens when another site causes a signed-in user's browser to send a request that changes data on your site, without the user meaning to. It works because browsers attach cookies automatically, and the attack does not need to read the response. The same-origin policy therefore does not stop it.

Three conditions make this possible:

1. The request changes state on the server (deletes, updates, shares).
2. The server identifies the user only by a cookie that the browser sends automatically.
3. Every value in the request is predictable to an outsider.

Remove any one of these, and the forged request fails.

```mermaid
flowchart LR
  P[Another site's page] -->|sends request| B[User's browser]
  B -->|cookie attached automatically| S[TeamNotes server]
  S --> C{CSRF checks pass?}
  C -->|Yes| OK[Change applied]
  C -->|No| NO[Request rejected]
  S -.->|response| B
  B -.->|reading blocked by same-origin policy| P
```

## Defending TeamNotes against CSRF

Layers work best together.

**1. Set `SameSite` on session cookies.** This attribute tells the browser when to attach a cookie to cross-site requests. `SameSite=Lax`, the default in modern browsers, withholds the cookie from cross-site `POST` requests and other cross-site subrequests, but still sends it when a user follows a normal link to your site. `SameSite=Strict` withholds it from almost all cross-site requests. TeamNotes already uses this in [Sessions, Cookies and Tokens](/security/sessions-cookies-and-tokens/):

```http
Set-Cookie: __Host-session=<random-id>; Secure; HttpOnly; SameSite=Lax; Path=/
```

Treat it as one layer, not the only one.

**2. Use a CSRF token for forms.** A **CSRF token** is a random, unguessable value that the server creates for the user's session and puts into its own forms, usually as a hidden field. When the form is submitted, the server checks that the token is present and matches the session. Another site cannot read TeamNotes pages, so it cannot learn the token.

```html
<form method="post" action="/notes/42/delete">
  <input type="hidden" name="csrf" value="<random-token-for-this-session>">
  <button type="submit">Delete note</button>
</form>
```

Prefer your framework's built-in CSRF protection.

**3. Use custom headers for JavaScript APIs.** If TeamNotes changes data through `fetch()` with JSON, the request is preflighted. Another origin's script can send it only if the TeamNotes server allows that origin through CORS. A custom header such as `X-CSRF-Token` has the same effect.

**4. Check where the request came from.** Browsers send an `Origin` header on state-changing requests and, in modern browsers, **fetch metadata** headers such as `Sec-Fetch-Site`, which says whether a request came from your own site or another site. TeamNotes can reject state-changing requests whose `Origin` is not its own, or whose `Sec-Fetch-Site` is `cross-site`.

**5. Never change data on `GET`.** Links and images can trigger `GET` requests from anywhere, so keep `GET` read-only.

| Defense | What it checks |
| --- | --- |
| `SameSite` cookies | Whether the browser attaches the session cookie cross-site |
| CSRF token | Whether the request carries a secret only TeamNotes pages know |
| Custom header or JSON | Whether the request needed a CORS preflight |
| `Origin` / `Sec-Fetch-Site` | Where the browser says the request came from |

## Recap

- An **origin** is scheme + host + port; all three must match for two URLs to share an origin.
- The **same-origin policy** blocks cross-origin **reading**, but usually allows cross-origin **sending** and embedding.
- **CORS** lets a server allow chosen origins to read responses. Use exact origins, never `*` with credentials, and never treat it as access control.
- **CSRF** abuses automatically sent cookies to trigger unwanted changes; the same-origin policy does not prevent it.
- Defend with layers: `SameSite` cookies, session-bound CSRF tokens, custom headers or JSON for APIs, and `Origin` or `Sec-Fetch-Site` checks.
- Keep `GET` requests read-only.

## Sources

- [MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)
- [MDN: Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- [MDN: Cross-site request forgery (CSRF)](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF)
- [OWASP Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [MDN: Set-Cookie header (SameSite)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
- [MDN: Sec-Fetch-Site header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site)
- [web.dev: Protect your resources from web attacks with Fetch Metadata](https://web.dev/articles/fetch-metadata)
- [MITRE CWE-352: Cross-Site Request Forgery](https://cwe.mitre.org/data/definitions/352.html)
