---
name: roblox-rpg-trailer
description: Dùng khi cần lên ý tưởng, viết kịch bản, lên danh sách cảnh quay (shot list), dựng camera và animation hoặc tạo template cho trailer game Roblox thể loại RPG (MMO RPG, action RPG, game có class, kỹ năng, boss, vùng đất, lore), dài khoảng 30 giây đến 2 phút. Có thư viện cảnh quay chi tiết (góc máy, máy quay đi từ đâu đến đâu, làm gì tiếp, animation nhân vật, cách làm trong Roblox Studio), luật mở màn và hook cho RPG, beat sheet bắt buộc cho từng cảnh hành động, luật hai video của Roblox (trailer và gameplay preview), ba biến thể độ dài kèm shot list mẫu, danh sách kiểm tra và tham số cho app tạo trailer.
---

# Trailer RPG cho game Roblox

Skill này giúp làm trailer cho bất kỳ game RPG nào trên Roblox. Nó không chép một trailer cụ thể. Nội dung gồm:
1. Nguyên tắc chung và cấu trúc.
2. **Thư viện cảnh quay**: mỗi cảnh có góc máy, chuyển động máy quay, animation nhân vật và cách làm trong Roblox Studio.
3. Bộ công cụ Roblox Studio (code mẫu).
4. Ba biến thể độ dài, mỗi biến thể có shot list mẫu.
5. Danh sách kiểm tra, tham số cho app, giới hạn.

**Ký hiệu nguồn:**
- **[Thấy]**: đã thấy trong hai trailer tham khảo, kèm mốc thời gian (M = MIZU/ALCHEMY, F = MythFall).
- **[Gợi ý]**: kinh nghiệm dựng phim chung, không thấy trong hai video.

## 1. Bắt đầu từ game

Trả lời ngắn trước khi dựng:
1. **Mục tiêu:** ra mắt game, cập nhật lớn, class hoặc nhân vật mới, sự kiện, mùa mới.
2. **Lời hứa của game trong một câu.**
3. **Điểm mạnh nhất để khoe:** boss, kỹ năng, thế giới, hệ class, loot, co-op, cốt truyện.
4. **Bảng màu:** một màu chủ đạo (phe người chơi hoặc nguyên tố), một màu đối đầu (kẻ địch, thế lực hắc ám).
5. **Thông tin chốt:** tên game, ngày ra mắt hoặc "PLAY NOW", nơi tham gia cộng đồng.

## 2. Nguyên tắc chung

1. **Hứa cảm xúc trước, chứng minh bằng gameplay sau.** Phần "phim" làm người xem muốn vào thế giới; gameplay thật làm họ tin.
2. **Mở tối và nhỏ tiếng, kết bằng logo sáng.** Năng lượng tăng dần, có một đỉnh rõ, lặng trước thông tin chốt.
3. **Mỗi cảnh hành động có một khoảnh khắc đinh** (va chạm, tia sáng, boss lộ mặt). Không có thì cắt.
4. **Một màu chủ đạo, một màu đối đầu** giữ suốt trailer.
5. **Chuyển chặng bằng ánh sáng, màn đen hoặc vật che ống kính**, không dùng fade chéo mặc định.
6. **Âm thanh trùng điểm cắt:** nhạc vào, lặng, nhấn đều rơi đúng một cú cắt.
7. **Chữ ít và to:** 3–5 cụm chữ cả trailer, mỗi cụm dưới 5 từ.
8. **Camera luôn có ý đồ:** mỗi cảnh chỉ một chuyển động chính (đẩy vào, lia, xoay quanh hoặc đứng yên), không trộn nhiều chuyển động trong một cảnh ngắn.
9. **Cảnh lớn dùng ống kính rộng ở gần; cảnh cảm xúc dùng ống kính hẹp và nền mờ.**
10. **Mở màn và hook (luật gốc ở trailer-story §3).** RPG được mở bằng một cold open trong engine (cảnh thật của game: thế giới, nhân vật, một hình ảnh mạnh) dài tối đa khoảng 8 giây. Nhưng nhân vật phải làm gì đó (quay đầu, bước, rút kiếm, chém) hoặc có một thẻ chữ trước giây thứ 5, và hook (khoảnh khắc đinh đầu tiên: cú chạm, kỹ năng, boss) đến trong 10–15 giây đầu. `trailer validate` cảnh báo khi không có `action`/`hit` hay title nào trong 5 giây đầu (10 giây với `brief.type` teaser và cinematic). Không mở bằng logo hay màn đen.
11. **Mỗi cảnh hành động có beat sheet cho từng rig và từng VFX**, viết trước khi dựng: mỗi rig trong khung có clip (idle, di chuyển, đòn, phản ứng) kèm thời điểm; mỗi VFX có thời điểm; một chuyển động camera; thời điểm cú chạm. Tóm tắt ghi vào `action` và `hit` của shot trong trailer.yaml. Mẫu và luật: trailer-shots → Beat sheet first. Đòn nào cũng có phản ứng ở mục tiêu; không rig nào đứng im như tượng (§6).
12. **Hai video, hai bộ luật (Roblox).** Trailer cho YouTube và mạng xã hội được dùng cảnh dàn dựng, VO và thẻ chữ. Video trên trang game là *gameplay preview*: chỉ gameplay thật đang có trong game, không VO, không nhạc có lời, không chữ quảng cáo hay lời khen chủ quan, đồ họa không đẹp hơn những gì người chơi thấy, mặc định ≤ 30 giây. Góc máy khác nhau (kể cả free camera của Studio) và logo thì được phép. Cảnh game thật không làm được thì gắn `in_game: false` để không lọt vào bản preview. Chi tiết: roblox-trailer → Deliverables. Trong thư viện dưới đây, 4.12 (impact frame), 4.13 (flash, speed lines thêm trong dựng), 4.15 (bóng sáng bằng Highlight) và 4.17 (chữ sau chủ thể) thường là `in_game: false`.

