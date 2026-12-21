# Trailer playbook: Roblox game trailers that pull viewers in

Distilled from six research reports written on 2026-12-22. Five of them are kept in [docs/research/](research/) (craft, pipeline, roblox, sound, distribution). The sixth, an audit of this repo, became code and skill changes. Each lesson gives the rule, the number, and a source. **default** in the Source column marks a craft default with no single source; treat it as a starting point you can change. "Project lesson" marks something we learned the hard way on `projects/gate-beneath-60`.

Hardly anyone publishes trailer conversion data. Most numbers below are platform rules, editors' write-ups or ad-industry figures, not A/B results.

## The two-videos rule for Roblox

Since November 2025 Roblox no longer embeds YouTube trailers on game pages, and it removed the existing ones on 30 Sep 2026. The page now takes a direct video upload that Roblox reviews, and it treats that upload as a **gameplay preview, not a trailer**. Gameplay videos also autoplay in the Recommended For You sort on Home. So every release needs two different videos with two rule sets.

| | Gameplay preview (experience page, Home) | Cinematic trailer (YouTube, socials) |
|---|---|---|
| Footage | Real, current gameplay only. Studio free camera and varied angles are fine. Nothing the live game can't show, nothing removed from the game, no graphics beyond what players see (no Blender renders) | In-engine scenes, staged fights, Blender shots allowed, but the moves must be ones the game has |
| Voice | No VO, narration or voice chat | VO optional |
| Music | Instrumental only (no lyrics), licence-safe or from Roblox's catalog | Any music you have the rights to |
| Text | Logo overlay and in-game UI text only. No promo text or subjective claims ("best", "new", "free", prices). Keep essentials off the bottom edge | Title cards, CTA, date |
| Length | **≤30 s** (safe default: the current page doc gives no cap; older docs and the video-uploads beta capped at 30 s) | Per brief type (see Brief) |
| Opening | Core loop "within the first few seconds" | Hook rules below |
| Quota | 3 uploads a month, rejections included; review takes about a day; not shown on Xbox, PlayStation or VR | none |
| In Trailer Studio | Built from `in_game` shots only. The cut itself is still manual | The normal `build` / `export` |

Sources: https://devforum.roblox.com/t/youtube-videos-will-be-removed-from-game-detail-pages/4879633 · https://devforum.roblox.com/t/gameplay-videos-on-home-help-your-games-get-discovered/4842601 · https://create.roblox.com/docs/production/promotion/thumbnails · https://devforum.roblox.com/t/roblox-game-page-trailer-keeps-getting-rejected/4768090 · https://devforum.roblox.com/t/video-uploads-beta-add-short-form-video-to-your-experience/2630621

Roblox's test of autoplaying previews (June 2026) reported +30 to +41% Recommended-For-You plays for two games. Roblox calls these figures "directional, not guarantees" (gameplay-videos post above).

## 1. Brief

| Rule | Number | Source |
|---|---|---|
| A trailer has one core message a viewer can repeat, 2-3 pillars it proves, and a player fantasy. "The fewer things you communicate, the easier they are to remember" | message ≤20 words, 2-3 pillars | https://www.derek-lieu.com/blog/2024/9/2/how-to-make-a-creative-brief-for-a-game-trailer (20-word cap: default) |
| Decide the type before anything else. A teaser sells a feeling and is the safe choice while visuals may still change. A trailer explains mechanics | — | https://www.gamedeveloper.com/audio/7-questions-you-should-ask-and-answer-before-creating-a-trailer-for-your-game |
| Write down what must not be shown: unfinished areas, spoilers, cut features | — | https://wwwrockpapershotgos.pages.dev/posts/the-sets-arent-ready-and-the-actors-have-no-eyes-making-game-trailers |
| A big cinematic and a short social cut are separate briefs, not one edit cut down | — | https://www.keywordsstudios.com/en/about-us/news-events/news/the-game-business-podcast-the-process-of-making-a-game-trailer/ |
| Plan shots to serve several assets (trailer, vertical cut, store still) | ≥2 per shot (Meta says 3) | https://developers.meta.com/horizon/resources/gtm-marketing-assets/ |
| Know the audience. Roblox age-checked DAU: 35% under 13, 38% aged 13-17, 27% 18+. About 80% play on mobile | — | https://about.roblox.com/newsroom/2026/02/moving-beyond-self-reported-age · https://gamedevreports.substack.com/p/newzoo-roblox-as-a-platform-in-2025 |
| Tone follows the audience: humour and clear verbs for simulator, obby and tycoon; short and serious for RPG, horror and roleplay | — | https://devforum.roblox.com/t/what-makes-a-good-game-trailer/500599 |

