> Research report, 2026-12-22. Claims are tagged [Sourced] (backed by the linked page) or [Practice] (common craft, no single source).

# How studios and agencies produce game trailers: brief to delivery

Research for Trailer Studio (YAML shot list → Roblox Studio capture → score → HyperFrames → MP4). Each point is tagged **[Sourced]** (with URL) or **[Practice]** (common craft knowledge, no source found). Searched 2026-12-22. Several primary pages were paywalled or blocked: Aftermath's capture-director feature, GamesBeat's Digic piece, LBB's EA capture-team piece and the Fortnite creator playbook. GDC Vault talks are cited by abstract only.

## 1. Brief and creative strategy

- The brief fixes the audience and the objective before any work starts. Agencies settle both during bidding, then ask for a game overview (genre, synopsis, setting, mood, art style), playing tips, cheats/console commands, "ALL the artwork" (layered files preferred), and a script or storyboard if one exists. [Sourced] https://www.gamedeveloper.com/business/what-assets-to-provide-when-starting-your-game-trailer-production
- Briefs come with limits: "nothing from this mission onward", "don't show this biome", stay true to the game, follow brand guidelines. Agencies check timescale, budget, difficulty and staff before saying yes, and production can start "in a matter of days". [Sourced] https://wwwrockpapershotgos.pages.dev/posts/the-sets-arent-ready-and-the-actors-have-no-eyes-making-game-trailers (mirror of a Rock Paper Shotgun feature)
- Trailer or teaser is a decision made up front. A trailer explains mechanics. A teaser sells a feeling and shows little gameplay, so it is the safe choice when visuals may still change. [Sourced] https://www.gamedeveloper.com/audio/7-questions-you-should-ask-and-answer-before-creating-a-trailer-for-your-game
- Lead with the game's main unique feature as early as possible, then build on it like a tutorial ("start with one thing, like Super Mario Bros.' jump"). [Sourced] Derek Lieu in https://www.pcgamer.com/the-art-of-making-effective-game-trailers
- A big-screen cinematic and a short social cut are treated as separate briefs, not one edit cut down. [Sourced] https://www.keywordsstudios.com/en/about-us/news-events/news/the-game-business-podcast-the-process-of-making-a-game-trailer/
- Plan each shot to feed at least three assets (trailer, vertical teaser, store screenshot). Capture shots that can't, sparingly. [Sourced] https://developers.meta.com/horizon/resources/gtm-marketing-assets/
- Some studios cut a mock trailer before the game exists to test the concept (GDC 2024 Independent Games Summit, "Make the Trailer Before the Game"). [Sourced] https://gdcvault.com/play/1034405/Independent-Games-Summit-Make-the

## 2. Script, beat sheet, A/V script

- With little dialogue, an A/V script (a visual column paired with an audio column) is the recommended format. A storyboard is recommended for story-led trailers. [Sourced] https://www.gamedeveloper.com/business/what-assets-to-provide-when-starting-your-game-trailer-production
- Writers draft the script, then the capture director corrects it to what the game can actually show. [Sourced] Summary of the Aftermath capture-director interview in search results (article paywalled): https://aftermath.site/video-game-trailer-capture-director-maker/
- Time each beat against the voice-over and leave pauses, for example about 1 s per inventory item shown. If you aren't sure about voice-over, record it: muting it later is easier than adding it after the edit. [Sourced] https://www.gamedeveloper.com/audio/7-questions-you-should-ask-and-answer-before-creating-a-trailer-for-your-game
- A beat sheet usually tracks act → beat → shot, with a target duration, the VO line, the on-screen text and the music section (intro / build / drop / climax / button / end card) for each beat. [Practice]

## 3. Storyboards, animatics, previs

