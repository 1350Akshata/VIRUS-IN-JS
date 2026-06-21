# virus-in-js

> System diagnostics aggregator **and** a secure, sandboxed workspace file
> manager — with snapshots, integrity verification, version history, and an
> append-only audit trail. Zero runtime dependencies.

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![Dependencies](https://img.shields.io/badge/runtime%20deps-0-success)

---

## Why virus-in-js

A single, auditable tool that answers two questions safely:

1. **What is this machine doing?** — OS, CPU, memory, load, uptime, network, and
   a deliberately small environment-variable allowlist.
2. **Can I let a process touch files without it escaping?** — every file
   operation is confined to one sandbox directory and is hardened against path
   traversal, symlink escapes, null-byte tricks, oversized writes, and partial
   writes.

Everything runs on the Node.js standard library only. There is **nothing to
`npm install`** to use it (ESLint is a dev-only dependency for contributors).

---

## Quick start

```bash
git clone https://github.com/OWNER/REPO.git virus-in-js
cd virus-in-js
cp .env.example .env            # optional; sensible defaults otherwise

# System diagnostics (JSON)
node bin/cli.js diagnose

# Manage files inside the sandbox (./workspace by default)
node bin/cli.js manage create notes.txt "hello workspace"
node bin/cli.js manage read   notes.txt
node bin/cli.js manage update notes.txt "new content"
node bin/cli.js manage list

# Take + compare system snapshots
node bin/cli.js snapshot take baseline
node bin/cli.js snapshot list
node bin/cli.js snapshot compare <fileA.json> <fileB.json>

# Health, audit trail, integrity verification
node bin/cli.js health
node bin/cli.js audit --limit 20
node bin/cli.js verify
```

Install globally to get the `virus-in-js` command:

```bash
npm install -g .
virus-in-js diagnose
```

---

## Commands

| Command | Description |
| --- | --- |
| `diagnose [--verbose] [--format json\|text\|md] [--export <file>]` | Collect system info. `--verbose` adds host/PID/network/extended env. `--export` writes the report into the sandbox. |
| `manage list` | List files in the workspace (reserved internal files hidden). |
| `manage create <file> <content>` | Atomically create a file. |
| `manage read <file>` | Read a file (size-capped). |
| `manage update <file> <content>` | Update a file; previous content is versioned. |
| `manage delete <file>` | Delete a file; content is versioned first. Idempotent. |
| `manage versions <file>` | List historical versions of a file. |
| `snapshot take [label]` | Capture a verbose system snapshot. |
| `snapshot list` | List captured snapshots. |
| `snapshot compare <a> <b>` | Structural diff between two snapshots. |
| `watch [--seconds N]` | Watch the workspace for changes (auto-stops). |
| `health` | Health check (workspace writable + resource pressure). |
| `audit [--limit N]` | Print the audit trail. |
| `verify` | Verify files against the integrity manifest. |

Every file operation returns a structured result — `{ ok, action, ... }` on
success, `{ ok: false, action, error }` on failure. The CLI never leaks an
unhandled stack trace.

---

## Architecture

A thin CLI/HTTP surface over a reusable service layer. See
[ARCHITECTURE.md](./ARCHITECTURE.md) for full diagrams.

```text
bin/cli.js   ──► src/{sysInfo,fileManager,snapshot,watcher,report,health}.js
src/server.js ─►        │
                        ▼
        pathGuard ─► config (validated env)
        integrity / audit / logger (cross-cutting)
```

Embed it programmatically:

```js
const { fileManager, sysInfo } = require('virus-in-js');
await fileManager.createFile('demo.txt', 'hi');
const info = sysInfo.getSystemInfo({ verbose: false });
```

---

## Security

virus-in-js treats every path as hostile until proven safe. All checks live in
`src/pathGuard.js` and are exercised by `test/security.test.js`.

| Threat | Defence |
| --- | --- |
| **Path traversal** (`../../../etc/passwd`) | Resolve against `WORKSPACE_DIR`; reject anything not equal to or under it. |
| **Symlink escape** (incl. symlinked parent dirs) | `lstat` **every** path segment; reject if any is a symlink. |
| **Null-byte injection** (`bad\0.txt`) | Reject before path resolution. |
| **Arbitrary writes** | All writes confined to the sandbox; reserved internal files are immutable. |
| **Large-file / DoS** | `MAX_FILE_BYTES` enforced on every read **and** write. |
| **Partial writes / corruption** | Atomic write: temp file + `rename`. |
| **Env-var leakage** | Strict allowlist; sensitive keys only with `--verbose`. |
| **Tampering** | SHA-256 integrity manifest + `verify`; append-only audit log. |

> Operations route through a single validation middleware, so adding a new file
> command can never accidentally bypass the sandbox.

---

## Production readiness

- **Structured logging** — newline-delimited JSON to stdout/stderr, with
  automatic redaction of secret-looking keys (`logger.js`).
- **Config validation** — `config.js` fails fast on invalid `MAX_FILE_BYTES`,
  `LOG_LEVEL`, etc., and loads `.env` without overriding real env vars.
- **Health checks** — `virus-in-js health` and `GET /health` (503 when degraded).
- **Graceful shutdown** — `SIGINT`/`SIGTERM` close the watcher / HTTP server.
- **Error boundaries** — global `unhandledRejection` handler; file ops return
  results instead of throwing.
- **HTTP service** — `npm run serve` exposes `/health` and `/diagnose` for
  container/PaaS deployments.

---

## Deployment

```bash
# Docker
docker build -t virus-in-js .
docker run -p 3000:3000 -v virus-in-js-data:/data virus-in-js

# docker-compose
docker compose up --build
```

Also included: [`render.yaml`](./render.yaml) (Render) and
[`railway.json`](./railway.json) (Railway). Both run `node src/server.js` and
health-check `/health`.

---

## Testing

```bash
npm test               # node:test runner, all suites
npm run test:coverage  # with branch coverage
npm run lint           # ESLint
```

The suite covers unit (system info, CRUD, snapshots, watcher, logger, config,
report, integrity, health), integration (end-to-end workflow, concurrency,
export, CLI routing), and security (traversal, symlink, null-byte, permission)
scenarios.

---

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Runtime mode. |
| `LOG_LEVEL` | `info` | `error` / `warn` / `info` / `debug`. |
| `WORKSPACE_ROOT` | `./workspace` | Sandbox root for all file operations. |
| `MAX_FILE_BYTES` | `10485760` | Per-file size cap (1 B – 1 GiB). |
| `MAX_BACKUPS` | `10` | Versions kept per file. |
| `PORT` | `3000` | HTTP server port. |

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Path rejected: target escapes the workspace sandbox` | Path resolves outside `WORKSPACE_ROOT`. | Use a path relative to the workspace. |
| `Path rejected: symbolic links are not permitted` | A segment of the path is a symlink. | Use real directories inside the sandbox. |
| `File size limit exceeded` | Content/file exceeds `MAX_FILE_BYTES`. | Raise `MAX_FILE_BYTES` or shrink the file. |
| `ConfigError: MAX_FILE_BYTES must be an integer…` | Invalid env value. | Set a positive integer ≤ 1 GiB. |
| Watcher logs "Recursive watch unavailable" | Linux + Node < 20. | Expected; it falls back to non-recursive mode. Upgrade to Node 20+ for recursion. |
| `EACCES` on file ops | OS permissions on the workspace dir. | Fix directory ownership/permissions. |

### Common errors

- **`{ ok: false, error: "..." }`** — an expected, handled failure. Inspect
  `error`; the process still exits cleanly.
- **`EISDIR`** — you targeted a directory where a file was expected.
- **Port already in use** — another process holds `PORT`; change it or stop it.

---

## FAQ

**Does it have runtime dependencies?** No. Only Node's standard library. ESLint
is a dev-only dependency.

**Where do my files go?** Into `WORKSPACE_ROOT` (default `./workspace`).
Internal files (`.integrity.json`, `.audit.log`, `.snapshots/`, `.versions/`)
live there too and are hidden from `manage list`.

**Can I use it as a library?** Yes — `require('virus-in-js')` exposes the full
service layer.

**Why is branch coverage not literally 100%?** A few branches are OS signal
handlers and defensive fallbacks that can't be triggered deterministically in CI
without harming reliability. Coverage is high and every security path is tested.

**Which Node versions are supported?** Node 18+, tested in CI on 18/20/22 across
Linux, macOS, and Windows.

---

## License

[MIT](./LICENSE)
