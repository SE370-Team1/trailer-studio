---
version: 1
slug: "ui-index-html"
primary_target: "ui/index.html"
related_targets: ["ui/app.js","ui/style.css"]
---

Scope: Trailer Studio local app shell (ui/index.html, ui/app.js, ui/style.css): the board view, the embedded HyperFrames Studio edit view, the libraries, checks.
Mode: Operate.
Audience: a small Roblox game team, including non-technical teammates; Vietnamese UI.
Job: script and build, hand-edit in HyperFrames Studio, pick animation and sound resources, review what Claude changed.
Constraints: plain HTML/CSS/JS, no build step; WCAG 2.2 AA; full keyboard use; colour never the only signal; HyperFrames Studio embedded same-origin under /hf/.

## Direction contract

THESIS: The trailer is a production, so the app reads like a film production strip board: every segment is a coloured strip you can scan in one look, in film order, with its state on it. It refuses the dark grey NLE clone and the generic dashboard of cards.

OWN-WORLD: A deep slate board frame (top bar, rails) holding paper-stock strips in the strip-board colours (yellow, white, blue, green, pink, orange) with black type; work panels on cool white; state in words plus glyphs (✓ ! ✗) with green/amber/red only as reinforcement; system sans with tabular figures; a black chapter strip separates chapters like day breaks.

STORY: A teammate opens the project, sees the whole film as strips with what is missing on each, opens a strip to change the voice line or title in plain fields, presses Build and watches each step tick, then switches to Chỉnh tay to fine-tune in HyperFrames Studio, and comes back knowing those edits are kept. When Claude changes the script, a banner names what changed.

FIRST VIEWPORT: Slate top bar (project, view tabs, Build primary in strip yellow). Left two-thirds: the film ruler (strips proportional to time) above the vertical strip board. Right third: the selected strip's fields, then the build steps, progress and latest render.

FORM: Production strip board, grounded list position 1 (user picked IMPECCABLE'S PICK over the assigned position 4). seed:5a898d3e9f8ebe41

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
