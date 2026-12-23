---
title: 'SQL Injection and Parameterized Queries'
description: 'SQL injection happens when untrusted text becomes part of a database query instead of staying a value. Parameterized queries keep structure and values apart, and allowlists cover the few parts a placeholder cannot.'
summary: "SQL injection happens when an application glues untrusted text into a SQL command, letting data change what the database does. Parameterized queries fix this by sending the query structure and the values separately so the database always treats values as plain data. For structural parts that placeholders cannot hold, such as sort columns, map user choices to a fixed allowlist."
pubDate: '2026-12-23T12:30:00+01:00'
section: security
topic: sql-injection
draft: false
---

**SQL injection** happens when untrusted data becomes part of a SQL statement's structure instead of staying a plain value. When that happens, outside input can change what the database reads, changes, or deletes. In the [trust boundaries](/security/trust-boundaries/) rule, this is what goes wrong when data leaves your server for the database without a safe separation between instructions and values.

The primary fix is a **parameterized query** (often run through a **prepared statement**). You write the SQL command with placeholders, and pass the data values separately through the database API. Because structure and values never share the same text string, the database always treats the values as data.

We will trace this in TeamNotes, the small team notes app used across this path.

## Why building SQL strings fails

Suppose TeamNotes lets a user filter notes by author name. A developer who builds the query by gluing strings together writes something like this:

```sql
-- Unsafe: untrusted text is glued directly into the SQL command
"SELECT id, title FROM notes WHERE author = '" + authorName + "'"
```

From the database's point of view, there is no boundary between your code and `authorName`. It receives one flat line of text and has to parse all of it as SQL. Even an ordinary surname with an apostrophe, such as `O'Brien`, closes the quote early and breaks the query. Crafted input can go further and reshape the query's logic, letting someone read notes from other teams, alter records, or run unintended database operations.

Untrusted data does not only arrive from a browser form. OWASP notes that it can also come from query parameters, third-party APIs, incoming emails, or even values read back from your own database. Any value that crosses into a SQL statement needs the same protection.

## How parameterized queries separate structure from data

A parameterized query splits the work into two clear parts: a fixed SQL template written by your code, and the values supplied at run time.

```sql
-- Safe: the placeholder marks a value slot, not raw SQL text
SELECT id, title FROM notes WHERE author = ?
```

You then pass `authorName` through the database driver's parameter-binding API rather than concatenating it into the string.

```mermaid
flowchart LR
  subgraph unsafe["Unsafe: string building"]
    u1["SQL text + untrusted input"] --> u2["One combined string"] --> u3["Database parses everything as SQL"]
  end
  subgraph safe["Safe: parameterized query"]
    s1["Fixed SQL template with ?"] --> s3["Database plans query structure"]
    s2["Bound value (authorName)"] --> s4["Filled into data slot only"]
    s3 --> s4
  end
```

Because the database parses and plans the template before the value is bound, `authorName` can never introduce new SQL keywords or alter the `WHERE` clause. An apostrophe in `O'Brien` is stored and matched as a plain character, with no special handling required.

One detail matters: parameterization must happen through the database API on the server. A helper that accepts placeholders and quietly concatenates strings under the hood gives you none of this protection. If you want to see how SQL queries fit into the relational model or how a Java backend binds parameters in practice, see [The Relational Model and SQL](/db/01-relational-model-and-sql/) and [JdbcClient and Flyway](/spring/jdbcclient-and-flyway/).

## What placeholders cannot hold: use an allowlist

Placeholders only represent **data values**. SQL does not allow a placeholder for a table name, a column name, or a keyword such as `ASC` or `DESC`.

Suppose TeamNotes lets users sort their notes by title or update date, ascending or descending. You cannot write `ORDER BY ? ?`. The safe pattern is to map the user's request to a small, fixed **allowlist** of strings owned by your code, and reject everything else:

```text
"title"   -> "title"
"updated" -> "updated_at"
anything else -> reject the request

"asc"  -> "ASC"
"desc" -> "DESC"
anything else -> reject the request
```

Now the text appended to `ORDER BY` always comes from your own constants, never directly from the request.

## Common traps and defense in depth

Three habits often give teams false confidence:

- **Escaping strings by hand.** OWASP strongly discourages manual SQL escaping. Escaping rules vary across SQL dialects and database settings, so hand-rolled escaping is easy to get wrong and hard to maintain. Use parameter binding instead.
- **Assuming an ORM or stored procedure is always safe.** Object-relational mappers (ORMs) protect you when you use their parameterized APIs or derived queries. If you concatenate untrusted text into a raw SQL query, a JPQL/HQL string, or dynamic SQL inside a stored procedure, the same injection flaw returns.
- **Skipping least privilege.** Parameterized queries are the main wall, but **least privilege** limits the blast radius if a bug ever slips through. Give the TeamNotes database account only the permissions its features need — reading and writing the notes tables, never administrative rights or access to unrelated schemas.

SQL injection remains part of A05:2025 (Injection) in the OWASP Top 10 because one concatenated query is enough to expose a whole database. Making parameterized queries and allowlisted identifiers your default closes the door cleanly.

## Recap

- SQL injection happens when untrusted data is glued into a SQL string and changes the query's structure.
- Use parameterized queries (prepared statements) for all dynamic data values so the database parses the query template separately from the values.
- For structural parts that placeholders cannot hold — table names, column names, and sort direction — map user input to a fixed, application-owned allowlist.
- Do not escape SQL strings by hand, and never concatenate untrusted text into ORM query strings or dynamic stored procedures.
- Pair parameterization with least-privilege database accounts as defense in depth.

## Sources

- OWASP Cheat Sheet Series: [SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html), [Query Parameterization](https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html)
- OWASP Top 10:2025: [A05:2025 Injection](https://top10.owasp.org/2025/A05_2025-Injection/)
- OWASP ASVS 5.0: [V1 Encoding and Sanitization](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/en/0x10-V1-Encoding-and-Sanitization.md) (requirement 1.2.4)
- MITRE: [CWE-89: Improper Neutralization of Special Elements used in an SQL Command ('SQL Injection')](https://cwe.mitre.org/data/definitions/89.html)
