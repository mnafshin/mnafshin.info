---
title: 'Object-Level Access (IDOR / BOLA) and Mass Assignment'
description: 'Checking that a user can call an endpoint is only half of authorization. Learn how to enforce ownership on every individual record (preventing IDOR and BOLA) and allowlist writable and readable fields (preventing mass assignment and over-exposure).'
summary: "Route-level authorization only confirms that a signed-in user can reach an endpoint; it does not prove they may touch a specific record. Object-level authorization verifies on every read and write that the caller owns or belongs to the requested object—closing IDOR and BOLA flaws. Random IDs like UUIDs reduce guesswork as defense in depth, but never replace a server-side ownership check. Inside each record, property-level authorization uses explicit allowlists (dedicated input and output DTOs) instead of binding raw request payloads to database models, preventing both mass assignment and accidental data exposure."
pubDate: '2026-12-23T15:05:00+01:00'
section: security
topic: authorization
draft: false
---

**Object-level authorization** checks whether the signed-in caller is allowed to read or change the *specific record* named in a request—not just whether they are allowed to call the endpoint. **Property-level authorization** goes one step further inside that record and controls which individual fields the caller may update or see.

In [the previous article on deny-by-default authorization](/security/authorization-deny-by-default/), TeamNotes added a central server-side gate that checks whether a user has a capability such as `note:read` or `note:write`. That gate answers a *function-level* question: "Can this user edit notes at all?" It does not answer the *object-level* question: "Can this user edit *note 42*?"

## Route checks are not enough: IDOR and BOLA

When an application accepts an identifier from the client—in a URL path like `/api/notes/42`, a query string, a header, or a JSON body—and loads that record without checking whether the caller has permission on it, the flaw is called **Insecure Direct Object Reference (IDOR)**. In the OWASP API Security Top 10, the same class of bug is ranked number one as **Broken Object Level Authorization (BOLA)**, and MITRE tracks it as CWE-639.

The root cause is simple: the handler trusts a client-supplied key to pick a row from storage and forgets to verify the relationship between that row and the signed-in user. Every identifier crossing the [trust boundary](/security/trust-boundaries/) is untrusted input, even when the caller is legitimately logged in.

A complete server-side request passes through three authorization checks in order:

```mermaid
flowchart LR
  Req[Incoming request] --> Fn[1. Function-level gate<br/>Can caller edit notes?]
  Fn -->|Yes| Obj[2. Object-level check<br/>Does note belong to caller workspace?]
  Obj -->|Yes| Prop[3. Property-level allowlist<br/>Only title and body mapped to DTO]
  Prop --> DB[(Database)]
  Fn -->|No| Deny[Deny request]
  Obj -->|No| Deny
```

Skipping step 2 creates IDOR or BOLA. Skipping step 3 creates mass assignment or excessive data exposure.

## Scope every lookup to the authenticated caller

The cleanest way to prevent object-level bugs is to make ownership part of the query itself, rather than fetching a record first and hoping every handler remembers an `if` check afterward.

Derive the caller's identity and workspace membership exclusively from the trusted server-side [session or verified token](/security/sessions-cookies-and-tokens/)—never from a `userId` or `workspaceId` field in the request body or query string. Then pass both the requested record ID and the caller's trusted scope into your data layer:

```ts
// Risky: looks up any note by ID alone
const note = await noteRepository.findById(req.params.noteId);

// Safer: scopes the lookup to the caller's verified workspace
const note = await noteRepository.findByIdInWorkspace({
  noteId: req.params.noteId,
  workspaceId: req.session.workspaceId,
});
if (!note) {
  return res.status(404).json({ error: 'Note not found' });
}
```

Scoping the query structurally guarantees that a handler cannot accidentally return or update a record from another workspace. When a caller belongs to multiple workspaces, check their membership and role in the note's actual workspace through your central policy function before returning or mutating the row. Apply the same check to nested and indirect actions—such as deleting a comment, downloading an attachment, or running a bulk export—not just the main `GET` route.

