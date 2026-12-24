[<- Back to .claude](../README.md)

# hooks

Scripts that Claude Code runs automatically, wired up in [../settings.json](../settings.json).

| File | Description |
|------|-------------|
| `docs-sync.js` | `mark` (after Write/Edit) records which files changed, ignoring README.md. `check` (when Claude finishes) asks Claude once to run the `docs-keeper` agent if anything was marked. Needs Node.js. |

## How the docs hook works

1. Claude edits or writes a file -> `mark` notes it (README.md edits and files outside the project are ignored).
2. Claude is about to finish -> `check` sees the note, clears it, and tells Claude to run `docs-keeper`.
3. `docs-keeper` updates the affected folder READMEs; its README edits are ignored, so it cannot trigger itself in a loop.

Limits: it only sees Write and Edit tool calls. Folders or files created or removed through shell commands (mkdir, mv, rm) are not detected; ask for `docs-keeper` manually after those. The pending-change note is kept in the OS temp folder, not in the project.

To turn it off, remove the `hooks` entries from [../settings.json](../settings.json) or run `/hooks`.