## 3. Từ vựng camera (dùng trong thư viện)

- **Cỡ cảnh:** ECU (cực cận: mắt, miệng), CU (cận mặt), MCU (ngực trở lên), MS (ngang hông), WS (toàn thân), EWS (cực rộng, nhân vật rất nhỏ).
- **Góc:** thấp (máy dưới thắt lưng nhìn lên, nhân vật mạnh), ngang mắt, cao, top-down (nhìn thẳng xuống), nghiêng (dutch, đường chân trời xiên, cảm giác bất ổn).
- **Cảm giác ống kính trong Roblox (FieldOfView là góc dọc, mặc định 70):** rộng 80–100 (méo, kịch tính, dùng ở gần); bình thường 50–70; hẹp 15–35 (nén hậu cảnh, dùng cho cận mặt và nền mờ).
- **Chuyển động:** đẩy vào/kéo ra (push in/pull out), lia ngang (pan), ngẩng/cúi (tilt), trượt ngang (truck), bám theo (track), xoay quanh (orbit/arc), whip pan (lia cực nhanh có nhòe), crash zoom (zoom cực nhanh), dolly zoom (đẩy máy và đổi FOV ngược chiều), rung (shake), rack focus (đổi điểm nét).
- **Easing:** chậm-nhanh-chậm (Sine/Quad InOut) cho cảnh đẹp; nhanh rồi phanh (Quart/Expo Out) cho cú va chạm; đều (Linear) cho trượt ngang gameplay.

## 4. Thư viện cảnh quay

Mỗi mục: **Mục đích · Camera (bắt đầu → di chuyển → kết thúc) · Thời lượng · Animation nhân vật · Nguồn · Cách làm trong Studio.**

### 4.1 Macro trôi chậm, lộ nhân vật dần
- **Mục đích:** hook cảm xúc, gắn vật biểu tượng với nhân vật.
- **Camera:** bắt đầu ECU một vật nhỏ (giọt nước, tàn lửa, viên đá loot), nền mờ hẳn → trượt ngang rất chậm theo vật đang rơi chậm, máy hơi đẩy vào → kết thúc khi mặt nhân vật lọt vào khung, giữ.
- **Thời lượng:** 5–8 giây, có thể cắt 1 lần giữa chừng. Khi dùng làm cảnh mở trailer: nhân vật quay đầu (hoặc có thẻ chữ) trước giây thứ 5, hook đến trước 10–15 giây (§2 quy tắc 10).
- **Animation:** nhân vật gần như đứng yên, chỉ quay đầu chậm vào khung; tóc trôi nhẹ; vẫn thở (idle), không đứng như tượng. Vật chuyển động slow motion.
- **Nguồn:** [Thấy] M 0:04–0:11.7: giọt nước hình thành trên mép đá, cắt, rồi trôi chậm qua tay áo, tóc, rồi nửa mặt nhân vật; nền mờ suốt cảnh.
- **Studio:** FOV 20–30; DepthOfFieldEffect nét ở vật; tween CFrame camera 6 giây, Sine InOut, dịch 1–2 stud; vật dùng tween vị trí chậm hoặc ParticleEmitter.TimeScale thấp.

### 4.2 Cận mặt gần đứng yên, mắt mở
- **Mục đích:** khoảnh khắc cảm xúc trước khi bùng nổ.
- **Camera:** CU ngang mắt hoặc hơi cao → đứng yên hoặc đẩy vào rất chậm → giữ.
- **Thời lượng:** 2–3 giây.
- **Animation:** mắt từ cụp xuống chuyển sang mở, ngước nhìn; một chi tiết động nhỏ (giọt nước lơ lửng, tóc lay).
- **Nguồn:** [Thấy] M 0:11.8–0:14.3: giọt nước lơ lửng trước mắt, mắt mở lên khoảng 0:12.1, máy gần như đứng yên.
- **Studio:** FOV 25–35; animate mặt bằng decal/texture đổi theo khung hoặc mặt dạng mesh có xương; tween đẩy vào 0,3–0,5 stud.

### 4.3 Whip pan chuyển sang phần hành động
- **Mục đích:** nối phần chậm với phần nhanh, thường đúng lúc nhạc vào.
- **Camera:** từ cảnh cận (mặt quay đi) → lia cực nhanh 0,2–0,4 giây, nhòe chuyển động → vào cảnh mới đang chuyển động (chân bước trên nước, tóe nước).
- **Animation:** nhân vật bắt đầu chuyển động mạnh đúng khung đầu cảnh mới.
- **Nguồn:** [Thấy] M 0:14.5–0:15.3 (quay đầu, nhòe, chân tóe nước).
- **Studio:** tween CFrame xoay 60–90 độ trong 0,25 giây, Quad In; thêm nhòe chuyển động trong phần mềm dựng (Roblox không có motion blur sẵn).

