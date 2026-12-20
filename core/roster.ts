import fs from "node:fs";
import path from "node:path";

export interface FrontmatterDoc {
  data: Record<string, string>;
  body: string;
  raw: string;
}

export function parseFrontmatter(raw: string): FrontmatterDoc {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw.trim(), raw };
  const data: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return { data, body: match[2].trim(), raw };
}

export interface AgentDef {
  name: string;
  description: string;
  tools: string[];
  model?: string;
  thinking?: string;
  allowedAgents: string[];
  body: string;
  file: string;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  body: string;
  file: string;
}

function splitList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function loadAgents(root: string): AgentDef[] {
  const dir = path.join(root, "agents");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const file = path.join(dir, name);
      const doc = parseFrontmatter(fs.readFileSync(file, "utf8"));
      return {
        name: doc.data.name ?? name.replace(/\.md$/, ""),
        description: doc.data.description ?? "",
        tools: splitList(doc.data.tools),
        model: doc.data.model,
        thinking: doc.data.thinking,
        allowedAgents: splitList(doc.data.allowedAgents),
        body: doc.body,
        file,
      };
    });
}

export function loadSkills(root: string): SkillDef[] {
  const dir = path.join(root, "skills");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => fs.existsSync(path.join(dir, name, "SKILL.md")))
    .sort()
    .map((id) => {
      const file = path.join(dir, id, "SKILL.md");
      const doc = parseFrontmatter(fs.readFileSync(file, "utf8"));
      return {
        id,
        name: doc.data.name ?? id,
        description: doc.data.description ?? "",
        body: doc.body,
        file,
      };
    });
}
