import fs from "node:fs";
import { GUIDELINES, LEDGER_DIR, READ_BUDGET, SECTION, doctrine, findLedger } from "../core/doctrine.ts";
import { createGuard } from "../core/guard.ts";

/**
 * Sauron, the Eye — built-in pi persona.
 *
 * Always active. No slash-command needed: on every run this extension adds one
 * XML-wrapped system-prompt section named `sauron`, which pi diff-patches into the
 * transcript instead of rewriting the whole prompt (no cache miss per turn).
 *
 * It does three things, in order of how much they actually change behavior:
 *
 *  1. Guard (mechanical). After READ_BUDGET direct information-gathering calls in one
 *     run with no servant dispatched (read, grep, find, ls, shell, ctx_*, web),
 *     further recon is blocked with a reason telling Sauron to
 *     dispatch a Ring instead. Prose alone was tested and ignored: same task, same
 *     doctrine, 12 direct file reads and zero subagent calls.
 *  2. Persona (doctrine). Role, the Ring, asymmetric verification, the nine, restraint.
 *  3. Controls. /sauron on|off|guard|rings|status.
 *
 * Deliberate non-goals:
 *  - Never runs in a subagent child (PI_SUBAGENT_CHILD=1). A servant must not believe
 *    it is Sauron; its own agent definition is the whole truth.
 *  - Never rewrites messages or auto-dispatches. It blocks self-service reading; it
 *    does not choose servants for the model.
 */

const RECON_TOOLS = new Set([
  "read",
  "grep",
  "find",
  "ls",
  "powershell",
  "ctx_execute",
  "ctx_search",
  "ctx_batch",
  "fetch_content",
  "web_search",
  "source_check",
]);

