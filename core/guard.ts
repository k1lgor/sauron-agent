export interface GuardOptions {
  reconTools: readonly string[];
  dispatchTool: string;
  budget: number;
}

export interface GuardBlock {
  block: true;
  reason: string;
}

export interface ReconGuard {
  reset(): void;
  readonly recon: number;
  readonly dispatches: number;
  check(tool: string, input: unknown): GuardBlock | null;
}

function targetOf(input: unknown): string {
  const record = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const raw = record.path ?? record.command ?? record.query ?? record.url ?? record.pattern ?? "";
  if (typeof raw !== "string" || raw.length === 0) return "that call";
  return raw.length > 80 ? raw.slice(0, 77) + "..." : raw;
}

export function createGuard(options: GuardOptions): ReconGuard {
  const reconTools = new Set(options.reconTools);
  let recon = 0;
  let dispatches = 0;

  return {
    reset() {
      recon = 0;
      dispatches = 0;
    },
    get recon() {
      return recon;
    },
    get dispatches() {
      return dispatches;
    },
    check(tool: string, input: unknown): GuardBlock | null {
      if (tool === options.dispatchTool) {
        dispatches += 1;
        return null;
      }
      if (!reconTools.has(tool)) return null;
      // Once a servant has been dispatched, reading is how it verifies and synthesizes.
      if (dispatches > 0) return null;
      if (recon < options.budget) {
        recon += 1;
        return null;
      }
      return {
        block: true,
        reason:
          "Sauron guard: the Eye sees direct recon call #" +
          (recon + 1) +
          " (" +
          String(tool) +
          ", " +
          targetOf(input) +
          ") with no servant dispatched. You are the Eye, not a worker: you command the Nine, " +
          "you do not gather facts with your own hands. Dispatch a ring-servant instead with a Ring " +
          "(TASK, BOUND, FORBIDDEN, EVIDENCE, RETURN): " +
          "nazgul-scout for a map with file:line, lore-master for past decisions, quartermaster for " +
          "dependencies and drift, eye to verify a claim. Recon (" +
          [...reconTools].join(", ") +
          ") stays open for a single lookup, or after a dispatch when you must check a servant's " +
          "evidence yourself. If this task truly is one lookup, say so — the budget resets " +
          "next turn.",
      };
    },
  };
}