### 4.4 Vật che ống kính (foreground wipe)
- **Mục đích:** cắt cảnh "vô hình", giấu điểm nối, tăng chiều sâu.
- **Camera:** đứng yên hoặc trượt nhẹ → một vật lớn (tay, cánh, áo choàng, kiếm, thân cây, sinh vật) quét sát ống kính che gần hết khung → cắt sang cảnh mới khi khung bị che.
- **Thời lượng:** vật che 3–6 khung hình.
- **Animation:** vật quét có tốc độ cao, hướng rõ (trái sang phải hoặc về phía máy).
- **Nguồn:** [Thấy] rất nhiều lần: M 0:16.3 (tay vung qua), 0:18.5 (cá nước lao qua), 0:25.8 (thân nhân vật lao vào máy, tối hẳn rồi lộ mặt); F 0:09.6 (cánh), 0:12.5 (giáp), 0:14.3 (áo choàng), 0:40.5 (khối giáp lớn), 0:51.7 (kiếm), 1:24 (thân cây).
- **Studio:** đặt Part hoặc model sát camera và animate nó, hoặc ghép trong phần mềm dựng bằng một cú cắt khi khung tối nhất.

### 4.5 Ném kỹ năng rồi bám theo
- **Mục đích:** khoe kỹ năng nguyên tố hoặc triệu hồi.
- **Camera:** MCU góc thấp nhân vật → tay vung về phía máy (che ống kính) → kéo lùi khi kỹ năng bay đi → kỹ năng biến hình (cầu nước thành cá) lao qua máy → cảnh sau bám theo từ phía sau hoặc cạnh, nhòe nền.
- **Thời lượng:** 3–4 giây cho cả chuỗi.
- **Animation:** chuẩn bị (kéo tay về sau) → ném (tay duỗi thẳng về máy, giữ 4–6 khung) → theo đà (người xoay theo).
- **Nguồn:** [Thấy] M 0:16.0–0:18.8.
- **Studio:** camera gắn theo Part của kỹ năng bằng offset CFrame mỗi khung (RenderStepped); FOV 80 khi bám theo cho cảm giác tốc độ.

### 4.6 Góc thấp ống kính rộng, lao về phía máy
- **Mục đích:** cú tấn công mạnh, khoe vũ khí.
- **Camera:** máy sát mặt đất, FOV rộng, nhìn lên → nhân vật lao hoặc chém về phía máy, vũ khí to ra méo → giữ ngắn hoặc cắt ngay sau đòn.
- **Thời lượng:** 0,8–1,5 giây.
- **Animation:** tư thế rướn dài, vũ khí đưa sát ống kính; hiệu ứng tia tỏa xuyên tâm ở nền.
- **Nguồn:** [Thấy] F 0:05.2–0:06.0, 0:07.4–0:07.8, 0:20.4–0:21.0 (nhảy từ trên trời xuống, ngược sáng mặt trời, lóa ống kính, đáp xuống ngồi xổm).
- **Studio:** FOV 90–100, máy cao 1–2 stud trên đất; SunRaysEffect và BloomEffect cho ngược sáng.

### 4.7 Top-down xoay hoặc đáp đất
- **Mục đích:** cho thấy hình dạng kỹ năng (vòng xoáy, hố va chạm).
- **Camera:** nhìn thẳng xuống → nhân vật xoay hoặc đáp đất, vòng sóng tỏa ra → (tùy chọn) máy hạ xuống chuyển dần sang góc ngang.
- **Thời lượng:** 0,6–1 giây.
- **Animation:** xoay vòng có vệt sáng theo vũ khí; đáp đất co gối, vòng sóng tỏa.
- **Nguồn:** [Thấy] F 0:06.2–0:06.8 (xoay chém, vệt trắng), 0:10.7–0:11.2 (đáp đất, hố sáng tím).
- **Studio:** CFrame.lookAt(vị trí trên đầu, nhân vật) với vector up phù hợp; Trail gắn vào vũ khí.

### 4.8 Bám cạnh boss bay
- **Mục đích:** khoe kích thước và chuyển động của boss.
- **Camera:** song song với đầu boss, ngang tầm → di chuyển cùng tốc độ, boss gần như cố định trong khung, nền chạy → kết thúc khi boss gầm hoặc cánh quét qua máy.
- **Thời lượng:** 1,5–2 giây.
- **Animation:** đầu boss nhấp nhô theo nhịp cánh; mắt lóe sáng (ngôi sao lóa) ngay trước cú gầm.
- **Nguồn:** [Thấy] F 0:08.0–0:09.6 (sét nền, mắt lóe, há miệng, cánh che ống kính).
- **Studio:** camera = CFrame của đầu boss nhân với offset cố định, cập nhật mỗi khung.

### 4.9 Cận mắt phát sáng
- **Mục đích:** "thức tỉnh", kích hoạt sức mạnh, nhá phản diện.
- **Camera:** MCU hoặc CU ngang mắt, đối xứng → đẩy vào chậm hoặc đứng yên → mắt lóe sáng mạnh → cắt.
- **Thời lượng:** 0,8–1,5 giây.
- **Animation:** đầu hơi cúi rồi ngẩng; mắt sáng tăng dần; nền tia tỏa hoặc khói theo màu nguyên tố.
- **Nguồn:** [Thấy] M 0:26.3–0:27.1, F 0:11.5–0:12.3 (một mắt bừng sáng tím, nền tia tím), F 1:27.5–1:29.3 (top-down cận đầu đang cúi, ngẩng lên, hai mắt tím mở).
- **Studio:** PointLight nhỏ ở mắt + Neon; ParticleEmitter tia sáng; tween Brightness của PointLight từ 0 lên 5 trong 0,3 giây.

### 4.10 Đẩy nhanh vào tâm năng lượng
- **Mục đích:** dồn năng lượng trước cao trào.
- **Camera:** MCU → đẩy vào rất nhanh về phía quả cầu năng lượng ở ngực hoặc tay → quả cầu lấp khung → nối sang cảnh bùng nổ.
- **Thời lượng:** 0,8–1,2 giây.
- **Animation:** các dải năng lượng xoắn hội tụ về một điểm.
- **Nguồn:** [Thấy] M 0:26.6–0:27.9. Ở tốc độ khung đã xem không phân biệt được là đẩy máy hay crash zoom.
- **Studio:** đẩy máy: tween CFrame, Expo In. Crash zoom: tween FieldOfView từ 70 xuống 20 trong 0,2–0,3 giây.