- The cinematic pipeline at Creative Assembly (15 people, split across several trailers at once): ideation → script → storyboards → animatics → art support/rigging → mocap → layout → environment → final production → versioning → delivery. [Sourced] https://wwwrockpapershotgos.pages.dev/posts/the-sets-arent-ready-and-the-actors-have-no-eyes-making-game-trailers
- The animatic is where the story locks: "Lock the story at the animatic stage." Choose the music/VO approach before animation, because trailers are usually cut to music. Have final audio before lip sync. List every language at the start. A cinematic vendor quotes 2–4 weeks of pre-production and 6–12 weeks total for an in-engine trailer. [Sourced] https://pixune.com/Insights/cinematic-game-trailer-timeline/ (vendor)
- Storyboards are cheap and fast for brainstorming. 3D previs is where camera, lighting and scale get solved. [Sourced] https://studio.blender.org/blog/project-gold-storyboarding-in-blender
- At Blizzard, boards show camera moves, on-screen content and mocap choreography, and scenes go from rough sketch to dressed after feedback (Ulrotek: "looked empty" → enemies and environment added). [Sourced] https://www.ubisoft.com/en-us/game/for-honor/news-updates/55SvyfaYqlOJ2SBeEDuAi3/a-deeper-look-at-our-announcement-trailer, https://www.invenglobal.com/articles/25875/everything-blizzard-says-about-creating-gameplay-trailers
- An in-engine studio can treat the previs itself as an animatic: place grey-box cameras, cut them to the temp music, approve, then do final capture. [Practice]

## 4. Trailer builds and capture tooling

**What capture teams ask from developers**
- Cheats and console access: weapons, items, powers, god mode, plus commands to hide the HUD, detach the camera from the player character and turn off music. [Sourced] https://www.gamedeveloper.com/business/what-assets-to-provide-when-starting-your-game-trailer-production
- Blizzard Video (~50 artists) uses fly/ghost modes, god mode, infinite resources and spawning of characters and items. It films slow motion in unoptimised builds and retimes it in the edit, records each hero's actions with one artist ("Audition Entity") and layers them into one scene, uses a Sequencer that "can replay a scene exactly", and renders depth passes for depth of field. A 2018 6v6 Overwatch scene took 13 artists 8 hours, and one missed timing meant a full re-shoot. That is the argument for record-and-replay over live multi-actor takes. [Sourced] https://www.invenglobal.com/articles/25875/everything-blizzard-says-about-creating-gameplay-trailers
- Derek Lieu asks for debug tools that dampen inputs for smooth camera moves and set camera positions (a freecam turned isometric Ooblets into "more striking" shots). He uses a controller rather than a mouse for smoother pans. [Sourced] https://www.pcgamer.com/the-art-of-making-effective-game-trailers (search-result excerpt); GDC 2018 talk "Capturing Great Footage for Game Trailers": https://gdcvault.com/play/1025079/Capturing-Great-Footage-for-Game
- Need for Speed (2015): artists scouted locations by playing and documenting them, recorded vehicle animation in-game so drifts matched gameplay, then placed cameras and lighting in Frostbite. [Sourced] https://www.digitaltrends.com/gaming/need-for-speed-trailer-creation/

