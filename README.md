# System Diagnostics & Workspace File Manager

A dependency-free Node.js CLI utility for **inspecting local system diagnostics** and **safely managing text/code files** inside a controlled workspace directory.

---

## Features

| Capability | Details |
| --- | --- |
| System diagnostics | OS, CPU, hostname, Node.js, memory, load, uptime, and safe env values |
| Health indicators | Colour-coded memory and CPU-load status (OK / WATCH / LOW / HIGH) |
| Workspace CRUD | Create, read, update, delete, and list files |
| Directory traversal guard | Rejects any path that resolves outside `WORKSPACE_DIR` |
| Atomic writes | Temp-file + rename prevents half-written files |
| Automatic backups | Timestamped `.bak` before every overwrite or update |
| Dry-run mode | Preview create/update without touching disk |
| Diff preview | LCS-based line diff shown before every update |
| File size guard | Rejects reads and writes larger than 10 MB |
| Symlink guard | Rejects symlink parents and targets before file operations |
| Terminal sanitization | Escapes control characters before printing file content or diffs |
| Friendly errors | Structured `{ ok, action, error }` — never unhandled exceptions |
| No dependencies | Only built-in Node.js modules (`os`, `fs/promises`, `path`, `readline`) |

---

## Project Structure

```text
.
├── index.js        CLI entry point and command router
├── sysInfo.js      System diagnostics collector
├── fileManager.js  Safe workspace file CRUD controller
└── README.md
```

---

## Architecture & Code Flow

```text
User CLI Input (process.argv)
     │
     ▼
index.js  ── parseArgs()
     │
     ├── mode = "diagnose"
     │        │
     │        ▼
     │     sysInfo.js ── getSystemInfo()
     │        │   ├── os.platform/release/type/arch
     │        │   ├── process.arch / process.version / process.pid
     │        │   ├── os.hostname / os.homedir / os.tmpdir
     │        │   ├── os.totalmem / os.freemem / os.loadavg / os.uptime
     │        │   ├── os.cpus()  → count, model, per-core speeds
     │        │   ├── os.networkInterfaces() → external addresses only
     │        │   └── safe process.env allowlist (PATH NODE_ENV USER USERNAME SHELL TZ)
     │        │
     │        └── index.js formats output
     │               ├── text  → coloured table with health badges
     │               ├── json  → JSON.stringify(report, null, 2)
     │               └── --export <file.md|.json> → fileManager.createFile()
     │
     └── mode = "manage"
              │
              ├── list                  → fileManager.listFiles()
              ├── create <path> <text>  → fileManager.createFile()
              ├── read   <path>         → fileManager.readFile()
              ├── update <path> <text>  → fileManager.updateFile()  + diff + confirm
              ├── delete <path>         → fileManager.deleteFile()
              └── (no subcommand)       → interactive readline loop
```

Every metric in `sysInfo.js` is individually wrapped in `safelyRead()`.  
Every file operation in `fileManager.js` returns `{ ok, action, ... }` — never throws to the caller.

---

## Requirements

- **Node.js 18+** (uses `fs/promises`, `Array.at`, optional chaining)
- No `npm install` needed — zero external dependencies

---

## Installation

```bash
cd "VIRUS IN JS"
node index.js
```

> **Note:** file names in this project are case-sensitive (e.g. `snapshot.js`, `watcher.js`,
> `package.json`). Make sure any local copies or git checkouts preserve exact casing —
> Windows/NTFS is case-insensitive and will mask mismatches that break the app on
> Linux/macOS.

---

## Usage

### Show help

```powershell
node index.js
```

### Diagnostics — text table

```powershell
node index.js diagnose
node index.js diagnose --format text
```

### Diagnostics — JSON

```powershell
node index.js diagnose --format json
node index.js diagnose --format json --verbose
```

### Export diagnostics

```powershell
node index.js diagnose --export system-report.md
node index.js diagnose --format json --export system-report.json
node index.js diagnose --format json --verbose --export verbose-report.json
```

Default diagnostic exports omit sensitive host details. Use `--verbose` only when expanded values such as network interfaces, process ID, executable path, full `PATH`, and CPU model are intentional.

### Manage — interactive

```powershell
node index.js manage
```

Prompts for action → path → content → dry-run → confirmation.

### Manage — subcommands

```powershell
# List all files in the workspace
node index.js manage list

# Create
node index.js manage create notes.txt "hello workspace"
node index.js manage create notes.txt "hello" --dry-run
node index.js manage create notes.txt "hello" --no-backup

# Read
node index.js manage read notes.txt

# Update (shows diff, asks for confirmation)
node index.js manage update notes.txt "new content"
node index.js manage update notes.txt "new content" --dry-run
node index.js manage update notes.txt "new content" --yes
node index.js manage update notes.txt "new content" --no-backup

# Delete
node index.js manage delete notes.txt
```

---

## Diagnostics output fields