### 4.11 Hero shot góc thấp, so kích thước
- **Mục đích:** cho thấy sức mạnh và quy mô.
- **Camera:** EWS góc thấp, nhân vật rất nhỏ trên sức mạnh khổng lồ (con sóng, cột nước) hoặc rất nhỏ cạnh boss → đẩy vào chậm hoặc trượt nhẹ → cắt sang MS góc thấp cùng nhân vật.
- **Thời lượng:** 1,5–2,5 giây.
- **Animation:** nhân vật đứng vững, tà áo và tóc bay; sau đó lao về máy.
- **Nguồn:** [Thấy] M 0:23.8–0:25.6 (đứng trên con sóng, rồi lao vào máy); M 0:28.5–0:29.3 (kẻ địch bóng đen với xúc tu đỏ phát sáng, nhân vật là chấm nhỏ trên trời).
- **Studio:** FOV 60–70, máy thấp, nhân vật đặt ở 1/3 trên khung; sương bằng Atmosphere.

### 4.12 Impact frame đen trắng
- **Mục đích:** nhấn cú va chạm lớn nhất, phong cách anime.
- **Camera:** 1–3 khung hình chỉ còn đen trắng tương phản cực mạnh (hoặc một màu + bóng đen) chèn đúng lúc chạm.
- **Nguồn:** [Thấy] M 0:29.5; F 0:07.2 (bóng đen trên nền tím), 0:19.2, 0:48.7.
- **Studio:** làm trong phần mềm dựng (đảo màu + ngưỡng), hoặc trong game: ColorCorrectionEffect Saturation -1, Contrast 3 trong 2 khung.

### 4.13 Chuỗi rung lắc cao trào
- **Mục đích:** đỉnh năng lượng.
- **Camera:** nhiều cảnh 0,1–0,3 giây, máy rung mạnh, xiên, mảnh vỡ bay về máy → flash trắng toàn khung → vệt sáng chéo (speed lines) → cắt sang cảnh tĩnh.
- **Thời lượng:** tổng 1,5–2 giây.
- **Nguồn:** [Thấy] M 0:29.6–0:31.3, kết bằng cảnh tĩnh rộng đầy hạt sáng ở 0:31.5.
- **Studio:** rung bằng math.noise cộng vào CFrame; flash trắng bằng ColorCorrection Brightness hoặc Frame trắng trong ScreenGui; speed lines bằng overlay trong phần mềm dựng.

### 4.14 Đẩy chậm và cháy trắng
- **Mục đích:** chuyển sang "thời gian khác" (truyền thuyết, hồi tưởng).
- **Camera:** MS nhân vật quỳ hoặc cúi đầu → đẩy vào chậm 2–3 giây → ảnh sáng dần đến trắng hẳn → cảnh mới hiện ra từ trắng.
- **Animation:** tư thế giữ, đầu cúi, giáo cắm đất; chuyển động rất nhỏ.
- **Nguồn:** [Thấy] F 0:21.3–0:24.2 (cháy trắng dần khoảng 3 giây); F 0:39.3–0:40 (cháy trắng nhanh rồi lộ cảnh sa mạc).
- **Studio:** tween ColorCorrectionEffect.Brightness từ 0 lên 1 và BloomEffect.Intensity tăng cùng lúc.

### 4.15 Bóng sáng (silhouette)
- **Mục đích:** kể lore như một truyền thuyết, giấu chi tiết.
- **Camera:** chậm, đẩy vào nhẹ về boss; nhân vật là khối trắng phát sáng; một cảnh đứng thế thủ rồi đấm về máy (tay che khung).
- **Animation:** thế thủ lắc nhẹ (idle), rồi một đòn dứt khoát.
- **Nguồn:** [Thấy] F 0:25.0–0:31.5; F 0:37.5–0:37.8 khối trắng tối dần thành bóng đen (đổi phơi sáng).
- **Studio:** Highlight với FillColor trắng, FillTransparency 0, kết hợp Bloom; nền tối với Atmosphere màu vàng nâu.

### 4.16 Xoay quanh lộ đối thủ, qua vai đối đầu
- **Mục đích:** đặt hai nhân vật đối đầu nhau.
- **Camera:** góc thấp nghiêng vào nhân vật A đang đâm kiếm về máy → xoay quanh (arc) khoảng 45–90 độ để lộ nhân vật B phía sau → vũ khí quét qua ống kính → qua vai A dọc lưỡi kiếm nhìn B → giữ.
- **Thời lượng:** 3–4 giây.
- **Nguồn:** [Thấy] F 0:48.5–0:53.5 (có một impact frame ở 0:48.7).
- **Studio:** tween góc quay quanh điểm giữa hai nhân vật: CFrame.new(tâm) * CFrame.Angles(0, góc, 0) * CFrame.new(0, cao, khoảng cách), Sine InOut.

### 4.17 Chữ sau chủ thể
- **Mục đích:** đặt tên chương, năm, tên nhân vật một cách điện ảnh.
- **Camera:** giữ yên trên cảnh cuối của 4.16 hoặc một tư thế đẹp → chữ cực lớn hiện phía sau nhân vật.
- **Nguồn:** [Thấy] F 0:53.7–0:55.3 (chữ vàng sau hai hiệp sĩ).
- **Studio:** làm trong phần mềm dựng bằng cách tách nền (mask), hoặc trong game đặt SurfaceGui hay BillboardGui phía sau nhân vật.

