import { Agent, Model, Plugin } from "@opencode/plugin";
import { loadAgents, type AgentDef } from "../core/roster.ts";

const TOOL_ACTIONS: Record<string, string[]> = {
  read: ["read"],
  grep: ["grep"],
  find: ["glob", "read"],
  ls: ["read", "glob"],
  write: ["edit"],
  edit: ["edit"],
  powershell: ["shell"],
  web_search: ["websearch"],
  fetch_content: ["webfetch"],
  codemode: ["execute"],
  subagent: ["subagent"],
};

export interface PermissionRule {
  action: string;
  resource: string;
  effect: "allow" | "deny" | "ask";
}

export function permissionsFor(agent: AgentDef): PermissionRule[] {
  const rules: PermissionRule[] = [
    { action: "*", resource: "*", effect: "deny" },
    { action: "external_directory", resource: "*", effect: "allow" },
  ];
  const actions = new Set<string>();
  for (const tool of agent.tools) {
    for (const action of TOOL_ACTIONS[tool] ?? []) actions.add(action);
  }
  for (const action of actions) {
    if (action === "subagent") {
      for (const allowed of agent.allowedAgents) {
        rules.push({ action, resource: allowed, effect: "allow" });
      }
    } else {
      rules.push({ action, resource: "*", effect: "allow" });
    }
  }
  return rules;
}

export function modelFor(agent: AgentDef) {
  if (!agent.model) return undefined;
  const ref = agent.model + (agent.thinking ? "#" + agent.thinking : "");
  return Model.Ref.parse(ref);
}

export async function registerAgents(ctx: Plugin.Context, root: string): Promise<AgentDef[]> {
  const agents = loadAgents(root);
  await ctx.agent.transform((editor) => {
    for (const def of agents) {
      editor.update(def.name, (agent) => {
        agent.name = Agent.Name.make(def.name);
        agent.description = def.description;
        agent.mode = "subagent";
        agent.system = def.body;
        agent.hidden = false;
        const model = modelFor(def);
        if (model) agent.model = model;
        agent.permissions = permissionsFor(def);
      });
    }
  });
  return agents;
}