Whether an unauthorized lookup returns `403 Forbidden` or `404 Not Found` is a secondary choice: `404` avoids confirming that a private record exists, while `403` is clearer when the caller already knows it exists. Neither status code fixes the bug; the server-side ownership check does.

## Why random IDs help, but never replace a check

Switching from sequential numbers (`41`, `42`, `43`) to random UUIDs is useful **defense in depth**: it stops someone from counting through records in order and avoids revealing business volume such as how many notes or customers exist.

However, UUIDs are not secrets. Identifiers regularly appear in shared links, browser history, analytics events, and support logs. Without an object-level authorization check, anyone who obtains a valid UUID still gets unauthorized access. Use unpredictable IDs *alongside* strict ownership checks, never instead of them.

## Control individual fields: mass assignment and response shaping

Even when a user may edit a specific note, they should rarely be allowed to edit *every column* on that record. Many frameworks make it easy to copy an incoming JSON body straight into a database model. When a handler binds untrusted input directly to an internal entity, a caller can supply extra field names the UI never showed—such as `workspaceId`, `role`, `isAdmin`, or `createdBy`.

This flaw is called **mass assignment** (or autobinding, tracked as CWE-915). On the read side, returning a full database entity with a generic serializer can leak internal columns like verification tokens or billing flags. OWASP API Security Top 10 groups both the write and read sides under **API3:2023 Broken Object Property Level Authorization (BOPLA)**.

The fix for both directions is an explicit **allowlist** using dedicated Data Transfer Objects (DTOs):

```ts
// Input allowlist: only fields a member may edit
interface UpdateNoteInput {
  title: string;
  body: string;
}

function parseUpdateNote(raw: Record<string, unknown>): UpdateNoteInput {
  return {
    title: String(raw.title ?? '').trim(),
    body: String(raw.body ?? ''),
  };
}

// Output allowlist: only fields the client needs to render
function toNoteResponse(note: NoteRecord) {
  return { id: note.id, title: note.title, body: note.body, updatedAt: note.updatedAt };
}
```

Avoid relying on a **denylist** of blocked fields (such as stripping only `isAdmin`). The moment a teammate adds a new sensitive column like `billingTier` or `approvedBy`, a denylist silently exposes it until someone remembers to update the exclusion list. An allowlist stays safe by default: new internal fields stay unreachable until you deliberately add them to the DTO.

Finally, back both controls with automated negative tests: verify that a member of Workspace A cannot read or edit a note in Workspace B, and verify that sending an unexpected internal field on a note update leaves the stored value unchanged.

## Recap

- **Route checks are not enough:** verifying a user can call an endpoint does not prove they may access a specific record.
- **Prevent IDOR / BOLA at the data boundary:** derive the caller's identity from the server-side session and scope every read, write, nested action, and bulk query to authorized records.
- **Treat UUIDs as defense in depth:** random identifiers reduce enumeration, but never replace a server-side ownership check.
- **Use allowlisted DTOs for input and output:** never bind raw request payloads to database models or serialize internal entities directly to responses, preventing mass assignment and over-exposure (BOPLA).
- **Test the negative paths:** add automated tests confirming cross-workspace access is denied and non-editable fields stay unchanged.

## Sources

- [OWASP Insecure Direct Object Reference Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html)
- [OWASP Mass Assignment Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html)
- [OWASP API Security Top 10:2023 — API1 Broken Object Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/)
- [OWASP API Security Top 10:2023 — API3 Broken Object Property Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/)
- [MITRE CWE-639: Authorization Bypass Through User-Controlled Key](https://cwe.mitre.org/data/definitions/639.html)
- [MITRE CWE-915: Improperly Controlled Modification of Dynamically-Determined Object Attributes](https://cwe.mitre.org/data/definitions/915.html)