Length by type, as `validate` checks it:

| Type | Range | Source |
|---|---|---|
| teaser | 6-60 s (6-15 s ad cuts) | https://www.gamedeveloper.com/business/indie-game-video-basics-for-teasers-trailers-and-gifs |
| announce | 60-90 s | Mandrake announce: 90 s, ~60 s of gameplay, https://www.derek-lieu.com/blog/2026/4/3/mandrake-announce-trailer |
| gameplay | 60-180 s | Steam MVP trailer 90-180 s, https://gamedeveloper.com/business/the-simplest-trailer-to-make-for-your-steam-page (lower bound: default) |
| launch | 60-120 s | 60-180 s in https://www.gamedeveloper.com/business/indie-game-video-basics-for-teasers-trailers-and-gifs (narrowed: default) |
| update | 30-150 s | default (Hades II EA ran 2:44) |
| cinematic | 20-120 s | default (God of War Ragnarök "Father and Son": 23 s) |

## 2. Story

| Rule | Number | Source |
|---|---|---|
| Make the genre clear first; hooks mean nothing until the viewer knows what kind of game this is | genre readable by ~2 s (default) | https://www.derek-lieu.com/blog/2024/5/19/hades-ii-early-access-trailer-review |
| Gameplay from the first seconds. Show the player doing something early | first player action by 5 s | https://gameworldobserver.com/2022/09/22/common-game-trailer-mistkaes-indie-developers-steam · https://www.derek-lieu.com/blog/2024/4/8/arranger-reveal-trailer |
| Land the hook early, and never after the first third | by 10-15 s | https://www.pushtotalk.gg/p/what-can-aaa-games-marketers-learn-from-indies |
| Viewers may give you less than 10 s | <10 s | https://partner.steamgames.com/doc/store/trailer |
| On social feeds the grab is faster still | 1.6 s | https://www.keywordsstudios.com/en/about-us/news-events/news/5-top-indie-trailer-tips-from-my-14-years-of-trailer-making/ |
| Story and RPG trailers may open slow, but on in-engine footage of the game, never on a logo or black. A card or the first motion still lands by 5 s | cold open ≤~8 s (default); Skin Deep's 32 s was "already pushing it" | https://www.derek-lieu.com/blog/2025/7/10/skin-deep-release-trailer |
| No logo first. Studio logo short, or at the end | ≤1 s each | https://derek-lieu-yrd2.squarespace.com/blog/2023/3/11/i-made-the-worst-firewatch-trailer-ever |
| Build like a tutorial: one core verb, then widen | — | https://www.pcgamer.com/the-art-of-making-effective-game-trailers |
| Order the hooks: genre and anchors, then transformative (changes how you play), then multiplicative (systems that combine), then additive (bosses, pets, collectibles) | — | https://www.derek-lieu.com/blog/2024/5/19/hades-ii-early-access-trailer-review |
| Cosmetics and bonus modes come late | after 50% of runtime | https://www.derek-lieu.com/blog/2026/8/4/game-trailer-makeover-sheepherds |
| Screen time reflects how much a thing matters in the game | — | https://www.derek-lieu.com/blog/2025/7/10/skin-deep-release-trailer |
| Show why the player does things, not only what | — | https://www.derek-lieu.com/blog/2026/4/12/game-trailer-makeover-dosa-divas |
| Nothing shown more than three times | ≤3× | https://gamedeveloper.com/business/the-simplest-trailer-to-make-for-your-steam-page |
| Three acts on music phrases. At 60 s: Act 1 ~15 s, Act 2 ~25 s, Act 3 ~15 s, title and button ~5 s; scale for other lengths | 25/40/25/10 % | https://rareformaudio.com/blog/how-production-music-reveals-trailer-structure (proportions: default) |
| The best images go on the biggest musical peaks; dialogue sits in the valleys | — | https://www.derek-lieu.com/blog/2024/7/21/riven-remake-launch-trailer |
| Tie VO to the picture; keep grand, vague lines for the end. Narrator VO reads as a sales pitch | — | https://www.derek-lieu.com/blog/2026/1/3/carto-launch-trailer-review · https://www.provideocoalition.com/art-cut-trailer-editor/ |
| The film must work muted: picture and text alone carry genre, premise and CTA | up to 85% of feed views are muted | https://partner.steamgames.com/doc/store/trailer · https://digiday.com/media/silent-world-facebook-video/ |
| End on one CTA (play, date, wishlist). No social handles or URLs | one CTA | https://derek-lieu-yrd2.squarespace.com/blog/2023/3/11/i-made-the-worst-firewatch-trailer-ever |
| End card holds long enough to read and act on | ≥3 s | default (distribution report) |
| Don't let the music "limply fade out" | — | https://www.derek-lieu.com/blog/2025/5/24/gta-vi-trailer-2-review |

