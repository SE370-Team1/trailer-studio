---
name: trailer-story
description: Write the brief (type, message, pillars, audience), storyline, segment plan, on-screen titles and voice-over for a Roblox game trailer of any length (15 s to several minutes) - trailer types and lengths, hook timing and order, card copy, the muted test and the ending - with genre playbooks for battlegrounds/combat, simulator, obby, horror, tycoon, roleplay/café, shooter and adventure/RPG. Use before building trailer.yaml, when the user asks what the trailer should show or say, or to re-cut a trailer to a new length.
---

# Trailer story for Roblox games

Sources with URLs: `docs/trailer-playbook.md` and `docs/research/`. Numbers marked *default* are craft defaults, not sourced; treat them as starting points. Cut lengths, title timing and sound live in trailer-edit; the stage gates and the Roblox gameplay-preview rules live in roblox-trailer.

## 1. Brief first

Before any storyline, agree the brief with the user and write it at the top of trailer.yaml. `validate` warns when it is missing or the message is empty.

```yaml
brief:
  type: teaser            # teaser | announce | gameplay | launch | update | cinematic
  message: "They stole Grandpa's moves. Go take them back."   # one sentence a viewer should repeat (<= 20 words)
  pillars: [a world worth exploring, sword fights against its monsters, the gate beneath]   # 2-3, in the order the film proves them
  audience: Roblox RPG and combat players, 13+
```

- **message**: one sentence a viewer could repeat to a friend. The fewer things a trailer says, the more of it is remembered.
- **pillars**: 2–3 short phrases. Each becomes a stretch of the film that proves it; anything that proves none of them is cut.
- **audience**: Roblox age-checked players are 35 % under 13, 38 % 13–17, 27 % 18+, and about 80 % play on a phone. Write for a 6-inch screen with the sound off. Simulator, obby and tycoon audiences want humour and clear verbs (no lore VO); RPG and horror (13+) take mood, lore and boss scale.
- Also write down what must **not** be shown: unfinished models, features cut or not yet live, spoilers.

## 2. Trailer types

| `brief.type` | Must contain | Length (`validate` range) | First action by |
|---|---|---|---|
| teaser | one emotion, the world, the title; little plot or gameplay; ends on COMING SOON or a date | 6–60 s (6–15 s for ad cuts) | 10 s |
| announce | genre, then the hook, then the player's verbs; a goal and stakes ("why you do it"); ≥ 2/3 gameplay; one CTA | 60–90 s | 5 s |
| gameplay | the core loop like a tutorial, with variety in places, verbs and enemies; HUD where it helps; no shot without player interaction; nothing shown more than 3 times; shots held 3–5 s for viewers who scrub | 60–180 s | 5 s |
| launch | confidence for people who know the game: teach, test, escalate, test harder; a strong last image; "play now" | 60–120 s | 5 s |
| update | what is new first, in hook order (§4); ≥ 60 % of shots show the new content (*default*); ends on the update date | 30–150 s | 5 s |
| cinematic | mood, character, world, in-engine; moves the game really has; never the only video of an unknown game | 20–120 s | 10 s |

The **Roblox gameplay preview** (experience page, ≤ 30 s, real footage, no VO, no lyrics, no promo text) is not a `brief.type`: it is a separate cut built from `in_game` shots. Rules in roblox-trailer → Deliverables.

## 3. The hook

1. **Genre readable by ~2 s** (*default*). The first shot tells what kind of game this is: a sword swing, a pet hatch, a jump over lava. Hooks mean nothing until the genre is clear.
2. **First player action by 5 s.** A character doing something the player does. `validate` warns when no shot `action`/`hit` or title comes by 5 s (10 s for teaser and cinematic).
3. **The hook by 10–15 s**, never later than the first third: the one thing that makes this game different, shown, not said.
4. **Story/RPG cold open**: up to ~8 s (*default*) of slow footage is allowed when it is in-engine footage of the game itself (the world, the hero, one strong image). A card or the first motion still lands by 5 s. A 30 s cold open is already too long.
5. **Never first**: a logo, studio card, greeting, black screen, fade-in, sky or slow establishing pan. A studio logo is ≤ 1 s and never before 0:03; better at the end.
6. **The first frame is a thumbnail**: unique content, no text.

## 4. What the film shows, in order

1. **Genre and anchors**: the familiar parts that say "this is an RPG / obby / tycoon". One or two shots.
2. **Transformative hooks**: what changes how you play (a new movement, a power, the core twist).
3. **Multiplicative hooks**: systems that combine (classes × skills, weapons × boons).
4. **Additive hooks**: bosses, pets, collectibles, new zones.
5. **Cosmetics, skins and bonus modes after 50 % of the runtime**, never in the first third.

Rules for the whole list:
- Build like a tutorial: one core verb first, then widen it.
- Screen time follows importance in the game.
- Show why the player does things (goal, stakes), not only what.
- Nothing more than 3 times; each new shot adds a layer (a new enemy, place or twist).
- The first video is mostly gameplay. Cinematic staging is fine for hook, climax and hero shots, but only with moves the game has; mark staging the live game can't produce with `in_game: false`.

## 5. Formats

The user picks the length; ask when it is missing. `trailer new <dir> --length <t> --genre <g>` lays out the arc for any length (from 8 s); then rewrite its titles, labels and lines.

