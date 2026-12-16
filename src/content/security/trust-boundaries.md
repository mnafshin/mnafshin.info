---
title: 'Trust Boundaries: Validate on the Way In, Encode on the Way Out'
description: 'A trust boundary is where data from outside reaches your code. Check that incoming data is what you expect, store it as it was typed, and encode it for the place it goes next. One small notes app shows why each of the three steps has its own job.'
summary: "At a trust boundary, data from places you do not control reaches your code. The core rule is to validate data on the way in, store it unchanged, and encode it on the way out for the place it is going. Validation checks that data makes sense; encoding makes sure the next system reads it as data, not as instructions."
pubDate: '2026-12-16T22:00:00+01:00'
section: security
topic: trust-boundaries
draft: false
---

A **trust boundary** is the line where data crosses from a place you do not control into your own code. [Threat modeling](/security/threat-modeling-in-30-minutes/) draws this line on a sketch. This article is about what your code should do when data crosses it.

The core rule fits in one sentence: **validate on the way in, encode on the way out.** Check incoming data before you use it. When you later send data somewhere else, write it in a form that the receiving side reads as plain data, not as instructions. Between the two steps, store the data as it was typed.

We will follow this rule through TeamNotes, the small team notes app used across this path.

## The trust boundary in TeamNotes

People use TeamNotes in a browser. The browser belongs to the user, so everything it sends is untrusted: not only what someone types into a form, but also values that the page fills in, such as hidden fields and cookies. A request can also be sent without the page at all, so checks that run only in the browser protect nothing.

```mermaid
flowchart LR
  user["Person in a browser<br/>(untrusted)"]
  subgraph trusted["Trusted: the team's own systems"]
    server["TeamNotes server"]
    db[("Notes database")]
  end
  user -->|"1. way in: validate"| server
  server -->|"2. store as typed"| db
  db -->|"3. read back"| server
  server -->|"4. way out: encode"| user
  style trusted stroke-dasharray: 6 4
```

TeamNotes also gets data from other directions, such as notes read back from its own database. OWASP advises checking such data too when it crosses a trust boundary, because an internal source can be wrong. The main crossing, though, is the dashed line between browser and server.

## On the way in: validate

**Input validation** checks that data meets your application's rules before the application uses it. OWASP splits those rules into two kinds:

- **Syntax** is the form: the type, format and length. A note title should be text of at most 120 characters.
- **Semantics** is the meaning. A search with a "from" date later than its "to" date is well formed, but it makes no sense.

Prefer an **allowlist**: describe what you accept, and reject everything else. The other approach, a **denylist**, tries to name everything bad, and OWASP notes that it is easy to get around and can reject good data. Reject invalid input with a clear error instead of trying to repair it. And do the check on the server, even if the page checks the same field.

```ts
// TeamNotes (illustrative sketch): check a new note on the server
const MAX_TITLE = 120;
function checkNewNote(title: string): boolean {
  return title.trim().length > 0 && title.length <= MAX_TITLE;
}
```

Note what this check does not do: it does not ban punctuation. A title such as *Plan for <Team> & "Q1"* is a normal title, and a free-text field should accept it. Validation protects your app's rules. It is not the defence against injection, as we will see below.

## In the middle: store it as typed

Save the title exactly as the user wrote it. OWASP's verification standard asks that stored data stays in its original form and is not saved already encoded, because encoding it early leads to data being encoded twice. It also means that every later use starts from the real text.

## On the way out: encode for the destination

Data leaves TeamNotes in several directions. It is shown on a web page, stored in the database, and perhaps exported or written to a log. Each destination has its own rules about which characters have a special meaning, so each needs its own protection.

**Output encoding** rewrites special characters so that the destination treats them as ordinary text. On a web page, for example, the characters that start and end HTML tags are written in a form the browser shows but does not act on, so a title appears exactly as it was typed. Most web frameworks do this for you by default in their templates. The encoding must match the place: the right encoding for a page is the wrong one inside a script or a web address. OWASP calls this *context-aware* encoding.

For the database, the better answer is a **parameterized query**: the query and the values are sent separately, so the database always treats the values as data. The next article, on SQL injection, explains why.

## Why one step cannot do the other's job

It is tempting to "clean" input once and then trust it everywhere. That fails for two reasons.

- **Validation cannot replace encoding.** A perfectly valid title can still contain characters that are special somewhere else. And since the same value goes to several places, no single cleaning step at the door can suit them all.
- **Encoding cannot replace validation.** Encoding has no opinion about meaning. A negative page size can be encoded safely and still be a nonsense value for your app.

Think of two doors. The front door asks, "Is this what we expect?" The exit asks, "Will the next place read this as data?" Each door answers only its own question.

## Recap

- A trust boundary is where data from outside, such as anything the browser sends, reaches your code.
- On the way in, validate on the server: check form and meaning, prefer allowlists, and reject rather than repair.
- Store data as it was typed, not encoded.
- On the way out, encode for the exact destination, or use a safe API such as parameterized queries.
- Validation and encoding answer different questions; neither replaces the other.

## Sources

- OWASP Cheat Sheet Series: [Input Validation](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html), [Cross Site Scripting Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- OWASP: [Top 10 Proactive Controls 2024, C3: Validate all Input & Handle Exceptions](https://top10proactive.owasp.org/the-top-10/c3-validate-input-and-handle-exceptions/)
- OWASP ASVS 5.0: [V1 Encoding and Sanitization](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/en/0x10-V1-Encoding-and-Sanitization.md), [V2 Validation and Business Logic](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/en/0x11-V2-Validation-and-Business-Logic.md)
- MITRE: [CWE-20: Improper Input Validation](https://cwe.mitre.org/data/definitions/20.html)
