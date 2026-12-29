# Blueprint Thiết Kế 5 Chương Đầu (50 Màn PvE) — Food Clash: Mold Invasion

> **Mục tiêu tài liệu:** Khung thiết kế chuẩn hóa cho sản xuất hàng loạt (mass production) bằng **tham số + ngẫu nhiên có kiểm soát**, giữ **chiều sâu khắc chế bộ bài kiểu Plants vs. Zombies**, và dùng 5 chương đầu làm **phễu phân loại hành vi người chơi** trước khi định tuyến vận hành từ Chương 6 trở đi.
> **Tương thích trực tiếp với:** [GDD Food.md](GDD%20Food.md) · [config.js](prototype/config.js) · [LevelData.cs](../Assets/_Project/Scripts/Battle/LevelData.cs) · [level_generator.js](prototype/level_generator.js) · [playtest_sim.js](prototype/playtest_sim.js)

---

## 1. Tổng Quan Kiến Trúc 5 Chương (50 Màn)

Trong 50 màn đầu, tỷ lệ sản xuất là **16 màn Des tay (32%)** cho onboarding / cổng đo hành vi / Boss và **34 màn Sinh theo tham số (68%)**. Từ Chương 6 trở đi, tỷ lệ Des tay giảm còn **20% (2 màn/chương)** để scale lên hàng trăm màn.

> **Quy tắc số nguyên cấp độ (tương thích Unity `LevelData.cs`):** Tất cả `recommendedPlayerLevel`, `enemyLevel`, `unitLevel`, `cardLevel` đều là **số nguyên (`int`)** từ `1` đến `16`. Độ khó mịn giữa hai bậc cấp được tinh chỉnh bằng `energyRegenMult`, `waveBudgetMult` và `stepTowerHpMult` (`float`).

| Chương | Chủ đề khu vực | Rec. Lv | Tỷ lệ Des tay / Gen | Nhiệm vụ trong Phễu Phân loại Hành vi | Thẻ mở khóa mới |
|---|---|---:|---|---|---|
| **Ch.1** | **Quầy Bếp Ẩm** | Lv 1 → 4 | 7 tay / 3 Gen | **FTUE & Core Mastery:** Mở đầu nhẹ ở **Enemy Lv 1** khớp Common Lv1 (`berry`). Đưa người chơi từ 3 thẻ → đủ 6 thẻ → dư thẻ (7+) để tập đổi deck. Lọc *Early Churn*. | `broco`, `salt`, `donuts`, `chips`, `avocador`, `boba`, `lemonade` (tổng 10/12) |
| **Ch.2** | **Tủ Bánh Mì Quá Hạn** | Lv 4 → 6 | 3 tay / 7 Gen | **Tactical Check (Bài test PvZ):** Tách người chơi chịu đọc *Enemy Intel* & đổi bộ bài khắc chế khỏi nhóm giữ 1 deck cố định. | `vinegar`, `tom` (*Epic Lv6* — khớp đúng mốc cuối Ch.2!) → tổng 12/12 |
| **Ch.3** | **Bồn Rửa Ẩm Ướt** | Lv 6 → 8 | 2 tay / 8 Gen | **First Soft Pinch (Tách Skill / IAA / IAP):** Tường khó mềm đầu tiên kèm 3 lối thoát ngang hàng sau khi thua để đo khuynh hướng kỹ năng / xem Ad / nạp. | Mảnh nâng cấp + Slot mở rộng #13 *(dự kiến)* |
| **Ch.4** | **Kho Gia Vị Hết Hạn** | Lv 8 → 10 | 2 tay / 8 Gen | **Resource Pressure (Độ rộng deck):** Đảo Archetype trái ngược liên tục → ép nâng nhiều hơn 6 lá → đo độ chịu cày & mức tiêu thụ tài nguyên. | Mảnh nâng cấp + Slot mở rộng #14 *(dự kiến)* |
| **Ch.5** | **Hầm Ẩm – Vua Mốc Moldrak** | Lv 10 → 11 | 2 tay / 8 Gen | **Identity Lock-in & Routing:** Tổng kiểm tra đa Archetype chuẩn **Tournament Standard Lv11**, chốt nhãn phân khúc để rẽ nhánh PvE từ Chương 6+. | Rương Vua Mốc + Slot mở rộng #15 *(dự kiến)* |

---

## 2. Lộ Trình Tutorial & Mở Khóa Thẻ (Từ 3 Thẻ Đến Dư Thẻ Tạo Deck)

