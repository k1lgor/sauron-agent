import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const failures: string[] = [];
function check(name: string, ok: boolean, detail?: string) {
  console.log((ok ? "PASS " : "FAIL ") + name + (ok || !detail ? "" : " :: " + detail));
  if (!ok) failures.push(name);
}

const ROOT = path.join(import.meta.dir, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const changelogPath = path.join(ROOT, "CHANGELOG.md");
const changelog = fs.existsSync(changelogPath) ? fs.readFileSync(changelogPath, "utf8") : "";

check("CHANGELOG.md exists", changelog.length > 0);
check("CHANGELOG has Unreleased section", /^## \[Unreleased\]$/m.test(changelog));
check("CHANGELOG has current version section", new RegExp("^## \\[" + pkg.version.replace(/\./g, "\\.") + "\\]", "m").test(changelog));
check("package.json ships CHANGELOG.md", Array.isArray(pkg.files) && pkg.files.includes("CHANGELOG.md"));
check("package.json bin points to CLI", pkg.bin?.["sauron-agent"] === "bin/sauron-agent.mjs");

const notes = spawnSync("node scripts/changelog-notes.mjs " + pkg.version, { cwd: ROOT, encoding: "utf8", shell: true, timeout: 30000 });
check("changelog-notes extracts current version", notes.status === 0 && notes.stdout.trim().length > 20, (notes.stdout || "") + (notes.stderr || ""));
check("changelog-notes output excludes link references", !/^\[[^\]]+\]:/m.test(notes.stdout || ""), notes.stdout || "");

const missing = spawnSync("node scripts/changelog-notes.mjs 99.99.99", { cwd: ROOT, encoding: "utf8", shell: true, timeout: 30000 });
check("changelog-notes fails for missing version", missing.status !== 0);

console.log(failures.length === 0 ? "ALL PASS" : failures.length + " FAILED");
process.exit(failures.length === 0 ? 0 : 1);