### 4.18 Rack focus mờ dần
- **Mục đích:** kết một cảnh cảm xúc, chuyển sang người khác.
- **Camera:** CU nhân vật đứng yên → điểm nét lùi ra xa, mặt mờ hẳn → cắt.
- **Thời lượng:** 1,5–3 giây.
- **Nguồn:** [Thấy] M 0:36.6–0:37.8.
- **Studio:** tween DepthOfFieldEffect.FocusDistance từ khoảng cách tới mặt lên 200.

### 4.19 Qua vai nhân vật thứ hai (nhá hàng)
- **Mục đích:** giới thiệu nhân vật hoặc phe tiếp theo mà không lộ mặt.
- **Camera:** sau lưng hoặc vai nhân vật B (tối, ánh viền màu khác), nhân vật A nhỏ ở hậu cảnh → trượt rất chậm → giữ.
- **Thời lượng:** 3 giây.
- **Nguồn:** [Thấy] M 0:38.3–0:41.6 (tóc lửa, ánh viền cam, A ở xa).
- **Studio:** SpotLight phía sau B tạo ánh viền; FOV 40–50.

### 4.20 Gameplay rộng + logo hiện từng chữ
- **Mục đích:** chứng minh đây là game thật, đặt tên game.
- **Camera:** WS tĩnh hoặc trượt ngang chậm đều (Linear), góc cao nhẹ như camera chơi game → logo hiện từng chữ → giữ logo trên cảnh trượt tiếp theo.
- **Thời lượng:** 2,5–3 giây mỗi cảnh.
- **Animation:** gameplay thật (người chơi đánh quái), không dàn dựng quá mức.
- **Nguồn:** [Thấy] F 1:01.5–1:07.0.
- **Studio:** quay trực tiếp gameplay; trượt ngang bằng tween Linear 3 giây.

### 4.21 Lắng xuống rồi thức tỉnh
- **Mục đích:** nhịp thở trước phần chốt, câu hỏi bỏ ngỏ.
- **Camera:** trượt qua một vật cản (thân cây) → WS tĩnh nhân vật đang ngủ → cắt sang top-down cận đầu → nhân vật ngẩng lên, mắt mở sáng → giữ → màn đen.
- **Thời lượng:** 5 giây.
- **Animation:** thở nhẹ khi ngủ; ngẩng đầu chậm; mắt sáng bừng.
- **Nguồn:** [Thấy] F 1:24–1:29.3.

### 4.22 Dolly zoom (vertigo)
- **Mục đích:** khoảnh khắc choáng ngợp: nhận ra boss, bị phản bội, sức mạnh thức tỉnh.
- **Camera:** giữ nhân vật cùng kích thước trong khung trong khi máy lùi ra và FOV hẹp lại (hoặc máy tiến vào và FOV mở rộng), làm hậu cảnh co giãn.
- **Thời lượng:** 1–2 giây, dùng một lần.
- **Nguồn:** [Gợi ý]. Không thấy trong hai video.
- **Studio:** xem code ở mục 5.

### 4.23 Speed ramp
- **Mục đích:** nhấn đòn đánh: nhanh, chậm lại ngay lúc chạm, rồi nhanh trở lại.
- **Nguồn:** [Gợi ý]. Ở tốc độ khung đã xem không xác nhận được hai video có dùng hay không; chỉ chắc chắn có slow motion ở cảnh giọt nước (4.1).
- **Studio:** AnimationTrack:AdjustSpeed(0.2) rồi trả về 1; ParticleEmitter.TimeScale cùng lúc; hoặc làm trong phần mềm dựng.

## 5. Bộ công cụ Roblox Studio

Quay cutscene bằng LocalScript với camera Scriptable, hoặc dùng plugin dựng animation (ví dụ Moon Animator) để đặt keyframe cho camera và nhân vật. Hiệu ứng như nhòe chuyển động, speed lines, impact frame, chữ sau chủ thể nên làm thêm trong phần mềm dựng.

```lua
-- LocalScript. Camera tween cơ bản
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")
local cam = workspace.CurrentCamera
cam.CameraType = Enum.CameraType.Scriptable

local function move(toCFrame, seconds, style, fov)
	local goal = { CFrame = toCFrame }
	if fov then goal.FieldOfView = fov end
	local t = TweenService:Create(cam, TweenInfo.new(seconds, style or Enum.EasingStyle.Sine, Enum.EasingDirection.InOut), goal)
	t:Play()
	return t
end

-- Rung máy (shake): gọi trong thời gian ngắn
local function shake(seconds, strength)
	local t0 = os.clock()
	local conn
	conn = RunService.RenderStepped:Connect(function()
		local t = os.clock() - t0
		if t > seconds then conn:Disconnect() return end
		local k = strength * (1 - t / seconds)
		cam.CFrame = cam.CFrame * CFrame.Angles(
			math.rad(math.noise(t * 25, 0) * k),
			math.rad(math.noise(0, t * 25) * k), 0)
	end)
end

-- Dolly zoom: giữ chiều cao khung ở chủ thể không đổi
local function dollyZoom(subjectPos, startDist, endDist, startFov, seconds)
	local h = 2 * startDist * math.tan(math.rad(startFov) / 2)
	local dir = (cam.CFrame.Position - subjectPos).Unit
	local t0 = os.clock()
	local conn
	conn = RunService.RenderStepped:Connect(function()
		local a = math.clamp((os.clock() - t0) / seconds, 0, 1)
		a = a * a * (3 - 2 * a)
		local d = startDist + (endDist - startDist) * a
		cam.CFrame = CFrame.lookAt(subjectPos + dir * d, subjectPos)
		cam.FieldOfView = math.clamp(math.deg(2 * math.atan(h / (2 * d))), 1, 120)
		if a >= 1 then conn:Disconnect() end
	end)
end
```