**Engine offline-render tooling (the model to copy)**
- Unreal Movie Render Queue: *temporal samples* divide the shutter-open time into slices (true accumulated motion blur, including rotation). *Spatial samples* jitter the camera for anti-aliasing. Prefer temporal samples ("more efficient"). Use AA = None at 8+ samples. Warm-up frames build temporal history before the first frame. Console variables can force LOD 0 for the render. [Sourced] https://dev.epicgames.com/documentation/en-us/unreal-engine/cinematic-rendering-image-quality-settings-in-unreal-engine
- MRQ motion blur: turn off "Lock to Display Rate" so the temporal samples apply. Samples only cover the open shutter (typically half the frame, i.e. a 180° shutter). Set the fixed tick of simulations to the sequence rate. [Sourced] https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-motion-blur
- MRQ also has tiled high-res renders, Game Overrides to drop gameplay UI and loading screens, and EXR (HDR) or ProRes output. [Sourced] https://dev.epicgames.com/documentation/en-us/unreal-engine/cinematic-render-settings-and-formats-in-unreal-engine. Forum users report that HUD widgets can still leak through, and the reliable fix is a render-only game mode that gates the HUD. [Sourced] https://forums.unrealengine.com/t/unable-to-hide-virtual-camera-hud-when-rendering-sequencer/210967
- Unreal's Replay system stores replicated state, not pixels, so a camera can be re-shot after play. Take Recorder captures takes into Sequencer. [Sourced] https://dev.epicgames.com/documentation/en-us/unreal-engine/using-the-replay-system-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/take-recorder-in-unreal-engine
- Unity Recorder: *Constant* playback gives a fixed interval between frames "without regard to the time required to render the frame" (for non-interactive content). Starting after frame 0 still simulates the earlier frames "to ensure determinism". [Sourced] https://docs.unity3d.com/Packages/com.unity.recorder@5.1/manual/RecorderWindowRecordingProperties.html. Accumulation builds each frame from sub-frames inside a shutter interval. Smooth trails can take hundreds of samples. Turn off the engine's post motion blur and AA when accumulating. HDRP only. [Sourced] https://docs.unity3d.com/Packages/com.unity.recorder@5.1/manual/RecorderAccumulationUnderstandSubFrameCapture.html, https://docs.unity3d.com/Packages/com.unity.recorder@5.1/manual/RecordingAccumulation.html

**Roblox specifically**
- Freecam (Shift+P) hides your UI. Its *stiffness* setting adds easing ("low stiffness … smoother, cinematic motion"). Ctrl/⌘+Shift+G/C/B/N hide CoreGui, ScreenGuis, BillboardGuis and nameplates. Freecam also has its own post stack (DoF, bloom, color grading). [Sourced] https://create.roblox.com/docs/workspace/camera/free-camera
- Community capture recipe: Editor Quality 21, Mesh Detail Level00, Graphics Quality max, OBS at 3840×2160 / 60 fps, CBR ≥ 20,000 kbps, record MKV then remux, filenames like `RBLX_Project_ShotType_ShotName`. The Roblox top-left icon can still show and force a crop. [Sourced] https://devforum.roblox.com/t/tips-for-capturing-high-quality-screenshots-and-videos-in-studio/2723897
- Roblox has no MRQ equivalent. A deterministic frame-by-frame loop (step the sim at a fixed dt, render, grab, repeat) gives you the "constant playback" of Unity and Unreal. Rendering N sub-frames and averaging them gives accumulation motion blur. Rendering larger and downscaling gives supersampling. [Practice]

## 5. Staging: real vs fake gameplay

- Blizzard's goal is footage that "looks and feels like the game while appearing even more impressive than the actual game". Cameras and UI are swapped for cinematic views, HUD is removed, characters get dedicated lighting, and map editors build missing set pieces. Players scrutinise wrong weapons and stray elements. [Sourced] https://www.invenglobal.com/articles/25875/everything-blizzard-says-about-creating-gameplay-trailers
- Agencies add custom animations, cameras and lighting, but "ultimately the characters will be doing things the game allows them to do". [Sourced] https://wwwrockpapershotgos.pages.dev/posts/the-sets-arent-ready-and-the-actors-have-no-eyes-making-game-trailers
- Lieu: "the more scripting used, the less raw the footage". Scripting that fakes real gameplay is "at your own risk". Fewer cuts read as more authentic, and "raw" trailers are still best-of-several takes. [Sourced] https://derek-lieu-yrd2.squarespace.com/blog/2023/1/7/what-game-trailers-can-learn-from-film-history
- Steam asks for the first trailer to be "primarily gameplay", recommends keeping the HUD visible, assumes "less than 10 seconds to make an impression", and expects that viewers may have no sound. [Sourced] https://partner.steamgames.com/doc/store/trailer?l=english

## 6. Review, approval, versioning

