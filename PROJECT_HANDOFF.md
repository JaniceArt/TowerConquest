# TÓM TẮT DỰ ÁN: FOOD CLASH: MOLD INVASION (TowerConquest)

> File này dùng để chuyển ngữ cảnh nhanh sang cuộc hội thoại mới.

---

## 1. Thông tin chung & Quy tắc làm việc
- **Workspace:** `c:\UnityLearning\TowerConquest`
- **Engine:** Unity `6000.3.15f1` (2D URP, Input System mới)
- **Thể loại:** 2D Side-scrolling 1-lane Tower Defense & Card Battle (PvE), chủ đề **Đồ ăn tươi chống Đế chế Nấm Mốc** (theo GDD v2.1 của GD).
- **Quy tắc bắt buộc của User:**
  1. **Không viết comment trong code** (tuyệt đối không `//` hay `/* */`).
  2. **Không viết tiếng Việt trong code** (chỉ chat tiếng Việt).
  3. **Không viết code thừa / lan man.**
  4. **Quy trình làm từng tính năng:** Báo cáo định làm gì + miêu tả các bước → User OK → Làm → User test → User OK → Tiếp tục bước mới. Không tự ý sửa khi User chưa đồng ý.

---

## 2. Git & Nhánh
- **Repo:** `https://github.com/JaniceArt/TowerConquest.git`
- **`main`** *(đang đứng tại đây)*: nhánh code Unity chính.
- **`origin/feat/food-clash-gdd-prototype`**: nhánh của GD (`StarlightVN`), chứa `GDD Food.md`, `Card_Stats_Food_Clash.xlsx`, web prototype (`index.html`, `config.js`, `game.js`), và **PvE Visual Level Editor** (`level-editor.html`, `levels.js`).
- **Trạng thái hiện tại trên `main`:** Đã hoàn thành hệ thống **Level Data + Level JSON Editor**, **8 nhân vật phe Đồ Ăn Tươi (anim, controller, ảnh card HUD, cân size GDD)** và **hệ thống Đạn bay (`Projectile.cs`) + VFX `GetHit` + sát thương lan AoE (`Lemo-nade`)**.

---

## 3. Cấu trúc & Những gì đã hoàn thành trong Unity

### Scene & Bản đồ
- **Scene chính:** `Assets/Scenes/Battle.unity`
- **Hệ đơn vị (`MapConfig.cs`):** `100 đv GDD = 1 đơn vị Unity`. Bản đồ rộng 40 đơn vị (`x: -20..+20`), mặt đất tại `MapConfig.GroundY = -0.85`.
- **Background:** `Assets/_Project/Art/Sprites/BG ver 3 (ko có đồ trên bàn).png` gắn trên `Ground` (`SortingOrder: -10`).
- **Camera (`CameraPan.cs`):** Di chuyển ngang bằng `A/D` hoặc phím mũi tên, tự giới hạn trong bản đồ.
- **Công trình (`Tower.cs`):** Mỗi bên có 1 `MainHouse` (`x = ±15`) và 1 `StepTower` (`x = ±10`).
  - `StepTower` tự bắn tầm xa ngay từ đầu (cooldown 0.8s).
  - `MainHouse` ngủ từ đầu, tự thức dậy bắn trả khi nhận sát thương hoặc khi `StepTower` cùng phe bị phá.

### Lính & Chiến đấu
- **`GameEvents.cs`:** Event Bus trung tâm (`OnUnitSpawned`, `OnUnitDied`, `OnUnitDamageTaken`, `OnTowerDestroyed`).
- **`IDamageable.cs`:** Interface chung cho cả `Unit` và `Tower`.
- **`Unit.cs`, `UnitManager.cs`, `Projectile.cs`:**
  - Lính đi trên mặt đất (`y = -2`, `Order in Layer = 10` đè lên trên trụ phụ); lính bay ở `y = -0.3`.
  - Lính `Siege` (*El Valentino*, *Mold Brute*) bỏ qua lính địch, chỉ nhắm công trình.
  - Lọc mục tiêu `Ground / Air / Both`; so sánh khoảng cách lính vs trụ để không đi xuyên qua trụ phụ.
  - Hỗ trợ `spawnCount` (`Chips` & `Dough Donuts` tính là 1 cụm/sprite nên `spawnCount = 1`).
  - Hỗ trợ `deathDamage` / `deathRadius` (*Sir Tom* nổ AoE khi chết).
  - Hỗ trợ đạn bay thẳng / vòng cung xoay tròn (`Projectile.cs`), hiệu ứng trúng đạn `GetHit` (*Boba Bob*, *Milky*), và sát thương lan `splashRadius` (*Lemo-nade* `R = 1.5`).
  - Hỗ trợ `AnimatorController` (`Walk`, `Idle`, `Fight`, `Die`).