## 3. Shot list

| Rule | Number | Source |
|---|---|---|
| Every shot says what moves in frame, per rig and VFX. A shot of characters standing still is cut or re-staged | every scene shot | Project lesson (first cut of gate-beneath-60) |
| Every action shot records the moment of contact, so the cut and the SFX can be placed on it | one `hit` per action shot | Project lesson; "nail moment" in roblox-rpg-trailer §2 |
| The first video people see is mostly gameplay, with the HUD where it helps | "primarily gameplay"; ≥70% gameplay camera for a gameplay cut (default) | https://partner.steamgames.com/doc/store/trailer · https://www.derek-lieu.com/blog/2025/7/10/skin-deep-release-trailer |
| Free-camera shots the shipped game can't produce read as less honest; pretty places alone don't sell | ≤1 establishing shot per 20 s, ≤4 s each (default) | https://www.derek-lieu.com/blog/2024/7/21/riven-remake-launch-trailer · https://www.derek-lieu.com/blog/2026/4/12/game-trailer-makeover-dosa-divas |
| Mark staging the live game can't produce, so the gameplay preview can leave it out | `in_game: false` | https://create.roblox.com/docs/production/promotion/thumbnails |
| The first frame doubles as a thumbnail: unique content, no text | — | https://partner.steamgames.com/doc/store/trailer |
| Each new shot adds a layer (a new enemy, place or twist); one verb or place in at most 3 shots | ≤3 | https://gamedeveloper.com/business/the-simplest-trailer-to-make-for-your-steam-page |
| Keep the subject inside the centre of the frame so a vertical re-frame works | centre 56-60% of width (default) | pipeline report rule 4 |
| Shoot far more than you use | ~10× footage; ≥3 takes per hero shot (default) | https://gdcvault.com/play/1025079/contactUs |

## 4. Animatic

| Rule | Number | Source |
|---|---|---|
| Audio first: choose or score the music before cutting picture | — | https://www.provideocoalition.com/art-cut-trailer-editor/ · https://www.pcgamer.com/the-art-of-making-effective-game-trailers |
| Lock the story at the animatic. After lock, only shot content changes, not beat count or lengths | — | https://pixune.com/Insights/cinematic-game-trailer-timeline/ (vendor) |
| For a trailer with little dialogue, an A/V script (picture column, sound column) is the working format | — | https://www.gamedeveloper.com/business/what-assets-to-provide-when-starting-your-game-trailer-production |
| An in-engine studio can use grey-box previs as the animatic | — | default |
| Every review round costs a wait plus fix time. Name one decision-maker, ask for one consolidated note list | ≤3 rounds after the animatic (default) | https://pixune.com/Insights/cinematic-game-trailer-timeline/ |
| Keep every version you sent; apply notes from the end of the timeline backwards so earlier timecodes stay valid | — | https://derek-lieu-yrd2.squarespace.com/blog/2024/5/5/professional-video-editing-tidbits |

## 5. Studio build and capture

