---
title: 'Command and Other Injection'
description: 'Command, template, and code injection all break the same rule: untrusted data reaches an interpreter as instructions. Prefer built-in APIs, shell-free argument lists, and fixed templates over manual escaping.'
summary: "Command, template, and code injection happen when untrusted data is glued into text that an operating system shell, template engine, or code evaluator runs as instructions. Prevent them by using built-in language libraries instead of shell commands, passing arguments as a list with the shell disabled when an external tool is unavoidable, keeping user data out of template source, and avoiding eval-style APIs."
pubDate: '2026-12-23T13:10:00+01:00'
section: security
topic: command-injection
draft: false
---

**Command injection** and related injection flaws happen when untrusted data is mixed into text that an interpreter treats as instructions. In [SQL injection](/security/sql-injection-and-parameterized-queries/), the interpreter is a database engine. The exact same [trust boundaries](/security/trust-boundaries/) mistake shows up whenever an application hands combined text to an operating system shell, a server-side template engine, or a dynamic code evaluator.

The core defense is the same in every case: prefer a **safe API** that keeps instructions and data apart by design, rather than gluing strings together and trying to escape dangerous characters afterward.

We will trace these patterns in TeamNotes, the team notes application used across this path.

## One rule across every interpreter

Any program that reads text and acts on it is an interpreter. Operating system shells split command lines into programs, flags, and chained commands. Template engines scan text for expressions to evaluate. Functions like `eval` execute text as application code.

When your server builds one flat string that mixes fixed instructions with outside input, the interpreter cannot tell where your code stops and the user's data begins. A safe API removes that ambiguity by passing structure and values through separate channels—or by avoiding the interpreter altogether.

```mermaid
flowchart LR
  subgraph unsafe["Unsafe: combined string"]
    u1["Instructions + untrusted text"] --> u2["Interpreter (shell, template, eval)"] --> u3["Data can act as instructions"]
  end
  subgraph safe["Safe: separated channels"]
    s1["Fixed API, binary, or template"] --> s3["Structured call (no shell / bound context)"]
    s2["Validated data values"] --> s3
    s3 --> s4["Values stay plain data"]
  end
```

## OS command injection: avoid the shell first

**OS command injection** occurs when an application builds an operating system command from untrusted text and hands it to a shell.

Suppose TeamNotes lets a team export a folder of notes as a ZIP archive. The safest move is to avoid calling an OS command at all. Every mainstream language ships with built-in filesystem and archive libraries. Calling a library function directly creates the ZIP file inside your process without ever starting a shell, so there is no shell grammar to misinterpret.

Sometimes an external program is genuinely unavoidable—for example, TeamNotes calls a dedicated PDF converter binary. When that happens, bypass the shell completely and pass the program name and each argument as a separate list item:

```text
// Unsafe: passes one combined string to a system shell
runShell("pdf-export " + exportName)

// Safe: invokes the binary directly with an argument list and shell disabled
runProcess(["pdf-export", "--", safeExportName], { shell: false })
```

Because no shell parses the command line, characters that normally chain or redirect shell commands are treated as ordinary text inside a single argument.

However, disabling the shell is not the whole story. Even with an argument list, **argument injection** can occur if an untrusted value begins with a hyphen and the target program mistakes it for a command-line flag. Pair shell-free calls with two simple guards: validate the value against a strict **allowlist** (such as a known format of letters, digits, and underscores), and place an end-of-options marker (`--`) before untrusted positional arguments when the tool supports it.

## Template injection: keep user data out of template source

**Server-side template injection** happens when untrusted input is concatenated into a template string itself instead of being passed in as a data value.

Suppose TeamNotes sends a customizable welcome email for each workspace. A template engine expects two separate things: a fixed template file written by developers, and a data object filled at run time.

```text
// Unsafe: untrusted teamName becomes part of the template source
renderString("Welcome to " + teamName + "!", {})

// Safe: fixed template file, untrusted value bound as data only
renderFile("welcome.tmpl", { teamName })
```

In the unsafe version, the engine parses `teamName` as template syntax, which can evaluate expressions on the server. In the safe version, the engine only reads `teamName` from the data context and renders it as text.

Never let untrusted users author or modify full server-side templates. If a product genuinely requires user-defined formatting, use a restricted, logic-less template engine or a simple placeholder mapping that cannot execute code or reach server objects.

## Dynamic code evaluation and expression languages

**Code injection** happens when an application passes untrusted text into a runtime evaluator such as `eval`, a dynamic script runner, or an expression language like Spring Expression Language (SpEL). (How SpEL works in Spring configuration is covered in [Configuration Properties, Profiles, and SpEL](/spring/configuration-properties-profiles-and-spel/).)

Suppose TeamNotes adds a simple rule feature so users can filter notes by age or tag. Passing a user-supplied expression string directly into `eval` or an expression evaluator hands the user the full power of your server runtime. Instead, model the allowed operations explicitly—for example, accept a structured filter object with a fixed allowlist of fields and operators—and evaluate it with ordinary, static application code.

## Why safe APIs beat manual escaping

Developers are often tempted to keep string concatenation and strip or escape "bad" characters. That approach is fragile for two reasons. First, every operating system, shell, template engine, and runtime has its own special characters and quoting rules, so escaping for the wrong target leaves gaps. Second, denylists that try to block dangerous characters almost always miss edge cases.

Safe APIs solve the problem structurally. The exact names vary by ecosystem—`ProcessBuilder` with an argument list in Java, `subprocess.run` with `shell=False` in Python, `execFile` in Node.js, or `exec.Command` in Go—but the principle is language-agnostic. As defense in depth, run the application and any helper binaries with **least privilege** so a mistake in one layer cannot reach the rest of the host.

## Recap

- Command, template, and code injection all stem from the same flaw: mixing untrusted data into text that an interpreter executes as instructions.
- To prevent OS command injection, prefer built-in language libraries over external commands; when an external binary is required, disable the shell, pass an argument list, validate against an allowlist, and guard against argument injection.
- To prevent server-side template injection, keep templates fixed in your codebase and pass user input only as bound data variables.
- Avoid `eval` and dynamic expression evaluators on untrusted text; use structured inputs and explicit allowlists instead.
- Safe APIs beat manual escaping because they separate instructions from data by design rather than relying on fragile character filtering.

## Sources

- OWASP Cheat Sheet Series, [OS Command Injection Defense Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html)
- OWASP Cheat Sheet Series, [Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Injection_Prevention_Cheat_Sheet.html)
- OWASP Top 10:2025, [A05:2025 Injection](https://top10.owasp.org/2025/A05_2025-Injection/)
- OWASP ASVS 5.0, [V1 Encoding and Sanitization (1.2.5, 1.3.2, 1.3.7)](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/en/0x10-V1-Encoding-and-Sanitization.md)
- MITRE CWE, [CWE-78: OS Command Injection](https://cwe.mitre.org/data/definitions/78.html), [CWE-77: Command Injection](https://cwe.mitre.org/data/definitions/77.html), and [CWE-94: Code Injection](https://cwe.mitre.org/data/definitions/94.html)
