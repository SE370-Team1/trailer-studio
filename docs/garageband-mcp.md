# GarageBand ↔ Trailer Studio

This is a local handoff, not a remote control for GarageBand. Trailer Studio
prepares the timing and guide; you make the musical decisions and export the WAV.
Use GarageBand's instruments and Apple Loops inside GarageBand, not as a raw
sample library for Trailer Studio.

**What it edits:** bounced audio clips on Trailer Studio’s timeline. It never
edits a GarageBand project, plays audio on a device, or changes your system
settings. We inspected the scripting dictionary on the test Mac (GarageBand
10.4.15): it exposes generic document/window commands, not track or region
editing. Record, change instruments and bounce inside GarageBand.

## Browse installed instruments and find trailer SFX (v0.4)

The library tools run without opening GarageBand or Roblox Studio. Start with the summary: it reports what **this Mac has installed**, not the entire online Apple Sound Library or the contents of third-party plug-ins. Patches, sampler instrument definitions and loops are separate kinds; a loop is not a separate playable instrument. Apple-provided sounds stay on this Mac. Search returns metadata and source locations, not sample payloads or redistribution rights.

Open the local [instrument spreadsheet](../refs/audio/garageband-library/instruments.csv), [coverage report](../refs/audio/garageband-library/summary.json), or [full metadata catalog](../refs/audio/garageband-library/catalog.json). Refresh these saved snapshots with `node src/garageband-inventory.js --write-local`; the read-only MCP itself does not write them.

From Trailer Studio:

```sh
P=projects/gate-beneath-scope
node bin/garageband-library.js "$P" inventory
node bin/garageband-library.js "$P" search '{"query":"flute","kind":"instrument_patch","limit":10}'
node bin/garageband-library.js "$P" search '{"kind":"apple_loop","offset":50,"limit":25}'
node bin/garageband-library.js "$P" search '{"kind":"sfx_candidate","limit":10}'
node bin/garageband-library.js "$P" sfx '{"provider":"project","query":"cloth"}'
node bin/garageband-library.js "$P" sfx '{"provider":"pack","query":"pebbles"}'
node bin/garageband-library.js "$P" sfx '{"provider":"commons","query":"wind","limit":5}'
```

These commands are ordinary local **MCP stdio calls**, not model calls. In a persistent MCP client use `garageband_library_inventory` (set `refresh:true` after installing a sound pack), `garageband_library_search` (up to 100 metadata rows per page) and `garageband_find_sfx`. The inventory is cached in the running server. The command-line client opens a fresh server per invocation. Filter `sfx_candidate` is a shortlist, not a listening verdict.

**Local recorded effects:** `garageband_find_sfx` defaults to the project's `audio/cc0/sfx-receipts.json`. It skips absent/changed-size files and symlinks. Each row records the creator, item page, media URL, CC0 link, source/preview status and measured duration. A returned local receipt records earlier source verification; it is not a fresh license lookup. A different project without receipts returns an empty result.

**Playable CC0 pack:** `provider:"pack"` searches the independent [Sussy Foley pack](../refs/audio/sussy-foley-cc0/README.md). It returns the confirmed original download, author, license evidence and the on-disk 48 kHz WAV for audition. It does not insert effects into a project.