| Field | Source |
| --- | --- |
| OS Platform | `os.platform()` |
| OS Release | `os.release()` |
| OS Type | `os.type()` |
| CPU Architecture | `process.arch` |
| CPU Count | `os.cpus().length` |
| CPU Model | `os.cpus()[0].model` when `--verbose` is used |
| Hostname | `os.hostname()` |
| Node.js Version | `process.version` |
| Process PID | `process.pid` when `--verbose` is used |
| Total Memory | `os.totalmem()` |
| Free Memory | `os.freemem()` (+ health badge) |
| Load Average | `os.loadavg()` 1/5/15-min (+ health badge) |
| Uptime | `os.uptime()` |
| Home Directory | `os.homedir()` |
| Temp Directory | `os.tmpdir()` |
| Network Interfaces | `os.networkInterfaces()` when `--verbose` is used |
| NODE_ENV / TZ / LANG | default `process.env` allowlist |
| PATH / USER / USERNAME / SHELL / TERM | extended `process.env` allowlist when `--verbose` is used |

### Health badges

| Badge | Meaning |
| --- | --- |
| `[OK]` (green) | Resource is healthy |
| `[WATCH]` (yellow) | Approaching a limit |
| `[LOW]` (red) | Free memory critically low |
| `[HIGH]` (red) | CPU load critically high |
| `[N/A]` (dim) | Metric unavailable |

---

## Safety & edge-case handling

### Directory traversal defence

`fileManager.js` resolves every user-supplied path against `WORKSPACE_DIR`:

```js
const WORKSPACE_DIR = path.resolve(__dirname);
```

The resolved result must equal `WORKSPACE_DIR` or start with `WORKSPACE_DIR + path.sep`.  
This blocks `../`, absolute escape paths, and null-byte injection.

Parent directories and existing target files are checked with `lstat()`. Symbolic links are rejected so a link inside the workspace cannot redirect file operations outside the workspace. Parent directories are created one segment at a time, and dry-runs do not create missing folders.

### Null-byte rejection

Paths containing `\0` are rejected before `path.resolve()` is called — some older runtimes truncate at null bytes.

### File size guard

Both reads and writes are capped at **10 MB**.  
`readFile` checks `stat.size` before loading; `createFile`/`updateFile` check `Buffer.byteLength(content)`.

### Atomic writes

```
write → temp file in same directory
rename temp → target  (atomic on POSIX, best-effort on Windows)
cleanup temp on failure
```

This prevents leaving a half-written file if the process is killed mid-write.

### Automatic backups

Before any overwrite or update:

```
notes.txt.2026-06-20T07-00-00-000Z.bak
```

Use `--no-backup` for create/update operations when retaining prior file contents would be inappropriate.

### Graceful metric fallbacks

`safelyRead()` catches both synchronous throws and invalid return values.  
Missing or restricted metrics show `N/A`; they never crash the report.

### Safe environment allowlist

Only explicitly listed keys are exposed:

```
NODE_ENV  TZ  LANG
```

Extended keys are exposed only with `--verbose`:

```
PATH  USER  USERNAME  SHELL  TERM
```

### Terminal output sanitization

File content, diff lines, paths, and error details are sanitized before printing so embedded terminal control characters cannot spoof or hide CLI output.

### Structured error objects

```json
{
  "ok": false,
  "action": "readFile",
  "error": {
    "message": "The requested file does not exist.",
    "code": "ENOENT",
    "path": "/absolute/path/to/file.txt",
    "detail": "…raw Node.js error message…"
  }
}
```

Covered error codes: `ENOENT`, `EACCES`, `EPERM`, `EISDIR`, `ENOSPC`, `EMFILE`, `EEXIST`, `ENAMETOOLONG`.

### Idempotent delete

Deleting a file that does not exist returns `ok: true` with `deleted: false` and a note, rather than an error.

### TTY-aware colour output

ANSI colour codes are stripped automatically when stdout is not a TTY (piped to a file or another process).

### Bounded diff preview

Large update previews are intentionally omitted when the line comparison would require too much memory. The update still requires confirmation unless `--yes` is provided.

---

## Module API

### sysInfo.js

```js
const { getSystemInfo } = require('./sysInfo');

const info = getSystemInfo();
// Returns a fully-structured snapshot; every field individually guarded.
```

### fileManager.js

```js
const {
  createFile, readFile, updateFile, deleteFile, listFiles,
} = require('./fileManager');

await createFile('example.txt', 'content', { dryRun: true });
await readFile('example.txt');
await updateFile('example.txt', 'new content');
await deleteFile('example.txt');
await listFiles();
```

All functions return `{ ok: boolean, action: string, ...details }`.  
On error: `{ ok: false, action, error: { message, code, path, detail? } }`.

---

## Notes

- All file paths should be relative to the project workspace directory.
- The `.bak` files accumulate over time — clean them up manually when no longer needed.
- The `--yes` flag skips the update confirmation prompt; use it only in automated pipelines.
- Set `NODE_ENV=development` to see full stack traces on unexpected CLI failures.
