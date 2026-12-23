---
title: 'Authentication: Passwords, Hashing, MFA and Passkeys'
description: 'Authentication verifies who is knocking. Follow NIST SP 800-63-4 password rules, store passwords with adaptive hashing like Argon2id, add multi-factor authentication, and adopt phishing-resistant passkeys.'
summary: "Authentication verifies a user's identity before an application grants access. Follow NIST SP 800-63-4 by favoring password length over arbitrary symbol rules, checking against breached password lists, and rate-limiting sign-in attempts. Store passwords using a unique salt and an adaptive hashing algorithm such as Argon2id rather than plaintext, encryption, or fast hashes. Strengthen accounts with multi-factor authentication across distinct factors, and offer WebAuthn passkeys so a private key never leaves the user's device and sign-in stays bound to the real origin."
pubDate: '2026-12-23T13:35:00+01:00'
section: security
topic: authentication
draft: false
---

**Authentication** is how an application verifies that a person or client really is who they claim to be. It sits at the front door of your [trust boundaries](/security/trust-boundaries/). Before TeamNotes decides which notes someone may read or how to keep their session alive, it must first check their proof of identity.

A solid authentication design rests on four building blocks: sensible password rules, adaptive password hashing, multi-factor authentication (MFA), and passkeys.

## Password rules that actually help

For years, websites forced short passwords packed with symbols and demanded a new password every 90 days. Those rules backfired: people picked predictable patterns and reused them across sites.

Modern guidance in **NIST SP 800-63B-4** replaces those habits with simpler, stronger rules:

- **Favor length over complexity.** Require at least **15 characters** for password-only accounts, or at least **8 characters** when MFA is also required. Allow at least **64 characters**, including spaces and Unicode, and never block pasting from a password manager.
- **Drop arbitrary symbol rules and scheduled rotation.** Do not demand a mix of character classes, and do not force periodic password changes without evidence of compromise.
- **Screen against breached passwords.** When someone creates or changes a password in TeamNotes, reject passwords found on lists of common or previously leaked passwords.
- **Slow online guessing.** Rate-limit sign-in attempts and return generic failure messages ("Invalid email or password") so the login form does not reveal which accounts exist.

## Store passwords with adaptive hashing

TeamNotes must never store passwords in plaintext, and it should not store them with two-way encryption either. Encryption can be reversed if someone obtains the key. Sign-in only needs to check whether a submitted password matches the original, so a **one-way hash** is the right tool.

Not every hash function fits. Fast general-purpose hashes such as `SHA-256` are built for speed, which lets an attacker test billions of guesses per second if a database backup leaks.

Instead, store passwords with an **adaptive password hashing** algorithm and a unique, random **salt** per password. The salt ensures two users with the same password produce different hashes, defeating precomputed lookup tables. Adaptive cost parameters make each guess deliberately expensive in memory and CPU, and you can raise them as hardware gets faster.

OWASP recommends:

- **Argon2id** as the default (minimum 19 MiB memory, 2 iterations, 1 thread).
- **scrypt** when Argon2id is unavailable.
- **bcrypt** (work factor at least 10) for legacy systems, noting its 72-byte input limit.
- **PBKDF2-HMAC-SHA256** (at least 600,000 iterations) when FIPS-140 compliance is required.

Use a maintained library that generates the salt, stores the parameters with the hash, and verifies in constant time:

```ts
// TeamNotes illustrative password hashing and verification
import { hashPassword, verifyPassword } from './auth/password-hasher';

const passwordHash = await hashPassword(plainPassword, {
  algorithm: 'argon2id',
  memoryKiB: 19456, // 19 MiB OWASP minimum
  iterations: 2,
  parallelism: 1,
});
await users.save({ email, passwordHash });

// On sign-in: library reads salt and cost from the stored hash
const matches = await verifyPassword(submittedPassword, user.passwordHash);
```

Because the algorithm and cost live inside the stored hash string, TeamNotes can upgrade a user's hash to stronger settings on their next sign-in.

## Add a second factor with MFA

Even a well-hashed password can be typed into a fake site or reused from another breach. **Multi-factor authentication (MFA)** requires proof from at least **two distinct factors**:

1. **Something you know** — a password or PIN.
2. **Something you have** — an authenticator app, hardware security key, or registered device.
3. **Something you are** — a fingerprint or face check verified locally on the user's device.

A password plus a PIN or security question is *not* MFA: both are "something you know."

Any MFA beats passwords alone, though options vary in strength. SMS codes are easier to intercept or redirect. Authenticator-app codes (TOTP) avoid the phone network, yet a user can still be tricked into typing a code into a look-alike site. **Phishing-resistant** WebAuthn factors (security keys or passkeys) close that gap because the browser checks the site's origin.

## Passkeys: public-key sign-in without a shared secret

A **passkey** is a WebAuthn credential built on public-key cryptography. During registration, the user's device creates a unique key pair for TeamNotes. The **private key** stays on the device (or syncs through an encrypted credential manager) and unlocks locally with biometrics or a device PIN. TeamNotes stores only the **public key**.

```mermaid
flowchart LR
  subgraph PasswordFlow["Password + MFA sign-in"]
    U1[User] -->|Password + OTP| S1[TeamNotes server]
    S1 -->|Verify Argon2id hash + OTP| DB1[(User store)]
  end
  subgraph PasskeyFlow["Passkey (WebAuthn) sign-in"]
    S2[TeamNotes server] -->|1. Random challenge| B[Browser & Authenticator]
    B -->|2. Check exact origin & sign with private key| S2
    S2 -->|3. Verify signature with stored public key| DB2[(Public key store)]
  end
```

On sign-in, TeamNotes sends a random challenge. The browser checks that the page's origin matches the registered relying party ID, unlocks the authenticator, and signs the challenge. TeamNotes verifies the signature with the stored public key.

That solves three password problems at once: every site gets a unique key pair automatically, leaking the public-key table exposes no secrets, and a look-alike domain fails the origin check.

Use a maintained WebAuthn server library to validate the challenge, origin, and user-verification flags, and design **account recovery** just as carefully — for example, letting users register a backup passkey or store one-time recovery codes.

## Recap

- **Authentication** verifies identity at your trust boundary; favor password length (15+ characters alone, 8+ with MFA), breach-list checks, password-manager pasting, and rate limiting.
- **Never store plaintext or encrypted passwords.** Use a unique salt and an adaptive hash — default to **Argon2id**.
- **MFA** requires at least two distinct factors (know, have, are); two secrets you know do not count.
- **Passkeys (WebAuthn)** keep the private key on the user's device, store only the public key on the server, and bind sign-in to the real origin for phishing resistance.
- **Use maintained libraries** for hashing and WebAuthn, and treat account recovery with the same rigor as login.

## Sources

- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP Multifactor Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html)
- [OWASP Passkey Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Passkey_Security_Cheat_Sheet.html)
- [NIST SP 800-63B-4: Digital Identity Guidelines — Authentication and Authenticator Management](https://csrc.nist.gov/pubs/sp/800/63/b/4/final)
- [OWASP Top 10:2025 — A07 Authentication Failures](https://owasp.org/Top10/2025/A07_2025-Authentication_Failures/)
