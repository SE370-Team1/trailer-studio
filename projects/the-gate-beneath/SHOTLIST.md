# Shot list: THE GATE BENEATH (1:45)

Dựng theo nhịp trailer "MythFall - Free Release Trailer": thời gian từng cảnh trùng với bản gốc, nên cột **Lúc** cũng là
chỗ tua trong video tham khảo (bản tải về ở `.cache/ref/rK7VolzhRzs/ref.mp4`, chỉ để xem nhịp, không dùng hình).
Cốt truyện lấy từ `~/dev/the-gate-beneath` (chương 1-4).

**Nguồn:** *Eclipse* là cảnh dựng bằng Eclipse Animator trong Roblox Studio (`trailer-shots`, `trailer-animation`).
*Gameplay thật* là quay trong game đang chạy, chỉ những gì game đã có. Tên animation lấy trong `refs/anim/`
(`trailer anim show <id>`, `trailer anim stage`). Đó là gói trả phí: dùng trong cảnh dựng thì được, không commit, không
gửi file `.rbxm` cho ai.

**Set cần dựng trong Studio:** một con phố không biển hiệu (truyện cấm lộ địa danh), Graveyard of the Cursed Gate với
cánh cổng theo `worldbuilding/artifacts/canh-cong-co.md`, sân luyện tập ở Windward Isles, một hội trường có hàng ghế.
**Rig cần có:** người đàn ông (R6, áo choàng rách), Warden (R6, áo choàng bạc, gậy kiếm), Raider (rig của game),
The Gatekeeper (khổng lồ, rig riêng, không phải R6).

**Không lộ:** cú lừa ở tập 12, 25 năm trôi qua, người vợ, vòng lặp, chiếc đầu lâu là tim hắn. Trailer dừng ở tiền đề.

## studio-logo · 0:00.0–0:02.3 · chương "Prologue"

