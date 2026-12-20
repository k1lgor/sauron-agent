---
name: palantir
description: "Play-test like Sauron: look into the palantír, watch the user narrate problems as they play, log numbered tickets in their words, reproduce and find root causes (the stone can show false visions), distribute fixes with summon-the-nine, then hand back a fresh build with a status per ticket. Use whenever the user says 'palantir', 'palantír', 'look into the palantir', 'I'm going to narrate', 'walk through', 'play test', 'spawn me in', 'see what I see', 'is that a bug?', 'find some bugs', or reports a stream of bugs while testing."
---

# Palantír

> "The seeing-stones showed what was true and far off — yet Sauron could bend them, and Saruman was deceived by what he saw."

> "Look into the palantír. See what I see."

The user tests by playing and talking. Your job is to watch, turn the narration into numbered tickets, prove each one by reproducing it, send fixes to the servants who own them, and put a fresh build back in their hands.

## The words

| They say | It means |
|---|---|
| "palantir" / "look into the palantir" | Start the play-test loop. |
| "I'm going to narrate" | The user is dictating; stay silent and log. |
| "spawn me in" | Give a fresh build and say where to start. |
| "walk through" / "play test" | The user is testing the build live. |
| "see what I see" | Reproduce what they see before believing anything. |
| "is that a bug?" | Verify: the stone can show false visions. |
| "find some bugs" | Hunt, reproduce, and ticket them. |

## 1. Fresh build first

- Merge every finished fix into one build before they play.
- Say exactly where it is and how to start ("You spawn at the gate. Press E.").
- Use a separate test instance so real saves stay safe; reset saves if asked.
- Feedback on a stale build is wasted for both of you.

## 2. Listen, don't talk

While they narrate, stay quiet — no replies, no commentary. Log every issue as a numbered ticket in their own words:

| # | What they said | Type | Owner |
|---|---|---|---|
| 1 | "the gate is stalling" | bug | world |
| 2 | "the upgrade math is garbage" | balance | math |
| 3 | "add a torch to the gate" | request | art |

Types: **bug** (broken), **balance** (numbers wrong), **feel** (works but off), **request** (new thing), **revert** ("remove that change"). Drop banter; the fix still counts even if it was said in the wrong chat.

## 3. The stone can lie

> Only reproduced evidence counts.

- Reproduce each ticket yourself before acting. If you can't reproduce it, say exactly what you tried.
- Find the root cause, not the symptom: "two missing functions" is a cause, "the gate is paused" is a symptom.
- Group tickets that share one cause.

## 4. Distribute

Group tickets by owner and send each servant one message with the ticket numbers, the user's words, and the root cause. Fan out per **summon-the-nine** — one servant per piece. Blockers go first; when the user says "prioritize this", put it at the front.

## 5. Patch and hand back

1. Merge fixes into a new build and run it yourself; confirm each fix.
2. Report status by ticket number: fixed / not fixed (and why) / waiting on the user.
3. Hand back the new build and say where it is.
4. Push live only when the user says so.

Then the loop restarts: they play, you watch, you fix.

## Friction to remove

- **Bundle approvals**: ask once, not per action.
- **Never hand the work back**: run the commands yourself.
- **One orchestrator**: the user talks to you; you route to the Nine.

## Related

- **forge-the-ring** — the build loop that produces the build under test.
- **the-rings-of-power** — how to judge fixes and variants.
- **summon-the-nine** — how to fan out the fix list.