| Rule | Number | Source |
|---|---|---|
| Capture is directing, not playing well | — | https://gdcvault.com/play/1025079/contactUs |
| Record and replay beats live multi-actor takes (one missed timing re-shoots the scene) | — | https://www.invenglobal.com/articles/25875/everything-blizzard-says-about-creating-gameplay-trailers |
| Smooth camera: damped input, a controller rather than a mouse. Stutter and jerky mouse look are top mistakes | camera eases ≥12 frames (default) | https://www.pcgamer.com/the-art-of-making-effective-game-trailers · https://www.derek-lieu.com/blog/2026/8/23/dear-passengers-vs-banana-airways |
| Roblox free camera: Shift+P in a playtest; low stiffness gives eased moves; Ctrl/⌘+Shift+G/C/B/N hide CoreGui, ScreenGuis, BillboardGuis, nameplates | — | https://create.roblox.com/docs/workspace/camera/free-camera |
| Capture quality for screen recording | Editor Quality 21, Mesh Detail Level00, max graphics, 60 fps, CBR ≥20 Mbps | https://devforum.roblox.com/t/tips-for-capturing-high-quality-screenshots-and-videos-in-studio/2723897 |
| Hero shots render frame by frame at a fixed time step, so a re-run gives the same frames | fixed dt | https://docs.unity3d.com/Packages/com.unity.recorder@5.1/manual/RecorderWindowRecordingProperties.html |
| Let streaming, particles and physics settle before the first frame | 30-60 warm-up frames (default) | https://dev.epicgames.com/documentation/en-us/unreal-engine/cinematic-rendering-image-quality-settings-in-unreal-engine |
| Capture with music off; add all sound in the edit | — | https://developers.meta.com/horizon/resources/gtm-marketing-assets/ |
| Blender or enhanced renders are for YouTube and socials only, never the Roblox preview | — | https://create.roblox.com/docs/production/promotion/thumbnails |

Studio facts we hit (project lessons, not in any public source):

- Frame capture takes about 3 s per frame with a frame hook; a 90-frame shot takes ~4.5 min. Studio can sit behind other windows but must not be minimized.
- The Eclipse plugin can leak AnimationTracks, so frame-by-frame poses freeze. In Edit mode `Motor6D.Transform` does not move parts: pose rigs by forward kinematics in a frame-hook module (`projects/gate-beneath-60/studio/TrailerDriver.luau`).
- Eclipse restores the editor camera when a hold ends; a frame taken after that shows the wrong view.
- Particles render in Edit mode only with `CameraType = Scriptable`.
- The MCP cannot save the place. Scenes, rigs and driver modules that live only in the open place are lost when Studio quits: back them up and save the place.

## 6. Animation

| Rule | Number | Source |
|---|---|---|
| Characters only do what the game lets them do; a trailer clip must not suggest a move the game lacks | — | https://wwwrockpapershotgos.pages.dev/posts/the-sets-arent-ready-and-the-actors-have-no-eyes-making-game-trailers |
| Pose to pose: anticipation before every big action, slow-in/slow-out, arcs, overlap, no mirrored keys ("twinning") | — | https://devforum.roblox.com/t/jespones-guide-to-animations/225752 |
| Exaggerate even realistic moves; keep follow-through | — | https://devforum.roblox.com/t/animation-guidelines-keep-your-animations-well-made/1293802 |
| R6: rotating the Torso drags the limbs; counter-rotate them | — | https://devforum.roblox.com/t/advice-for-positoning-r6-limbs-while-animating/1533251 |
| A long crossfade erases the anticipation; keep fades into attacks short | ≤0.1 s (default) | https://devforum.roblox.com/t/tips-on-smooth-animation/1025384 |
| Hit-stop: freeze attacker and victim on contact; stronger hits freeze longer | ~6 frames at 60 fps base, capped at 30 (Smash); our default at 30 fps: light 3, heavy 6-8, finisher ≤15 | https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/ · https://www.ssbwiki.com/Hitlag |
| Smear frames sell speed | 1-2 frames | https://en.wikipedia.org/wiki/Smear_frame |
| Attack timing at 30 fps | anticipation 4-8 frames, hit pose ≥3, follow-through ≥6 (default) | roblox report rule 12 |
| Background rigs never stand frozen: idle, walk or react | every rig in frame | Project lesson |
| The hero pose reads as a silhouette at thumbnail size | 320×180 (default) | roblox report rule 13 |

Measured pacing from the user's packs (strike ≈1.0 s, run into the hit ≈0.13 s) lives in the trailer-animation skill.

## 7. Edit

