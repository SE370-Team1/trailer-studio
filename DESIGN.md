---
name: Trailer Studio
description: Local production strip board for building Roblox game trailers.
colors:
  board-slate: "#1b2130"
  board-slate-raised: "#273044"
  board-line: "#3a4560"
  board-ink: "#f2f4f8"
  board-muted: "#b9c1d1"
  board-edge: "#0d111a"
  ground-cool: "#eef1f5"
  panel-white: "#ffffff"
  line-soft: "#d3d9e3"
  line-strong: "#767f90"
  ink: "#121722"
  ink-muted: "#4a5466"
  stock-yellow: "#ffe27a"
  stock-white: "#ffffff"
  stock-blue: "#bcd5ff"
  stock-green: "#b8e4c2"
  stock-pink: "#ffc4d5"
  stock-orange: "#ffd09c"
  build-yellow: "#ffd23f"
  build-yellow-hover: "#ffc107"
  state-ok: "#17803d"
  state-warn: "#8f5400"
  state-bad: "#c4291c"
  state-info: "#1f5fd1"
  state-ok-bg: "#e6f4ea"
  state-warn-bg: "#fff3dc"
  state-bad-bg: "#fde8e6"
  focus-light: "#1f5fd1"
  focus-dark: "#9cc0ff"
  log-black: "#10141d"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
  strip-name:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.45
  strip-number:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.45
    fontFeature: "tnum"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.45
    fontFeature: "tnum"
  strip-label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: "0.06em"
  mono:
    fontFamily: "ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  strip: "2px"
  tag: "3px"
  small: "4px"
  r: "6px"
  dialog: "10px"
  pill: "99px"
spacing:
  xxs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "24px"
components:
  button-build:
    backgroundColor: "{colors.build-yellow}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.r}"
    padding: "6px 18px"
    height: "36px"
  button-build-hover:
    backgroundColor: "{colors.build-yellow-hover}"
  button-save:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.panel-white}"
    rounded: "{rounded.r}"
    padding: "6px 14px"
    height: "36px"
  button-ghost:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r}"
    padding: "6px 14px"
    height: "36px"
  button-on-dark:
    backgroundColor: "{colors.board-slate}"
    textColor: "{colors.board-ink}"
    rounded: "{rounded.r}"
    padding: "6px 14px"
    height: "36px"
  button-small:
    rounded: "{rounded.r}"
    padding: "4px 10px"
    height: "32px"
  input:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.r}"
    padding: "6px 10px"
    height: "36px"
  view-tab-selected:
    backgroundColor: "{colors.stock-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r}"
    padding: "6px 10px"
  strip:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.strip}"
    padding: "8px 12px 8px 0"
    height: "58px"
  chapter-bar:
    backgroundColor: "{colors.board-edge}"
    textColor: "{colors.panel-white}"
    typography: "{typography.strip-label}"
    rounded: "{rounded.tag}"
    padding: "6px 12px"
  status-mark:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  step-row:
    backgroundColor: "{colors.panel-white}"
    rounded: "{rounded.r}"
    padding: "5px 6px 5px 10px"
  job-chip-running:
    backgroundColor: "{colors.stock-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tag}"
    padding: "3px 8px"
  job-chip-done:
    backgroundColor: "{colors.stock-green}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tag}"
    padding: "3px 8px"
---

# Design System: Trailer Studio

## Overview

**Creative North Star: "The Production Strip Board"**

The app is a film production strip board. A deep slate frame (the top bar, the board behind the strips, the job strip) holds paper-stock strips, one per trailer segment, in film order, each coloured by the kind of segment and carrying its own state in words. Black chapter bars cut the board the way day breaks cut a shooting schedule. Work happens beside the board on cool white panels: plain labelled fields, step rows, the latest render. The team scans the whole film in one look, opens a strip, edits it, presses Build, and watches the steps tick on the slate.

It is an Operate surface for a small team that includes non-technical teammates, so density is moderate, controls are 36px tall, every state is spelled out, and nothing decorates. It refuses the dark-grey NLE clone and the generic dashboard of cards: the board is a list of strips, not a grid of tiles, and the app is light around a slate spine rather than dark all over. The embedded HyperFrames Studio ("Chỉnh tay") is a third-party surface framed by a white edit bar; this system covers only that bar and frame.

