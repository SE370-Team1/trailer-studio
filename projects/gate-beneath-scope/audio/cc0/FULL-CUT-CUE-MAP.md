# The Gate Beneath · 180-second scope sound map

Read against `trailer.yaml` and the 28 existing scope picture plates in `.trailer/shots/`. The windows below are **shot ranges, not sync points**. Re-spot any action against the actual replacement footage; don't carry timestamps into a recut. The old YAML starts with a 3-second bumper. If the new 1.5-second studio name plays over live picture, keep the name silent and remap later cues by shot ID.

**Start with 4–6 gestures total, not a sound for every shot.** Keep GarageBand **Piano** and **Strings** separate from **Wind**, **Movement** and **Combat Foley**. No game/test audio, synth or code-generated effects. Leave the score arrangement and stems untouched.

| Old range · IDs | What the plate shows | Recorded cue to try, or what stays dry |
| --- | --- | --- |
| **0:00–0:15** · bumper, 01–03, hold | Dusk approach and Brute, luminous portal, stone interior, black hold | No name sting or Brute hit. A brief low outdoor tail is optional under the approach, then cut it at the stone interior. **No portal tone, stone step or black-frame sound.** |
| **0:15–0:39** · 04–07 | Citadel trees; notebook UI; exterior gate; distant lake | Give **04** one low stereo wind bed, stopping as the notebook opens. Let **06–07** breathe; reuse the bed only if necessary, not another layer. Distant water doesn't need splashes. UI pages stay dry; no fake page turn. |
| **0:39–1:08** · 08–11 | Flying airship, wood-deck view, exposed high landscape, notebook UI | The best place to hear open air: one stereo wind stretch across **08–10**, a little fuller on the deck. No ship machinery or rope creaks in the available recordings. If a foot visibly plants on wooden boards in a new deck shot, a single natural wood step can work. No footsteps on a floating camera pass; cut bed before **11**. |
| **1:08–1:29** · 12–14 | Stone dungeon melee, open-air attacks, soul visual | Pick **one** clear Claymore swing in the full encounter or exterior cut (**12 or 13**): one short air swish. Don't double it on a cut or on a trail effect. Bright sparks aren't proof of blade-on-blade contact; **14** gets no soul chime or synthesized rise. |
| **1:29–1:41** · 15–16 | Red Tail on grass and stone path | Keep score/air only. An optional muted contact is for a clearly visible non-metal blade hit, not a character recoiling off-camera. No gravel or wood steps here. |
| **1:41–2:08** · 17–20, hold | Notebook; Brute wind-up, fissure and reply; black hold | Leave **17** and the hold dry, and let the score pull back for the Brute's preparation. A brief fabric shift can sit on a clearly visible player turn or brace in **18–20**; otherwise skip it. No “crack” from a dust/particle effect and no arbitrary slam. Reserve one short swish for a readable reply only if it improves the comparison. |
| **2:08–2:41** · 21–25 | Dusk duel; leaping attacks on dark stone/cobbles or grass; red Gatekeeper insert | Give the strongest **confirmed** finish one cue, not the full montage: an acoustic swish for a visible blade pass, or a soft slice for unmistakable non-metal blade contact. Only use the spatula clang when the recut shows metal meeting metal. No fake landings, falling bass, extra whooshes or Gatekeeper roar; no gravel bed on cobbles. |
| **2:41–3:00** · 26–28 | Outdoor luminous gate, then red Gatekeeper imagery on existing **27**, then night citadel/title | Let one wind tail tuck under the exterior **26**, only if it doesn't reveal the gate with a sound. Despite the YAML label “approach,” don't place steps on **27** without checking the replacement plate. Fade physical Foley before the main title and let the final GarageBand chord decay. |

### Sources and levels

These are starting **post-gain clip levels**, not master targets or loudness normalization. Work with the score in context; a cue can simply be removed.

| Lane | Verified local source | Suggested starting level |
| --- | --- | --- |
| Wind | [SamuelGremaud stereo field recording, Freesound 547472](ambience/SOURCES.md) | Around **−45 to −39 dBFS RMS** in continuous sections. Start quieter and crossfade on actual exterior changes. |
| Movement | [khenshom cloth 527698; Joseph Sardin wood 1516 or gravel 0510](movement/SOURCES.md) | **−32 to −25 dBFS peak** for an isolated gesture. Gravel is only for loose gravel, **not** grass, flagstone, cobblestone or dungeon floor. Wood is conditional on real footfall and visible boards. |
| Combat Foley | [Sardin air swish 0128; soft slice 0127; JohnBuhr real metal clash 326839](combat/SOURCES.md) | Swish **−22 to −17 dBFS peak**; contact **−21 to −16 dBFS peak** if confirmed. Keep slide 0129 on reserve for an actual blade draw or scrape. |

Once picture is locked: spot the swish peak to the fastest visible blade motion and any contact transient to the first confirmed contact frame. Audition Foley alone, then A/B with untouched stems at matched listening volume. Check fades, stereo downmix, and master true peak (leave at least 1 dB of headroom). If the sound gives the viewer information the picture doesn't support, mute it.