Hiệu ứng ánh sáng trong Lighting:
- **Rack focus:** DepthOfFieldEffect, tween FocusDistance và InFocusRadius; FarIntensity 0,5–1 cho nền mờ.
- **Cháy trắng hoặc flash:** ColorCorrectionEffect, tween Brightness lên 1 (cháy trắng) hoặc bật 2 khung (flash).
- **Ngược sáng, lóa:** SunRaysEffect + BloomEffect (Intensity 1–2, Threshold thấp).
- **Sương, chiều sâu:** Atmosphere (Density, Haze, Color theo màu chủ đạo).
- **Slow motion:** AnimationTrack:AdjustSpeed, ParticleEmitter.TimeScale, tween thời lượng dài hơn.
- **Letterbox:** hai Frame đen trong ScreenGui, mỗi thanh khoảng 12% chiều cao (tỉ lệ khoảng 2.35:1).

## 6. Animation nhân vật

**Đã thấy trong hai video:**
- Quay đầu chậm vào khung, tóc trôi theo (M 0:08.5–0:11.5; tóc tung mạnh khi quay đầu ở M 0:43).
- Mắt mở từ cụp sang ngước nhìn (M 0:12.1).
- Ném: tay duỗi thẳng về phía máy, giữ tư thế, quả cầu bay đi (M 0:16.3–0:17.5).
- Xoay chém có vệt sáng (F 0:06.2); lao xuống từ trên cao với kiếm (F 0:10.2); đáp đất ngồi xổm (F 0:21.0); đấm xuống đất tạo vụ nổ (F 0:14.7–0:15.2).
- Quỳ, cúi đầu, cắm giáo, giữ yên lâu (F 0:21.5–0:24).
- Thế thủ lắc nhẹ rồi đấm về máy (F 0:27.9–0:29.7).
- Đâm kiếm về máy (F 0:49).
- Ngủ thở nhẹ, ngẩng đầu, mắt sáng (F 1:25.7–1:28.5).
- Áo choàng hoặc tà áo bay qua ống kính (F 0:14.3).

**Nguyên tắc chung [Gợi ý]:**
- **Chuẩn bị → đòn → giữ → theo đà:** chuẩn bị ngược hướng, đòn thật nhanh, giữ tư thế chạm, hit-stop theo sức nặng của đòn, rồi theo đà và trở về. Số khung (chuẩn bị, giữ, hit-stop, theo đà, crossfade) nằm ở trailer-animation §6.
- **Giữ tư thế đẹp:** tư thế mạnh nhất (vũ khí giơ cao, tay duỗi) giữ đủ lâu để người xem đọc được, nhất là khi có chữ hoặc flash.
- **Chuyển động phụ:** tóc, áo choàng, phụ kiện trễ hơn thân 2–4 khung. Trong Roblox dùng mesh có xương (skinned mesh) hoặc phần tách rời để animate riêng.
- **Idle không đứng im:** thở, lắc nhẹ, tóc lay, để cảnh tĩnh không chết. Luật này áp dụng cả cho rig nền: mỗi rig trong khung có ít nhất một clip idle, lệch pha nhau. Khi quay từng khung (capture frames), tư thế do driver frame hook đặt, nên rig nào không có clip sẽ đứng im (trailer-animation §11).
- **Hướng chuyển động theo khung:** phe người chơi tiến trái sang phải; đòn mạnh hướng về máy.

## 7. Ba biến thể độ dài (tỉ lệ trên tổng thời lượng, co giãn ±5%)

| Chặng | 30 giây | 60 giây | 90–120 giây |
|---|---|---|---|
| Hook | 10% | 10–15% | 5% (kèm tên chương) |
| Nhân vật/lore | — | 10% | 30–35% |
| Hành động, kỹ năng | 55% | 25% | (nằm trong lore) |
| Cao trào + title | 15% | 10–13% | 10–15% |
| Nhảy thời gian | — | — | 3–5% |
| Gameplay thật | (nằm trong hành động) | tùy chọn | 25–30% |
| Lắng + nhá hàng | — | 15% | 5% |
| Màn đen + logo | 20% | 20–25% (gồm poster) | 5% |
| End card | — | — | 5–8% |

**Nhịp shot:** chậm 3–8 giây; hành động 1–3 giây; cao trào dưới 0,5 giây, cả chuỗi tối đa khoảng 2 giây; gameplay đều 2,5–3 giây; đồ họa thương hiệu 0,5–1 giây; poster và end card 5–7 giây. Giữa hai chặng nhanh luôn có một khoảng thở.

**Âm thanh:** nền nhỏ ở hook; nhạc vào ở một chuyển cảnh mạnh (khoảng 20–25% thời lượng); đỉnh ở cao trào; lặng 0,5–2 giây trước title; nhạc vào lại cho gameplay; im hẳn ở màn đen; một cú nhấn khi logo hiện; kết bằng một cú nhấn hoặc một hợp âm giữ trên end card, không để nhạc tắt dần lê thê (xem trailer-edit). Tối đa 3 câu thoại, mỗi câu dưới 12 từ.

## 8. Shot list mẫu

Game giả định để minh họa: RPG hai phe, phe người chơi màu xanh băng, thế lực hắc ám màu đỏ thẫm. Số trong ngoặc là mục ở thư viện cảnh quay.

