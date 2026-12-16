# Trailer Studio

Studio làm trailer cho game Roblox: viết kịch bản trong một file `trailer.yaml`, rồi bấm **Build** để có MP4 1080p cho YouTube, kèm chapter và phụ đề.

```
trailer.yaml ─► giọng đọc ─► quay shot ─► mix âm thanh ─► dựng HyperFrames ─► MP4 + chapters.txt + .srt
               Kokoro/Mimvox  Eclipse scene    nhạc + thoại   titles, captions,
               + Whisper      / file / giữ chỗ  + SFX, -14 LUFS  chuyển cảnh
```

## Cài đặt

```bash
npm install
npm run setup        # Python venv cho giọng Kokoro + trình duyệt render
node bin/trailer.js doctor --project projects/demo
```

Cần: Node ≥ 22.19, ffmpeg, uv (Python). Roblox Studio có plugin Eclipse Animator MCP và robloxstudio MCP (cấu hình lấy từ `~/.claude.json`).

## Dùng

```bash
npm run studio                                   # mở http://localhost:4180
node bin/trailer.js new projects/my-game         # dự án mới từ mẫu 3 phút
node bin/trailer.js build --project projects/my-game --quality draft
node bin/trailer.js capture hook --project projects/my-game     # chỉ quay lại đoạn hook
node bin/trailer.js beats --project projects/my-game            # đo beat nhạc, cảnh báo cắt lệch beat
node bin/trailer.js calibrate --project projects/my-game        # lấy toạ độ crop viewport Studio
node bin/trailer.js build --project projects/my-game --reset    # dựng lại, bỏ mọi chỉnh tay trong HyperFrames Studio
```

### Giao diện Studio

Mở `npm run studio`. Giao diện chia thành 5 màn hình (`Alt+1`…`Alt+5`, bấm `?` để xem phím tắt):

- **Bảng phân cảnh**: mỗi đoạn là một dải màu theo vai trò (mở đầu, cảnh dựng, gameplay, cao trào, kêu gọi), có số thứ tự, thời điểm, lời thoại và trạng thái bằng chữ + biểu tượng. Chọn một dải để sửa lời thoại, chữ trên màn hình, nghe thử giọng, quay lại cảnh; bên dưới là các bước build, nhật ký, video mới nhất và chapter YouTube.
- **Chỉnh tay**: HyperFrames Studio gốc (timeline, inspector, preview) nhúng ngay trong trang. Chỉnh sửa ở đây được giữ khi build lại: file đã chỉnh không bị ghi đè, bản mới được để ở `.trailer/compose-pending/`. Bấm "Bỏ các chỉnh tay" hoặc dùng `--reset` để dựng lại từ kịch bản.
- **Thư viện**: âm thanh (nghe thử, xem đỉnh âm lượng, thêm vào dự án), animation R6 và yêu cầu nhạc nền (Suno / ACE-Step).
- **Kịch bản YAML**: cho người quen YAML.
- **Kết nối**: trạng thái Roblox Studio và kiểm tra công cụ.

Khi Claude hay trình soạn thảo khác sửa `trailer.yaml`, trang hiện thông báo kèm danh sách đoạn đã đổi.

API của Studio nằm dưới `/ts/api/`; các đường dẫn khác được chuyển tới HyperFrames Studio (cổng 4181, chỉ 127.0.0.1). HyperFrames Studio bật telemetry mặc định và có nút **Share** tải dự án lên dịch vụ của HeyGen: đừng bấm nút này với trailer chưa công bố.

## Thư viện âm thanh

```bash
node bin/trailer.js audio import ~/Desktop/Assets/Audio         # đo, phân loại, chép lời (Whisper) mọi file
node bin/trailer.js audio find "sever the barrier" --role vo    # tìm câu thoại theo lời
node bin/trailer.js audio find --role sfx --kind hit            # tìm tiếng đòn đánh
node bin/trailer.js audio use assets/sfx-... --project projects/my-game
```

Thư viện lưu ở `refs/audio/` (không đưa lên git). Thư mục con được hiểu theo tên: `sfx`, `vo` (câu thoại), `vox` (tiếng hô), `music`/`show`/`bgm`.

## Nhạc nền

Mặc định là dàn nhạc và nhạc cụ thật; EDM, dubstep, synth lead và các tiếng điện tử khác bị loại trừ (`score.avoid`).

```bash
node bin/trailer.js music brief --project projects/my-game      # yêu cầu cho Suno, khớp mốc từng đoạn
node bin/trailer.js music generate --project projects/my-game --takes 2   # ACE-Step 1.5 chạy trên máy
```

Suno chưa có API công khai, nên Studio soạn sẵn Style / Exclude / Lyrics để dán vào chế độ Custom. Dùng nhạc Suno cho bản phát hành cần gói trả phí. ACE-Step 1.5 (MIT) chạy cục bộ: `uv run acestep-api`, rồi đặt `score.engine: acestep`.

## Thư viện animation tham khảo

Đọc các gói R6 `.rbxm` (KeyframeSequence) thành một catalog có đo nhịp: thời gian lấy đà, khung đánh (hit), thời gian hồi, các đoạn giữ dáng và dải tốc độ. Cần `lune` (`rokit install`).

```bash
node bin/trailer.js anim import "~/Downloads/Soul Sword Combat Pack/R6/Soul Sword Combat Pack (R6).rbxm"
node bin/trailer.js anim find slash --tag strike --max 1      # tìm clip
node bin/trailer.js anim show soul-sword/lightattack1         # nhịp của một clip
node bin/trailer.js anim style --tag strike                   # nhịp trung vị để căn animation mới
node bin/trailer.js anim nearest my-clip.rbxm                 # clip mới có phải bản sao của clip tham khảo không
node bin/trailer.js anim stage soul-sword/lightattack1 --rig Hero   # đưa clip vào Workspace.Hero.AnimSaves
```