**Online discovery:** explicitly choose `provider:"commons"` to send just search terms to the [Wikimedia Commons API](https://www.mediawiki.org/wiki/API:Imageinfo). The server checks **both** CC0 label and CC0 URL in the [per-file license metadata](https://commons.wikimedia.org/wiki/Commons:Machine-readable_data), excludes tagged restrictions and non-audio files, and returns the source page and original media URL. Results are candidates, not certified field recordings. Read the source and listen before using one. Search downloads metadata only, not recordings, and never edits a timeline or uploads local names.

## Try it: listen before changing your cut

1. In GarageBand, set one cycle range for the cue. Solo **one** part at a
   time and export the same cycle as uncompressed WAVE each time; turn off
   automatic normalization if you want to retain the relative balance. Put
   the bounces in the trailer project's `audio/` or `assets/` directory.
   They can be shorter than your film. Keep the leading silence on each part.
2. Connect the local server (configuration below). Call **`garageband_status`**
   to check the active project and whether Node's environment can find
   FFmpeg and ffprobe. **`garageband_list_clips`** returns the current
   revision. Use **`garageband_preview_stem_set`** with that revision:

   ```json
   {
     "revision": "<from list>",
     "at": 0,
     "stems": [
       {"name":"Piano","file":"audio/acted-opening/stems/01-piano.wav","gainDb":-1.6},
       {"name":"Flute","file":"audio/acted-opening/stems/02-flute.wav","gainDb":-3.6},
       {"name":"Cajón","file":"audio/acted-opening/stems/03-cajon-aligned.wav","gainDb":-11.4}
     ]
   }
   ```

   This example uses the Gate Beneath bounces. For another project, use its
   own files. Already added these lanes? Use the IDs from `list_clips` and
   skip the import. A new set needs 1–16 separate WAVs of the **same sample
   rate and exact frame count**. That catches unequal exports, not a wrong
   musical entrance: listen to a known cue before applying. Use common
   `from` (source offset), `at` (film time) and `duration` if trimming the set.
3. Call **`garageband_audition`** to hear a proposed arrangement *before* it
   goes into the trailer:

   ```json
   {"revision":"<from list>","previewId":"<from preview>","start":16,"duration":3}
   ```

   Open the returned project-relative `file` in QuickTime or any WAV player.
   The server never starts playback. For a solo, add e.g. `"ids":["stem:0"]`
   **using the IDs returned for this revision/preview**. Omit `previewId` to
   audition saved (rather than staged) lanes. Each call writes a new file at
   `.trailer/garageband-auditions/take-…/audition.wav`: 48 kHz stereo float
   PCM, up to 60 seconds or the end of the cut. It respects each lane's
   offset, timing, mute and gain. It does **not** mix the master, voice-over,
   segment effects, or hand edits from HyperFrames. Nothing is normalized or
   limited automatically; leave headroom. Remove old audition folders by hand
   when finished.
4. When the balance and entrances sound right, **`garageband_apply_clip_edit`**
   takes the exact same `revision` and `previewId`. It changes only
   `trailer.yaml`, writes a backup, and never edits the WAVs. Re-list after
   applying; lane IDs belong to that revision. Then run
   `node bin/trailer.js compose --project <dir>` and inspect the individual
   lanes in HyperFrames.

## Prepare, score, import

1. From the Trailer Studio checkout, run the following with your project folder:

   ```sh
   node bin/trailer.js garageband --project projects/the-gate-beneath --replace-music
   ```

   Open `.trailer/garageband/cues.md` in the project. Drag `guide.wav` to bar 1.
   If the project has already generated a score MIDI, the kit also includes
   `score.mid`. Omit `--replace-music` when you want to hear the current score
   while building a separate effects or ambience layer.
2. Set the project tempo from the cue sheet. Mute the guide before bouncing.
   Align the bounce to the start of the cut and export through the last frame,
   including any tail silence. Save a 44.1 or 48 kHz mono/stereo PCM WAV under
   your trailer project's `assets/` folder.
3. Preview, then apply:

   ```sh
   node bin/trailer.js garageband import assets/garageband/bounce.wav --project projects/the-gate-beneath
   node bin/trailer.js garageband import assets/garageband/bounce.wav --project projects/the-gate-beneath --apply
   ```

   The default role replaces the music track at offset zero. Use `--role stem`
   for a separate full-length layer; don't add the same bounce as both. An
   applied update backs up `trailer.yaml` and reports the backup path. A WAV
   more than half a second off the cut is rejected.
4. Rebuild the timeline before exporting, so it points at the new audio. For
   file-only projects run `trailer release`; for projects with Eclipse scenes,
   use `trailer release --capture-scenes` when Studio is ready, or build from the
   existing capture cache and then export. If the video has manual edits, open
   the timeline, confirm the music and cut still line up, then use
   `trailer release --timeline`. Do not use `--timeline` immediately after a
   WAV import without rebuilding first: it renders the previous HTML.

The guide follows the YAML timing and existing voice cache. If the hand-edited
timeline changes picture timing, match those cuts in the YAML before making
the GarageBand handoff.

## Local MCP server

Use an MCP client's **stdio** configuration. Point it at one project only; it
does not install or enable itself in any client. Use absolute paths to Node,
the entry point, and the project folder:

```json
{
  "mcpServers": {
    "trailer-garageband": {
      "command": "/opt/homebrew/bin/node",
      "args": [
        "/Users/sussy/dev/trailer-studio/bin/garageband-mcp.js",
        "--project",
        "/Users/sussy/dev/trailer-studio/projects/gate-beneath-scope"
      ]
    }
  }
}
```

If a menu-launched MCP client does not inherit your terminal PATH, include
`"env": {"PATH":"/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"}` in
that server entry (substitute your actual FFmpeg directory). No account,
external service, microphone, Accessibility permission or API key is needed.

Tool | Use
---|---
`garageband_prepare` | Create the guide and cues. Pass `replaceMusic: true` if you're scoring a replacement.
`garageband_import` | Validate a bounce under this project's `assets/`. `apply: false` by default; set `apply: true` only to update `trailer.yaml`.
`garageband_status` | Inspect the project, available media helpers, and native control limitations.
`garageband_list_clips` | Read the current plan and revision.
`garageband_preview_stem_set` | Stage aligned full-length or short bounces as separately editable lanes.
`garageband_preview_clip_edit` | Stage edits to one lane, remove it, or add individually timed clips.
`garageband_audition` | Export a portable WAV of selected saved or staged lanes. No autoplay.
`garageband_apply_clip_edit` | Apply exactly one approved, revision-checked preview.
`garageband_import_stems` | Check or apply the older full-cut batch import under `assets/`.
`garageband_place_foley` | Place a short recorded WAV at a known cue.

### Isolated foley and multiple stems

For a short, user-recorded effect, solo the track and bounce just that cue.
Place the WAV at a time from `cues.md` or `cues.json`:

```sh
node bin/trailer.js garageband foley assets/garageband/contacts-01.wav --at 0.46 --project projects/roblox-rpg-3min
node bin/trailer.js garageband foley assets/garageband/contacts-01.wav --at 0.46 --project projects/roblox-rpg-3min --apply
```

For separate parts such as bass or melody, bounce each from the same start and
end. Before importing, confirm both the bounce length and the first transient
still align; a duration check alone doesn't detect every shifted export. With
a JSON manifest shaped like the example below, run
`trailer garageband stems stems.json --project <dir> --apply`. Drop `--apply`
to validate first.

```json
[
  { "name": "Bass", "file": "assets/garageband/bass.wav" },
  { "name": "Percussion", "file": "assets/garageband/percussion.wav" }
]
```

The corresponding MCP tools are `garageband_place_foley` and
`garageband_import_stems`. Rebuild and open HyperFrames to edit the individual
tracks. Don't keep a complete stereo music mix playing underneath its stems.
See [the foley handoff](trailer-foley.md) for GarageBand export and source rights.

## Clip editor: inspect → preview → apply

Use this for naming, spotting, trimming, setting gain, or muting a bounced clip
on its own Trailer Studio lane. It does not operate the GarageBand UI or edit a
`.band` session.

1. **`garageband_list_clips`** lists the plan in `trailer.yaml`, with a content
   revision. Use the returned `stem:<index>` with that revision. Master music
   and legacy segment effects are listed for context, but remain read-only in
   this editor (their existing commands still work).
2. **`garageband_preview_clip_edit`** can change one clip:

   ```json
   {
     "revision": "<from list>",
     "id": "stem:0",
     "patch": { "name": "Piano motif", "at": 6, "from": 1.5, "duration": 10, "gainDb": -9, "muted": true }
   }
   ```

   Only pass the fields you want to change. `at` is the position in the
   film, `from` is the WAV in-point, and `duration` is the playable
   length, all in seconds. Moving or changing the in-point without
   specifying a duration keeps the current clip length. `muted: false`
   unmutes without changing the gain. A role such as `music`, `foley`, or
   `ambience` labels the intended use; it does not alter audio or routing.

   To **remove only the lane**, use `{"revision":"<from list>","id":"stem:1","remove":true}`.
   The WAV stays on disk, and the edit still needs a separate apply. Even a
   lane with a missing source can be removed. Re-list afterward because
   later lane indexes may change.

   To add 1–16 WAV clips together instead, pass `revision` and `add` with
   entries such as:

   ```json
   {
     "revision": "<from list>",
     "add": [
       { "name": "Piano", "file": "audio/piano-score-review.wav", "role": "music", "at": 3, "from": 0, "duration": 177, "gainDb": -10 },
       { "name": "Bowed strings", "file": "audio/bowed-strings-score-review.wav", "role": "music", "at": 3, "from": 0, "duration": 177, "gainDb": -14 }
     ]
   }
   ```

   This aligns **177-second exports at 0:03** in a 3-minute edit without
   transcoding the WAVs. Use this offset only after checking a known cue or
   transient; do not infer it just from the WAV's length. The preview shows
   the exact before/after, never writes files, and accepts only regular
   project-relative PCM WAVs under `assets/` or `audio/`.
3. **`garageband_apply_clip_edit`** takes only `previewId` and `revision`
   from the approved preview. It rejects stale revisions and changed source
   WAVs, retains the prior `trailer.yaml` at the reported backup path, and
   applies once. Previews expire after 20 minutes or a server restart. To undo
   immediately, compare that backup against the current YAML and restore the
   changed clip fields or the whole backup if there are no intervening edits.
4. Run **`trailer compose --project <dir>`**, then inspect the HyperFrames
   timeline. Each stem has its own labeled clip and lane. Existing manual HTML
   edits keep their usual compose-merge priority; the MCP does not overwrite
   them and does not re-render or publish anything. If a manually changed
   attribute disagrees with the plan, reconcile it in HyperFrames before export.