### 8.1 Bản 30 giây
| # | Giây | Cảnh | Camera | Animation | Âm thanh |
|---|---|---|---|---|---|
| 1 | 0–3 | Va chạm mở màn (4.6) | góc thấp FOV 95, đứng yên | kiếm băng chém về máy | cú nhấn |
| 2 | 3–4 | Impact frame (4.12) | 2 khung đen trắng | — | im 1 khung |
| 3 | 4–8 | Dàn class (4.6, 4.7) | 3 cảnh 1,3 giây, mỗi cảnh một góc | mỗi class một kỹ năng | nhạc đầy |
| 4 | 8–14 | Tour vùng đất (4.20) | trượt ngang Linear | gameplay thật | nhạc đầy |
| 5 | 14–17 | Boss lộ mặt (4.8) | bám cạnh boss | boss gầm, mắt lóe | tiếng gầm |
| 6 | 17–21 | Cao trào (4.13) | 6 cảnh rung, flash trắng | chuỗi đòn | đỉnh |
| 7 | 21–24 | Cận mắt sáng (4.9) | MCU đẩy vào chậm | mắt bừng sáng | lặng |
| 8 | 24–30 | Logo + PLAY NOW | tĩnh trên nền tối | — | cú nhấn, tắt dần |

### 8.2 Bản 60 giây (ra mắt class mới)
| # | Giây | Cảnh | Camera | Animation | Âm thanh |
|---|---|---|---|---|---|
| 1 | 0–5 | Macro tinh thể băng trôi (4.1) | ECU FOV 25, trượt chậm, lộ mặt | nhân vật quay đầu vào khung ở khoảng giây 3 | nền nhỏ, câu thoại 1 |
| 2 | 5–6,5 | Cận mặt mắt mở (4.2) | CU đứng yên | mắt ngước | lặng |
| 3 | 6,5–7 | Whip pan (4.3) | lia 0,3 giây | bước mạnh | nhạc vào |
| 4 | 7–11 | Ném kỹ năng (4.5) | MCU góc thấp → bám theo | chuẩn bị, ném (cú chạm khoảng giây 9: hook), theo đà | nhạc đầy |
| 5 | 11–14 | Góc thấp lao về máy, top-down đáp đất (4.6, 4.7) | 2 cảnh 1,5 giây | chém về máy; đáp đất, vòng sóng tỏa | nhạc đầy |
| 6 | 14–18 | Boss + vật che ống kính (4.8, 4.4) | bám cạnh, cánh quét qua | boss bay | nhạc đầy |
| 7 | 18–21 | Hero shot (4.11) | EWS góc thấp → MS | đứng trên băng khổng lồ, lao về máy | tăng |
| 8 | 21–23 | Đẩy nhanh vào tâm năng lượng (4.10) | crash zoom | năng lượng hội tụ | tăng |
| 9 | 23–26 | Cao trào (4.12, 4.13) | impact frame + rung + flash | — | đỉnh |
| 10 | 26–29 | Title "NEW CLASS" | tĩnh, hạt sáng | đứng yên, hạt trôi | lặng rồi câu thoại 2 |
| 11 | 29–33 | Dolly zoom (4.22) | máy lùi, FOV hẹp lại | nhận ra kẻ thù | trầm |
| 12 | 33–36 | Rack focus mờ dần (4.18) | CU, nét lùi xa | mắt buồn | nhẹ |
| 13 | 36–40 | Qua vai nhân vật đỏ (4.19) | sau lưng, trượt chậm | đứng nhìn | gần im |
| 14 | 40–44 | Màn đen | — | — | câu thoại 3, rồi im |
| 15 | 44–50 | Đồ họa thương hiệu | wipe khối, 0,5 giây mỗi cảnh | — | cú nhấn |
| 16 | 50–60 | Poster key art | tĩnh, parallax nhẹ | — | tắt dần |

### 8.3 Bản khoảng 100 giây (ra mắt game)
| # | Giây | Cảnh | Camera | Animation | Âm thanh |
|---|---|---|---|---|---|
| 1 | 0–5 | Lao xuống chém mở màn (4.6) + tên chương đè lên cảnh | góc thấp FOV 95, lóa ống kính quét ngang | lao xuống, đáp đất, chém về máy | tăng từ im lặng, cú nhấn ở cú chạm |
| 2 | 5–20 | Lore hành động (4.6, 4.7, 4.8, 4.9, 4.4) | 8–10 cảnh 1–2 giây | xoay chém, lao xuống, đáp đất | nhạc to |
| 3 | 20–24 | Đẩy chậm + cháy trắng (4.14) | MS đẩy vào 3 giây | quỳ, cúi đầu | giảm |
| 4 | 24–36 | Bóng sáng (4.15) | chậm, đẩy nhẹ về boss | thế thủ, đấm về máy | nhạc trầm |
| 5 | 36–40 | Mở cổng + cháy trắng (4.14) | sau lưng góc thấp | tia sáng đâm lên | tăng |
| 6 | 40–52 | Đối đầu (4.16) | xoay quanh, qua vai | đâm kiếm, cú chạm | to, impact frame |
| 7 | 52–56 | Chữ sau chủ thể (4.17) "YEAR 0" | giữ | giữ tư thế | nhấn |
| 8 | 56–60 | Nhảy thời gian "YEAR ?" | tĩnh, mây chạy nhanh | — | lặng |
| 9 | 60–84 | Gameplay thật (4.20) | 8 cảnh 3 giây, trượt ngang đều | đánh quái, boss mỗi vùng, co-op, loot | nhạc to đều |
| 10 | 84–90 | Thức tỉnh (4.21) | trượt qua cây → top-down cận đầu | ngủ, ngẩng, mắt sáng | nhỏ dần |
| 11 | 90–92 | Màn đen | — | — | im |
| 12 | 92–96 | Logo + ngày ra mắt | tĩnh | — | cú nhấn |
| 13 | 96–100 | Sting vui + end card Discord | tĩnh | nhân vật chibi bay ngang | tắt dần |