Catalog nằm ở `refs/anim/` (có `CATALOG.md` để đọc). Thư mục này bị git bỏ qua vì gói animation là tài sản trả phí. Tab **Hoạt ảnh** trong studio cũng tìm được clip. Cách làm animation theo skill `trailer-animation` lấy từ game-dev-studio: người dùng giữ key pose và câu chuyện, agent lo nhịp, nhịp đo từ dữ liệu, làm nhiều take rồi chọn bằng mắt, và tự kiểm tra trước khi đưa cho người xem.

Mỗi bước có cache: sửa một shot thì chỉ shot đó bị quay lại, sửa một câu thoại thì chỉ câu đó được đọc lại.

Với Claude Code: mở thư mục này và nói "làm trailer cho game của tôi". Các skill trong `.claude/skills/` (`roblox-trailer`, `trailer-story`, `trailer-shots`, `trailer-edit`, `trailer-review`) hướng dẫn Claude viết kịch bản, dựng scene bằng Eclipse MCP, căn nhịp và kiểm tra trước khi giao.

## trailer.yaml

Xem `templates/starter/trailer.yaml` (khung 3 phút: hook → title → 5 tính năng → cao trào → CTA). Thời gian: `2.5` = giây, `"8b"` = 8 beat theo `music.bpm`.

| Trường | Ý nghĩa |
|---|---|
| `segments[].shots[]` | `source: scene` (Eclipse scene, `capture: realtime` hoặc `frames`), `file` (bản ghi gameplay), `placeholder`, `black` |
| `segments[].lighting`, `shots[].lighting` | tên preset ánh sáng (chữ, số, `_`, `-`). Trước khi quay một shot `scene`, capture chép `ServerStorage.TrailerLighting.<tên>` vào Lighting: attribute của preset là thuộc tính Lighting (ClockTime, Ambient…), con của nó là Sky, Atmosphere và hiệu ứng hậu kỳ. Shot không ghi thì dùng preset của đoạn; dùng khi một cảnh Eclipse đi qua nhiều bối cảnh. |
| `segments[].vo` | câu thoại, `at` = thời điểm trong đoạn |
| `segments[].title` | `impact`, `feature` (kicker + tiêu đề), `cta`; kiểu trailer điện ảnh: `card` (chữ + `sub`, phóng chậm), `slam` (chữ to đập lên hình), `chapter` (vạch kẻ hai bên, `sub`, `echo: true` hoặc `echo: "1 DAY"` để vẽ chữ viền khổng lồ phía sau), `logo` (`brand.logo` hoặc `title` của trailer, thêm `sub`) |
| `segments[].transition` | `cut` (mặc định), `flash`, `white` (mở đoạn từ trắng), `fade` (mở từ đen) |
| `segments[].out` | `white` hoặc `black`: cuối đoạn sáng dần thành trắng hoặc tối dần |
| `brand.display` | font cho chữ `card`, `slam`, `chapter`, `logo` (mặc định `League Gothic`; phải là font có sẵn của HyperFrames) |
| `segments[].sfx` | hiệu ứng âm thanh `{ file, at, volume }` |
| `chapter` | tên chapter YouTube (`false` = gộp vào chapter trước) |

## Giọng đọc

| Engine | Giấy phép | Ghi chú |
|---|---|---|
| `kokoro` (mặc định) | Apache-2.0 | dùng thương mại được; không có tiếng Việt |
| `mimvox` | **PolyForm Noncommercial**, model CC BY-NC | giọng clone của bạn, 70 ngôn ngữ; bật Settings > API trong app; trailer quảng bá game cần giấy phép thương mại từ tác giả |
| `say` | macOS | giọng nháp |

Phụ đề lấy mốc thời gian từng chữ bằng Whisper (whisper.cpp qua `hyperframes transcribe`, MIT).

## Thành phần và giấy phép

| Thành phần | Giấy phép | Vai trò |
|---|---|---|
| HyperFrames | Apache-2.0 | dựng và render HTML thành video |
| Eclipse Animator MCP | MIT | animation R6, scene, camera trong Roblox Studio |
| robloxstudio MCP | MIT | chụp viewport |
| GSAP | free license (bundled) | chuyển động chữ |
| Whisper | MIT | mốc thời gian phụ đề |
| Kokoro-82M | Apache-2.0 | giọng đọc |
| Mimvox | PolyForm Noncommercial | giọng clone (tuỳ chọn) |
| lune | MPL-2.0 | đọc file .rbxm |
| game-dev-studio | MIT | phương pháp làm animation (tham khảo, không chép code) |
| impeccable | Apache-2.0 | skill thiết kế giao diện Studio |
| ACE-Step 1.5 | MIT | tạo nhạc trên máy (tuỳ chọn) |
| Suno | điều khoản Suno | tạo nhạc qua web; bản phát hành cần gói trả phí |

Các gói animation BuiltByBit và thư viện âm thanh là tài sản có bản quyền của bạn: chỉ đọc ở máy, không đưa lên git hay chia sẻ.

Không dùng Remotion làm renderer: HyperFrames đã làm phần đó, còn Remotion yêu cầu giấy phép công ty khi tổ chức có từ 4 người trở lên. Ý tưởng về nhịp dựng và âm thanh lấy từ video-shotcraft (Apache-2.0) và skill motion-design của LottieFiles (MIT).
