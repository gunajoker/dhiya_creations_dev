// Keeps docs in sync automatically.
//   node docs-sync.js mark   (PostToolUse on Write|Edit) remember that a non-README file changed
//   node docs-sync.js check  (Stop) if something changed, ask Claude to run the docs-keeper agent once
// State lives in the OS temp folder, so no marker files appear in the project.
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const mode = process.argv[2];
let input = "";
process.stdin.on("data", (d) => (input += d)).on("end", () => {
  let data = {};
  try { data = JSON.parse(input || "{}"); } catch (e) { /* ignore bad input */ }

  const root = process.env.CLAUDE_PROJECT_DIR || data.cwd || process.cwd();
  const key = crypto.createHash("sha1").update(path.resolve(root).toLowerCase()).digest("hex").slice(0, 12);
  const marker = path.join(os.tmpdir(), "claude-docs-dirty-" + key + ".json");

  const readList = () => {
    try { return JSON.parse(fs.readFileSync(marker, "utf8")); } catch (e) { return []; }
  };

  if (mode === "mark") {
    const file = data.tool_input && data.tool_input.file_path;
    if (!file) return;
    if (path.basename(file).toLowerCase() === "readme.md") return; // docs-keeper's own output
    const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join("/");
    if (rel.startsWith("..")) return; // outside the project
    const list = readList();
    if (!list.includes(rel)) list.push(rel);
    fs.writeFileSync(marker, JSON.stringify(list));
    return;
  }

  if (mode === "check") {
    if (!fs.existsSync(marker)) return;
    const list = readList();
    fs.unlinkSync(marker); // clear first so this can never loop
    if (data.stop_hook_active || list.length === 0) return;
    process.stdout.write(JSON.stringify({
      decision: "block",
      reason:
        "Files changed this turn: " + list.join(", ") + ". " +
        "Before finishing, run the docs-keeper agent (Agent tool, subagent_type \"docs-keeper\") " +
        "to update the README.md of each affected folder, and the root README.md only if the project " +
        "description or top-level structure changed. Then reply with a one-line summary."
    }));
  }
});
