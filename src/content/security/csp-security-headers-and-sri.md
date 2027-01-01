---
title: 'CSP, Security Headers, and SRI'
description: 'How Content Security Policy, a few HTTP security headers, and Subresource Integrity reduce the damage of injected script and mixed content, and why they support encoding rather than replace it.'
summary: "Content Security Policy tells the browser which script, style, and frame sources a page may use. Other headers limit framing, referrer data, and HTTPS downgrade. Subresource Integrity lets the browser refuse a script whose contents changed. These headers reduce damage. They do not replace output encoding."
pubDate: '2027-01-01T13:05:00+01:00'
section: security
topic: security-headers
draft: false
---

**Security headers** are HTTP response headers that tell the browser to apply extra rules to a page. They do not fix a missing [output encoding](/security/cross-site-scripting-and-output-encoding/) bug. They limit what a bug can still do, and they close mistakes such as a page that can be framed by another site.

TeamNotes serves HTML to signed-in teammates. The headers below belong on those HTML responses.

## Content Security Policy

**Content Security Policy (CSP)** lists where the page may load script, style, images, and frames from. A strict policy makes an injected script harder to run, because the browser refuses script that the policy does not allow.

A starting policy for a server-rendered app looks like this:

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

- `default-src 'self'` allows resources from TeamNotes itself.
- `script-src 'self'` allows script files from TeamNotes, and does not allow inline script.
- `object-src 'none'` blocks plugins.
- `base-uri 'self'` stops an injected `<base>` tag from changing relative URLs.
- `frame-ancestors 'none'` stops other sites from framing TeamNotes.

Inline script and `eval` are the usual reasons a team weakens the policy. Prefer external script files and a nonce or hash if a small inline script is unavoidable. A policy that includes `'unsafe-inline'` for scripts gives up much of CSP's XSS protection.

Roll out a new policy with `Content-Security-Policy-Report-Only` first. The browser reports violations and does not block yet. Fix the reports, then enforce the policy.

## A few other headers that earn their place

**Strict-Transport-Security** tells the browser to use HTTPS for this host for a period of time. Set it only after HTTPS works, including on subdomains if you add `includeSubDomains`.

**X-Content-Type-Options: nosniff** stops the browser from guessing a different content type. Serve scripts and styles with the correct `Content-Type`.

**Referrer-Policy** controls how much of the current URL is sent when the user follows a link. `strict-origin-when-cross-origin` is a common default: the full referrer stays on same-origin requests, and other sites see less.

**Permissions-Policy** can turn off browser features the app does not use, such as camera or geolocation.

`frame-ancestors` in CSP replaces the older `X-Frame-Options` for modern browsers. If you still send `X-Frame-Options`, keep it consistent with the CSP rule.

## Subresource Integrity

**Subresource Integrity (SRI)** applies when a page loads a script or stylesheet from a URL, especially a third-party URL. The page includes a hash of the expected file:

```html
<script src="https://cdn.example.net/lib.js"
        integrity="sha384-..."
        crossorigin="anonymous"></script>
```

The browser downloads the file, hashes it, and refuses to run it if the hash does not match. If the CDN file is replaced, the old page does not silently run the new file.

SRI needs the exact hash of the file you intend to load. When you upgrade the library, update the hash. `crossorigin` is required for cross-origin SRI checks.

SRI does not protect a script you host yourself and then change without changing the page. It also does not replace pinning versions. Use both.

```mermaid
flowchart TD
  Html["HTML response"] --> Csp["CSP: allowed script sources"]
  Html --> Hsts["HTTPS only"]
  Html --> Sri["SRI hash on third-party script"]
  Csp --> Browser["Browser blocks what the policy forbids"]
  Sri --> Browser
```

## Recap

- **CSP** limits where script and other resources may load from. Avoid `'unsafe-inline'` for scripts.
- Test a new policy in report-only mode, then enforce it.
- Use HSTS, `nosniff`, and a referrer policy on HTML responses.
- **SRI** lets the browser refuse a third-party file whose contents changed.
- Headers reduce damage. They do not replace output encoding.

## Sources

- MDN: [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- MDN: [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity)
- OWASP Cheat Sheet Series: [Content Security Policy](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html)
- OWASP Cheat Sheet Series: [HTTP Headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
- MDN: [Strict-Transport-Security](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security)
