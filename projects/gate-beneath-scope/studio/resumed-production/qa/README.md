# Gate Beneath · verification desk

**A playable export is not automatically a finished trailer.** Existing picture/control attempts are not deliverables. Files here are review evidence; never add these JPGs or diagnostic graphics to a public edit.

## Re-run on a new export

From this directory:

```sh
python3 check_print.py "/path/to/new/cut.mp4" --thumb cut-contact-v1.jpg > cut-check-v1.json
python3 check_reuse.py "/path/to/new/cut.mp4" > opening-reuse-v1.json
python3 check_edit_audio.py > sound-edit-independent.json
```

For a separately labelled proof cut use `--seconds 24` (or its true duration); never change the duration expectation on a **final** print. `--silent-picture` applies to a source shoot with no mixed soundtrack, not delivery. Keep filenames versioned. Source digests bind approvals to one version. Copy the review timecodes from JSON; the still sheet is sorted left-to-right and then top-to-bottom.

- `check_print` checks each picture packet’s actual presentation timestamp/count, exact video and container durations, decoding, geometry, AAC coverage, loudness and true peak. Freeze, black, and silent intervals are review prompts (e.g. a deliberately held six-second end title).
- `check_reuse` compares the first 25 seconds to retired cuts/illustration via half-second, central-luma contrast-adjusted signatures. A run is suspicious, not proof; *no* match is likewise not proof of rights or freshness.
- `check_edit_audio` hashes the eight full input files, rebuilds the actual timeline audio from the HTML's gain/time/trim attributes, and compares that sum against the WAV in sound. An audio pass means those media and lanes work. It says nothing about the quality of the picture. Re-run if the score or timeline is touched.
- Validate soundtrack source list and license (SE370 game/capture, written permission or genuine CC0). No external RPG reference trailer media in the deliverable.

## Visual gate (view at normal playback and review representative frames)

1. Sound muted: viewer can see a person searching, looking down at a plausible route, then deciding to take it. Keep tile silhouette/hand, face, gaze, and path in frame. Do not imply a plain prop is the canonical engraved tile. No fake chapter/route or different monster labelled as a Brute.
2. Mouse, system bars, notifications, hotbars, cue/debug text, bright developer markers, Studio selection outlines or camera controls disqualify a clean dramatic shot. Confirm the image at the intended 2.39:1 crop, not by burning misleading widescreen bars over a HUD.
3. Match split clock/frame boundaries against independent native source and a recorded cut. A completed 180.000s output with synthetic holds, still sheets, a debug overlay, unverified scenes, recycled rejected openings or a disguised archive montage cannot pass as the requested trailer.
4. Preserve shot/edit distinctions: clean native gameplay, primarily staged playable scene, or rehearsal only with substitute actor/prop. Show real source attribution in project notes. No invented release date/availability; use a plain title if no CTA is verified.
5. Field-recorded swishes and steps must have in-frame causes; do not place metallic contact noises on body hits. The current 180s sound assembly is performed music plus locations, not a newly composed three-minute score or final picture-synced Foley.

## Regression controls, not preview assets
- The old 15s rough has 450 frames, a held frame from 1.4 to 4.23s, visible hotbar and an overhead text label. It fails full-duration and visual checks but **passes** its own 15s technical spec. This distinction matters.
- The 2026-12-18 first staging stills prove an in-game R6 and a camera cut, not a usable acted scene: at 4.8s foreground grass cuts through the face, at 13.4s the reverse centers a cyan marker; a plugin banner remains. Do not deliver these.

## Latest source gate: main place only

Vũ explicitly excluded even visually excellent reconstructed stages from the picture. Use footage from the team's actual main Roblox place (native map/actors/options, no rehearsal place, custom rig, geometry stand-in or client-side animation replacement). Require an active place ID and matching on-screen environment or equivalent direct capture provenance, including source clock and take file. If the published main place is unavailable, a zero-touch local build of the canonical, unmodified `live` source via `game.project.json` (not `default.project.json`, the dev-tools-free gym) is a fallback only when independently compared and disclosed; do not call a local recording capture of the published place. No cloud publication, source edits, or additional Studio window permitted to establish this. Older stock shots with no evidence of the required origin are not grandfathered.
