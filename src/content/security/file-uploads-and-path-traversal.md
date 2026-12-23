---
title: 'File Uploads and Path Traversal'
description: 'Accepting user files turns untrusted bytes and filenames into filesystem operations. Learn how to prevent path traversal and unsafe uploads with allowlists, server-generated IDs, out-of-webroot storage, canonical path checks, and safe download headers.'
summary: "File uploads and path traversal share the same root cause: letting untrusted input decide where a file is stored or how it is interpreted. Path traversal happens when user-controlled text steers a filesystem path outside its intended folder, while unsafe file uploads allow disguised or oversized files to be stored or executed. The cleanest defense is to never use a user-supplied filename on disk: generate a random server-side ID, store files outside the web root or in object storage, validate both extension and actual file bytes against a strict allowlist, enforce size limits, and verify canonical path containment whenever a path must be resolved. When serving files back, check object-level authorization and send safe download headers."
pubDate: '2026-12-23T15:35:00+01:00'
section: security
topic: file-security
draft: false
---

**File-upload security** controls what kind of files an application accepts, where it puts them, and how it serves them back. **Path traversal** (also called directory traversal) is the related flaw where untrusted input steers a filesystem path outside the directory the application meant to use.

Both problems sit on the same [trust boundary](/security/trust-boundaries/). When TeamNotes lets members attach a diagram or PDF receipt to a note, two pieces of untrusted data cross into the server: the **filename** and the **file bytes**. Treating either one as trustworthy gives outside input control over the server's filesystem or how a browser interprets the file later.

## Why filenames and file types cannot be trusted

A browser upload carries three hints from the client: the original filename, its extension, and an HTTP `Content-Type` header. All three are user-controlled strings that any client can rewrite before sending the request.

Trusting the filename creates two risks at once:

- **Escaping the upload folder (CWE-22):** If the server joins a base folder with a raw filename, special path segments, absolute paths, alternate separators, or encoded characters can resolve to a completely different directory—potentially reading configuration files or overwriting application code.
- **Triggering unintended execution (CWE-434):** If the server keeps a client-chosen extension and saves the file inside a folder the web server serves directly, a disguised script or markup file can be executed by the server or rendered as active content in another user's browser.

Trying to clean filenames with a denylist—such as stripping parent-directory sequences or blocking a few risky extensions—fails easily. Operating systems handle separators, encodings, trailing dots, and case sensitivity differently, and a denylist only catches the patterns you remembered to list.

## The safe upload pipeline

The simplest way to eliminate filename bugs is to **never put user input into a filesystem path at all**. Instead of saving a file under the name the user uploaded, TeamNotes generates a fresh random identifier (such as a UUID) on the server, stores the file under that identifier, and saves the original display name as ordinary text in the database.

```mermaid
flowchart LR
  U["Browser upload"] --> A["1. Auth + size limit"]
  A --> B["2. Allowlist extension & magic bytes"]
  B --> C["3. Generate random server ID"]
  C --> D["4. Store outside web root / object storage"]
  D --> E["5. Serve via auth check + safe headers"]
```

Each step closes a distinct risk:

1. **Authenticate and cap the size first.** Require a signed-in user and enforce a strict maximum byte size (and filename length limit) at the web server or reverse proxy before reading the whole body into memory, so oversized uploads cannot exhaust disk or RAM.
2. **Validate with an allowlist, not a denylist.** Decide the exact formats the feature needs—for TeamNotes attachments, only `.png`, `.jpg`, and `.pdf`. Reject anything else, and inspect the file's leading **magic bytes** (its binary signature) or parse it with a safe library rather than trusting the `Content-Type` header or extension alone. For images, re-encoding the image on the server strips hidden metadata and guarantees the output is a valid image.
3. **Replace the filename.** Store the bytes under a server-generated ID with a fixed extension from your allowlist. Keep the user's original label only in database metadata so it never touches the filesystem or a [command-line tool](/security/command-and-other-injection/).
4. **Store outside the web root.** Never place uploads in the directory from which your web server serves or executes application files. Prefer dedicated object storage (such as an S3-compatible bucket) or a separate non-executable local directory with minimal filesystem permissions.