Nguyên tắc cốt lõi ở Chương 1: **mỗi màn chỉ giới thiệu tối đa 1 cơ chế mới** và **thẻ vừa nhận phải có ngay màn kế tiếp làm sân khấu tỏa sáng (Showcase)**.

| Thời điểm | Tổng thẻ | Thẻ nhận thêm | Vai trò trong Deck | Cơ chế / UI mở khóa |
|---|---:|---|---|---|
| **Khởi đầu (CH1_01)** | **3 thẻ** | `valentino` (5💧 Tank, Rare Lv3), `milky` (4💧 Ranged, Rare Lv3), `berry` (2💧 Cheap Melee, Common Lv1) | Đỡ đòn + Bắn xa + Chặn rẻ | Khóa cứng 3 thẻ trên tay, **Enemy Lv1** (`green_shroom`). Dạy thả quân, thanh năng lượng, combo Tank + Xạ thủ. |
| **Sau CH1_01** | **4 thẻ** | **`broco`** (Common Lv1, 3💧 Đấu sĩ trâu) | Tuyến đầu ổn định giá vừa | Lần đầu xuất hiện **ô Thẻ kế tiếp (Next Card)** → dạy luật xoay tua bài (3 trên tay + 1 chờ). |
| **Sau CH1_02** | **5 thẻ** | **`salt`** (Common Lv1, 3💧 Phép Muối Hột) | Dọn bầy & lính bay diện rộng R=350 | Mở khóa **Tutorial Kéo-Thả Phép** ở CH1_03 (hiện vùng ảnh hưởng + highlight mục tiêu). |
| **Sau CH1_03** | **6 thẻ** | **`donuts`** (Common Lv1, 3💧 Lính bay x2) | Lính bay vượt cận chiến địch | **Đủ Bộ bài 6 lá chuẩn lần đầu!** CH1_04 dạy cơ chế **Đất vs Không** (cả ta lẫn địch). |
| **Sau CH1_04** | **7 thẻ** *(Dư 1)* | **`chips`** (Common Lv1, 1💧 Bầy x3) | Xoay bài siêu nhanh, câu kéo đơn mục tiêu | **MỞ KHÓA DECK BUILDER (Chỉnh sửa bộ bài)** + **Tutorial Nâng cấp thẻ lần đầu** trước khi vào CH1_05. |
| **Sau CH1_05** | **8 thẻ** *(Dư 2)* | **`avocador`** (Rare Lv3, 4💧 Sát thương đơn cực lớn) | Khắc tinh cứng của Tanker | **Mở khóa bảng "Enemy Intel" (Xem trước quái địch)** trước CH1_06 để ép đưa `avocador` vào khắc chế `brute`. |
| **Sau CH1_07** | **9 thẻ** *(Dư 3)* | **`boba`** (Rare Lv3, 3💧 Tầm siêu xa 650) | Tỉa máu tầm xa, diệt quân bay giá rẻ | Dạy giãn đội hình tránh phép địch (`cloud`) ở CH1_08. |
| **Sau CH1_10 (Boss)** | **10 thẻ** *(Dư 4)* | **`lemonade`** (Rare Lv3, 5💧 Xạ thủ lan AoE 150) | Chủ lực dọn bầy + chống bay | Phần thưởng lớn kết Chương 1, tạo cao trào bước sang Chương 2. |
| **Sau CH2_05** | **11 thẻ** *(Dư 5)* | **`vinegar`** (Rare Lv3, 4💧 Bom Giấm R=250) | Phép nổ mạnh diệt xạ thủ / kết liễu trụ | Giải quyết các màn trụ dày & cụm `spitter` ở nửa sau Chương 2. |
| **Sau CH2_10 (Boss)** | **12 thẻ** *(Full Core)* | **`tom`** (**Epic Lv6**, 2💧 Cảm tử nổ AoE) | Thẻ Epic đầu tiên, bẫy cảm tử giá siêu rẻ | Mở đúng lúc `Rec. Lv` đạt **Lv6** — giữ cân bằng chuẩn theo hệ hiếm `Common Lv1 / Rare Lv3 / Epic Lv6`. |

---

## 3. Từ Điển 5 Tham Số Điều Khiển (Đầu Vào Cho `level_generator.js`)

