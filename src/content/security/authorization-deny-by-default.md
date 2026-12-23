---
title: 'Authorization: Deny by Default'
description: 'Authentication proves who is asking; authorization decides what they are allowed to do. Learn why every app needs server-side, centralized, deny-by-default access control and how to choose between roles and fine-grained permissions.'
summary: "Authorization decides what an authenticated user is allowed to do on a specific resource. Because hidden buttons and client checks sit outside your trust boundary, every authorization decision must run on the server through a centralized gate that denies by default—only requests matched by an explicit allow rule pass through. Check concrete permissions or attributes rather than scattering role-name checks across handlers, enforce least privilege, fail closed on errors with a generic 403 response, and back critical rules with automated tests."
pubDate: '2026-12-23T14:35:00+01:00'
section: security
topic: authorization
draft: false
---

**Authorization** is the decision about what a caller is allowed to do once you know who they are. [Authentication](/security/authentication-passwords-hashing-mfa-passkeys/) answers "who is this user?" and [sessions](/security/sessions-cookies-and-tokens/) carry that identity from request to request. Authorization answers the next question on every action: "is this user permitted to read, change, or delete this resource?"

Broken access control sits at #1 on the OWASP Top 10:2025 list because authorization mistakes are easy to introduce and hard to spot in normal testing. In MITRE's catalog, they usually fall into two buckets: **missing authorization** (CWE-862), where an endpoint never checks permission at all, and **incorrect authorization** (CWE-863), where a check exists but enforces the wrong rule.

## Enforce on the server, never trust the UI

Suppose TeamNotes has three kinds of users in a workspace: viewers, editors, and workspace admins. Only admins should see the **Delete workspace** button, so the frontend hides it for everyone else.

Hiding controls in the browser is good user experience, not access control. The browser sits outside your [trust boundary](/security/trust-boundaries/). Any client can send an HTTP request directly to `DELETE /api/workspaces/42` without ever loading the page that hid the button. Every authorization rule must therefore be enforced on the server, on every request—including API endpoints, background actions triggered by users, and protected static files.

## Deny by default through one central gate

An access-control system has two possible defaults when no rule matches a request: allow it or deny it. Secure software always chooses **deny by default**. If a developer adds a new admin report endpoint to TeamNotes and forgets to wire up a rule, a deny-by-default design blocks access automatically until someone explicitly grants it.

The second half of the pattern is **centralization**. If authorization checks are copy-pasted into forty separate route handlers, one forgotten `if` statement creates a gap. Instead, route every request through a single server-side authorization layer—middleware, filter, or policy service—that evaluates the rule before business logic runs.

```mermaid
flowchart LR
  Req[Incoming request] --> Auth{Valid session?}
  Auth -- No --> U401[401 Unauthorized]
  Auth -- Yes --> Gate[Central authorization gate]
  Gate --> Rule{Explicit allow rule matches?}
  Rule -- Yes --> Handler[Run handler]
  Rule -- No / Error --> F403[403 Forbidden]
```

Even when your web framework claims to deny by default, configure the policy explicitly in code and review it on upgrades. Defaults in third-party libraries can change, and an explicit policy makes your intent visible during code review.

## Permissions and attributes beat raw role names

Early versions of an app often use **Role-Based Access Control (RBAC)**, where each user has a role like `viewer`, `editor`, or `admin`. RBAC is a clean way to group users under **least privilege**—giving every account only the minimum permissions required for its job.

Problems start when code checks role names directly inside handlers, such as `if (user.role === 'admin')`. As TeamNotes grows, customers ask for billing managers, guest reviewers, or regional admins. Checking role names forces you to edit dozens of handlers every time a role changes.

Two small shifts keep authorization maintainable:

- **Check permissions (capabilities), not role names.** Map roles to concrete actions like `workspace:delete` or `note:publish`, and check the permission in code. Adding a new role then becomes a mapping change, not a codebase rewrite.
- **Add attributes when context matters.** **Attribute-Based Access Control (ABAC)** evaluates properties of the user, the action, the resource, and the context together—for example, allowing `note:edit` only when the user holds that permission *and* belongs to the note's workspace *and* the note is not archived.

Here is how a centralized, deny-by-default policy function looks in TeamNotes:

```ts
type Action = 'note:read' | 'note:edit' | 'workspace:delete';

interface PolicyInput {
  user: { id: string; workspaceId: string; permissions: Set<Action> };
  action: Action;
  resource: { workspaceId: string; archived: boolean };
}

export function canPerform({ user, action, resource }: PolicyInput): boolean {
  if (!user.permissions.has(action)) return false;
  if (user.workspaceId !== resource.workspaceId) return false;
  if (action === 'note:edit' && resource.archived) return false;
  return true; // reached only after every required condition passes
}
```

Notice the structure: every guard returns `false` early, and `true` is reached only when every condition is satisfied. Any unknown action or missing attribute falls through to denial. (Checking ownership on individual records so one user cannot read another user's private item—often called IDOR or BOLA—builds directly on this same server-side check, and we cover it in detail next.)

## Fail closed, log denials, and test the negative path

Authorization code can fail at runtime: a database lookup times out, a permission cache is empty, or an unexpected exception is thrown. Always **fail closed**—treat any error or unknown state as denied, never as allowed. Return a clear status code (`401 Unauthorized` when identity is missing, `403 Forbidden` when the user is signed in but not allowed) without explaining which internal rule failed.

Pair that with two habits from [secure software](/security/what-secure-software-means/):

- **Log authorization denials** with the user ID, action, and resource ID (never secrets or tokens) so repeated access violations show up in monitoring.
- **Test the negative path.** Most feature tests only prove that an admin *can* delete a workspace. Add automated tests proving that an unauthenticated caller gets `401` and a viewer or member from another workspace gets `403`.

## Recap

- **Authorization** decides what an authenticated user can do; never confuse it with authentication or rely on hidden UI controls.
- **Deny by default** through one **centralized server-side gate** so new or overlooked endpoints cannot fail open.
- Apply **least privilege** by checking concrete **permissions** and **attributes (ABAC)** rather than scattering hardcoded role names across handlers.
- **Fail closed** on errors with generic `401`/`403` responses and log denied attempts for visibility.
- Write **negative authorization tests** for every sensitive action so regressions are caught before release.

## Sources

- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [OWASP Top 10:2025 — A01 Broken Access Control](https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/)
- [OWASP Top 10 Proactive Controls](https://top10proactive.owasp.org/the-top-10/)
- [MITRE CWE-862: Missing Authorization](https://cwe.mitre.org/data/definitions/862.html)
- [MITRE CWE-863: Incorrect Authorization](https://cwe.mitre.org/data/definitions/863.html)
