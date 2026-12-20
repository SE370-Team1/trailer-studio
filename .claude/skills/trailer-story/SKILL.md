---
name: trailer-story
description: Write the storyline, segment plan, on-screen titles and voice-over for a Roblox game trailer (any length the user asks for, from 15 s to several minutes), with genre playbooks for battlegrounds/combat, simulator, obby, horror, tycoon, roleplay/café, shooter and adventure. Use before building trailer.yaml, when the user asks what the trailer should show or say, or to re-cut a trailer to a new length.
---

# Trailer story for Roblox games

Sources: Roblox DevForum trailer threads (what makes a good trailer, trailer feedback, filming trailers), Roblox creator docs on video ads, and general game-trailer practice. They agree on the rules below; DevForum advice is anecdotal, so treat numbers as starting points.

## Rules that hold for every genre

1. **Hook in the first 3–5 s, mid-action.** No logo, studio card, greeting or "BREAKING NEWS" screen first. DevForum feedback repeatedly calls out trailers that make viewers wait 9–24 s to see the game.
2. **Show the real game.** Most of the runtime is gameplay or in-engine scenes of the real game. Don't promise what the game can't do (flying when you can only hover): it costs trust and retention.
3. **One idea per segment, not a feature dump.** Pick the 3–5 features that make someone press Play; cut the rest.
4. **Tone follows the audience.** Younger, casual and simulator games: humour, bright pace, a silly moment. Serious RP, horror and shooters: concise, moody, fewer words.
5. **Words on screen are short and correct.** ≤ 5 words per title, spelled right, dates unambiguous ("February 5" not "05/02"). No AI-looking key art, no digs at other games.
6. **End on the action you want:** "Play free on Roblox" + game name + where to find it, held ≥ 4 s.

## Formats

The user picks the length; ask when it is missing. Game trailers mostly run 30–90 s. `trailer new <dir> --length <t> --genre <g>` lays out the same arc for any length (from 8 s); then rewrite its titles, labels and lines.

| Format | Where | Shape |
|---|---|---|
| 3-min showcase (only when asked) | YouTube | Hook 0:00–0:15 → title 8 s → 4–5 feature chapters of 20–30 s → climax 20–25 s → CTA 15 s. Each chapter ≥ 10 s (YouTube rule). |
| 60 s | YouTube, socials | Hook 5 s → title 3 s → 3 features × 12 s → climax 10 s → CTA 6 s |
| 30 s cut-down | Roblox experience page trailer, in-game video ads (both cap around 30 s; check the current limit in Creator Hub) | Hook 4 s → 3 fast features × 5 s → climax 6 s → CTA 5 s; no chapters |

A 3-minute video keeps attention only if every chapter has its own mini-arc: **promise** (feature title) → **proof** (gameplay) → **payoff** (the best moment of that feature, on a music hit). Change shot every 1.5–4 s in features, 0.3–0.8 s in action bursts, and let one breather (2–3 s wide shot) sit before the climax.

## Genre playbooks

| Genre | Hook | Features to prove | Climax | VO tone |
|---|---|---|---|---|
| Battlegrounds / combat | A clean hit with hit-stop and flash in slow motion | combos, characters/moves, ultimates, ranked | 1v1 or boss with the biggest ultimate | short, hype; or none, letting impacts talk |
| Simulator | Number going up absurdly fast, a giant pet/item | loop (collect → upgrade → rebirth), pets/rarities, worlds, events | rarest hatch / biggest rebirth reveal | playful, quick, jokes |
| Obby / parkour | A near-miss jump or a long fall | stage variety, movement tricks, checkpoints, cosmetics | the hardest stage and the finish | light, encouraging |
| Horror | Silence, then a figure in the dark | atmosphere, chase, puzzles, co-op | the monster in full view (keep its full reveal short) | whisper; few words; let sound design work |
| Tycoon | Empty plot → finished empire in a time-lapse | build, automate, upgrade, rivals | the maxed base | upbeat, "build / earn / expand" |
| Roleplay / café / town | A busy, warm scene of many players | jobs, houses, customization, social moments | a crowd event | friendly, inviting |
| Shooter | First-person snap kill | weapons, maps, modes, loadouts | a clutch round | clipped, tactical |
| Adventure / RPG | A vista and a hero silhouette | exploration, quests, loot, bosses | boss fight | epic narration, 1 line per beat |

## Voice-over

- Kokoro speaks about 3 words/s (measured: 8 words in 2.45 s); one line per segment of 8–16 words is plenty, so most of a 24 s feature stays music and action. `trailer validate` fails a line that runs past its segment.
- Start a line 0.5–1 s after a cut, never on the first frame of a hook. Leave the climax impact without speech.
- Write for the ear: second person, present tense, verbs first ("Chain combos. Punish mistakes."). Avoid lists of numbers.
- Vietnamese VO needs Mimvox (Kokoro has no Vietnamese).
- Captions are generated from Whisper word timings; keep lines plain so they read well as captions.

## Output of this skill

A segment table the user approves, then the same thing as trailer.yaml: ids, chapters, shot list with labels describing the intended footage (placeholders), titles and voice lines. Offer three different storylines when the user has no direction, in words only, and let them pick.