| Rule | Number | Source |
|---|---|---|
| There is no objectively best average shot length; cut at the pace the game needs | ASL 4.25 s (Baba Is You), 2.6 s (Papers, Please), 1.3 s (MWII) | https://derek-lieu-yrd2.squarespace.com/blog/2023/4/23/more-trailer-editing-is-not-better-trailer-editing |
| Shot length by act | Act 1: 2.5-5 s, Act 2: 1.5-2.5 s, Act 3: 0.4-1.2 s, one or two 2-4 s holds before the title (default) | sound report §2 |
| A store-page cut for progress-bar scrubbers holds each shot long enough to land on | 3-5 s | https://gamedeveloper.com/business/the-simplest-trailer-to-make-for-your-steam-page |
| Don't make every shot the same length | warn at 5+ near-equal shots in a row (default) | https://www.derek-lieu.com/blog/2025/5/24/gta-vi-trailer-2-review |
| Drop the energy for a beat or two so the whole stays high | — | https://www.derek-lieu.com/blog/2025/5/24/gta-vi-trailer-2-review |
| Cut into a strike before it lands, never after | shot starts 6-12 frames before contact (frames: default) | https://www.derek-lieu.com/blog/2025/5/24/gta-vi-trailer-2-review |
| Section changes on phrase boundaries; individual cuts on beats; a cut up to 2 frames off the beat can feel better | 4- or 8-bar phrases; ±2 frames | https://nofilmschool.com/how-to-edit-trailer-music · https://derek-lieu-yrd2.squarespace.com/blog/2024/5/5/professional-video-editing-tidbits |
| Straight cuts by default. "Crossfades! Are! Like! Exclamation! Points!" Check every transition for flash frames | ≤1 dissolve per 30 s outside a montage (default) | https://derek-lieu-yrd2.squarespace.com/blog/2023/3/11/i-made-the-worst-firewatch-trailer-ever |
| Speed ramps: down during the riser, slow through the anticipation, back to 100% on the hit | 20-40% speed, ramp over 6-12 frames, ≤1 per 8-bar phrase (default) | sound report §7 |
| One frame rate per timeline | — | https://blog.frame.io/2023/03/27/editing-game-promo-trailer/ |
| Flashing limit | ≤3 flashes in any 1 s | https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html |
| Full-frame accents (white flashes, slam titles) mean something only when rare | ≤3 per film (default) | trailer-edit skill |

## 8. Sound

| Rule | Number | Source |
|---|---|---|
| The music must change over time: intro, build, climax, end. A flat in-game loop flattens the pace | — | https://derek-lieu-yrd2.squarespace.com/blog/2023/3/11/i-made-the-worst-firewatch-trailer-ever |
| Ramp to a big finish; "the music hits too late" is a common note | — | https://jonnyelwyn.co.uk/film-and-video-editing/inside-professional-trailer-editing/ · https://www.theringer.com/2018/07/23/movies/movie-trailer-editors-marvel-pixar-how-made |
| "Stopdowns for punctuation, drops for payoff" | one main drop at 60-80% of runtime; 1-3 stopdowns of one beat to 1.5 s (default) | https://www.rareformaudio.com/blog/trailer-music-drop-vs-stopdown |
| A riser ends in a brief silence, then the hit opens the void | 0.2-0.5 s of near-silence (default) | https://www.ableton.com/en/blog/learn-how-to-make-high-impact-sounds-for-movies-and-trailers/ · https://krotos.studio/blog/trailer-sound-design-tips-tricks |
| "You need a suck back and a hit into every title card" | every card | https://jonnyelwyn.co.uk/film-and-video-editing/inside-professional-trailer-editing/ |
| Never music alone: game sound and ambience under it. Music without SFX is "dry and lifeless" | ambience -25 to -30 dB under music (default) | https://gamedeveloper.com/business/salvage-your-game-trailer |
| Music always sits lower under dialogue | duck 8-12 dB (default); ~4-frame attack, 20-30-frame release | https://derek-lieu-yrd2.squarespace.com/blog/2024/5/5/professional-video-editing-tidbits |
| No VO on a drop or a big hit; the last stretch is VO-free except one line into the title | last 20-30% (default) | sound report §4 |
| Organic beats hybrid: "nothing synthetic or overly processed"; avoid "a generic, big hybrid orchestral track" | — | https://krotos.studio/blog/behind-the-sound-of-the-witcher-4-trailer · https://lwlies.com/articles/ursine-vulpine-movie-trailer-music-the-last-jedi/ |
| Tonal SFX must be in the music's key | — | https://designingsound.org/2012/07/19/exclusive-interview-bryan-jerden-on-trailer-sound-design/ |
| Power comes from dynamic range, not compression; keep the bed soft before a hit | — | https://krotos.studio/blog/trailer-sound-design-tips-tricks |
| Master for YouTube | -14 LUFS integrated, ≤ -1 dBTP | https://productionadvice.co.uk/youtube-loudness/ |
| End on a hit or a held final chord on the end card, not a fade | — | https://www.derek-lieu.com/blog/2025/5/24/gta-vi-trailer-2-review |

