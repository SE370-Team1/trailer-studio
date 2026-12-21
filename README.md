<div align="center">

# Trailer Studio

Build Roblox game trailers from a single YAML file.

![Node.js 22.19+](https://img.shields.io/badge/node-%E2%89%A5%2022.19-339933?logo=nodedotjs&logoColor=white)
![macOS](https://img.shields.io/badge/platform-macOS-000000?logo=apple&logoColor=white)

[Quick start](#quick-start) · [The studio](#the-studio) · [CLI](#cli) · [trailer.yaml](#traileryaml-reference) · [Licenses](#licenses)

</div>

![The storyboard view, with the demo project open](docs/images/storyboard.png)

Write the script, shots and titles in `trailer.yaml`. Trailer Studio records the voice-over, captures your scenes from Roblox Studio, writes an orchestral score to the cut, and lays everything out on a timeline you can edit. When you are happy, export a 1080p MP4 with YouTube chapters and an SRT subtitle file.

Voice lines and shots are cached. Change one line of dialogue and only that line is spoken again; change one shot and only that shot is captured again.

## Features

- **Roblox capture.** Film Eclipse Animator scenes in real time or frame by frame, with a lighting preset per shot. Gameplay recordings work too, and placeholders stand in for footage you haven't shot yet.
- **Fight cameras.** `camera plan` films an Eclipse fight for you: it chases the attacker, changes angle on the swing, kicks on every blow and slows down for the last one. Any shot, recorded gameplay included, can take a camera move with zoom punches, hit-stop and motion blur.
- **Any length, any genre.** Ask for 20 seconds or 5 minutes. The planner builds the arc in whole beats, and the genre brings title fonts, colour, a film look and the mood of the music.
- **Recorded orchestra.** The score and the impacts, risers and whooshes are played by recorded instruments (CC0), not synthesised.
- **Voice and captions.** Generate speech with Kokoro, Mimvox or macOS `say`. Whisper times the captions word by word.
- **Music-aware editing.** Set lengths in beats (`8b`) and get a warning when a cut lands off the beat. Music ducks under dialogue, and the export is mastered to -14 LUFS without squashing the quiet parts.
- **Hand edits that survive a rebuild.** Every shot, title, sound and caption is its own clip in the embedded HyperFrames Studio. The next build keeps the clips you moved, trimmed or deleted.
- **Searchable libraries.** Find a sound by its role or by the words spoken in it, and an R6 animation by its measured timing.
- **Claude Code skills.** The repo includes skills for story, shots, animation, editing and review.

## How it works

```mermaid
flowchart LR
    A[trailer.yaml] --> B[validate] --> C[voice] --> D[capture] --> E[sound] --> F[compose] --> T[your timeline]
    T -- export --> H[MP4 + chapters + SRT]
```

| Step | What it does |
|---|---|
| `validate` | Checks the spec, chapter lengths, voice timing and off-beat cuts |
| `voice` | Generates each line and its word timings |
| `capture` | Records Roblox scenes and prepares gameplay files and placeholders |
| `sound` | Writes the orchestral score to the cut, or finds the beats in your own music |
| `compose` | Lays out the timeline: one clip per shot, title, caption, voice line, sound and the music |
| `export` | Not part of a build. Renders the timeline as it stands to `out/`, next to earlier exports |

## Requirements

- macOS (real-time capture uses AVFoundation)
- Node.js 22.19 or newer
- [ffmpeg](https://ffmpeg.org/)
- [uv](https://docs.astral.sh/uv/), for the Kokoro voice

To capture scenes, you also need Roblox Studio with the Eclipse Animator and robloxstudio MCP servers. Trailer Studio reads their configuration from `studio.config.json`, then from `~/.claude.json`. Without them, you can still build with gameplay files and placeholders.

Importing `.rbxm` animation packs needs [Lune](https://github.com/lune-org/lune). Run `rokit install` to get the pinned version.

## Quick start

```bash
git clone https://github.com/SE370-Team1/trailer-studio.git
cd trailer-studio
npm install
npm run setup
node bin/trailer.js sfx setup
node bin/trailer.js new projects/my-game --length 45 --genre rpg --title "My Game"
node bin/trailer.js doctor --project projects/my-game
node bin/trailer.js build --project projects/my-game
node bin/trailer.js export --project projects/my-game --quality draft
```

`npm run setup` installs the Kokoro voice and the browser used for rendering. `sfx setup` downloads the orchestra recordings once (about 1.4 GB, 600 MB kept). `doctor` reports anything missing; a failed Roblox Studio check is fine until you capture a scene.

The new project is a first cut made of placeholders that say what to film, so you can watch the pacing before filming anything. The finished video is in `projects/my-game/out/`.

To work in the browser instead, run:

```bash
npm run studio
```

## The studio

The studio opens at `http://localhost:4180`. Its interface is in Vietnamese. Switch views with `Alt+1` to `Alt+5`, or press `?` for all shortcuts.

| View | Use it to |
|---|---|
| **Bảng phân cảnh** (Storyboard) | Edit dialogue and titles, preview voices, recapture shots, choose the film's style and run builds |
| **Chỉnh sửa** (Edit) | Work on the timeline in HyperFrames Studio, then **Xuất video…** (Export) |
| **Thư viện** (Library) | Browse sounds and R6 animations, and prepare music briefs |
| **Kịch bản YAML** (YAML script) | Edit `trailer.yaml` directly |
| **Kết nối** (Connections) | Check Roblox Studio and the local tools |

If another editor or Claude Code changes `trailer.yaml`, the page lists the segments that changed.

A clip you moved keeps its distance from where the script puts it, and a clip you deleted stays deleted. When a title or caption file you edited would be overwritten, the build keeps your version and puts the new one in `.trailer/compose-pending/`. Projects built before the clip timeline are laid out again, and their earlier version is kept in `.trailer/hf-old-*`. Pass `--reset` to discard hand edits and compose from the script again.

> [!WARNING]
> HyperFrames Studio has telemetry on by default, and its **Share** button uploads the project to HeyGen. Don't use that button with an unreleased trailer.

## CLI

Run commands from the repository root. Add `--project <dir>` to choose a project; the default is the current folder.

| Command | Description |
|---|---|
| `node bin/trailer.js new <folder> --length 1:30 --genre horror` | Plan a first cut of any length from 8 seconds |
| `node bin/trailer.js genres`, `fonts` | List genres and title fonts |
| `node bin/trailer.js build` | Run every step, up to the timeline |
| `node bin/trailer.js export --quality draft` | Make the video: `draft`, `looks` (default) or `delivery` |
| `node bin/trailer.js export --max-mb 20` | Keep the file under a size |
| `node bin/trailer.js capture <id...>` | Capture specific shots or segments |
| `node bin/trailer.js camera check [scene]` | Say what keeps a scene's camera flat |
| `node bin/trailer.js camera plan <scene> --hits 0.9,1.6:finisher` | Plan a fight camera and save it as `<scene>_cam` |
| `node bin/trailer.js beats` | Detect beats in the music |
| `node bin/trailer.js calibrate` | Grab a frame for setting `capture.crop` |
| `node bin/trailer.js doctor` | Check tools and connections |
| `node bin/trailer.js help` | Show every command and option |

Use `--force` to capture shots again even when nothing changed.

### Sound library

```bash
node bin/trailer.js audio import ~/Sounds
node bin/trailer.js audio find "sever the barrier" --role vo
node bin/trailer.js audio find --role sfx --kind hit
node bin/trailer.js audio use <sound-id> --project projects/my-game
```

Import measures each file and transcribes speech with Whisper. Subfolder names set the role: `sfx`, `vo` for dialogue, `vox` for vocal efforts, and `music`, `show` or `bgm` for music.

### Music

`score: { engine: orchestra }` is the default for new projects: each build writes music that follows the cut. Shape it with `mood` (`lament`, `dread`, `warm`), `segments[].music` and `segments[].energy`; a different `seed` gives a different tune. The score is also written as `.trailer/audio/score.mid`, to rework in GarageBand or another DAW.

GarageBand's loops and sound effects can be used only inside GarageBand (Apple's licence), so they come in as a bounce: `trailer garageband` writes `.trailer/garageband/guide.wav` (the film's voice, music and effects), `score.mid` and `cues.md` (cuts, titles and lines in seconds and bars). Lay loops in GarageBand against the guide, mute it, export a WAV of the whole film and add it to `trailer.yaml` as `stems: [{ file: assets/garageband/sfx.wav, volume: 1 }]`. A stem plays from the first frame on its own track.

`node bin/trailer.js sfx kit` renders the matching sound effects; use them as `sfx: [{ kit: impact-grand, at: 4b }]`.

To make music elsewhere instead:

```bash
node bin/trailer.js music brief --project projects/my-game
node bin/trailer.js music generate --project projects/my-game --takes 2
```

`brief` writes a Suno prompt timed to your segments, ready to paste into Custom mode. `generate` renders takes with a local ACE-Step 1.5 server; start it with `uv run acestep-api` and set `score.engine: acestep`.

The default style is orchestral and acoustic. Change it with `score.style` and `score.avoid`.

### Animation references

```bash
node bin/trailer.js anim import "path/to/pack.rbxm"
node bin/trailer.js anim find slash --tag strike --max 1
node bin/trailer.js anim show <clip-id>
node bin/trailer.js anim style --tag strike
node bin/trailer.js anim nearest my-clip.rbxm
node bin/trailer.js anim stage <clip-id> --rig Hero
```

The catalog measures each R6 clip's wind-up, hit, recovery and holds. `style` gives median timings for pacing a new animation. `nearest` flags a clip that is too close to a reference, and `stage` copies clips into a rig's `AnimSaves` in Roblox Studio.

## trailer.yaml reference

```yaml
title: My Roblox Game
fps: 30
voice: { engine: kokoro, voice: am_michael }
brand: { color: "#ffd400", cta: PLAY FREE ON ROBLOX }

segments:
  - id: hook
    chapter: Intro
    shots:
      - { id: hook_wide, source: placeholder, label: "wide shot", length: 5 }
      - { id: hook_clash, source: placeholder, label: "clash", length: 5 }
    vo: { text: "They said no one could survive the arena.", at: 0.5 }
    title: { text: "No one survives.", style: impact, at: 5, length: 3 }
```

Write times in seconds (`2.5` or `"2.5s"`) or in beats (`"8b"`). Beats need `music.bpm` or `score.bpm`. A full three-minute example is [`templates/starter/trailer.yaml`](templates/starter/trailer.yaml).

| Field | Values |
|---|---|
| `length` | The length you want. It is checked, and never re-cuts the film. |
| `genre`, `look`, `letterbox` | See `trailer genres`. `look` also works on a segment or shot. `letterbox: 2.39` adds cinema bars. |
| `score` | `{ engine: orchestra, mood, key, bpm, battle, seed }`, or `suno` / `acestep` |
| `segments[].music`, `energy` | What the orchestra plays: `lament`, `build`, `drive`, `climax`, `breath`, `resolve`; energy 0 to 1 |
| `shots[].silence` | `true` stops the music for that shot |
| `segments[].chapter` | YouTube chapter name. `false` keeps the segment in the previous chapter. |
| `segments[].shots[].source` | `scene`, `file`, `placeholder` or `black` |
| `segments[].shots[].capture` | `realtime` (default) or `frames`, for scenes |
| `segments[].shots[].camera` | A move (`still`, `handheld`, `push`, `pull`, `drift`, `tilt`, `crash`, `whip`) or `{ move, hits, energy, stop }`. `hits` are contact times in the shot: `[0.4, { at: 1.2, power: finisher }]`, power `light`, `heavy` or `finisher`. |
| `segments[].lighting`, `shots[].lighting` | Name of a lighting preset. A shot overrides its segment. |
| `segments[].vo` | Dialogue `text` and its start time, `at`. `voice` and `speed` override the project settings. |
| `segments[].title.style` | `impact`, `feature`, `cta`, `card`, `slam`, `chapter`, `logo` or `type` (typed out letter by letter) |
| `segments[].title` | `text`, `kicker`, `sub`, `place`, `at` and `length`. `echo` draws large outlined text behind a `chapter` title, and `font` overrides the film's font. Use `titles: [...]` for several. |
| `segments[].transition` | `cut` (default), `flash`, `white` or `fade` (from black) |
| `segments[].out` | `white` or `black`, to fade out at the end of a segment |
| `segments[].sfx[]` | `{ kit, at, volume }` or `{ file, at, volume, align }`. `align: hit` puts the loudest moment on `at`; kit sounds do this already. |
| `music` | `{ file, bpm, offset, volume, duck }` |
| `brand.font`, `brand.display` | Any font from `trailer fonts`. `display` is for titles, `font` for small text and captions. The fonts cover Latin letters, not Vietnamese. |

### Lighting presets

Store presets in `ServerStorage.TrailerLighting.<name>`. Their attributes set Lighting properties such as `ClockTime` and `Ambient`; their children can be a Sky, an Atmosphere or post-processing effects. Trailer Studio applies the preset before it captures the scene.

### Voices

| Engine | Use | License |
|---|---|---|
| `kokoro` | Default. Commercial use is allowed. No Vietnamese. | Apache-2.0 |
| `mimvox` | A cloned voice, in 70 languages. Turn on **Settings > API** in the app. | PolyForm Noncommercial; OmniVoice weights are CC BY-NC 4.0 |
| `say` | Quick drafts with macOS voices | Part of macOS |

Clone only your own voice or one whose owner has given permission. Promoting a commercial game with Mimvox needs a separate license from its author.

## Using Claude Code

Open the repository in Claude Code and ask it to make a trailer for your game. Start with the `roblox-trailer` skill; it covers the whole workflow and points to the others in `.claude/skills/`.

## Development

```bash
npm test
```

The code is plain Node.js ESM with no build step.

| Path | Contents |
|---|---|
| `bin/` | Command-line entry point |
| `src/` | Pipeline and local server |
| `ui/` | Studio interface |
| `fonts/` | Title fonts and their licences |
| `tools/orchestra.py` | Renders the score and the sound kit |
| `templates/` | Three-minute example |
| `test/` | Automated tests |
| `projects/<name>/.trailer/` | Generated working files, ignored by Git |
| `projects/<name>/out/` | Finished videos, ignored by Git |
| `refs/` | Local sound and animation catalogs, ignored by Git |

The server listens only on `127.0.0.1`. Its API is under `/ts/api/`; other requests go to HyperFrames Studio on the next port (4181 by default).

Never commit paid animation packs or licensed sounds. `refs/` is ignored, but sounds copied into a project's `assets/` folder are not.

## Licenses

This repository doesn't have a license file yet. The tools it works with have their own terms:

| Component | License | Role |
|---|---|---|
| HyperFrames | Apache-2.0 | Composition and rendering |
| Eclipse Animator MCP | MIT | R6 animation, scenes and cameras |
| robloxstudio MCP | MIT | Viewport capture |
| VSCO 2 CE, VCSL | CC0 | Recorded instruments for the score and effects |
| Title fonts in `fonts/` | OFL-1.1 or Apache-2.0, see `fonts/licenses/` | Titles |
| GSAP | GSAP standard license | Title motion |
| Whisper | MIT | Transcription and caption timing |
| Kokoro-82M | Apache-2.0 | Voice-over |
| Mimvox | PolyForm Noncommercial | Optional cloned voice |
| Lune | MPL-2.0 | Reading `.rbxm` files |
| ACE-Step 1.5 | MIT | Optional local music generation |
| Suno | Suno's terms | Optional web music generation; releases need a paid plan |
| impeccable | Apache-2.0 | Interface design skill |

## Acknowledgements

The animation method draws on game-dev-studio (MIT). Ideas about editing rhythm and sound came from video-shotcraft (Apache-2.0) and the LottieFiles motion-design skill (MIT).

## Gameplay trailer delivery

```sh
node bin/trailer.js new projects/gameplay-cut --preset gameplay --title "My Roblox Game"
node bin/trailer.js assets --project projects/gameplay-cut
node bin/trailer.js release --project projects/gameplay-cut --max-mb 20
```

Follow the generated `SHOTLIST.md`: a three-second hook, a readable gameplay
exchange and a payoff, then the title and CTA. The asset inventory tells you
which shots or audio cues use each file. The release command refuses missing
files and placeholders, then verifies the MP4's format, dimensions, frame rate,
runtime and optional decimal-MB limit before putting it in `out/`.

Use `release --timeline` to render the current edited timeline without
rebuilding, or `release --capture-scenes` when you want to allow live Studio
capture. To check an existing MP4 without rendering it, use
`trailer inspect <file> --max-mb 20`. For original music and stems, see the
[GarageBand workflow and local MCP setup](docs/garageband-mcp.md).

### Three-minute Roblox RPG cut

```sh
node bin/trailer.js new projects/my-rpg --preset rpg-3min --title "My RPG"
node bin/trailer.js animatic --project projects/my-rpg
node bin/trailer.js assets --project projects/my-rpg
```

The three-minute preset holds a full gameplay exchange, gives a discovery room
to register, then pays off the opening choice. The animatic is a silent 720p
timing preview; it does not use gameplay. It needs FFmpeg and
`rsvg-convert` (Homebrew: `brew install librsvg`). The preset's `SHOTLIST.md`
explains what to record. The GarageBand guide includes the seven act cues;
replace the timing cards with your own footage and approved sound before release.

### Studio bumper

```sh
node bin/trailer.js bumper --studio-name "Sussy Studio" --project projects/my-rpg
```

Creates a three-second picture-only 1080p intro and editable HyperFrames source
inside the project. Add GarageBand foley separately. See [the studio bumper skill](skills/studio-bumper/SKILL.md)
for placement and sound timing.

### GarageBand-only sound workflow

The opener is silent until you add your own recorded foley. `trailer garageband`
writes a guide and exact sound cues; `garageband foley` positions a short WAV, and
`garageband stems` imports aligned WAVs into separately editable HyperFrames
lanes. Use `trailer review` to generate a local take-comparison board.
`trailer release --garageband-only --require-stems Bass,Percussion` checks video
inputs and authored WAVs before building. It checks the files, not how the audio
was authored; keep a source record for any third-party material.