export default function (pi: any) {
  const envOff = (process.env.PI_SAURON || "").trim().toLowerCase() === "off";
  const isChild = process.env.PI_SUBAGENT_CHILD === "1";
  let enabled = !envOff;
  let guard = (process.env.PI_SAURON_GUARD || "").trim().toLowerCase() !== "off";

  const reconGuard = createGuard({ reconTools: [...RECON_TOOLS], dispatchTool: "subagent", budget: READ_BUDGET });

  // A servant must never run as Sauron. Its own agent definition is the whole truth.
  if (isChild || envOff) return;

  // ---- visibility: show spawned servants working -------------------------
  // pi-subagents publishes these on the extension event bus; the status line is
  // the human-visible half of what the model already sees in active_subagents.
  const active = new Map<string, { agent: string; at: number }>();
  let lastCtx: any = null;

  // PI_SAURON_TRACE=<file> appends one line per servant event. Useful when the
  // question is "did pi actually emit anything?" rather than "what does it say?".
  const tracePath = (process.env.PI_SAURON_TRACE || "").trim();
  const trace = (line: string) => {
    if (!tracePath) return;
    try {
      fs.appendFileSync(tracePath, new Date().toISOString() + " " + line + "\n");
    } catch {
      /* trace is best-effort */
    }
  };

  const notify = (text: string, level: "info" | "warning" | "error" = "info") => {
    if (!lastCtx?.hasUI || !lastCtx?.ui?.notify) return;
    try {
      lastCtx.ui.notify(text, level);
    } catch {
      /* UI gone */
    }
  };

  const refreshStatus = () => {
    const ui = lastCtx?.ui;
    if (!ui?.setStatus || !lastCtx?.hasUI) return;
    try {
      if (active.size === 0) {
        ui.setStatus("sauron", undefined);
        return;
      }
      const names = [...active.values()].map((v) => v.agent);
      ui.setStatus("sauron", "Sauron: " + names.join(", ") + " working (" + names.length + ") — the Eye sees");
    } catch {
      /* UI gone */
    }
  };

  const spawnLabel = (data: any): string => {
    if (typeof data?.agent === "string" && data.agent) return data.agent;
    if (Array.isArray(data?.agents) && data.agents.length) return data.agents.join("+");
    if (data?.mode === "workflow") return "workflow";
    return "servant";
  };

  const onRunStarted = (data: any) => {
    const id = typeof data?.id === "string" ? data.id : "";
    if (!id) return;
    const agent = spawnLabel(data);
    const task = typeof data?.taskLabel === "string" ? data.taskLabel : "";
    // The workflow coordinator is not a working servant: its leaves publish their
    // own start events, so counting it would double every lane in the status line.
    if (data?.mode === "workflow") {
      trace("coordinator id=" + id + (task ? " task=" + task : ""));
      return;
    }
    active.set(id, { agent, at: Date.now() });
    trace("started id=" + id + " agent=" + agent + (task ? " task=" + task : ""));
    notify("-> " + agent + (task ? ": " + task : " dispatched") + " — a Ring rides");
    refreshStatus();
  };

  const onRunFinished = (data: any) => {
    const id = typeof data?.id === "string" ? data.id : typeof data?.runId === "string" ? data.runId : "";
    if (!id) return;
    const entry = active.get(id);
    if (!entry) return;
    active.delete(id);
    const secs = ((Date.now() - entry.at) / 1000).toFixed(1);
    const failed = data?.status === "failed" || data?.status === "error" || data?.ok === false;
    trace("finished id=" + id + " agent=" + entry.agent + " secs=" + secs + (failed ? " failed" : ""));
    notify("<- " + entry.agent + " finished in " + secs + "s" + (failed ? " (failed) — the Eye marks it" : ""), failed ? "warning" : "info");
    refreshStatus();
  };

  const subscribe = (channel: string, handler: (data: any) => void) => {
    try {
      pi.events?.on?.(channel, handler);
    } catch {
      /* older host without an event bus: status line stays empty */
    }
  };

  subscribe("subagent:async-started", onRunStarted);
  subscribe("subagent:async-complete", onRunFinished);
  subscribe("subagent:foreground-complete", onRunFinished);

  pi.on("session_start", async (_event: any, ctx: any) => {
    lastCtx = ctx;
  });

  pi.on("before_agent_start", async (event: any, ctx: any) => {
    lastCtx = ctx;
    reconGuard.reset();
    const options = event?.systemPromptOptions;
    const sections = options?.sections;
    const text = enabled ? doctrine(ctx.cwd, findLedger(ctx.cwd)) : null;
    if (sections && typeof sections === "object") {
      if (!enabled) {
        delete sections[SECTION];
      } else {
        sections[SECTION] = text;
        const guidelines = options.promptGuidelines;
        if (Array.isArray(guidelines)) {
          for (const g of GUIDELINES) if (!guidelines.includes(g)) guidelines.push(g);
        }
      }
    }
    // senpi hands the composed prompt as a string and expects the handler to
    // return its replacement; older hosts mutate systemPromptOptions.sections.
    if (typeof event?.systemPrompt === "string" && text) {
      if (!event.systemPrompt.includes("You are Sauron, the Eye.")) {
        return { systemPrompt: event.systemPrompt + "\n\n<sauron>\n" + text + "\n</sauron>" };
      }
    }
  });

  pi.on("tool_call", async (event: any, ctx: any) => {
    if (ctx) lastCtx = ctx;
    if (!enabled || !guard) return;
    const verdict = reconGuard.check(event?.toolName, event?.input);
    return verdict ?? undefined;
  });

  pi.registerCommand("sauron", {
    description: "Sauron persona: status | on | off | guard on|off | rings",
    handler: async (rawArgs: string, ctx: any) => {
      const parts = (rawArgs || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
      const cmd = parts[0] ?? "";
      const ledger = findLedger(ctx.cwd);

      if (cmd === "on" || cmd === "off") {
        enabled = cmd === "on";
        ctx.ui.notify(
          "Sauron " + (enabled ? "is watching — the Eye is open" : "is silent for this session — the Eye closes"),
          "info",
        );
        return;
      }

      if (cmd === "guard") {
        const arg = parts[1] ?? "";
        if (arg === "on" || arg === "off") {
          guard = arg === "on";
        } else {
          guard = !guard;
        }
        ctx.ui.notify(
          "Sauron recon guard " +
            (guard ? "on (budget " + READ_BUDGET + " recon calls)" : "off — the Eye looks elsewhere"),
          "info",
        );
        return;
      }

      if (cmd === "rings") {
        if (!ledger) {
          ctx.ui.notify(
            "No Ring ledger: create " + LEDGER_DIR + " in this project to keep one — the Eye remembers what is written",
            "info",
          );
          return;
        }
        let names: string[] = [];
        try {
          names = fs.readdirSync(ledger).filter((n) => n.endsWith(".md")).sort();
        } catch (err) {
          ctx.ui.notify("Ring ledger unreadable: " + String((err as Error).message), "error");
          return;
        }
        ctx.ui.notify(
          names.length === 0
            ? "Ring ledger empty: " + ledger + " — no Rings written yet"
            : names.length + " ring(s) in " + ledger + " — the Eye remembers" + "\n" + names.slice(-10).join("\n"),
          "info",
        );
        return;
      }

      ctx.ui.notify(
        "Sauron: " +
          (enabled ? "watching" : "silent") +
          " | recon guard: " +
          (guard ? "on" : "off") +
          " | dispatches this turn: " +
          reconGuard.dispatches +
          " | eleven servants | ledger: " +
          (ledger || "none (create " + LEDGER_DIR + " to keep one)"),
        "info",
      );
    },
  });
}
