/* =========================================================
 * FOOD CLASH: MOLD INVASION – PvE LEVEL DATA & PRESETS
 * Chuẩn hóa JSON tương thích cả Web Prototype và Unity (JsonUtility).
 * ========================================================= */

const LEVEL_STORAGE_KEY = 'food_clash_custom_levels_v2';
const PLAYTEST_STORAGE_KEY = 'food_clash_playtest_level_v2';

const TRIGGER_TYPES = {
  Time:                 { label: 'Theo Thời Gian (giây)',       short: '⏱ Giây',       unit: 's',  min: 0, max: 180, defaultVal: 10 },
  StepTowerHpBelow:     { label: 'Trụ Bậc Thềm dưới % HP',      short: '🗼 Trụ < %HP', unit: '%',  min: 1, max: 99,  defaultVal: 50 },
  OnStepTowerDestroyed: { label: 'Khi Trụ Bậc Thềm bị phá',     short: '💥 Mất Trụ',   unit: '',   min: 0, max: 0,   defaultVal: 0  },
  MainTowerHpBelow:     { label: 'Nhà Chính địch dưới % HP',    short: '🏰 Nhà < %HP', unit: '%',  min: 1, max: 99,  defaultVal: 60 },
};

const PRESET_LEVELS = [
  {
    schemaVersion: 1,
    levelId: 'CH1_01',
    chapter: 1,
    stage: 1,
    name: 'Level 1 · Quầy Bếp Ẩm (Mở Màn)',
    description: 'Màn 1 hướng dẫn: Người chơi có 3 lá cố định — El Valentino (Giant), Milky Cartoneey (Musketeer), Berry The Straw (Berserker). Kẻ địch chỉ có 1 lá duy nhất: Nấm Xanh Nhanh Nhẹn.',
    recommendedPlayerLevel: 3,
    playerDeck: ['valentino', 'milky', 'berry'],
    matchDuration: 120,
    suddenDeathDuration: 60,
    doubleEnergyAt: 60,
    towers: {
      enemyLevel: 3,
      stepTowerHpMult: 0.9,
      mainTowerHpMult: 0.9,
      mainStartAwake: false,
    },
    waves: [
      { id: 'w1', triggerType: 'Time', triggerValue: 4,  unitId: 'green_shroom', unitLevel: 3, count: 1, spawnInterval: 1.0, repeatEvery: 14, repeatCount: 4, note: 'Mở màn làm quen: 1 Nấm Xanh mỗi 14s (dạy thả Berry chặn 1v1)' },
      { id: 'w2', triggerType: 'Time', triggerValue: 26, unitId: 'green_shroom', unitLevel: 3, count: 2, spawnInterval: 2.5, repeatEvery: 26, repeatCount: 2, note: 'Đợt đôi giữa phút 1: dạy phối hợp El Valentino + Milky' },
      { id: 'w3', triggerType: 'Time', triggerValue: 62, unitId: 'green_shroom', unitLevel: 3, count: 2, spawnInterval: 1.8, repeatEvery: 14, repeatCount: 4, note: 'Cao trào phút x2: 2 Nấm Xanh mỗi 14s' },
      { id: 'w4', triggerType: 'StepTowerHpBelow', triggerValue: 50, unitId: 'green_shroom', unitLevel: 3, count: 2, spawnInterval: 1.5, repeatEvery: 0, repeatCount: 1, note: 'Trụ địch < 50% HP: thả 2 Nấm Xanh cứu trụ' },
      { id: 'w5', triggerType: 'OnStepTowerDestroyed', triggerValue: 0, unitId: 'green_shroom', unitLevel: 4, count: 3, spawnInterval: 1.2, repeatEvery: 0, repeatCount: 1, note: 'Vỡ trụ bậc thềm: 3 Nấm Xanh Lv4 phản công cuối' },
    ],
    botAI: {
      enabled: false,
      deck: ['green_shroom'],
      cardLevel: 3,
      energyRegenMult: 0.55,
      thinkInterval: 1.8,
      pushThreshold: 8,
      clusterSpellMin: 4,
    },
    rewards: { gold: 120, firstClearGems: 10, unlockCardId: 'broco' },
  },
  {
    schemaVersion: 1,
    levelId: 'CH1_02',
    chapter: 1,
    stage: 2,
    name: 'Đàn Ruồi Giấm',
    description: 'Giới thiệu quân bay (Ruồi Giấm) và xạ thủ (Nấm Phun Bào Tử). Gợi ý mang Milky Cartoneey, Boba Bob hoặc Muối Hột.',
    recommendedPlayerLevel: 11,
    matchDuration: 120,
    suddenDeathDuration: 60,
    doubleEnergyAt: 60,
    towers: {
      enemyLevel: 11,
      stepTowerHpMult: 1.0,
      mainTowerHpMult: 1.0,
      mainStartAwake: false,
    },
    waves: [
      { id: 'w1', triggerType: 'Time', triggerValue: 5,  unitId: 'flies',   unitLevel: 11, count: 1, spawnInterval: 1.2, repeatEvery: 20, repeatCount: 3, note: 'Ruồi Giấm bay mở màn' },
      { id: 'w2', triggerType: 'Time', triggerValue: 14, unitId: 'slime',   unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 22, repeatCount: 2, note: 'Nhớt Mốc che đạn' },
      { id: 'w3', triggerType: 'Time', triggerValue: 28, unitId: 'spitter', unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 26, repeatCount: 2, note: 'Nấm Phun Bào Tử bắn hỗ trợ' },
      { id: 'w4', triggerType: 'Time', triggerValue: 62, unitId: 'flies',   unitLevel: 11, count: 2, spawnInterval: 2.2, repeatEvery: 18, repeatCount: 3, note: 'Bầy Ruồi Giấm dày ở phút x2' },
      { id: 'w5', triggerType: 'Time', triggerValue: 74, unitId: 'spitter', unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 18, repeatCount: 2, note: 'Xạ thủ mốc yểm trợ' },
      { id: 'w6', triggerType: 'StepTowerHpBelow', triggerValue: 50, unitId: 'flies', unitLevel: 11, count: 2, spawnInterval: 1.5, repeatEvery: 0, repeatCount: 1, note: 'Trụ < 50%: thả gấp 2 bầy Ruồi Giấm' },
    ],
    botAI: {
      enabled: false,
      deck: ['spores', 'slime', 'spitter', 'flies', 'brute', 'cloud'],
      cardLevel: 11,
      energyRegenMult: 0.7,
      thinkInterval: 1.4,
      pushThreshold: 9,
      clusterSpellMin: 4,
    },
    rewards: { gold: 180, firstClearGems: 15, unlockCardId: 'avocador' },
  },
  {
    schemaVersion: 1,
    levelId: 'CH1_03',
    chapter: 1,
    stage: 3,
    name: 'Gã Mốc Khổng Lồ',
    description: 'Giới thiệu Tanker chỉ đập công trình (Mốc Khổng Lồ) đi kèm Nấm Phun Bào Tử. Dùng Avocador hoặc Sir Tom để khắc chế!',
    recommendedPlayerLevel: 11,
    matchDuration: 120,
    suddenDeathDuration: 60,
    doubleEnergyAt: 60,
    towers: {
      enemyLevel: 11,
      stepTowerHpMult: 1.0,
      mainTowerHpMult: 1.0,
      mainStartAwake: false,
    },
    waves: [
      { id: 'w1', triggerType: 'Time', triggerValue: 6,  unitId: 'brute',   unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 30, repeatCount: 2, note: 'Mốc Khổng Lồ dẫn đầu' },
      { id: 'w2', triggerType: 'Time', triggerValue: 10, unitId: 'spitter', unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 30, repeatCount: 2, note: 'Nấm Phun đi sau Mốc Khổng Lồ' },
      { id: 'w3', triggerType: 'Time', triggerValue: 22, unitId: 'spores',  unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 20, repeatCount: 2, note: 'Bào tử quấy rối giữa đợt' },
      { id: 'w4', triggerType: 'Time', triggerValue: 64, unitId: 'brute',   unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 22, repeatCount: 3, note: 'Đợt Mốc Khổng Lồ x2 năng lượng' },
      { id: 'w5', triggerType: 'Time', triggerValue: 68, unitId: 'flies',   unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 22, repeatCount: 2, note: 'Ruồi Giấm bảo vệ Tanker' },
      { id: 'w6', triggerType: 'Time', triggerValue: 82, unitId: 'cloud',   unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 24, repeatCount: 2, note: 'Mây Bào Tử dọn bầy người chơi' },
      { id: 'w7', triggerType: 'OnStepTowerDestroyed', triggerValue: 0, unitId: 'brute', unitLevel: 12, count: 1, spawnInterval: 1.0, repeatEvery: 0, repeatCount: 1, note: 'Mất trụ: tung Mốc Khổng Lồ Lv12' },
    ],
    botAI: {
      enabled: false,
      deck: ['spores', 'slime', 'spitter', 'flies', 'brute', 'cloud'],
      cardLevel: 11,
      energyRegenMult: 0.75,
      thinkInterval: 1.2,
      pushThreshold: 9,
      clusterSpellMin: 3,
    },
    rewards: { gold: 250, firstClearGems: 20, unlockCardId: 'lemonade' },
  },
  {
    schemaVersion: 1,
    levelId: 'CH2_01',
    chapter: 2,
    stage: 1,
    name: 'Tủ Bánh Mì Quá Hạn',
    description: 'Kết hợp Wave kịch bản + Bot AI phản ứng năng lượng (0.7x). Bot biết tự tung Mây Bào Tử và thả quân khắc chế.',
    recommendedPlayerLevel: 11,
    matchDuration: 120,
    suddenDeathDuration: 60,
    doubleEnergyAt: 60,
    towers: {
      enemyLevel: 11,
      stepTowerHpMult: 1.05,
      mainTowerHpMult: 1.05,
      mainStartAwake: false,
    },
    waves: [
      { id: 'w1', triggerType: 'Time', triggerValue: 12, unitId: 'spores', unitLevel: 11, count: 2, spawnInterval: 1.5, repeatEvery: 32, repeatCount: 2, note: 'Đợt bào tử tăng viện định kỳ' },
      { id: 'w2', triggerType: 'Time', triggerValue: 65, unitId: 'brute',  unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 30, repeatCount: 2, note: 'Mốc Khổng Lồ ở phút x2' },
      { id: 'w3', triggerType: 'StepTowerHpBelow', triggerValue: 50, unitId: 'slime', unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 0, repeatCount: 1, note: 'Nhớt Mốc ra cứu trụ' },
      { id: 'w4', triggerType: 'OnStepTowerDestroyed', triggerValue: 0, unitId: 'flies', unitLevel: 11, count: 2, spawnInterval: 1.5, repeatEvery: 0, repeatCount: 1, note: 'Bầy Ruồi Giấm phản công khi vỡ trụ' },
    ],
    botAI: {
      enabled: true,
      deck: ['spores', 'brute', 'spitter', 'flies', 'slime', 'cloud'],
      cardLevel: 11,
      energyRegenMult: 0.7,
      thinkInterval: 1.0,
      pushThreshold: 8,
      clusterSpellMin: 3,
    },
    rewards: { gold: 320, firstClearGems: 25, unlockCardId: 'vinegar' },
  },
  {
    schemaVersion: 1,
    levelId: 'CH3_BOSS',
    chapter: 3,
    stage: 1,
    name: 'Hầm Ẩm – Vua Mốc Moldrak (BOSS)',
    description: 'Màn Boss Chương 3: Công trình +25% HP, nhiều phase phản công theo máu trụ kết hợp Bot AI sắc bén.',
    recommendedPlayerLevel: 11,
    matchDuration: 120,
    suddenDeathDuration: 60,
    doubleEnergyAt: 60,
    towers: {
      enemyLevel: 12,
      stepTowerHpMult: 1.25,
      mainTowerHpMult: 1.25,
      mainStartAwake: false,
    },
    waves: [
      { id: 'w1', triggerType: 'Time', triggerValue: 5,  unitId: 'brute',   unitLevel: 12, count: 1, spawnInterval: 1.0, repeatEvery: 35, repeatCount: 2, note: 'Cận vệ Mốc Khổng Lồ mở màn' },
      { id: 'w2', triggerType: 'Time', triggerValue: 60, unitId: 'brute',   unitLevel: 12, count: 1, spawnInterval: 1.0, repeatEvery: 28, repeatCount: 2, note: 'Phase x2: Vua Mốc tổng tấn công' },
      { id: 'w3', triggerType: 'Time', triggerValue: 64, unitId: 'spitter', unitLevel: 12, count: 2, spawnInterval: 1.8, repeatEvery: 28, repeatCount: 2, note: 'Đội Nấm Phun yểm trợ Boss' },
      { id: 'w4', triggerType: 'StepTowerHpBelow', triggerValue: 60, unitId: 'flies', unitLevel: 12, count: 2, spawnInterval: 1.5, repeatEvery: 0, repeatCount: 1, note: 'Trụ < 60%: Đàn Ruồi Giấm cứu viện' },
      { id: 'w5', triggerType: 'OnStepTowerDestroyed', triggerValue: 0, unitId: 'brute', unitLevel: 13, count: 1, spawnInterval: 1.0, repeatEvery: 0, repeatCount: 1, note: 'Mất trụ: Mốc Khổng Lồ tinh nhuệ Lv13' },
      { id: 'w6', triggerType: 'MainTowerHpBelow', triggerValue: 50, unitId: 'spores', unitLevel: 12, count: 3, spawnInterval: 0.9, repeatEvery: 0, repeatCount: 1, note: 'Nhà chính < 50%: Cơn bão Bào Tử' },
    ],
    botAI: {
      enabled: true,
      deck: ['spores', 'brute', 'spitter', 'flies', 'slime', 'cloud'],
      cardLevel: 11,
      energyRegenMult: 0.85,
      thinkInterval: 0.65,
      pushThreshold: 7,
      clusterSpellMin: 2,
    },
    rewards: { gold: 600, firstClearGems: 50, unlockCardId: '' },
  },
];