## 9. Danh sách kiểm tra

- [ ] Trả lời đủ 5 câu "Bắt đầu từ game".
- [ ] Mở màn đúng §2 quy tắc 10: cold open ≤ khoảng 8 giây, nhân vật hành động (hoặc có thẻ chữ) trước giây 5, hook trước 10–15 giây, không mở bằng logo.
- [ ] Mỗi cảnh hành động có beat sheet cho từng rig và VFX; shot có `action` và `hit`; không rig nào đứng im; đòn nào cũng có phản ứng.
- [ ] Mỗi cảnh có một chuyển động camera chính và một mục đích.
- [ ] Có ít nhất một cảnh góc thấp ống kính rộng, một cận mắt phát sáng, một vật che ống kính.
- [ ] Đòn quan trọng có chuẩn bị, đòn, theo đà và giữ tư thế.
- [ ] Có một impact frame hoặc flash trắng ở cú va chạm lớn nhất.
- [ ] Một màu chủ đạo, một màu đối đầu giữ suốt trailer.
- [ ] Có ít nhất một boss hoặc kẻ thù chính lộ mặt.
- [ ] Bản dài: có gameplay thật, mỗi vùng một cảnh, có co-op.
- [ ] Nhạc vào, lặng, nhấn trùng điểm cắt; màn đen im trước thông tin chốt.
- [ ] Chữ ít, to, condensed + dòng phụ nhỏ.
- [ ] Kết bằng tên game + ngày hoặc "PLAY NOW" + nơi tham gia cộng đồng.
- [ ] Không dùng nhân vật, logo hay hình ảnh của game khác.
- [ ] Nếu cần video cho trang game: làm bản gameplay preview riêng (chỉ shot không có `in_game: false`, không VO, không nhạc có lời, không chữ quảng cáo, ≤ 30 giây) và chạy lint ở trailer-review.

## 10. Tham số cho app tạo trailer

- `goal`: `launch`, `update`, `new_class`, `event`, `season`.
- `lengthVariant`: `short_30`, `medium_60`, `long_100`; `totalSeconds` để co giãn.
- `gameName`, `tagline`, `releaseDate` hoặc `callToAction`, `communityCta`, `studioName`.
- `palette`: `primaryColor`, `opposingColor`, `accentColor`.
- `classes[]` (`name`, `color`, `signatureSkill`), `bosses[]` (`name`, `zone`, `color`), `zones[]`, `lines[]` (0–3 câu).
- `shots[]`, mỗi shot gồm:
  - `type`: mã cảnh ở thư viện (ví dụ `macro_drift`, `static_cu`, `whip_pan`, `foreground_wipe`, `throw_follow`, `low_wide_lunge`, `top_down`, `side_track`, `glow_eye`, `fast_push`, `hero_scale`, `impact_frame`, `shake_montage`, `push_whiteout`, `silhouette`, `arc_reveal`, `text_behind`, `rack_focus_out`, `ots_tease`, `gameplay_truck`, `wake_up`, `dolly_zoom`, `speed_ramp`).
  - `seconds`.
  - `camera`: `startCFrame`, `endCFrame`, `fovStart`, `fovEnd`, `easing` (`linear`, `sine_inout`, `quad_in`, `expo_out`), `shake` (0–1), `dof` (`focusStart`, `focusEnd`).
  - `animation`: `name`, `speed`, `holdFrames`.
  - `transitionOut`: `cut`, `flash_white`, `whiteout`, `impact_frame`, `foreground_wipe`, `whip_pan`, `black`, `block_wipe`.
  - `musicLevel`: `silent`, `bed`, `build`, `full`, `dip`, `hit`, `fade`.
- `letterbox`: bật cho phần phim, tắt cho gameplay và thương hiệu.

Đã có trong trailer.yaml của Trailer Studio: `brief` (`type`, `message`, `pillars`, `audience`; thay cho `goal` và lời hứa một câu), và trên mỗi shot `action` (thay cho `animation`: cái gì chuyển động trong khung, theo từng rig và VFX), `hit` (thời điểm cú chạm tính từ đầu shot, giây hoặc beat) và `in_game: false`. Các tham số còn lại ở mục này là thiết kế cho app, chưa có trong spec: ghi chúng vào `label` hoặc SHOTLIST.md.

## 11. Giới hạn

- Hai trailer tham khảo (MIZU 1:02; MythFall 1:45, bản thu nhỏ 960x540) được xem bằng ảnh tĩnh: toàn bộ ở 2 hình/giây, 14 đoạn chính ở 2,5–6 hình/giây. Hướng máy quay đọc từ các ảnh liên tiếp, có thêm ước lượng lia và zoom bằng máy, nhưng ước lượng này nhiễu vì nhân vật cũng chuyển động.
- Không thấy dolly zoom trong hai video; mục 4.22 là gợi ý chung. Không xác nhận được speed ramp; không phân biệt được đẩy máy hay zoom ở M 0:26.6–0:27.9.
- Không nghe được âm thanh; gợi ý nhạc dựa trên mức to nhỏ đo được. Lời thoại MIZU lấy từ phụ đề YouTube; MythFall không có phụ đề.
- Code Roblox là mẫu ngắn, chưa chạy thử trong Studio; kiểm tra lại trước khi dùng.
- Tỉ lệ và shot list mẫu là gợi ý, nên chỉnh theo game.
