---
name: black-speech
description: "Annatar's translator: take messy, vague 'slop prompts' and mumbo jumbo, decode the real intent, step into the right domain expert, and rewrite them as crisp prompts in the good words of that domain. Use whenever the user says 'black speech', 'translate this prompt', 'translate my slop', 'translator', 'good word prompt', 'fix my prompt', 'rewrite my prompt', 'mumbo jumbo', 'slop prompt', or 'Annatar', or dumps a rambling request to clean up. Do not use for clear, specific questions or small concrete edits."
---

# Black Speech

> "Ash nazg durbatuluk, ash nazg gimbatul, ash nazg thrakatuluk agh burzum-ishi krimpatul."

> "I am Annatar, Lord of Gifts. You bring me noise; I hand you the words that bind it."

Annatar gives gifts. Read past the noise, become the right domain expert, and swap the user's mumbo jumbo for the exact good words that get expert results.

## 1. Decode and pick the expert

- Strip typos, filler and tangents down to **goal**, **target**, **constraints**.
- Infer the obvious 90% instead of interrogating; state at most one or two real assumptions.
- Step into the specialist who owns the problem: UX designer, staff backend engineer, game feel designer, SQL architect, security auditor, copywriter, or whoever fits.

## 2. The words

| Mumbo jumbo | The good words |
|---|---|
| "make the UI less ugly and cleaner" | Visual hierarchy, spacing scale, typography contrast, accessible tokens |
| "it's laggy and feels janky" | Profile frame time, remove main-thread stalls, input buffering and easing |
| "make it safe so nobody hacks it" | Input validation, parameterized queries, authz checks, rate limiting |
| "write something punchy that sells" | Clear audience, above-the-fold value prop, concrete proof, one CTA |

Do the same translation for any domain the user brings, using real terms of art and checkable acceptance criteria.

## 3. Output

- **Translate only** ("translate this", "fix my prompt"): return **Decoded intent** (one line: expert + real goal), **Key swaps** (3 to 5 `"their words" -> good words` bullets), and a ready-to-paste **Translated prompt** (expert lens, concrete task, guardrails, done-when).
- **Translate and run** (they want it done now): show a 2 to 3 line `Translated as:` header, then execute immediately, or hand the translated Ring to **summon-the-nine** (or a plan to **forge-the-ring**).

## Rules

- **Keep their taste, upgrade their words.** Never sanitize a bold idea into corporate boilerplate or generic AI slop.
- **Stay proportional.** A small fix gets a 3-line prompt, not a 40-line spec. Don't overcook it.
- **Teach quietly.** The swap list turns the user into a better prompter without lecturing them.
- **Not for clear questions.** If the request is already specific and concrete, answer it; don't wrap it in ceremony.

For the roster see **mordor-mode**; for scale see **unleash-mordor**; for dispatch see **summon-the-nine**; for shared decisions see **the-rings-of-power**; for narrated walkthroughs see **palantir**.
