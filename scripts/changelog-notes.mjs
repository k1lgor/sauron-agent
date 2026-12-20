#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const version = String(process.argv[2] || "")
  .replace(/^v/, "")
  .trim();

if (!version) {
  console.error("Usage: node scripts/changelog-notes.mjs <version>");
  process.exit(1);
}

const file = path.join(ROOT, "CHANGELOG.md");
if (!fs.existsSync(file)) {
  console.error("CHANGELOG.md not found");
  process.exit(1);
}

const text = fs.readFileSync(file, "utf8");
const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const heading = new RegExp("^## \\[" + escaped + "\\](?: - .*)?$", "m");
const match = heading.exec(text);
if (!match) {
  console.error("No CHANGELOG.md section found for version " + version);
  process.exit(1);
}

const rest = text.slice(match.index + match[0].length);
const next = rest.search(/^(?:## \[|\[[^\]]+\]:)/m);
const body = (next >= 0 ? rest.slice(0, next) : rest).trim();
if (!body) {
  console.error("CHANGELOG.md section for version " + version + " is empty");
  process.exit(1);
}

process.stdout.write(body + "\n");