- **Animation & Ảnh thẻ đã hoàn thiện (đủ 8 nhân vật phe Đồ Ăn Tươi, cân PPU theo `size` GDD):**
  - `Assets/_Project/Art/Animations/`: `Avocador`, `BobaBob` (+ `Bullet`, `GetHit`), `Chips`, `DoughDonut` (`Fly` gắn vào state `Walk`), `ElValentino`, `LemoNade` (+ `weapon`), `Milky` (+ `Bullet`, `GetHit`), `SirTom`.
  - `Assets/_Project/Art/Cards/`: đủ 8 ảnh chân dung thẻ (`642×496`) gắn vào `cardIcon` trên HUD (`Preserve Aspect`).

### Năng lượng, Bộ bài, Bot AI & Đồng hồ
- **`EnergySystem.cs`:** Bắt đầu 5, tối đa 10, hồi 1 điểm / 2.4s, hỗ trợ `isDoubleRate` (x2).
- **`BattleTimer.cs`:** Đếm ngược theo `matchDuration` (120s), kích hoạt 2X ở `doubleEnergyAt` (60s cuối), phân định `VICTORY / DEFEAT / DRAW` và hỗ trợ `Sudden Death` (60s).
- **`UnitSpawner.cs`:** Quản lý bộ bài xoay tua (3 thẻ trên tay + 1 thẻ `NEXT`), bấm phím `1/2/3` hoặc click UI.
- **`BotAI.cs`:** Tự tích năng lượng công bằng, phòng thủ phản ứng khi quân ta vượt `x > 0`, chủ động đẩy *Mold Brute* khi đủ ngưỡng năng lượng.

### Giao diện Mobile (`BattleCanvas`)
- **`BattleHUD.cs` + `BattleCanvas` + `EventSystem` (`InputSystemUIInputModule`):**
  - `CanvasScaler`: `Scale With Screen Size (1920x1080, Match = 0.5)`.
  - Đã xóa toàn bộ `OnGUI()` cũ.
  - `TopHUD`: Tên phe + Crown + Timer/Phase + nút `Pause` (trái) và `Speed x1/x2` (phải), không có nền đen.
  - `BottomDock`: Bố cục chuẩn GDD không nền đen — `NextCardBox` bên trái, `CardSlot_1..3` ở giữa, thanh `EnergyBar` dài ngay dưới 3 thẻ.
  - `ResultPanel`: Ẩn mặc định, hiện khi hết trận kèm nút `PLAY AGAIN`.

### Hệ thống Level Data & Editor Tool
- **`LevelData.cs` & `LevelManager.cs`** (đã gắn vào GameObject `LevelManager` trong `Battle.unity`).
- **Unity Level JSON Editor (`Assets/_Project/Scripts/Editor/LevelJsonEditorWindow.cs`, `LevelManagerEditor.cs`):** Mở qua menu `Food Clash / Level JSON Editor` hoặc nút trên Inspector của `LevelManager` để sửa trực tiếp 5 file `.json`, tạo màn mới, và gán nhanh vào Scene (`Use in Scene`).
- **5 file JSON màn chơi** xuất từ `levels.js` của GD trong `Assets/_Project/Resources/Levels/`:
  - `CH1_01.json` *(mặc định)*, `CH1_02.json`, `CH1_03.json`, `CH2_01.json`, `CH3_BOSS.json`.
- Hỗ trợ đủ 4 trigger wave của GD: `Time` (có lặp), `StepTowerHpBelow`, `OnStepTowerDestroyed`, `MainTowerHpBelow`.
- Hiện có một số `unitId` trong JSON đang map tạm (`berry` → `Player.asset`, `green_shroom`/`slime` → `Enemy.asset`) cho đến khi tạo đủ thẻ riêng.

### Thẻ bài hiện có (`Assets/_Project/ScriptableObjects/`)
- **Phe ta (`Cards/` & root):** `Card_Avocador.asset`, `Card_BobaBob.asset`, `Card_Chips.asset`, `Card_DoughDonut.asset`, `Card_LemoNade.asset`, `Card_Milky.asset`, `Card_Valentino.asset`, `Player.asset` (*Sir Tom*).
- **Phe địch (`Enemies/` & root):** `Mold_Brute.asset`, `Mold_Spitter.asset`, `Mold_Spores.asset`, `Enemy.asset`.

---

## 4. Kế hoạch tiếp theo (theo GDD)
1. **Thanh máu trên đầu lính & trụ (World Health Bar)** + trạng thái ngủ của Nhà chính.
2. **Thẻ Phép thuật (Spell):** *Muối Hột* (AoE R=3.5), *Bom Giấm* (AoE R=2.5) — kéo thả lên sân.
3. **Màn hình chọn Level / chọn Bộ bài (Menu) & Next Level** + đồng bộ chỉ số Lv1–16 theo `Card_Stats_Food_Clash.xlsx`.
4. **Bổ sung thẻ & anim còn lại (khi có art):** *Berry The Straw*, *Broco*, và bộ anim phe Nấm Mốc (*Nấm Xanh*, *Mốc Khổng Lồ*, *Nấm Phun*, *Bào Tử*, *Ruồi Giấm*, *Nhớt Mốc*).