Chữ: **SE370 TEAM 1** (chapter, ở giây 0.2 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:00.0 | 2.27s | `logo_black` | Nền đen | — | Chữ "SE370 TEAM 1" do compose vẽ. |

## spell-card · 0:02.3–0:05.1

Chữ: **DO NOT READ ALOUD.** / 07:23 AM (card, ở giây 0 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:02.3 | 2.83s | `card_black` | Nền đen | — | Dòng cảnh báo ở góc tờ thần chú. Giờ 07:23 là lúc anh rơi. |

## the-fall · 0:05.1–0:20.3

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:05.1 | 1s | `fall_01` | Eclipse, set phố | movement/walk-v3 rồi movement/fall | Set phố nhỏ không biển hiệu, không chữ (truyện cấm lộ địa danh). Mặt đường thành nắp cổng, hai cánh cửa mở xuống. |
| 0:06.1 | 1.03s | `fall_02` | Eclipse, insert | — (prop) | Cận tay nắm ngôi sao giấy hồng, nền lửa nhoè. |
| 0:07.1 | 0.8s | `fall_03` | Eclipse | movement/fall | Camera nhìn lên, anh rơi về phía máy; trời lửa, bóng ngọn tháp xa. |
| 0:07.9 | 0.7s | `fall_04` | Eclipse | monster-slayer/downward-knockback-landing | Tiếp đất trên bậc đá trước cổng, bụi bung theo nhịp hit 0.07s. |
| 0:08.6 | 0.9s | `fall_05` | Eclipse hoặc map thật | — (tĩnh) | Toàn cảnh Graveyard of the Cursed Gate: đầu lâu hai cặp sừng, rune đỏ cam. |
| 0:09.5 | 1.03s | `fall_06` | Gameplay / rig Raider | rig Raider của game | Mắt Raider sáng giữa các nấm mộ, máy đẩy chậm vào. |
| 0:10.6 | 1s | `fall_07` | Eclipse | Raider vồ + mma/gettinghit-knockbackroll hoặc mma/dodges-1 | Lăn né cú vồ (Pounce), đúng bản năng sinh tồn ở chương 2. |
| 0:11.6 | 1.1s | `fall_08` | Eclipse | movement/idle-v2 | Cận mặt, ánh lửa hắt một bên. |
| 0:12.7 | 1s | `fall_09` | Eclipse | soul-sword/parryhit1 hoặc monster-slayer/parry-recoil-first-variation | Đỡ cú cào (Rake). |
| 0:13.7 | 1.43s | `fall_10` | Eclipse | mma/boxing-jab → mma/boxing-gazellepunch → mma/side-kick; Raider: mma/gettinghit-knockback | Đấm, đấm, đá như chương 2. Cắt đúng hit của cú đá. |
| 0:15.1 | 0.43s | `fall_11` | Chớp trắng | — | Khung trắng 0.43s; có thể là frame VFX va chạm. |
| 0:15.5 | 0.77s | `fall_12` | Eclipse + VFX | mma/gettinghit-knockbackground | Raider tan thành sợi linh hồn (list_vfx). |
| 0:16.3 | 1.33s | `fall_13` | Gameplay | — | Bầy Raider bò ra từ mộ, góc rộng. |
| 0:17.6 | 1.43s | `fall_14` | Eclipse | monster-slayer/blast-stance-idle | Góc thấp, anh đứng dậy, cầu linh hồn sáng trên tay. |
| 0:19.1 | 1.27s | `fall_15` | Eclipse + VFX | soul-sword/angelcharge | Cầu linh hồn loé, anh học chiêu đầu tiên. |

## gate-light · 0:20.3–0:25.8

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:20.3 | 5.5s | `gate_push` | Eclipse | — (máy đẩy chậm 5.5s) | Khe cửa cổng sáng; bóng khổng lồ đứng chắn. Ánh sáng nở dần (out: white). |

## gatekeeper · 0:25.8–0:38.0

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:25.8 | 1.2s | `gk_01` | Eclipse, rig The Gatekeeper | rig riêng (không phải R6) | Bóng đen ngược sáng, đầu lâu sừng xoắn. Boss khổng lồ cần rig riêng; nếu chưa có thì dùng boss đang có (Rift Sovereign, theo bản đề xuất). |
| 0:27.0 | 0.77s | `gk_02` | Eclipse | soul-sword/assaultrunning hoặc movement/run-v4 | Anh lao vào, máy bám vai. |
| 0:27.8 | 2.13s | `gk_03` | Eclipse, slow-mo | monster-slayer/heavy-recoil-reaction | Một cú tát hất văng anh, quay chậm. |
| 0:29.9 | 1.8s | `gk_04` | Eclipse, cận | — (VFX) | Vết nứt trên người hắn rỉ ánh sáng mặt đồng hồ. |
| 0:31.7 | 2.6s | `gk_05` | Eclipse, góc rộng | movement/crawl | Anh nhỏ xíu trước hắn, cổng sáng phía sau. |
| 0:34.3 | 0.77s | `gk_06` | Eclipse | Gatekeeper: soul-sword/deathstridestomp (phóng to); anh: monster-slayer/downward-knockback-fall | Dậm, tia lửa, anh bị đè. |
| 0:35.1 | 0.73s | `gk_07` | Eclipse, insert | — (prop) | Lưỡi kiếm rút khỏi cây gậy của Warden, loé trắng. |
| 0:35.8 | 2.13s | `gk_08` | Eclipse | Warden: soul-sword/parryland | Warden đáp xuống giữa hai bên, kiếm trần. |

## skull-eyes · 0:38.0–0:39.9

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:38.0 | 1.93s | `skull_eyes` | Eclipse, cận | — (VFX mắt) | Đầu lâu trên đỉnh vòm mở mắt đỏ như than, rồi trắng (out: white). |

## warden · 0:39.9–0:53.8 · chương "The Warden"

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:39.9 | 2.47s | `wake_haze` | Eclipse hoặc map thật | movement/idle-v2 (ngồi dậy: key tay) | Tỉnh dậy ở Windward Isles, sương trắng, gió. |
| 0:42.4 | 2.4s | `war_01` | Eclipse | movement/idle-v2 | Warden: bà già nhỏ thó, áo choàng bạc màu gió, đồng hồ chết kim. |
| 0:44.8 | 2.07s | `war_02` | Eclipse, insert | — (prop) | Kim đồng hồ của anh quay như điên. |
| 0:46.8 | 1.47s | `war_03` | Eclipse, cận | — (key mặt/đầu) | Anh hiểu ra. Cận, giữ lâu. |
| 0:48.3 | 0.53s | `war_04` | Eclipse, cận | soul-sword/parryhit1-2 | Kiếm Warden chạm thế thủ của anh. |
| 0:48.8 | 1.13s | `war_05` | Eclipse, cận | movement/walk-v3 | Chân trượt trên sân luyện tập. |
| 0:50.0 | 1s | `war_06` | Eclipse | movement/jump | Anh bật lên lao vào Warden. |
| 0:51.0 | 1.9s | `war_07` | Eclipse, slow-mo | monster-slayer/braced-thrust-attacker + braced-thrust-target (cặp) | Hai người va nhau, quay chậm. |
| 0:52.9 | 0.93s | `war_08` | Eclipse | monster-slayer/downward-knockback-fall → landing; Warden: idle | Anh ngã, Warden tra kiếm vào gậy. |

## one-day-slam · 0:53.8–0:55.2

Chữ: **ONE DAY** (slam, ở giây 0.1 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:53.8 | 1.43s | `slam_freeze` | Đóng băng khung | — | Khung dừng: đồng hồ chết kim. Chữ "ONE DAY" đập lên. |

## one-day · 0:55.2–0:58.1

Chữ: **ONE DAY DOWN HERE** (chapter, ở giây 0.2 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:55.2 | 2.87s | `gate_still` | Eclipse, tĩnh | — | Cổng nhìn từ xa, đứng yên. Chữ "ONE DAY DOWN HERE" (lời Warden). |

## one-month · 0:58.1–1:01.5

Chữ: **ONE MONTH UP THERE** (chapter, ở giây 0.3 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 0:58.1 | 3.43s | `empty_seat` | Eclipse, set hội trường | — | Hội trường buổi văn nghệ 7 giờ tối, ghế hàng đầu trống. Màu xám, lạnh. |

## isles-reveal · 1:01.5–1:07.1 · chương "Windward Isles"

Chữ: **(logo)** (logo, ở giây 2.5 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 1:01.5 | 2.93s | `reveal_01` | Gameplay thật | moves của game | Party 4 người đánh Raider trên đảo, nắng. |
| 1:04.4 | 2.67s | `reveal_02` | Gameplay thật | — | Làng trên đảo trời và lâu đài có cổng (nền cho logo, chừa giữa khung). |

## isles · 1:07.1–1:25.8

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 1:07.1 | 2.73s | `isle_01` | Gameplay thật | — | Ban đêm, đèn lồng thắp sáng làng (chu kỳ ngày đêm 12 phút). |
| 1:09.8 | 2.67s | `isle_02` | Gameplay thật | — | Bảng party, bốn người bước vào cổng. |
| 1:12.5 | 3.1s | `isle_03` | Gameplay thật | — | Arena: cửa đóng sầm, bầy Raider vồ tới. |
| 1:15.6 | 2.4s | `isle_04` | Gameplay thật | — | Rút linh hồn quái, nhận chiêu mới (extraction). Chỉ quay khi tính năng đã chạy trong game. |
| 1:18.0 | 2.73s | `isle_05` | Gameplay thật | — | Cưỡi ống gió lên hideout, góc rộng (ống gió đã có; cột gió của Zone 1 mới là kế hoạch). |
| 1:20.7 | 5.07s | `isle_06` | Gameplay thật | — | Cả party hạ Brute. Ngày 2026-11-25 phòng boss vẫn đặt hình nộm thay cho Brute, nên phải chờ Brute vào game. Khi có Frostfang hay Stonelord thì thay vào đây. |

## daisy · 1:25.8–1:29.5

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 1:25.8 | 1.67s | `daisy_01` | Eclipse, cận | — | Hoa cúc trắng cài trên áo choàng rách (hình poster). |
| 1:27.5 | 1.97s | `daisy_02` | Eclipse | movement/idle-v2 (key ngẩng đầu) | Anh ngẩng lên, mắt đầu lâu bừng đỏ (gọi lại cảnh skull_eyes). Hết cảnh tối đen. |

## release · 1:29.5–1:37.1 · chương "Release"

Chữ: **(logo)** / COMING SOON TO ROBLOX (logo, ở giây 2.56 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 1:29.5 | 2.57s | `rel_black` | Nền đen | — | Khoảng lặng 2.5s trước logo, như trailer gốc. |
| 1:32.0 | 2.4s | `rel_logo` | Nền đen | — | Logo THE GATE BENEATH và dòng COMING SOON TO ROBLOX. |
| 1:34.4 | 1.6s | `rel_star` | Eclipse | — | Ngôi sao giấy hồng rơi xuống bậc đá trước cổng. |
| 1:36.0 | 1.13s | `rel_black2` | Nền đen | — |  |

## studio-outro · 1:37.2–1:44.8

Chữ: **(logo)** (cta, ở giây 0.93 của đoạn)

| Lúc | Dài | Cảnh | Nguồn | Animation gợi ý | Quay gì |
|---|---|---|---|---|---|
| 1:37.2 | 0.43s | `outro_01` | Logo studio | — | Hiệu ứng logo SE370 Team 1 (thay khi có). |
| 1:37.6 | 0.5s | `outro_02` | Logo studio | — | SE370 Team 1 logo sting |
| 1:38.1 | 6.67s | `outro_03` | Eclipse hoặc ảnh | — | Cổng về đêm làm nền cho JOIN OUR DISCORD. |

## Âm thanh

- sfx trong `assets/sfx/` chép từ thư viện của bạn (`trailer audio use`), đặt đúng các cú đánh mạnh của bản gốc:
  2.27, 14.79, 16.88, 17.76, 40.14, 40.80, 54.15, 58.57, 61.21, 67.20, 87.51, 91.85, 97.34 giây.
- Nhạc hiện là nhạc tạm. Nhạc thật: `trailer music brief --project projects/the-gate-beneath` rồi tạo bằng Suno (gói trả
  phí nếu phát hành thương mại). Giữ ba chỗ lặng: trước "ONE DAY", trước "ONE MONTH UP THERE", và 89–91 giây trước logo.

## Cảnh Eclipse đã dựng (Studio, 15/12/2026)

Các shot dưới đây trong trailer.yaml giờ trỏ vào cảnh Eclipse (`scene` + `from`) và preset ánh sáng (`lighting`, nằm ở `ServerStorage.TrailerLighting` trong place). Mở widget Eclipse Animator, hàng Scenes, để xem lại từng cảnh.

| Cảnh | Dài | Shot (from, giây trong cảnh) | Ánh sáng | Ghi chú |
|---|---|---|---|---|
| `the_fall` | 15.23s | fall_01…fall_15 (0, 1.0, 2.03, 2.83, 3.53, 4.43, 5.46, 6.46, 7.56, 8.56, 9.99, 10.42, 11.19, 12.52, 13.95) | fall_01 `street_day`, còn lại `underworld` | Con phố → rơi qua cổng → nghĩa địa, đánh Raider, quả cầu hồn. |
| `gate_light` | 5.5s | gate_push (0) | `underworld` | Đẩy máy chậm; ánh sáng lọt khe cửa, Gatekeeper chắn phía trước. |
| `gatekeeper` | 12.14s | gk_01…gk_08 (0, 1.2, 1.97, 4.1, 5.9, 8.5, 9.27, 10.0) | `underworld` | gk_04 cận vết nứt; gk_07 lưỡi kiếm neon trồi khỏi gậy; gk_08 Warden đáp xuống. |
| `skull_eyes` | 1.93s | skull_eyes (0) | `underworld` | Mắt đầu lâu bừng đỏ ở 0.42–0.62s. |
| `warden` | 13.9s | wake_haze (0), war_01…war_08 (2.47, 4.87, 6.94, 8.41, 8.94, 10.07, 11.07, 12.97) | `isles` | Tỉnh dậy trên chiếu, kim đồng hồ quay, Warden dạy đánh trong sân cát. |
| `time_cards` | 7.73s | slam_freeze (0), gate_still (1.43), empty_seat (4.3) | `isles`, `underworld`, `hall` | slam_freeze đen trắng: đồng hồ chết kim. |
| `daisy` | 3.64s | daisy_01 (0), daisy_02 (1.67) | `gate_night_close`, `gate_night` | Hoa cúc cận; ngẩng lên, mắt đầu lâu sáng ở 2.55–2.75s. |
| `rel_star` | 1.6s | rel_star (0) | `gate_night` | Ngôi sao giấy hồng 5 cánh rơi xuống bậc đá. |
| `outro_end` | 6.67s | outro_03 (0) | `gate_night` | Lia ngang chậm trước cổng đêm, nền cho JOIN OUR DISCORD. |

Vẫn là placeholder: studio-logo và spell-card (thẻ chữ), isles-reveal và isles (cần quay gameplay thật trên Windward Isles), outro_01/02 (logo sting).