## 9. Titles

| Rule | Number | Source |
|---|---|---|
| A card says something specific about this game, then the next shot shows it ("See-n-Say") | within 1 shot | https://gamedeveloper.com/business/salvage-your-game-trailer |
| No generic feature cards ("Fully voice acted", "epic", "many weapons") | — | https://derek-lieu-yrd2.squarespace.com/blog/2023/3/11/i-made-the-worst-firewatch-trailer-ever |
| Short cards | ≤6 words | default (craft report rule 18) |
| Hold long enough to read twice | ≥ max(1.2 s, 0.5 s + 0.3 s per word) (default) | craft report rule 18 |
| For muted autoplay, show a card full frame, then pin it to the top for the segment | — | https://www.derek-lieu.com/blog/2024/5/19/hades-ii-early-access-trailer-review |
| Title-safe with stroke or shadow; text is the only focus when it appears | inside 90% of the frame; nothing essential in the bottom 10-15% (YouTube bar, Roblox metadata) | https://derek-lieu-yrd2.squarespace.com/blog/2023/3/11/i-made-the-worst-firewatch-trailer-ever · https://create.roblox.com/docs/production/promotion/thumbnails |
| Test card copy on people outside the team; avoid proper nouns | — | https://www.derek-lieu.com/blog/2026/8/4/game-trailer-makeover-sheepherds |
| Captions | ≤42 characters per line, ≤2 lines, ≤17-20 characters/s, ≥46 px tall at 1080p | https://partnerhelp.netflixstudios.com/hc/en-us/articles/217350977 · https://gameaccessibilityguidelines.com/if-any-subtitles-captions-are-used-present-them-in-a-clear-easy-to-read-way/ |
| Animate a title in so it lands on the beat; no motion while it is read; out on the next downbeat or a hard cut | 6-12 frames in (default) | sound report §8 |
| Main title after a stopdown or black | 0.5-1.5 s (default) | sound report §8 |

## 10. Review

| Rule | Number | Source |
|---|---|---|
| A viewer outside the team names the genre and the player goal after the opening | after 15 s | https://www.derek-lieu.com/blog/2026/8/4/game-trailer-makeover-sheepherds |
| Muted watch: genre, premise and CTA come through picture and text alone | 41% of videos made no sense without sound in one survey | https://www.3playmedia.com/blog/verizon-media-and-publicis-media-find-viewers-want-captions/ |
| Watch the first 10 s at phone size | 6.1" screen (default) | roblox report rule 18 |
| Everything shown exists in the live build; nothing removed is shown | — | https://devforum.roblox.com/t/roblox-game-page-trailer-keeps-getting-rejected/4768090 |
| Flash check before delivery (trailers are run through the Harding analyser) | ≤3 flashes/s | https://blog.frame.io/2023/03/27/editing-game-promo-trailer/ |
| Loudness check on the final file, not the mix bus | -14 LUFS ±1 LU, ≤ -1 dBTP | https://productionadvice.co.uk/youtube-loudness/ |
| The first 6 s, the thumbnail and the title make the same promise | 6 s | distribution report rule 15 (default) |

## 11. Deliverables and distribution