```ts
// TeamNotes: safe attachment save — user filename never touches the filesystem
const ALLOWED_TYPES = new Map<string, string>([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['application/pdf', '.pdf'],
]);

async function saveAttachment(
  noteId: string,
  originalName: string,
  bytes: Uint8Array,
) {
  if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('File too large');

  const detectedMime = detectMimeFromMagicBytes(bytes);
  const ext = ALLOWED_TYPES.get(detectedMime);
  if (!ext) throw new Error('Unsupported file type');

  const storageKey = `${crypto.randomUUID()}${ext}`;
  await objectStore.put(storageKey, bytes);

  return db.attachments.create({
    noteId,
    storageKey,
    displayName: originalName.slice(0, 120),
    contentType: detectedMime,
  });
}
```

## When you must resolve a path: canonicalize and check containment

Sometimes an application genuinely has to read from a local directory—for instance, loading a static export or unpacking an archive into a staging folder. In those cases, do not rely on string replacement. Follow a three-step containment rule:

1. **Resolve to a canonical path.** Join the untrusted name with the fixed base directory and resolve the result into an absolute, normalized path (expanding relative segments and symbolic links).
2. **Verify containment against the base directory.** Check that the resolved path still starts with the resolved base directory *plus a trailing path separator* (so a sibling folder like `/srv/uploads-backup` cannot match `/srv/uploads`).
3. **Use the exact path you verified.** Open that resolved path directly; never rebuild a second path from the original input.

```ts
import path from 'node:path';
import fs from 'node:fs/promises';

const BASE_DIR = path.resolve('/var/lib/teamnotes/exports');

async function readExportFile(untrustedName: string): Promise<Buffer> {
  const realBase = await fs.realpath(BASE_DIR);
  const candidate = path.resolve(realBase, untrustedName);
  const realTarget = await fs.realpath(candidate);

  if (!realTarget.startsWith(realBase + path.sep)) {
    throw new Error('Path outside allowed directory');
  }
  return fs.readFile(realTarget);
}
```

If your application unpacks ZIP or TAR archives, apply this same containment check to *every entry* inside the archive before writing it to disk, and cap both the number of files and total uncompressed size to prevent archive bombs.

## Serving uploaded files safely

Securing the upload is only half the job; downloading the file back is the other half.

- **Enforce object-level authorization.** Never expose raw storage URLs directly if attachments are private. Route downloads through your application (or short-lived signed URLs) after verifying that the signed-in caller may access that note—the same [object-level authorization](/security/object-level-access-and-mass-assignment/) rule used for notes themselves.
- **Stop browsers from guessing the file type.** Send `X-Content-Type-Options: nosniff` so the browser obeys your declared `Content-Type` instead of sniffing the bytes and rendering an attachment as HTML or script.
- **Force download for untrusted files.** Send `Content-Disposition: attachment` (with a safe fallback filename) so user-supplied files download rather than execute inline in your site's origin. If you must render user files inline, serve them from a separate, cookie-less domain.

## Recap

- **Never trust client filenames or `Content-Type` headers:** both are user-controlled strings that can steer paths or disguise file types.
- **Keep user input out of filesystem paths:** map uploads to server-generated random IDs and store the original display name only as database metadata.
- **Validate with strict allowlists and limits:** cap file size early, allow only needed extensions, and verify actual file bytes (magic bytes or re-encoding).
- **Store uploads outside the web root:** use object storage or a non-executable directory so uploaded files can never be executed by the server.
- **Canonicalize and check containment when paths are unavoidable:** resolve the full real path and verify it stays inside the base directory (including every entry in an archive).
- **Serve downloads safely:** enforce object-level authorization and send `X-Content-Type-Options: nosniff` and `Content-Disposition: attachment`.

## Sources

- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- [OWASP Path Traversal Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Path_Traversal_Prevention_Cheat_Sheet.html)
- [MITRE CWE-22: Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal')](https://cwe.mitre.org/data/definitions/22.html)
- [MITRE CWE-434: Unrestricted Upload of File with Dangerous Type](https://cwe.mitre.org/data/definitions/434.html)
- [MDN: X-Content-Type-Options](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options)
- [MDN: Content-Disposition](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Disposition)
