#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "agents");
const OUT = path.join(ROOT, "codex", "agents");
const checkOnly = process.argv.includes("--check");

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw.trim() };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return { data, body: match[2].trim() };
}

function toToml(file) {
  const raw = fs.readFileSync(path.join(SRC, file), "utf8");
  const { data, body } = parseFrontmatter(raw);
  const name = data.name || file.replace(/\.md$/, "");
  const description = data.description || "";
  const effort = data.thinking || "low";
  if (body.includes("'''")) throw new Error(file + ": body contains triple single quotes");
  return [
    "name = " + JSON.stringify(name),
    "description = " + JSON.stringify(description),
    "model_reasoning_effort = " + JSON.stringify(effort),
    "developer_instructions = '''",
    body,
    "'''",
    "",
  ].join("\n");
}

const expected = new Map();
for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith(".md")).sort()) {
  const name = file.replace(/\.md$/, "");
  expected.set(name + ".toml", toToml(file));
}

if (checkOnly) {
  const problems = [];
  for (const [file, content] of expected) {
    const target = path.join(OUT, file);
    if (!fs.existsSync(target)) problems.push("missing " + file);
    else if (fs.readFileSync(target, "utf8") !== content) problems.push("stale " + file);
  }
  if (fs.existsSync(OUT)) {
    for (const file of fs.readdirSync(OUT).filter((f) => f.endsWith(".toml"))) {
      if (!expected.has(file)) problems.push("unexpected " + file);
    }
  }
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log("codex agents in sync: " + expected.size);
  process.exit(0);
}

fs.mkdirSync(OUT, { recursive: true });
for (const [file, content] of expected) fs.writeFileSync(path.join(OUT, file), content);
for (const file of fs.readdirSync(OUT).filter((f) => f.endsWith(".toml"))) {
  if (!expected.has(file)) fs.rmSync(path.join(OUT, file));
}
console.log("wrote " + expected.size + " codex agent files to codex/agents");
