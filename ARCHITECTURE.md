# Architecture

virus-in-js is a small, layered, dependency-free Node.js tool. The design favours
a thin CLI/HTTP surface over a reusable **service layer** so the same logic can
be driven from a terminal, a container, or another Node program.

## Layers

```mermaid
flowchart TD
  subgraph Entrypoints
    CLI[bin/cli.js<br/>command router]
    HTTP[src/server.js<br/>HTTP server]
  end

  subgraph Services["Service layer (src/)"]
    SI[sysInfo.js]
    FM[fileManager.js]
    SNAP[snapshot.js]
    WATCH[watcher.js]
    REP[report.js]
    HEALTH[health.js]
  end

  subgraph Cross["Cross-cutting"]
    CFG[config.js<br/>validated env]
    LOG[logger.js<br/>structured JSON]
    GUARD[pathGuard.js<br/>security middleware]
    INTEG[integrity.js]
    AUDIT[audit.js]
  end

  CLI --> SI & FM & SNAP & WATCH & HEALTH & REP
  HTTP --> HEALTH & SI & REP
  FM --> GUARD --> CFG
  FM --> INTEG & AUDIT
  SNAP --> SI & AUDIT
  SI -. reads .-> CFG
  Services --> LOG
  Cross --> CFG
```

## Request flow — a file write

```mermaid
sequenceDiagram
  participant U as User (CLI/HTTP)
  participant FM as fileManager
  participant G as pathGuard
  participant FS as filesystem
  participant I as integrity
  participant A as audit

  U->>FM: createFile(path, content)
  FM->>FM: reserved-name + size checks
  FM->>G: validatePath(path)
  G->>G: null-byte / sandbox / per-segment symlink checks
  G-->>FM: safe absolute path
  FM->>FS: write temp file
  FM->>FS: atomic rename -> target
  FM->>I: update SHA-256 manifest
  FM->>A: append audit entry
  FM-->>U: { ok: true, action, path }
```

## Why these patterns

| Pattern | Where | Why it earns its keep |
| --- | --- | --- |
| **Service layer barrel** (`src/index.js`) | every module | one import to embed virus-in-js in another app; CLI/HTTP are thin adapters |
| **Validation middleware** (`pathGuard`) | all file ops | security rules live in exactly one place and are independently testable |
| **Cross-cutting singletons** (`config`, `logger`) | everywhere | configuration is validated once at startup; logging is uniform NDJSON |
| **Result objects** (`{ ok, action, ... }`) | file ops | callers never deal with thrown exceptions on expected error paths |

Patterns deliberately **not** adopted: a full plugin system, an event bus, or a
DI container would add indirection without benefit at this size. The barrel +
middleware split already gives testability and extension points.