### A. 6 Tactical Archetypes (65–70% ngân sách màn dành cho Primary Threat)
| Mã | Quái chủ đạo (Enemy Intel) | Thẻ khắc chế chuẩn (PvZ Counter) | Yêu cầu `WinRateDelta` |
|---|---|---|---|
| **TUT** | `green_shroom` (+ `slime`) | Bộ thẻ cơ bản | Không yêu cầu delta cao |
| **SWARM** | `spores` + `green_shroom` / `slime` | `salt`, `lemonade`, `tom` | Nhóm counter ≥ **+10%** |
| **AIR** | `flies` + `spitter` / `slime` | `milky`, `boba`, `salt`, `lemonade`, `donuts` | Nhóm bắn bay ≥ **+10%** |
| **SIEGE** | `brute` + `spitter` / `slime` | `avocador`, `chips`, `berry`, `tom` | Nhóm diệt tanker ≥ **+10%** |
| **RANGED** | `spitter` + `slime` + `cloud` | `vinegar`, `valentino`, `broco`, `tom` | Nhóm phá tuyến sau ≥ **+8%** |
| **HYBRID** | Kết hợp 2–3 Archetype | Đội hình cân bằng đa vai trò | Không có 1 thẻ đơn lẻ > +25% |

### B. 4 AI Presets (`BotAIConfig` — đã hiệu chuẩn thực nghiệm trên `playtest_sim.js`)
> **Phát hiện từ chạy sim thực tế:** Khi `botAI.enabled: true` kết hợp với `waves[]`, dải `energyRegenMult` hiệu quả rơi vào **`0.34 – 0.52`** (cộng thêm `regenBias` theo Archetype: `SWARM +0.14`, `AIR +0.09`, `SIEGE -0.05`). Nếu để `0.70–0.85` như bản thử nghiệm cũ, trận 1 làn sẽ bị giằng co hòa 180s tới ~89% số trận.

| Preset | `enabled` | Base `energyRegenMult` | `thinkInterval` | `pushThreshold` | `clusterSpellMin` |
|---|:---:|---:|---:|---:|---:|
| **OFF** | `false` | — | — | — | — |
| **RELAXED** | `true` | `0.34 – 0.42` | `1.5s` | `9` | `4` |
| **TACTICAL** | `true` | `0.38 – 0.48` | `1.0s` | `8` | `3` |
| **RUTHLESS** | `true` | `0.43 – 0.52` | `0.65s` | `7` | `2` |

### C. Modifier Nhẹ
- `HP+10%` / `HP+15%` / `HP+20%` / `HP+25%`: hệ số `stepTowerHpMult` & `mainTowerHpMult`.
- `Early-x2`: `doubleEnergyAt: 75` (vào x2 sớm hơn ở giây 45).
- `AwakeMain`: `mainStartAwake: true` (Nhà chính địch bắn ngay từ đầu trận).
- `FastMatch`: `matchDuration: 90, doubleEnergyAt: 45` (trận nhanh 90 giây).

---

## 4. Bảng Blueprint Chi Tiết 50 Màn Chơi (CH1_01 → CH5_10)

> **Quy ước `WinRate Target`:** **`Newbie / Average / Pro`** (%) — kiểm định trực tiếp bằng `level_generator.js` + `playtest_sim.js`.

### CHƯƠNG 1: QUẦY BẾP ẨM — Tutorial & Hình Thành Bộ Bài (Rec. Lv 1 → 4)