Copy is Vietnamese by design ("Bảng phân cảnh", "Chỉnh tay", "Thư viện", "Kịch bản YAML", "Kết nối", "Build").

**Key Characteristics:**
- Slate frame, paper-stock strips, black type on every strip colour.
- Film order and proportional time: a ruler of strips sized by duration sits above the board.
- State as words plus SVG glyph; green, amber and red only reinforce.
- One system sans with tabular figures; mono only for code, YAML and the log.
- Flat: borders and tone, no ambient shadows.

## Colors

A cool neutral app around a slate spine, lit by six pastel paper stocks and one saturated build yellow.

### Primary
- **Build Yellow** (#ffd23f, hover #ffc107): the one primary action per view, "Build" in the top bar and the create or compose call in empty states ("Tạo dự án", "Dựng ngay"). Always ink text and an ink (#121722) border.

### Strip Stock (segment kinds)
- **Stock Yellow** (#ffe27a): "Mở đầu", the opening segment. Also the running state on the slate (job chip, busy pill, log headings) and text selection.
- **Stock White** (#ffffff): "Tiêu đề", title cards. Also the selected view tab on the slate.
- **Stock Blue** (#bcd5ff): "Cảnh dựng", staged Eclipse scenes.
- **Stock Green** (#b8e4c2): "Gameplay", file footage. Also the done state of a job chip.
- **Stock Pink** (#ffc4d5): "Cao trào", climax. Also the failed state of a job chip (with #6d0f12 text).
- **Stock Orange** (#ffd09c): "Kêu gọi", the call to action at the end.

### Neutral
- **Board Slate** (#1b2130): the frame: top bar, ruler and strip-board backing, sticky job strip. Raised slate (#273044) for controls and idle chips on it, slate line (#3a4560) for their borders, board ink (#f2f4f8) and board muted (#b9c1d1) for text.
- **Board Edge** (#0d111a): the hairline around every strip and ruler block, the bar's bottom border, and the fill of chapter bars.
- **Cool Ground** (#eef1f5): the page behind the board. **Panel White** (#ffffff): side panel, tables, boxes, inputs.
- **Ink** (#121722) for text, the save button and selection rings; **Ink Muted** (#4a5466) for meta lines and field labels.
- **Soft Line** (#d3d9e3) divides panels and rows; **Strong Line** (#767f90) outlines every input and button, so controls hold 3:1 against white.
- **Log Black** (#10141d): the build log well, with #dfe4ec text.

### State
- **OK** (#17803d on #e6f4ea), **Warn** (#8f5400 on #fff3dc), **Bad** (#c4291c on #fde8e6), **Info** (#1f5fd1 on #e8f0ff): status marks, notes, step rows, field errors and the "Kịch bản vừa được sửa bên ngoài" banner. Info blue doubles as the link colour and the light-surface focus ring.

### Named Rules
**The Paper Stock Rule.** The six stock colours name segment kinds, with the legend always on the board; on the slate they may also mark job state, but only beside a word and a glyph. They never fill buttons, panels or white-surface status.

**The Black Ink Rule.** Every stock colour carries ink type (#121722) and a 1px board-edge (#0d111a) border; never white text on a strip.

**The One Yellow Rule.** Build Yellow appears once per view, on the action that produces the video or creates the project. Saving is ink ("Lưu", "Lưu đoạn này", "Tạo", "Đóng" use the ink button).

## Typography

**UI Font:** system-ui (with -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial), tabular figures set on the root so timecodes and durations line up.
**Mono Font:** ui-monospace (SF Mono, Menlo, Consolas) for code, the YAML editor, JSON and the build log.

The ramp is five steps on a 15px root (0.8125, 0.9375, 1.0625, 1.25, 1.5rem), roughly a 1.15 ratio, kept small because this is a working surface.

### Hierarchy
- **Headline** (700, 1.5rem, 1.25): the project title on the board ("Demo Trailer"). One per view.
- **Title** (700, 1.25rem, 1.25): panel headings ("Build", segment id in the detail panel, empty-state headings).
- **Strip Name** (700, 1.0625rem): the segment id on a strip, single line with ellipsis. h3 shares this size at 600.
- **Strip Number** (800, 1.25rem, tabular): the 01, 02, 03 cell on each strip, divided from the rest by a dashed rule.
- **Body** (400, 0.9375rem, 1.45): fields, table cells, notes, voice lines (clamped to 2 lines on the strip, 1 line under 1100px).
- **Label** (600, 0.8125rem): field labels, meta lines, status marks and pills.
- **Strip Label** (700, 0.8125rem, uppercase, 0.05 to 0.06em tracking): only the segment kind on a strip ("MỞ ĐẦU") and the chapter name on a chapter bar.

### Named Rules
**The Tabular Rule.** Every number that is a time, a duration or an index renders in tabular figures; mm:ss times use the "0:04 · 6s" pattern.

## Layout

The board view is a two-column grid: the board (minmax(0, 1fr), padded 20px 24px 40px) and a side panel (minmax(380px, 440px)) with a soft left border; both scroll independently under the slate bar. The board stacks: headline and legend, the time ruler (44px slate track, blocks flexed by duration, 2px gaps) with its tick row, problem notes, then the strip board (slate backing, 8px padding, 8px between chapter groups, 3px between strips).

Side panels are 18px 20px sections separated by soft lines, 12px gap inside. Library, script and connect views pad 16px 24px; connect caps at 1100px, briefs at 980px. Spacing steps are 4, 6, 8, 12, 16, 20 and 24px.

Breakpoints (max-width):
- **1100px**: the side panel drops below the board; strips become a 3-column, 3-row card ("num name marks" / "num kind kind" / "num vo vo"); the status pills wrap to their own row.
- **640px**: the view tabs take a full-width scrolling row; strips go to 2 columns with marks on their own row; job chips go to 2 columns; step rows stack the state above; the legend hides.

## Elevation & Depth

Flat. Depth comes from the slate frame against the cool ground, 1px borders, and tonal fills. The one shadow is the modal dialog (0 18px 48px rgba(18, 23, 34, .28)) over a rgba(18, 23, 34, .45) backdrop. The selected strip uses an inset ring, not a lift.

**The Flat Board Rule.** No ambient shadows on strips, panels, tables or buttons; if something needs to separate, give it a border or the slate.

## Shapes

Small, near-square corners scaled by object: strips and swatches 2px, chapter bars, job chips and the detail chip 3px, code, kbd and the brand mark 4px, controls, panels, notes and tables 6px, the dialog 10px. Pills (status marks, header pills, "Đang sửa", "Vừa sửa bên ngoài") are fully rounded (99px). Strips are crisp rectangles edged in board-edge black, so the board reads as cut paper. The brand mark is three stacked stock bands (yellow, blue, pink), echoed by the favicon.

## Components

### Buttons
Plain, firm, 600 weight, 36px tall, 6px radius, 1px strong-line border, 6px gap for an 18px stroke SVG icon.
- **Build** (.primary): Build Yellow, ink border, 18px inline padding; hover #ffc107. While a job runs it reads "Đang build…" and is disabled (opacity .55).
- **Save** (.primary-2): ink fill, white text; hover #2a3245.
- **Ghost** (.ghost): transparent on strong-line border; hover #f3f5f8 with ink border. **On-dark** (.on-dark) is the slate version: board ink text, slate line border, hover raised slate.
- **Danger** (.danger): bad-red text, #e3a49d border, hover bad background ("Bỏ", "Bỏ các chỉnh tay…").
- **Small** (.small): 32px, 4px 10px, label size; the per-step "Chạy" button. **Icon-only**: 6px 9px with an aria-label.
- Active presses down 1px; disabled is .55 opacity with not-allowed cursor.

### Inputs and fields
Inputs, selects and textareas are 36px, white, 1px #767f90 border, 6px radius, 6px 10px padding. A field is a label stacked over its control with 4px gap, the label in Label style muted, the control in Body ink. The YAML editor is a full-height mono textarea with a visible hint ("Trong ô này phím Tab chèn 2 dấu cách. Bấm Esc để rời ô, rồi Tab như bình thường."). The project select on the slate uses raised slate fill.

### Navigation
View tabs live in the slate bar: transparent, board-muted text; hover raised slate; the selected tab is a white paper tab with ink text. Library sub-tabs ("Âm thanh", "Animation R6", "Nhạc nền") are folder tabs: transparent, then white with soft-line border and no bottom edge when selected. Header pills ("Roblox: …", "Rảnh", "Đang chạy: …") carry a dot plus words, tinted green, red or stock yellow.

### Strip (signature)
A full-width button on a stock colour: grid 52px number, 108px kind (uppercase label plus "0:00 · 4s"), name, voice line in curly quotes (or italic "Không có lời thoại"), marks at the end. Min height 58px, 2px radius, 1px board-edge border. Hover lightens with a white 28% wash. Selected: inset 3px ink ring plus an ink "Đang sửa" pill. Keyboard focus: 3px #9cc0ff outline, offset 2px. A segment changed outside the app gets a blue "Vừa sửa bên ngoài" pill. Roving tabindex with arrow, Home and End keys.

### Chapter bar
Board-edge black bar, 3px radius, 6px 12px, white uppercase tracked chapter name on the left; on the right, sentence-case #d5dbe6 meta "0:04 · 6s", prefixed by a stock-yellow alert glyph and "Dưới 10s, YouTube có thể không hiện chapter" when a chapter is under 10 seconds.

### Status marks and notes
Marks are pills on a white 78% wash with a 35% ink border, 14px glyph coloured by state, word in Label weight 700 ("Thoại", "2 giữ chỗ"); bad marks take a red border. In panels, state is a glyph plus word in the state colour ("Sẵn sàng", "Cần quay lại", "Chưa có", "Giữ chỗ"). Notes are 6px-radius rows on the state background with a matching border and darker state text, glyph first.

### Build steps and job strip
Step rows: 104px state column (glyph plus "Chờ", "Đang chạy", "Xong" or "Lỗi"), step name with a one-line meta, and a separate small ghost "Chạy" button. Running rows tint #fff8dc with #b08a12 border; failed rows take the bad background and border. When a job runs, a sticky slate job strip pins to the top of the side panel: the job label, a 3-column grid of chips (raised slate idle, stock yellow running, stock green done, stock pink failed, each with glyph and name), and a stock-yellow progress bar.

### Progress, log, tables, dialogs
Progress is a 10px pill track (#e3e7ee, soft border) with an ink fill that eases its width over .2s. The log is a 220px Log Black well in mono 12px with red, green and yellow line kinds. Library tables are white with 6px radius, #f7f8fa header row in muted Label, rows divided by #e7eaf0, an envelope bar chart (ink bars, red for hits) per sound or clip, and a ghost action that writes into the project ("Thêm vào đoạn", "Dùng làm nhạc nền"). Dialogs are 460px max, 10px radius, strong-line border; the shortcut sheet uses kbd keys with a 2px bottom border.

### Edit frame
"Chỉnh tay" is a white edit bar (8px 16px, soft bottom border) with the note about kept edits and ghost "Tải lại", "Mở cửa sổ riêng" and danger "Bỏ các chỉnh tay…", above a borderless full-bleed iframe. Nothing inside the frame belongs to this system.

## Do's and Don'ts

### Do:
- **Do** put every segment on the board as a stock-colour strip in film order, with ink text and a 1px #0d111a edge.
- **Do** spell out every state in Vietnamese words with an SVG glyph from the sprite (check, alert, x, dot, refresh); colour only reinforces.
- **Do** keep selection and focus distinct: selection is the 3px inset ink ring plus "Đang sửa"; focus is a 3px outline, #1f5fd1 on light surfaces and #9cc0ff on the slate.
- **Do** outline every input and button with #767f90 so controls hold 3:1 on white.
- **Do** keep controls at 36px (32px for small row actions) and the 15px body size.
- **Do** keep time and index figures tabular.
- **Do** honour prefers-reduced-motion (transitions off) and forced colours (strips, swatches and ruler blocks keep their colours).

### Don't:
- **Don't** turn the app into a dark-grey NLE clone or a dashboard of cards; the board is a list of strips on slate.
- **Don't** use stock colours for buttons, panels or status on white surfaces, and don't put white text on a strip.
- **Don't** use Build Yellow for more than one action per view, or for saving.
- **Don't** use colour as the only signal, and don't use Unicode or emoji glyphs for state.
- **Don't** add shadows beyond the dialog.
- **Don't** set uppercase tracked text anywhere except the strip kind label and the chapter bar; no eyebrows or kickers above headings.
- **Don't** style the inside of the embedded HyperFrames Studio.