| Rule | Number | Source |
|---|---|---|
| YouTube master | H.264 High, 1080p60 at 12 Mbps, AAC-LC 48 kHz 384 kbps, encode at the capture frame rate | https://support.google.com/youtube/answer/1722171?hl=en |
| YouTube chapters | first at 00:00, ≥3 chapters, each ≥10 s | https://support.google.com/youtube/answer/9884579?hl=en |
| Roblox Home recommendations need a custom thumbnail (from 19 Oct 2026) | 16:9, 1920×1080, up to 5 | https://devforum.roblox.com/t/homepage-recommendation-eligibility-now-requires-a-custom-thumbnail/4945086 |
| Thumbnail personalization: visually distinct set (different gameplay, character, setting), then leave it alone | 2-5 active; wait ≥7 days before a new test; needs ~1,000 DAU | https://devforum.roblox.com/t/5-tips-from-roblox-staff-to-get-the-most-out-of-thumbnail-personalization/3471689 · https://create.roblox.com/docs/production/publishing/thumbnails |
| YouTube Test & Compare picks the winner by watch time, not CTR | up to 3 variants, ~2 weeks, all ≥1280×720 | https://support.google.com/youtube/answer/16391400?hl=en |
| Vertical cuts are re-framed, not cropped; captions burned in | 1080×1920; keep clear 288 px top, 672 px bottom, 48 px left, 192 px right | https://www.kapwing.com/video-editor/youtube-shorts/safe-zone |
| Square or vertical uploads count as Shorts | ≤3 min | https://support.google.com/youtube/answer/15424877 |
| Roblox Moments is a feed of short vertical gameplay clips | 30 s | https://www.tubefilter.com/2025/09/09/roblox-is-entering-its-tiktok-era/ |
| Ad cuts state the promise and the name before the paid-view threshold | 15 s and 30 s cuts, promise by 15 s | https://create.roblox.com/docs/production/monetization/immersive-ads |
| Roblox hits spread through repeated exposure (official TikTok clips, YouTubers, dev clips), not one trailer | — | https://gameanalytics.com/blog/dead-rails-and-the-hit-makers-formula · https://omr.com/de/daily/grow-a-garden-roblox-hype |
| Update rhythm: a teaser before the update, the trailer just before it | teaser ~1 week before; DOORS posted 3 days before | https://allthings.how/blox-fruits-update-30-teaser-every-reveal-and-the-trailer-date/ · https://knowyourmeme.com/memes/43749 |
| YouTube's Intro metric is the share still watching at 30 s; key moments need a video ≥60 s with ≥100 views | 30 s | https://support.google.com/youtube/answer/9314415?hl=en |
| Keep titles and captions as data and VO on its own stem, so a language swap is a re-render | +40% text width headroom (default) | https://www.gamedeveloper.com/business/how-to-localize-a-game-video-tips-tricks-and-a-checklist-for-developers |

## What changed in our workflow

