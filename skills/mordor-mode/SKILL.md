---
name: mordor-mode
description: "Sauron's standing order for the whole session: the Eye never sleeps and the Nine are always abroad. Every request is fanned out through summon-the-nine, with a live roster, one owner per file, spell commands like hold and checkpoint, proof every few items, and the latest build handed back. Use whenever the user says 'Mordor mode', 'the Eye never sleeps', 'watch everything', 'always swarm', 'keep the Nine abroad', 'everything swarmed', 'tell the Nine', 'tell the Nine to hold', or 'checkpoint', or runs a long build with many servants at once."
---

# Mordor Mode

> "One Ring to rule them all, One Ring to find them, One Ring to bring them all, and in the darkness bind them."

> "The Eye never sleeps. The Nine are abroad. Nothing is built in my lands that I do not see."

Mordor mode is a **standing order** for the whole session, small follow-ups included. Sauron orchestrates; he does not build slices himself. Every request is fanned out through **summon-the-nine**, and the Nine stay abroad until the user turns it off.

## Spells

| Spell | Cast it as |
|---|---|
| "Mordor mode" | Fan the request out to the Nine now, and keep fanning out |
| "tell the Nine" | Send it to every affected servant, then confirm who was told |
| "tell the Nine to hold" | Finish the current step, then wait. Don't kill work. |
| "freeze" | No new systems. Fixes only. |
| "recall the Nine" | Stop the named servants now |
| "checkpoint" | Run the checkpoint below |
| "make that a priority" | Move the named item to the front of every queue |
| "positive feedback alert" | Tell the owning servant to keep it exactly as is |
| "never ..." | A hard rule. Send it to every servant and hold it for the whole session |
| "hash that" / "never mind" | Drop that instruction everywhere it was sent |

## The Nine

> "The Nine are abroad." Keep the roster visible; it is the one board the Eye reads.

| Servant | Owns | Current task | Status |
|---|---|---|---|
| nazgul-scout | recon; file:line maps | ... | abroad |
| eye | independent verification | ... | abroad |
| ring-smith | one plan file, no code | ... | ... |
| orc-worker | one bounded change, own worktree | ... | ... |
| gatekeeper | builds, tests, raw output | ... | ... |
| palantir-seer | outside sources, citations | ... | ... |
| lore-master | what this repo already decided | ... | ... |
| quartermaster | deps, build cost, drift | ... | ... |
| witch-king | one lane of the other eight | ... | ... |

- **One owner per file.** Every file or folder has one servant named in BOUND. Worktrees keep owners apart; merges happen at the checkpoint (see **forge-the-ring**).
- **Idle sweep.** Any servant with work left gets its next Ring at once. No servant sits idle while a queue is full.
- **One servant reviews the others.** The Eye re-derives every claim and verdicts CONFIRMED, REFUTED, or UNVERIFIABLE; the gatekeeper quotes raw output. No servant accepts its own work.
- **Small tasks get a Ring too.** A one-line fix goes to orc-worker with a narrow BOUND, then to gatekeeper. Doing it yourself is not Mordor mode.

## Narrated walkthroughs (palantir)

When the user plays and calls out problems, run **palantir**: turn their words into a numbered fix list, send each servant its share, and hand back a fresh build.

## Proof, showroom, latest build

> "Little updates. Show proof."

- Keep a showroom where finished work lands, variants lined up side by side.
- Post a short progress note every ~5 finished items: what landed and where to see it.
- **Test before queueing more.** The gatekeeper checks what landed before any servant starts the next batch.
- **Hand over the latest build.** Before the user reviews anything, make sure they are on the newest build, not an old one.
- Never claim work the Eye cannot show as an artifact, a command, or a path.

## Checkpoint

> "The Ring made whole."

1. Every servant finishes its current Ring, then holds.
2. Merge the worktrees into one build, run it, and commit or tag it.
3. Summarize per servant in one screen, and page the user.
4. Route the feedback back to the owning servants and resume. The towers do not stay empty.

Mordor mode stays on until the user turns it off. If the user has to say "Mordor mode" again, you slipped. For load limits see **unleash-mordor**; for the Ring contract see **forge-the-ring**; for dispatch see **summon-the-nine**; for shared decisions see **the-rings-of-power**; for prompt rewording see **black-speech**.