- Between V1 and picture lock, capture directors go back into the game to answer notes or to recapture after build changes. [Sourced] Aftermath summary in search results, https://aftermath.site/video-game-trailer-capture-director-maker/
- Each review round costs waiting time plus fix time. With 6 milestones and a 5-day wait at each, the schedule grows by about a month. Agree turnaround times (e.g. 48 h) and name one decision-maker who consolidates notes. [Sourced] https://pixune.com/Insights/cinematic-game-trailer-timeline/
- Lieu's editing habits: work through notes from the *end* of the timeline backwards so earlier timecodes stay valid; duplicate and version-bump the sequence before big changes; keep every version you sent; colour-code clips by game build; rename captures `[code]-[build]-[clip]`; ask for one consolidated set of notes. [Sourced] https://derek-lieu-yrd2.squarespace.com/blog/2024/5/5/professional-video-editing-tidbits
- Funcom labelled cuts "good / better / best" and stakeholders voted, using frame-accurate comments. [Sourced] https://klash.studio/news/funcom-case-study (search-result summary)
- Before delivery, trailers are often run through the Harding FPA flash/pattern analyser. A Cyberpunk 2077 effect was changed after such a check. [Sourced] https://blog.frame.io/2023/03/27/editing-game-promo-trailer/

## 7. Editing tools and finishing

- Premiere Pro (or another NLE) for the cut; After Effects templates/MOGRTs for titles, so a global change made during approval updates every version; transcode variable-frame-rate captures to ProRes before editing. Gameplay is captured at 30/60 fps and cinematics often at 24 fps, and mixing them stutters. [Sourced] https://blog.frame.io/2023/03/27/editing-game-promo-trailer/
- A split of Premiere/Resolve for the edit, After Effects for end cards, lower thirds and slates, and Resolve for heavy grading. [Sourced] https://game-ace.com/blog/video-game-trailer-production/ (vendor)
- Faster cutting isn't automatically better. Average shot length runs from 4.25 s (Baba Is You) to 2.6 s (Papers, Please) to 1.3 s (MWII). Cut at the pace the game needs, and keep it legible. [Sourced] https://derek-lieu-yrd2.squarespace.com/blog/2023/4/23/more-trailer-editing-is-not-better-trailer-editing. Overlapping action turns "soupy". Leave breathing room after each message. [Sourced] https://blog.frame.io/2023/03/27/editing-game-promo-trailer/
- Audio tracks top to bottom: narration, dialogue, raw game audio, music, supplementary SFX, then trailer SFX (whooshes, hits). Put ~4-frame fades on game-audio cuts. Duck music under VO with a ~4-frame fade in and a 20–30-frame release. A hit placed 2 frames off the waveform can feel better than exact sync. [Sourced] https://derek-lieu-yrd2.squarespace.com/blog/2024/5/5/professional-video-editing-tidbits
- Grade once over the whole cut (a shared LUT plus per-shot trims). Add grain/vignette in finishing, not in capture. Titles stay inside the 90% action-safe area on a 16:9 master. [Practice]

## 8. Music: licensing vs custom score

- Trailer houses mostly use library music: pre-cleared, cheaper, fast. Custom music "is also expensive and can be slow". Commercial songs and covers are hard to clear and can cost six figures. A two-minute trailer can carry about 90 sound-design elements layered over the music. [Sourced] https://www.soundonsound.com/music-business/all-about-library-music-part-6
- Composers spot hit points and nudge the tempo so musical hits land on picture. Hit points move whenever the picture is recut. [Sourced] https://www.soundonsound.com/techniques/media-composers (search-result summary)
- Music cleared for the game isn't automatically cleared for the trailer. A commission should secure the stems and the right to adapt them. [Sourced] https://legalmoveslawfirm.com/video-game-music-licensing/ (search-result summary)
- Pick the track before editing, and align cuts and motion graphics to its tempo and sections. In-game ambient music usually lacks trailer energy. [Sourced] https://www.gamedeveloper.com/audio/7-questions-you-should-ask-and-answer-before-creating-a-trailer-for-your-game
- Capture with music and game sound off and add audio in the edit. Music, player names, faces and voices need licences. [Sourced] https://developers.meta.com/horizon/resources/gtm-marketing-assets/
- Music alone with no ambient or game sound "isn't working". [Sourced] https://www.keywordsstudios.com/en/about-us/news-events/news/the-game-business-podcast-the-process-of-making-a-game-trailer/