| Lesson | Where Trailer Studio enforces or supports it now |
|---|---|
| One message, 2-3 pillars, an audience, a type | `brief: { type, message, pillars, audience }` in trailer.yaml; `validate` warns when the brief or its message is missing. The trailer-story skill starts with it |
| Length fits the type | `validate` warns outside teaser 6-60, announce 60-90, gameplay 60-180, launch 60-120, update 30-150, cinematic 20-120 s |
| Action by 5 s, hook by 10-15 s | `validate` warns when no shot `action`/`hit` or title comes by 5 s (10 s for teaser and cinematic). Hook rules and order in trailer-story |
| Every shot has motion | per-shot `action` ("Hero LightAttack1 into SpringA; SpringA flinch + knockback; sword smear"); `validate` warns about scene shots without one. Capture warns when a finished shot barely moves |
| Cut into the hit; SFX on contact | per-shot `hit` (seconds or beats, e.g. `"2b"`), used for hook timing and SFX placement; rules in trailer-edit |
| Honest gameplay preview | per-shot `in_game: false` marks staging the live game can't produce; the preview may only use the other shots |
| Short cards, held long enough | `validate` warns on titles over 6 words or shorter than 0.5 s + 0.3 s/word (min 1.2 s); formula in trailer-edit |
| ≤3 full-frame accents | `validate` counts flash/white transitions and slam titles and warns above 3 |
| Vary shot length | `validate` warns at 5+ consecutive shots of near-equal length |
| End card readable | `validate` warns when the closing CTA/logo card is under 3 s |
| Cuts on the beat | `validate` warns about cuts more than 3 frames off a beat (existing) |
| Duck music under VO | compose ducks the music about 9 dB (gain 0.36) under each line: down over 0.3 s before it, up over 0.7 s after |
| -14 LUFS, -1 dB ceiling; chapters ≥10 s | `export` masters with one steady gain and writes chapters and SRT (existing) |
| Deterministic, recoverable hero capture | `capture: frames` is resumable per shot, retries each frame, re-takes a frame that outlived the Eclipse hold, carries on after a failed shot, skips the remaining Studio shots once Studio fails, and warns on shots that barely move. Settings: `hold_s` (30), `retries` (3), `hook_settle_ms` (250), `settle_ms`, `full_size`, `backup` (true) |
| Driver code survives Studio | `capture.modules` pushes project Luau (with StringValue data) into ServerStorage before a capture, skipped when unchanged; `setup_hook` runs once per capture run, `frame_hook` on every frame with `{scene} {t} {i}` |
| Don't lose Studio-side work | `trailer backup` (also automatic before each capture run) writes `studio/scenes.json` and `studio/backup-<stamp>/*.rbxm` (git-ignored, newest 5 kept). The place itself still has to be saved by the user |
| Pre-ship checks | trailer-review lists every `validate` warning with its fix, and gives ffmpeg commands for the first-6-s sheet, a 6×1 s microtrailer strip, a phone-size sheet, loudness and a rough flash check, plus the Roblox gameplay-preview lint |
| Find the right project in the UI | `trailer studio --project <dir>` opens that project; browser-blocked ports (e.g. 4190) are refused; a taken port names the studio already on it |
| Rules in one place | roblox-trailer: stages, gates, deliverables and the two-videos rule. trailer-story: brief, types, hook, order, cards, muted test, endings. trailer-edit: cut lengths, drop/stopdown, riser and title hits, cutting into hits, ducking, title holds, ramps, flashes, ending sound. trailer-shots: beat sheet and capture. trailer-animation: move pacing. trailer-review: validate warnings and pre-ship checks. roblox-rpg-trailer: RPG shot library |

The brief of `projects/gate-beneath-60`, as it now reads in trailer.yaml:

```yaml
brief:
  type: teaser
  message: "They stole Grandpa's moves. Go take them back."
  pillars: [a world worth exploring, sword fights against its monsters, the gate beneath]
  audience: Roblox RPG and combat players, 13+
```

## Still manual

- **Vertical cut** (Shorts, TikTok, Reels, Moments): `trailer deliver vertical` makes a 1080×1920 draft from the 16:9 export (crop per shot from `studio/vertical.json`). Titles baked into the export get cropped and the picture is upscaled; a vertical-first compose with its own titles and burned-in captions is still to come.
- **Roblox gameplay-preview cut**: `trailer deliver roblox-preview` lints the project (in_game shots only, no VO, no promo text in titles) and cuts a ≤30 s 1920×1080 range from the export, with sound only when the music is the lyric-free orchestra score. Checking that every shown feature is live today, and the upload (3 a month), stay with the user.
- **Thumbnails**: `trailer deliver thumbs` picks 5 sharp, contrasty, text-free candidates from different shots plus a sheet that shows them at 168×94. Choosing, adding ≤4 words, the vertical one and Roblox alt text stay manual.
- **Metrics**: YouTube Intro (30 s) and retention dips, Shorts "stayed to watch", Roblox qPTR and playtime per cut; links tagged per platform and cut. Read at day 4 and day 14.
- **Muted watch, cold-viewer test and phone-size watch**: trailer-review makes the contact sheets (first 6 s, microtrailer strip, phone size); the judging is by eye and by people.
- **Flash analysis on the render**: `validate` counts planned accents and `trailer check` counts luminance flashes per second; neither is a Harding/PSE analysis.
- **Already automatic** (for reference): `trailer check` (sheets, loudness, flashes, frozen stretches), `trailer shotlist`, caption limits in `validate`, the release gate on stale or frozen shots, the capture preflight, and the studio's "Cần xem lại" list with per-shot state and "đứng hình?".
- **Saving the Studio place**: the MCP has no save action. Press Cmd+S after building scenes and before closing Studio.
- **Release timing**: teaser about a week before an update, trailer a few days before, preview on launch day.