function cloneLevel(lv) {
  return JSON.parse(JSON.stringify(lv));
}

function loadCustomLevels() {
  try {
    const raw = localStorage.getItem(LEVEL_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveCustomLevels(arr) {
  try {
    localStorage.setItem(LEVEL_STORAGE_KEY, JSON.stringify(arr));
  } catch (e) {
    console.warn('Cannot save custom levels:', e);
  }
}

function getAllLevels() {
  const custom = loadCustomLevels();
  const map = new Map();
  for (const lv of PRESET_LEVELS) map.set(lv.levelId, Object.assign(cloneLevel(lv), { _preset: true }));
  for (const lv of custom) map.set(lv.levelId, Object.assign(cloneLevel(lv), { _custom: true }));
  return Array.from(map.values());
}

/**
 * Mở rộng danh sách Wave theo thời gian thành từng lần thả cụ thể (dùng cho biểu đồ độ khó & runtime).
 */
function expandTimedSpawns(level) {
  const events = [];
  const dur = level.matchDuration || 120;
  for (const w of level.waves || []) {
    if (w.triggerType !== 'Time') continue;
    const repEvery = Math.max(0, Number(w.repeatEvery) || 0);
    const repCount = repEvery > 0 ? Math.max(1, Number(w.repeatCount) || 1) : 1;
    const count = Math.max(1, Number(w.count) || 1);
    const interval = Math.max(0.2, Number(w.spawnInterval) || 1.0);
    for (let r = 0; r < repCount; r++) {
      const baseT = (Number(w.triggerValue) || 0) + r * repEvery;
      if (baseT > dur) break;
      for (let c = 0; c < count; c++) {
        const t = baseT + c * interval;
        if (t <= dur) {
          events.push({ time: t, waveId: w.id, unitId: w.unitId, unitLevel: w.unitLevel || 11, repeatIndex: r, subIndex: c });
        }
      }
    }
  }
  return events.sort((a, b) => a.time - b.time);
}
