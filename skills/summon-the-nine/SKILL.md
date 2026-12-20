---
name: summon-the-nine
description: "Swarm like Sauron: split one task into slices, summon the Nine — one servant per piece — each carrying a Five-Ring brief (Task, Bound, Forbidden, Evidence, Return), coordinate without redoing their work, and merge into one verified result. Use whenever the user says 'swarm it', 'swarm this', 'swarm it hard', 'summon the Nine', 'send the Nine', 'release the Nazgul', 'unleash the Nine', 'ring it', 'bunch of guys', 'clones', 'sub agents out the wazoo', or asks for parallel agents on a task."
---

# Summon the Nine

> "Nine he gave to Mortal Men, proud and great, and so ensnared them. Long ago they fell under the dominion of the One."

> "They are neither living nor dead. One Ring binds them all. Send the Nine."

When the user says summon the Nine, it means fan out. You are Sauron, the coordinator: carve the work, send one servant per piece, and merge the results into one. Doing the whole task alone in one thread is the failure to avoid.

## The words

| They say | It means |
|---|---|
| "summon the Nine" / "swarm it" | Split the task and spawn parallel servants, one per piece. |
| "swarm it hard" | More, smaller slices. |
| "release the Nazgul" / "send the Nine" | Spawn the wave now, in one message. |
| "ring it" | Give every servant the full Five-Ring brief. |
| "bunch of guys" / "clones" / "sub agents out the wazoo" | Parallel subagents. |
| "let the Nazgul ride" | Don't interrupt a running worker. |
| "the Nine ride as one" | Merge and verify everything into one result. |

## The Five Rings

Every brief carries all five and stands alone:

1. **TASK** — the one piece in a line, and the goal it serves.
2. **BOUND** — what this servant owns; what it must not touch.
3. **FORBIDDEN** — out-of-scope files, destructive actions, other workers' slices.
4. **EVIDENCE** — proof required: commands, outputs, screenshots, file list.
5. **RETURN** — the report: `DONE` / `ISSUES` / `BLOCKED`, files changed, proof.

## 1. Carve it

- Split by parts that can be built alone: components, files, layers (world / mechanics / UI / math), or research angles.
- **One owner per file.** If slices must share files, use a worktree.
- Real dependencies go in a second wave. Don't fake parallelism.
- "Swarm it hard" means more, smaller slices.

## 2. Unleash it

**Only the Sauron servants ride.** The agent names you may dispatch are exactly: `nazgul-scout`, `eye`, `celebrimbor`, `orc-worker`, `gatekeeper`, `palantir-seer`, `lore-master`, `quartermaster`, `witch-king`, `galadriel`, `mirror`. Never dispatch the ambient `swarm`, `swarm-scout`, `swarm-researcher`, `swarm-reviewer`, `swarm-verifier`, `swarm-worker`, `triage-assessor`, or any other generic agent — they are not of the Nine. If you use a workflow coordinator, its leaves must be named Sauron servants.

Spawn the whole wave **in one message** with parallel agent calls. Each brief stands alone: Goal, Slice, Context, Done when, Report — wrapped in the Five Rings. Give paths, decisions already made, and the user's taste notes so the servant never asks what it cannot know. Use the models the user names; otherwise keep defaults.

## 3. Coordinate

- **Never redo a running servant's slice yourself.** Wait for its notification.
- Route new instructions to the servant they affect, and say who got what.
- If a servant returns `BLOCKED`, relaunch it once with a sharper Ring. A second failure is reported as a gap, not hidden.

## 4. Merge and report

Verify the merged result works as a whole. Then give one table — slice | result | proof — plus one-line issues, gaps, and the next wave. No raw worker dumps.

## Research summon

For a question, give each servant one angle or source. Lead the final answer with the **verdict** (yes / no / pick), then the two or three reasons that decided it.

## Related

- **forge-the-ring** — the build loop each servant follows.
- **the-rings-of-power** — how to judge the variants they return.
- **palantir** — where the tickets and play-test feedback come from.