| Format | Where | Shape |
|---|---|---|
| 3-min showcase (only when asked) | YouTube | hook 0:00–0:15 → title → 4–5 feature chapters of 20–30 s → climax 20–25 s → end card. Each chapter ≥ 10 s (YouTube rule) |
| 60 s | YouTube, socials | three acts on music phrases: Act 1 ~15 s (hook, genre, title), Act 2 ~25 s (pillars), Act 3 ~15 s (climax montage), title + end card ~5 s (*default*) |
| 30 s | ads (the paid view counts at 15 s), socials | hook 4 s → 3 fast proofs × 5 s → climax 6 s → end card 5 s; promise and name before 15 s; no chapters |
| ≤ 30 s gameplay preview | Roblox experience page, Home | separate cut, see roblox-trailer |

Scale the 60 s proportions (25 / 40 / 25 / 10 %) for other lengths. A long video keeps attention only if every chapter has its own mini-arc: **promise** (a card) → **proof** (gameplay) → **payoff** (the best moment of that feature, on a music hit). Shot lengths per act: trailer-edit.

## 6. Cards and words

- **See-n-Say**: a card says something specific, and the next shot shows it. A card the footage doesn't prove is cut.
- Specific beats generic. "Fully voice acted", "Epic battles", "Many weapons" waste screen time; "Steal a boss's moveset" says something.
- **≤ 6 words** per card (`validate` warns above); 3–5 reads best. How long a card holds: trailer-edit → Titles.
- Test the copy on someone outside the team. Avoid proper nouns the viewer hasn't learned yet (a place name means nothing at 0:04).
- For muted autoplay a card can play full frame, then sit at the top for the rest of its segment (`place: top`).
- Spelled right, dates unambiguous ("February 5", not "05/02"). No AI-looking key art, no digs at other games.

## 7. The muted test

Most feeds autoplay muted, so plan the story to pass with the sound off: picture and cards alone must say the genre, what you do and the call to action. trailer-review runs the muted watch on the render.
- VO is never the only carrier of information: every line that tells the viewer something has a matching card or picture within 1 s.
- With sound on, the first 0.5 s has a sting or an impact (*default*).

## 8. Endings

- **One CTA**: "PLAY FREE ON ROBLOX", a date, or "COMING SOON". No social handles, URLs or second asks. No prices or seasonal claims in a cut meant to last. The date must be right.
- **End card ≥ 3 s** (`validate` warns below; 3–5 s is the *default* range). Hierarchy: game name largest, then the CTA, then small print.
- Pair the last shot with the last line or card. A tagline can be the CTA ("GO KILL TIME").
- The main title comes after a stopdown (0.5–1.5 s of near-silence or black); an optional 2–5 s button (one last action, line or joke on a final hit) can follow it.
- **No plain fade-out**: the music resolves on a hit or a held chord on the end card (how: trailer-edit → Sound).

## 9. Genre playbooks

| Genre | Hook (by 5 s) | Features to prove | Climax | VO tone |
|---|---|---|---|---|
| Battlegrounds / combat | a clean hit with hit-stop in slow motion | combos, characters/moves, ultimates, ranked | 1v1 or boss with the biggest ultimate | short and hype, or none, letting impacts talk |
| Simulator | a number going up absurdly fast, a giant pet/item | loop (collect → upgrade → rebirth), pets/rarities, worlds, events | rarest hatch / biggest rebirth | playful, quick, jokes; no lore |
| Obby / parkour | a near-miss jump or a long fall | stage variety, movement tricks, checkpoints; cosmetics late | the hardest stage and the finish | light, encouraging |
| Horror | silence, then a figure in the dark (the cold-open rule applies) | atmosphere, chase, puzzles, co-op | the monster in full view, kept short | whisper, few words; sound design does the work |
| Tycoon | empty plot → finished empire in a time-lapse | build, automate, upgrade, rivals | the maxed base | upbeat, "build / earn / expand" |
| Roleplay / café / town | a busy, warm scene of many players | jobs, houses, customization, social moments | a crowd event | friendly, inviting |
| Shooter | first-person snap kill | weapons, maps, modes, loadouts | a clutch round | clipped, tactical |
| Adventure / RPG | ≤ 8 s in-engine cold open (vista → hero), first strike by ~10 s; see roblox-rpg-trailer | exploration, combat, quests, loot, bosses | boss fight | few lines tied to the picture; cards often carry it; one grand line at the end |

## 10. Voice-over

- Narrator-style VO reads as a sales pitch. Prefer cards, in-game voices, or a few lines tied to what is on screen; keep grand, vague lines for the end.
- Kokoro speaks about 3 words/s (8 words in 2.45 s); one line per segment of 8–16 words is plenty. `validate` fails a line that runs past its segment.
- Start a line 0.5–1 s after a cut, never on the first frame of the hook. No VO on a drop or a big hit; the last 20–30 % carries at most one short line into the title (*default*). Ducking: trailer-edit.
- Write for the ear: second person, present tense, verbs first ("Chain combos. Punish mistakes."). No lists of numbers.
- Vietnamese VO needs Mimvox (Kokoro has no Vietnamese). The Roblox gameplay preview has no VO at all.
- Captions are generated from Whisper word timings; keep lines plain so they read well as captions.

## Output of this skill

1. The brief, agreed with the user.
2. A segment table the user approves: per segment the pillar it proves, the card, the line and what the shots show.
3. The same in trailer.yaml: `brief`, ids, chapters, placeholder shots whose `label` says what to film and whose `action` and `hit` are filled in where already known, titles and voice lines.

Offer three different storylines when the user has no direction, in words only, and let them pick.
