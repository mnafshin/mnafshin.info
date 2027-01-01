---
title: 'Cross-Site Scripting and Output Encoding'
description: 'Cross-site scripting happens when untrusted text is written into a page as HTML or script. Output encoding and safe DOM APIs keep that text as text, and a Content Security Policy is a second layer.'
summary: "Cross-site scripting, XSS, happens when a page treats untrusted text as HTML or JavaScript. Store the text as the user typed it, and encode or assign it safely for the place it is shown. Framework defaults help, but any escape hatch that inserts raw HTML needs a specific reason and a sanitizer."
pubDate: '2027-01-01T13:00:00+01:00'
section: security
topic: xss
draft: false
---

**Cross-site scripting (XSS)** happens when a web page includes untrusted data in a way the browser treats as code. The [trust boundary](/security/trust-boundaries/) rule still applies: validate on the way in, and encode on the way out for the place the data is going. For a page, "encode" means the browser shows the characters the user typed, and does not run them.

We continue with TeamNotes. A note body is written by one teammate and read by others. That body is untrusted for HTML, even when the author is signed in.

## Why note text is not HTML

Suppose TeamNotes shows a note by inserting the body into the page as HTML. A note that contains markup can change the page for the next reader. The browser does not know the author meant the characters as a sentence. It follows the markup.

The harm is not the odd-looking page. Script running in TeamNotes can act as the reader: read notes on the page, change settings, or send requests with the reader's session. That is why XSS is an authorization problem as well as a display problem.

Untrusted text arrives from note bodies, titles, display names, search snippets, and error messages that repeat user input. Data read back from your own database is still untrusted for HTML if a user typed it.

## Encode for HTML, or do not build HTML yourself

The reliable fix is to let the template engine encode text for HTML. In normal templates, inserting a value as text escapes characters that would otherwise start markup. The stored note stays unchanged. The page shows the characters.

The unsafe habit is to opt out of that encoding because a note "needs formatting". If notes are plain text, keep them plain text and preserve line breaks with CSS or with elements you create yourself. If notes allow a small set of formatting, store a restricted format and render it with a sanitizer that allows only that set. Do not write a home-made filter that tries to remove a few dangerous strings.

On the browser side, prefer APIs that set text, such as `textContent`, over APIs that parse HTML. `innerHTML` parses markup. Use it only with HTML you produced yourself or with HTML a sanitizer has already cleaned.

## Three places the same note can land

Encoding depends on the destination:

| Where the note appears | What safe output means |
| --- | --- |
| HTML body | HTML-encode, or set text content |
| HTML attribute | Attribute-encode; do not build attributes by concatenation |
| JavaScript string | Do not build script from note text at all |

A value that is safe in an HTML text node can still be unsafe inside a script block or a URL. The destination decides the encoding. When you can avoid putting user text into script or into a URL, do that instead of inventing an encoder.

## Frameworks help until you bypass them

React, Angular, and server templates encode text by default. The bugs appear at the bypass: a React `dangerouslySetInnerHTML`, an Angular bypass, a template tag that marks a string as safe, or a Markdown renderer that allows raw HTML. Treat each bypass as a security review. The default path should stay encoded.

A [Content Security Policy](/security/csp-security-headers-and-sri/) is a second layer. It can limit where script may load from, which reduces the damage of some XSS bugs. It does not replace encoding. A policy that still allows inline script leaves the main hole open.

```mermaid
flowchart TD
  Note["Note body from a teammate"] --> Store["Store the text unchanged"]
  Store --> Render{"Where is it shown?"}
  Render -->|HTML text| Enc["Encode or set textContent"]
  Render -->|Need formatting| San["Sanitizer with an allowlist"]
  Enc --> Page["Browser shows characters"]
  San --> Page
```

## Recap

- **XSS** happens when untrusted text is treated as HTML or script.
- Store note text as typed. Encode it for the place it is displayed.
- Prefer template encoding and `textContent`. Treat raw-HTML APIs as exceptions.
- Sanitize only with a maintained allowlist if you truly need formatting.
- CSP is a second layer. It does not replace output encoding.

## Sources

- OWASP Cheat Sheet Series: [Cross Site Scripting Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- MDN: [Cross-site scripting (XSS)](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS)
- MDN: [Node.textContent](https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent)
- OWASP: [DOM based XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html)