## 9. Deliverables

- One concept = 60/30/15 s × 16:9, 9:16 and 1:1 = 9 files. Add textless versions plus a ProRes archive and you are past 27. Three concepts can mean ~90 deliverables. [Sourced] https://blog.frame.io/2023/03/27/editing-game-promo-trailer/
- Meta: a 30–45 s silent-friendly product-page trailer, a ~60 s video, a 15 s vertical teaser. Readable captions, because most viewers watch muted. [Sourced] https://developers.meta.com/horizon/resources/gtm-marketing-assets/
- Steam: up to 1920×1080, 30 or 60 fps, 5,000+ kbps, H.264/AAC, 44.1 or 48 kHz. The first store video is auto-cut into an uncustomisable 6 s looping *microtrailer*, so every part of it must read out of context. [Sourced] https://partner.steamgames.com/doc/store/trailer?l=english
- YouTube upload spec: MP4 with fast start, H.264 High, closed GOP of half the frame rate, 4:2:0. 1080p60 at 12 Mbps, 4K60 at 53–68 Mbps. AAC-LC 48 kHz at 384 kbps. Encode at the capture frame rate. [Sourced] https://support.google.com/youtube/answer/1722171?hl=en. Playback is normalised to −14 LUFS and louder mixes are turned down. [Sourced] https://productionadvice.co.uk/youtube-loudness/
- Shorts have no single official safe zone. Third-party guides converge on keeping text inside a central ~900×1160 px area of a 1080×1920 frame, clear of UI on the top, right and bottom. [Sourced] https://www.kapwing.com/video-editor/youtube-shorts/safe-zone, https://zeely.ai/blog/youtube-safe-zones/
- Localization: capture from a build with UI off, or keep text out of the master. Sync picture to VO, not the reverse (if a line grows from 5 to 6.3 s, extend the footage). Leave ≥1 s of pause between scenes to absorb longer translations. Budget 20–70% of the original's cost. [Sourced] https://www.gamedeveloper.com/business/how-to-localize-a-game-video-tips-tricks-and-a-checklist-for-developers. Subtitle-only localization still swaps copy cards and title treatments. [Sourced] https://keywordsla.helpshift.com/hc/en/3-my-app/faq/113-game-trailer-localization
- A 15 s cut needs its own opening, bigger captions and a clearer call to action, not a trim of the hero cut. About 14 spoken words is the ceiling for a 6 s spot. [Sourced] search summary citing vendor guides (game-ace.com, uberstrategist.com). Treat these as soft rules.

## Actionable rules for an automated trailer pipeline