| ID | Nguồn | Archetype & Enemy Intel | Rec. Lv / Enemy Lv | AI & Nhịp độ | WinRate Target (N / A / P) | Mở khóa / Gợi ý Counter | Nhiệm vụ Tutorial & Tín hiệu Hành vi |
|---|---|---|---:|---|---|---|---|
| **CH1_01** | **Des tay** | **TUT**: `green_shroom` | 1 / **1** *(HP×0.85)* | OFF · Steady | 85 / 95 / 99 | Mở **`broco`** (#4) · *Khóa 3 lá* | Dạy chạm/kéo thẻ, năng lượng, combo `valentino` + `milky`. Đo *completion* & *firstCardTime*. |
| **CH1_02** | **Des tay** | **TUT**: `green_shroom` + `slime` | 2 / **2** *(HP×0.90)* | OFF · Steady | 80 / 92 / 98 | Mở **`salt`** (#5) · *Khóa 4 lá* | Dạy **ô Thẻ kế tiếp** & dùng `broco` giữ tuyến trước. |
| **CH1_03** | **Des tay** | **SWARM**: `spores` + `green_shroom` | 2 / **2** *(HP×0.95)* | OFF · Spike | 78 / 90 / 97 | Mở **`donuts`** (#6) · *Khóa 5 lá (`salt`)* | **Tutorial Phép:** Kéo thả `salt` quét sạch bầy `spores`. |
| **CH1_04** | **Des tay** | **AIR**: `flies` + `slime` | 3 / **3** | OFF · Steady | 75 / 88 / 96 | Mở **`chips`** (#7) · *Đủ 6 lá đầu tiên* | Dạy cơ chế **Đất vs Không** (`milky`/`donuts`/`salt` vs `flies`). |
| **CH1_05** | **Des tay** | **RANGED**: `spitter` + `slime` + `spores` | 3 / **3** | OFF · Late Spike | 62 / 78 / 92 | Mở **`avocador`** (#8) · *7/6 thẻ* | **Mở Deck Builder + Tutorial Nâng cấp thẻ!** Đo tỷ lệ thử đổi `chips` vào deck. |
| **CH1_06** | **Des tay** | **SIEGE**: `brute` + `green_shroom` | 3 / **3** | OFF · Steady | 68 / 85 / 95 | Vàng + Mảnh · *Counter: `avocador`* | **Mở Enemy Intel + Showcase `avocador`!** Ép đổi `avocador` chặn `brute`. |
| **CH1_07** | Gen | **AIR+SWARM**: `flies` + `spores` | 4 / **4** | RELAXED (0.52) · Steady | 65 / 80 / 94 | Mở **`boba`** (#9) · *Counter: `salt`, `milky`* | **Bật Bot AI lần đầu** mức nhẹ. |
| **CH1_08** | Gen | **RANGED**: `spitter` + `flies` + `cloud` | 4 / **4** | RELAXED (0.56) · Steady | 60 / 76 / 92 | Vàng + Mảnh · *Counter: `boba`, `broco`* | Giới thiệu phép địch `cloud` + sân khấu cho `boba` tầm 650. |
| **CH1_09** | Gen | **HYBRID**: `brute` + `spores` + `flies` | 4 / **4** *(HP+5%)* | RELAXED (0.60) · Late Spike | 50 / 70 / 88 | Vàng + Mảnh · *Counter: `avocador`, `salt`* | Pre-Boss Ch.1 — đo `AvgElixirLeak` & hành vi tự nâng thẻ. |
| **CH1_10** | **Des tay** | **BOSS Ch.1**: `brute` + `flies` + `spores` *(HP+15%)* | 4 / **5** | RELAXED (0.64) · Multi-Phase | 42 / 65 / 88 | Mở **`lemonade`** (#10) + 25 Gems | Boss Ch.1 đa phase theo %HP trụ. Đo *retry rate* lần đầu. |

### CHƯƠNG 2: TỦ BÁNH MÌ QUÁ HẠN — Bài Test Chiến Thuật PvZ (Rec. Lv 4 → 6)

| ID | Nguồn | Archetype & Enemy Intel | Rec. Lv / Enemy Lv | AI & Nhịp độ | WinRate Target (N / A / P) | Mở khóa / Gợi ý Counter | Nhiệm vụ Thiết kế & Tín hiệu Hành vi |
|---|---|---|---:|---|---|---|---|
| **CH2_01** | **Des tay** | **SWARM**: `spores` + `slime` + `cloud` | 4 / **4** | RELAXED (0.62) · Early Rush | 68 / 84 / 95 | Vàng + Mảnh · *Counter: `lemonade`, `salt`* | Showcase **`lemonade`** mới mở — dọn bầy cực thỏa mãn. |
| **CH2_02** | Gen | **AIR**: `flies` + `spitter` | 5 / **5** | TACTICAL (0.65) · Steady | 58 / 76 / 92 | Vàng + Mảnh · *Counter: `milky`, `boba`, `lemonade`* | Nâng lên AI `TACTICAL` (`clusterSpellMin: 3`). |
| **CH2_03** | Gen | **SIEGE**: `brute` + `spitter` | 5 / **5** | TACTICAL (0.66) · Late Spike | 55 / 74 / 90 | Vàng + Mảnh · *Counter: `avocador`, `chips`* | Luyện chặn combo Tanker + Xạ thủ phía sau. |
| **CH2_04** | **Des tay** | **AIR (HARD COUNTER)**: `flies` (70%) + `slime` *(HP+10%)* | 5 / **5** | TACTICAL (0.70) · Early Rush | 32 / 52 / 86 *(Counter: 78%)* | Vàng + Mảnh · *Bắt buộc ≥2–3 thẻ bắn bay* | **CỔNG ĐO #1 (PvZ Deck-Swap Test):** Tách **Tactical** (tự đổi deck bắn bay) vs **Casual** (giữ deck cũ đi cày cấp). |
| **CH2_05** | Gen | **RANGED**: `spitter` (65%) + `slime` + `cloud` | 5 / **5** *(HP+10%)* | TACTICAL (0.72) · Steady | 45 / 62 / 85 | Mở **`vinegar`** (#11) | Mini-Wall giữa chương — thưởng `vinegar` (Bom Giấm). |
| **CH2_06** | Gen | **RANGED**: `spitter` + `spores` | 5 / **5** *(HP×0.95)* | TACTICAL (0.64) · Steady | 72 / 86 / 96 | Vàng + Mảnh · *Counter: `vinegar`* | **Màn xả stress + Showcase `vinegar`:** Quăng Bom Giấm nổ cụm `spitter`. |
| **CH2_07** | Gen | **SWARM+SIEGE**: `brute` + `spores` | 6 / **6** | TACTICAL (0.70) · Late Spike | 52 / 70 / 88 | Vàng + Mảnh · *Counter: `lemonade`, `avocador`* | Pha trộn 2 Archetype rõ rệt. |
| **CH2_08** | Gen | **HYBRID**: `flies` + `spitter` + `cloud` *(Early-x2)* | 6 / **6** | TACTICAL (0.72) · Late Spike | 48 / 66 / 86 | Vàng + Mảnh · *Counter: `vinegar`, `boba`* | Giới thiệu Modifier `Early-x2` (x2 từ giây 45). |
| **CH2_09** | Gen | **SIEGE+AIR**: `brute` + `flies` + `spitter` | 6 / **6** *(HP+10%)* | TACTICAL (0.75) · Late Spike | 38 / 55 / 80 | Vàng + Mảnh · *Counter: `avocador`, `milky`, `salt`* | Pre-Boss check. |
| **CH2_10** | **Des tay** | **BOSS Ch.2**: `brute` + `spitter` + `flies` *(HP+20%)* | 6 / **7** | TACTICAL (0.76) · Multi-Phase | 30 / 48 / 78 | Mở **`tom`** (*Epic Lv6*, #12) + 35 Gems | **Hoàn tất 12/12 thẻ Core!** `Sir Tom` Lv6 vừa khít mặt bằng Lv6. |

### CHƯƠNG 3: BỒN RỬA ẨM ƯỚT — Cổng Tách Skill / IAA / IAP (Rec. Lv 6 → 8)

| ID | Nguồn | Archetype & Enemy Intel | Rec. Lv / Enemy Lv | AI & Nhịp độ | WinRate Target (N / A / P) | Gợi ý Counter (PvZ) | Nhiệm vụ Thiết kế & Tín hiệu Hành vi |
|---|---|---|---:|---|---|---|---|
| **CH3_01** | Gen | **SWARM**: `spores` + `green_shroom` + `slime` | 6 / **6** | TACTICAL (0.68) · Early Rush | 70 / 85 / 95 | `tom`, `salt`, `lemonade` | Showcase **`Sir Tom` (Epic Lv6)** — lao vào đàn `spores` nổ AoE. |
| **CH3_02** | Gen | **SIEGE**: `brute` + `slime` | 7 / **7** | TACTICAL (0.70) · Steady | 58 / 74 / 90 | `avocador`, `tom` | Combo `tom` dọn lính hộ tống quanh `brute`. |
| **CH3_03** | Gen | **AIR+RANGED**: `flies` + `spitter` | 7 / **7** | TACTICAL (0.72) · Steady | 52 / 70 / 88 | `milky`, `vinegar`, `boba` | Kiểm soát tầm xa + phòng không. |
| **CH3_04** | Gen | **SWARM+RANGED**: `spores` + `spitter` + `cloud` | 7 / **7** | TACTICAL (0.74) · Early Rush | 48 / 65 / 85 | `salt`, `vinegar` | Áp lực quản lý 2 phép bảo quản. |
| **CH3_05** | **Des tay** | **HYBRID (SOFT PINCH #1)**: `brute` + `spitter` + `cloud` *(HP+15%)* | 7 / **8** | TACTICAL (0.78) · Late Spike | 22 / 42 / 76 | `avocador`, `vinegar`, `tom` | **CỔNG ĐO #2 (First Soft Pinch):** Sau 2 lần thua hiện 3 lối thoát ngang hàng: *Skill-retry / Xem Ad hỗ trợ 1 trận / Starter Pack*. **Tách Skill vs IAA vs IAP.** |
| **CH3_06** | Gen | **SWARM**: `spores` + `green_shroom` *(FastMatch 90s)* | 7 / **7** *(HP×0.95)* | TACTICAL (0.68) · Early Rush | 72 / 86 / 95 | `lemonade`, `tom` | **Màn xả stress sau Pinch:** Trận nhanh 90s tạo nhịp bùng nổ. |
| **CH3_07** | Gen | **AIR**: `flies` + `slime` + `cloud` | 8 / **8** | TACTICAL (0.74) · Steady | 50 / 68 / 86 | `milky`, `lemonade`, `donuts` | Phòng không khi có `cloud` bảo vệ. |
| **CH3_08** | Gen | **SIEGE+SWARM**: `brute` + `spores` *(AwakeMain)* | 8 / **8** *(HP+10%)* | TACTICAL (0.76) · Late Spike | 44 / 62 / 82 | `avocador`, `salt`, `valentino` | Giới thiệu Modifier **`AwakeMain`**. |
| **CH3_09** | Gen | **HYBRID**: `brute` + `flies` + `spitter` *(HP+15%)* | 8 / **9** | RUTHLESS (0.80) · Late Spike | 25 / 44 / 75 | `avocador`, `vinegar`, `milky` | Xác nhận lại hành vi IAA/IAP lần 2 trước Boss. |
| **CH3_10** | **Des tay** | **BOSS Ch.3**: `brute` + `spitter` + `flies` + `spores` *(HP+20%)* | 8 / **9** | RUTHLESS (0.82) · Multi-Phase | 22 / 40 / 74 | Rương Boss + 45 Gems *(Slot #13)* | Boss Ch.3 — Pro vẫn thắng ~74% bằng kỹ năng. |

### CHƯƠNG 4: KHO GIA VỊ HẾT HẠN — Áp Lực Tài Nguyên & Độ Rộng Deck (Rec. Lv 8 → 10)

| ID | Nguồn | Archetype & Enemy Intel | Rec. Lv / Enemy Lv | AI & Nhịp độ | WinRate Target (N / A / P) | Gợi ý Counter (PvZ) | Nhiệm vụ Thiết kế & Tín hiệu Hành vi |
|---|---|---|---:|---|---|---|---|
| **CH4_01** | Gen | **SWARM**: `spores` + `green_shroom` + `cloud` | 8 / **8** | TACTICAL (0.74) · Early Rush | 60 / 78 / 92 | `lemonade`, `salt`, `tom` | Mở chương bằng bài toán AoE nhanh. |
| **CH4_02** | Gen | **AIR**: `flies` (70%) + `spitter` *(Early-x2)* | 9 / **9** *(HP+10%)* | TACTICAL (0.76) · Late Spike | 48 / 66 / 86 | `milky`, `boba`, `donuts`, `salt` | Đổi đột ngột sang phòng không — test độ rộng thẻ đã nâng. |
| **CH4_03** | Gen | **SIEGE**: `brute` (65%) + `slime` *(HP+15%)* | 9 / **9** | TACTICAL (0.76) · Steady | 46 / 64 / 84 | `avocador`, `chips`, `berry` | Đổi sang sát thương đơn — phơi bày thẻ chưa nâng. |
| **CH4_04** | Gen | **RANGED**: `spitter` + `slime` + `cloud` *(AwakeMain)* | 9 / **9** *(HP+10%)* | RUTHLESS (0.80) · Steady | 42 / 60 / 82 | `vinegar`, `valentino`, `broco` | Công phá trụ & dọn tuyến sau bằng `vinegar`. |
| **CH4_05** | **Des tay** | **HYBRID (RESOURCE CHECK)**: `brute` + `flies` + `spores` *(HP+20%)* | 9 / **10** | RUTHLESS (0.82) · Multi-Phase | 20 / 38 / 72 | `avocador`, `lemonade`, `salt`, `milky` | **CỔNG ĐO #3 (Grind Tolerance):** Tách **Hardcore F2P** (vượt thiếu cấp) vs **Heavy IAA** (farm/xem Ad) vs **Dolphin** (mua tài nguyên). |
| **CH4_06** | Gen | **SWARM**: `spores` + `slime` *(FastMatch 90s)* | 9 / **9** *(HP×0.95)* | TACTICAL (0.72) · Early Rush | 70 / 85 / 95 | `tom`, `lemonade`, `salt` | **Màn xả stress** thưởng cảm giác mạnh lên sau CH4_05. |
| **CH4_07** | Gen | **AIR+SIEGE**: `brute` + `flies` | 10 / **10** *(HP+10%)* | RUTHLESS (0.80) · Late Spike | 40 / 58 / 80 | `avocador`, `milky`, `boba` | Tanker + bầy bay hộ tống. |
| **CH4_08** | Gen | **RANGED+SWARM**: `spitter` + `spores` + `cloud` *(Early-x2)* | 10 / **10** *(HP+10%)* | RUTHLESS (0.82) · Early Rush | 38 / 56 / 79 | `vinegar`, `salt`, `tom` | Quản lý năng lượng nhịp cao. |
| **CH4_09** | Gen | **HYBRID**: `brute` + `spitter` + `cloud` *(HP+20%, AwakeMain)* | 10 / **11** | RUTHLESS (0.84) · Late Spike | 24 / 42 / 74 | `avocador`, `vinegar`, `valentino` | Pre-Boss áp lực cao. |
| **CH4_10** | **Des tay** | **BOSS Ch.4**: `brute` + `spitter` + `flies` + `cloud` *(HP+25%)* | 10 / **11** | RUTHLESS (0.85) · Multi-Phase | 20 / 38 / 72 | Rương Boss + 50 Gems *(Slot #14)* | Boss Ch.4 — xác nhận sức mạnh tổng thể trước chương chốt. |

### CHƯƠNG 5: HẦM ẨM – VUA MỐC MOLDRAK — Chốt Phân Khúc & Định Tuyến (Rec. Lv 10 → 11)

| ID | Nguồn | Archetype & Enemy Intel | Rec. Lv / Enemy Lv | AI & Nhịp độ | WinRate Target (N / A / P) | Gợi ý Counter (PvZ) | Nhiệm vụ Thiết kế & Tín hiệu Hành vi |
|---|---|---|---:|---|---|---|---|
| **CH5_01** | Gen | **SIEGE+RANGED**: `brute` + `spitter` | 10 / **10** | RUTHLESS (0.80) · Steady | 52 / 70 / 88 | `avocador`, `vinegar`, `tom` | Mở màn Hầm Ẩm mốc Lv10. |
| **CH5_02** | Gen | **AIR+SWARM**: `flies` + `spores` + `cloud` *(Early-x2)* | 10 / **10** *(HP+10%)* | RUTHLESS (0.82) · Early Rush | 44 / 62 / 84 | `lemonade`, `salt`, `boba` | Dọn bầy đất + không nhịp nhanh. |
| **CH5_03** | Gen | **SIEGE**: `brute` + `slime` + `spitter` *(HP+20%)* | 11 / **11** | RUTHLESS (0.82) · Late Spike | 42 / 60 / 82 | `avocador`, `chips`, `vinegar` | Tiêu hao trụ dày mốc Lv11. |
| **CH5_04** | Gen | **RANGED+AIR**: `spitter` + `flies` + `cloud` *(AwakeMain)* | 11 / **11** *(HP+10%)* | RUTHLESS (0.84) · Steady | 38 / 56 / 80 | `vinegar`, `milky`, `valentino` | Ép quản lý tank tuyến trước. |
| **CH5_05** | **Des tay** | **HYBRID (IDENTITY TEST)**: `brute` + `flies` + `spitter` + `spores` *(HP+20%)* | 11 / **12** | RUTHLESS (0.85) · Multi-Phase | 18 / 36 / 72 | Deck 6 lá toàn diện | **CỔNG ĐO #4 (Xác nhận sở trường):** Kiểm tra phong cách chơi (Cycle / Beatdown / Control). |
| **CH5_06** | Gen | **SWARM+SIEGE**: `spores` + `brute` *(FastMatch 90s)* | 11 / **11** *(HP×0.95)* | TACTICAL (0.76) · Early Rush | 66 / 82 / 94 | `lemonade`, `avocador`, `tom` | **Màn xả stress cuối** trước chuỗi Boss Vua Mốc. |
| **CH5_07** | Gen | **AIR+RANGED**: `flies` + `spitter` + `cloud` *(HP+15%)* | 11 / **11** | RUTHLESS (0.85) · Late Spike | 36 / 54 / 78 | `milky`, `boba`, `vinegar` | Phòng không chuẩn Lv11. |
| **CH5_08** | Gen | **SIEGE+SWARM**: `brute` + `spores` + `slime` *(Early-x2)* | 11 / **11** *(HP+10%)* | RUTHLESS (0.86) · Late Spike | 34 / 52 / 77 | `avocador`, `lemonade`, `tom` | Dồn làn tốc độ cao phút x2. |
| **CH5_09** | Gen | **HYBRID**: Đủ 6 lá Nấm Mốc *(HP+20%, AwakeMain)* | 11 / **12** | RUTHLESS (0.88) · Late Spike | 22 / 40 / 72 | Tối ưu deck 6 lá Lv11 | Cửa ngõ Vua Mốc. |
| **CH5_10** | **Des tay** | **FINAL BOSS: VUA MỐC MOLDRAK** *(HP+25%, 4 phase — kế thừa `CH3_BOSS.json`)* | 11 / **12** | RUTHLESS (0.88) · Multi-Phase | 18 / 35 / 70 | Rương Vua Mốc + 100 Gems *(Slot #15)* | **CHỐT PHÂN KHÚC (Lock-in):** Kích hoạt định tuyến PvE từ Chương 6+. |

---

## 5. Luật Phân Loại Hành Vi & Định Tuyến Từ Chương 6+

| Phân khúc | Dấu hiệu Telemetry trong Ch.1–Ch.5 | Định tuyến PvE từ Chương 6+ |
|---|---|---|
| **Hardcore F2P** | `deck_swap_after_loss ≥ 50%`, thắng được khi thiếu 1–2 Lv, chọn `retry_skill` ở Pinch. | Giữ độ khó chuẩn; mở sớm Challenge 3★ / Giới hạn deck / Endless; hạn chế popup Ad/IAP. |
| **Tactical Mid-core** | Đổi deck tốt ở Ch.2, nâng đều 8–10 thẻ, thi thoảng dùng Ad/IAP nhỏ. | Nhịp Sawtooth chuẩn; ưu tiên Battle Pass / Gói mở thẻ chương mới. |
| **Casual / Comfort** | Giữ 1 deck cố định (`deck_swap < 20%`), `ElixirLeak` cao, dễ nản sau >3 trận thua. | Bật DDA nhẹ (thua 3 trận liên tiếp giảm `energyRegenMult` Bot 5–10% ở lần 4); nút gợi ý đội hình 1-chạm. |
| **IAA Ad-Receptive** | Tự nguyện xem Rewarded Ad cao, chọn `watch_ad` tại Pinch, chịu farm màn cũ. | Đặt điểm chạm Rewarded Ad giá trị cao (x2 vàng sau thắng, mượn thẻ counter +2 Lv 1 trận). |
| **IAP Spender** | Đã mua gói hoặc mở shop xem giá nhiều tại tường tài nguyên Ch.4. | Offer theo Archetype hay dùng nhất; bán tốc độ tiến triển & sưu tầm. |
| **Churn-Risk** | Thua liên tiếp Ch.1–Ch.2, không nâng thẻ dù đủ vàng. | Rescue Flow sớm: tặng rương vàng/thẻ counter + hướng dẫn kéo 1 bước vào deck. |

---

## 6. Quy Chuẩn Auto-QA Trên `level_generator.js` + `playtest_sim.js`

Mỗi màn sinh ra phải vượt qua 4 cổng kiểm định tự động:
1. **Đúng dải WinRate:** `Newbie / Average / Pro` nằm trong biên độ `±8%` quanh mục tiêu Blueprint (chế độ *Auto-Tune* tự điều chỉnh `energyRegenMult` & mật độ wave cho đến khi đạt chuẩn).
2. **Skill Gap:** `WinRate(Pro) - WinRate(Average) ≥ 10%` (và **≥ 20%** với màn Pinch/Boss).
3. **Chất PvZ (Counter Delta):** Ở màn Archetype đơn (`SWARM`, `AIR`, `SIEGE`, `RANGED`), ít nhất 1–2 thẻ trong danh sách `counterCards` đạt **`WinRateDelta ≥ +8% đến +10%`**.
4. **Nhịp trận (`AvgClearTime`):** Màn thường nằm trong **`65s – 125s`** (chỉ Pinch/Boss được kéo sâu sang Sudden Death).
