<div align="center">

# Trailer Studio

Build Roblox game trailers from a single YAML file.

![Node.js 22.19+](https://img.shields.io/badge/node-%E2%89%A5%2022.19-339933?logo=nodedotjs&logoColor=white)
![macOS](https://img.shields.io/badge/platform-macOS-000000?logo=apple&logoColor=white)

[Quick start](#quick-start) · [The studio](#the-studio) · [CLI](#cli) · [trailer.yaml](#traileryaml-reference) · [Licenses](#licenses)

</div>

![The storyboard view, with the demo project open](docs/images/storyboard.png)

Write the script, shots and titles in `trailer.yaml`. Trailer Studio records the voice-over, captures your scenes from Roblox Studio, mixes the sound and renders a 1080p MP4. You also get YouTube chapters and an SRT subtitle file.

Voice lines and shots are cached. Change one line of dialogue and only that line is spoken again; change one shot and only that shot is captured again.

## Features

- **Roblox capture.** Film Eclipse Animator scenes in real time or frame by frame, with a lighting preset per shot. Gameplay recordings work too, and placeholders stand in for footage you haven't shot yet.
- **Voice and captions.** Generate speech with Kokoro, Mimvox or macOS `say`. Whisper times the captions word by word.
- **Music-aware editing.** Set lengths in beats (`8b`) and get a warning when a cut lands off the beat. Music ducks under dialogue, and the mix is mastered to -14 LUFS.
- **Hand edits that survive a rebuild.** Adjust the timeline in the embedded HyperFrames Studio. The next build keeps the files you changed.
- **Searchable libraries.** Find a sound by its role or by the words spoken in it, and an R6 animation by its measured timing.
- **Claude Code skills.** The repo includes skills for story, shots, animation, editing and review.

## How it works

```mermaid
flowchart LR
    A[trailer.yaml] --> B[validate] --> C[voice] --> D[capture] --> E[mix] --> F[compose] --> G[render]
    G --> H[MP4 + chapters + SRT]
```

| Step | What it does |
|---|---|
| `validate` | Checks the spec, chapter lengths, voice timing and off-beat cuts |
| `voice` | Generates each line and its word timings |
| `capture` | Records Roblox scenes and prepares gameplay files and placeholders |
| `mix` | Combines music, dialogue and sound effects |
| `compose` | Builds the HyperFrames composition: titles, captions and transitions |
| `render` | Writes the video, chapters and subtitles to `out/` |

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
node bin/trailer.js new projects/my-game
node bin/trailer.js doctor --project projects/my-game
node bin/trailer.js build --project projects/my-game --quality draft
```

`npm run setup` installs the Kokoro voice and the browser used for rendering. `doctor` reports anything missing; a failed Roblox Studio check is fine until you capture a scene.

The new project is a three-minute template made of placeholders, so you can watch the pacing before filming anything. The finished video is in `projects/my-game/out/`.

To work in the browser instead, run:

```bash
npm run studio
```

## The studio

The studio opens at `http://localhost:4180`. Its interface is in Vietnamese. Switch views with `Alt+1` to `Alt+5`, or press `?` for all shortcuts.

| View | Use it to |
|---|---|
| **Bảng phân cảnh** (Storyboard) | Edit dialogue and titles, preview voices, recapture shots and run builds |
| **Chỉnh tay** (Hand edit) | Work on the timeline in HyperFrames Studio |
| **Thư viện** (Library) | Browse sounds and R6 animations, and prepare music briefs |
| **Kịch bản YAML** (YAML script) | Edit `trailer.yaml` directly |
| **Kết nối** (Connections) | Check Roblox Studio and the local tools |

If another editor or Claude Code changes `trailer.yaml`, the page lists the segments that changed.

When a hand-edited file would be overwritten, the build keeps your version and puts the new one in `.trailer/compose-pending/`. Pass `--reset` to discard hand edits and compose from the script again.

> [!WARNING]
> HyperFrames Studio has telemetry on by default, and its **Share** button uploads the project to HeyGen. Don't use that button with an unreleased trailer.

## CLI

Run commands from the repository root. Add `--project <dir>` to choose a project; the default is the current folder.

| Command | Description |
|---|---|
| `node bin/trailer.js new <folder>` | Create a project from the template |
| `node bin/trailer.js build` | Run every step |
| `node bin/trailer.js build --until compose` | Stop after a given step |
| `node bin/trailer.js build --quality draft` | Choose `draft`, `looks` (default) or `delivery` |
| `node bin/trailer.js capture <id...>` | Capture specific shots or segments |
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

Write times in seconds (`2.5` or `"2.5s"`) or in beats (`"8b"`). Beats need `music.bpm`. The full three-minute example is [`templates/starter/trailer.yaml`](templates/starter/trailer.yaml).

| Field | Values |
|---|---|
| `segments[].chapter` | YouTube chapter name. `false` keeps the segment in the previous chapter. |
| `segments[].shots[].source` | `scene`, `file`, `placeholder` or `black` |
| `segments[].shots[].capture` | `realtime` (default) or `frames`, for scenes |
| `segments[].lighting`, `shots[].lighting` | Name of a lighting preset. A shot overrides its segment. |
| `segments[].vo` | Dialogue `text` and its start time, `at`. `voice` and `speed` override the project settings. |
| `segments[].title.style` | `impact`, `feature`, `cta`, `card`, `slam`, `chapter` or `logo` |
| `segments[].title` | `text`, `kicker`, `sub`, `place`, `at` and `length`. `echo` draws large outlined text behind a `chapter` title. |
| `segments[].transition` | `cut` (default), `flash`, `white` or `fade` (from black) |
| `segments[].out` | `white` or `black`, to fade out at the end of a segment |
| `segments[].sfx[]` | `{ file, at, volume }` |
| `music` | `{ file, bpm, offset, volume, duck }` |
| `brand.font`, `brand.display` | Fonts bundled with HyperFrames. `display` is used for `card`, `slam`, `chapter` and `logo` titles. |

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
| `templates/` | Starter project |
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