1. **[story]** Require `brief.audience`, `brief.goal` (announce/gameplay/launch/teaser) and `brief.usp` (one sentence) in trailer.yaml. Fail `build` if any is missing.
2. **[story]** Show the USP in the first 5 s, with real gameplay (not a logo) on screen within 2 s. Steam allows <10 s, and its microtrailer samples the whole video.
3. **[story]** Keep the script as an A/V table: every beat has duration, VO, on-screen text and music section. A VO line needs ≥0.3 s of picture before and after it, and ≥1 s gap between scenes so localized VO fits.
4. **[shotlist]** Each shot declares which deliverables it feeds (16:9 master, 9:16, still). Warn when a shot feeds fewer than 2, and mark vertical-unsafe framing (subject outside the centre 56% of width).
5. **[shotlist]** Build an animatic first: grey-box or placeholder shots cut to the temp score at the final durations. Lock beat count and durations at the animatic. After lock, only shot content may change.
6. **[capture]** Capture frame by frame with a fixed dt (1/60 or 1/30 s), never wall-clock. Re-running a shot must produce identical frames. Test this by hashing 3 sampled frames across two runs.
7. **[capture]** Render at 2× the delivery resolution, or at minimum 4K for a 1080p master, then downscale with Lanczos for supersampled AA.
8. **[capture]** Accumulation motion blur: render 8–16 sub-frames per frame across a 180° shutter (half the frame interval) and average them. Turn off engine blur/DoF overrides that would double up. Allow 0 sub-frames on UI-heavy or gameplay-honesty shots.
9. **[capture]** Run 30–60 warm-up frames before frame 0 of every shot so streaming, LOD, particles and physics settle. Force max graphics quality and the lowest mesh LOD bias.
10. **[capture]** Hide CoreGui, ScreenGuis, BillboardGuis and nameplates by default, and crop-check for the Roblox logo. Gameplay-claim shots keep the real HUD (`hud: keep`).
11. **[capture]** Capture with music muted and SFX stems on separate tracks. Name files `<project>-<build>-<shot>-<take>` and record the place version/build per clip.
12. **[animation]** Camera moves ease in and out over ≥12 frames (freecam "low stiffness" look). No camera move faster than ~1 screen-width per second unless it is a whip transition.
13. **[animation]** Every staged action must be something the game allows. Tag shots `staged: true|false`. Speed ramps and slow motion belong in the edit or the retime, not in faked mechanics.
14. **[edit]** Set average shot length per genre, not globally: ~2.5–4 s for explainer/RPG systems, ~1–1.5 s for combat climaxes. Flag any 3 consecutive cuts under 12 frames that land outside a beat accent.
15. **[edit]** One frame rate per timeline (match the capture). Never mix 24/30/60 without an explicit retime.
16. **[sound]** Choose the score before cutting. Put the score's hit points on the timeline as markers and snap cuts within ±2 frames of a marker.
17. **[sound]** Duck music 6–10 dB under VO: attack ~4 frames, release 20–30 frames. Add 4-frame fades on every game-audio cut. Keep game/ambient sound under the music, never music alone.
18. **[sound]** Master to −14 LUFS integrated, true peak ≤ −1 dBTP, 48 kHz stereo. Fail export outside ±1 LU.
19. **[titles]** Titles stay inside 90% action-safe on 16:9 and inside the central 900×1160 px area on 9:16. Each text card is on screen for ≥ 0.4 s per word + 0.5 s, minimum 1.5 s. Fonts must cover every target language.
20. **[titles]** Keep titles as overlay layers, never burned into capture, so textless and localized masters can be rendered from the same timeline.
21. **[review]** Number every render `vNN`, keep every sent version, and log notes against version + timecode. Apply notes from the end of the timeline backwards. Accept one consolidated note list per round, with a target of ≤3 rounds after the animatic.
22. **[review]** Run an automated flash check before delivery: no more than 3 luminance flashes in any 1 s window (Harding/PSE-style) and no saturated-red flash. Also produce a contact sheet and a loudness report.
23. **[delivery]** Master: 1920×1080 (or 3840×2160) H.264 High, closed GOP = fps/2, 1080p60 ≥ 12 Mbps or 4K60 ≥ 53 Mbps, AAC 48 kHz 384 kbps, plus a ProRes/near-lossless archive and a textless version.
24. **[delivery]** Cutdowns are separate edits sharing the shots: 30 s, 15 s and 6 s (≤14 spoken words), each in 16:9 and 9:16, each with its own hook in the first second and an end card of ≥1.5 s. Export an SRT for every VO version and YouTube chapters for the long cut.
25. **[delivery]** Record licence provenance per audio asset (library ID, CC0, commission with stems and adapt rights). Block export if any cue lacks a licence entry valid for promotional use.
