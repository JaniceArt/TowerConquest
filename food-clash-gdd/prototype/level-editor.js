'use strict';
/* =========================================================
 * FOOD CLASH: MOLD INVASION – PvE VISUAL LEVEL EDITOR
 * Quản lý phó bản PvE: Timeline kéo thả, Biểu đồ áp lực Elixir,
 * Inspector chi tiết, Export/Import JSON (chuẩn Unity) & Playtest 1-click.
 * ========================================================= */
(() => {
  const C = CONFIG;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const UNIT_LANES = [
    { id: 'green_shroom', label: '💚 Nấm Xanh (2💧)',  color: '#2ecc71' },
    { id: 'spores',       label: '🦠 Bào Tử (2💧)',    color: '#86efac' },
    { id: 'slime',        label: '🟣 Nhớt Mốc (3💧)',  color: '#a575e8' },
    { id: 'flies',        label: '🪰 Ruồi Giấm (3💧)', color: '#5ec9f8' },
    { id: 'spitter',      label: '🍄 Nấm Phun (4💧)',  color: '#ff8a5c' },
    { id: 'brute',        label: '🟢 Mốc Lớn (5💧)',   color: '#ffd15c' },
    { id: 'cloud',        label: '☁️ Mây Phép (3💧)',  color: '#ff5d8f' },
  ];

  // ---------- STATE ----------
  let allLevels = getAllLevels();
  let currentId = allLevels[0].levelId;
  let currentLevel = cloneLevel(allLevels[0]);
  let selectedWaveId = currentLevel.waves[0] ? currentLevel.waves[0].id : null;

  // Timeline interaction state
  const tlCanvas = $('#timelineCanvas');
  const tlCtx = tlCanvas.getContext('2d');
  const chCanvas = $('#chartCanvas');
  const chCtx = chCanvas.getContext('2d');
  let tlRect = { w: 600, h: 200, padL: 138, padR: 18, padT: 26, padB: 10 };
  let waveHitboxes = [];
  let draggingWave = null;

  // ---------- HELPERS ----------
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function cleanExportObj(lv) {
    const o = cloneLevel(lv);
    delete o._preset;
    delete o._custom;
    return o;
  }

  function persistCurrentLevel() {
    const custom = loadCustomLevels();
    const cleaned = cleanExportObj(currentLevel);
    const idx = custom.findIndex((x) => x.levelId === cleaned.levelId);
    if (idx >= 0) custom[idx] = cleaned;
    else custom.push(cleaned);
    saveCustomLevels(custom);
    allLevels = getAllLevels();
    renderLevelSelect();
  }

  function nextWaveId() {
    const used = new Set(currentLevel.waves.map((w) => w.id));
    let n = currentLevel.waves.length + 1;
    while (used.has('w' + n)) n++;
    return 'w' + n;
  }

  function getSelectedWave() {
    return currentLevel.waves.find((w) => w.id === selectedWaveId) || null;
  }

  function unitIcon(id) {
    const c = CARDS[id];
    if (!c) return '?';
    if (c.emoji) return c.emoji;
    if (id === 'green_shroom') return '💚';
    return id === 'brute' ? '🟢' : '🟣';
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.round(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // ---------- INIT DROPDOWNS ----------
  function initStaticControls() {
    $('#wTriggerType').innerHTML = Object.entries(TRIGGER_TYPES)
      .map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    $('#wUnitId').innerHTML = UNIT_LANES
      .map((u) => `<option value="${u.id}">${u.label} — ${(CARDS[u.id] && CARDS[u.id].name) || u.id}</option>`).join('');
  }

  function renderLevelSelect() {
    const sel = $('#levelSelect');
    sel.innerHTML = allLevels.map((lv) => {
      const tag = lv._custom ? '★ ' : '';
      return `<option value="${lv.levelId}" ${lv.levelId === currentId ? 'selected' : ''}>${tag}[${lv.levelId}] ${lv.name}</option>`;
    }).join('');
  }

  function loadLevelById(id) {
    const found = allLevels.find((x) => x.levelId === id) || allLevels[0];
    currentId = found.levelId;
    currentLevel = cloneLevel(found);
    selectedWaveId = currentLevel.waves[0] ? currentLevel.waves[0].id : null;
    syncAllUI();
  }

  // ---------- LEFT PANEL BINDING ----------
  function renderLeftPanel() {
    const lv = currentLevel;
    $('#fId').value = lv.levelId;
    $('#fChapter').value = lv.chapter;
    $('#fStage').value = lv.stage;
    $('#fName').value = lv.name;
    $('#fDesc').value = lv.description || '';
    $('#fRecLv').value = lv.recommendedPlayerLevel;
    $('#fDuration').value = lv.matchDuration;
    $('#fDoubleAt').value = lv.doubleEnergyAt;

    $('#fTowerLv').value = lv.towers.enemyLevel;
    $('#fStepMult').value = lv.towers.stepTowerHpMult;
    $('#fMainMult').value = lv.towers.mainTowerHpMult;
    $('#fMainAwake').checked = !!lv.towers.mainStartAwake;

    const stepHp = Math.round(scaleStat(C.SPICE.hp, lv.towers.enemyLevel) * lv.towers.stepTowerHpMult);
    const mainHp = Math.round(scaleStat(C.MAIN.hp, lv.towers.enemyLevel) * lv.towers.mainTowerHpMult);
    const towerDmg = scaleStat(C.SPICE.dmg, lv.towers.enemyLevel);
    $('#towerPreview').innerHTML =
      `🍄 <b>Nấm Bào Tử:</b> ${stepHp.toLocaleString()} HP · ${towerDmg} ST<br>` +
      `🗑️ <b>Ổ Mốc Thùng Rác:</b> ${mainHp.toLocaleString()} HP · ${lv.towers.mainStartAwake ? 'Thức sẵn' : 'Ngủ đầu trận'}`;

    const pDeck = Array.isArray(lv.playerDeck) ? lv.playerDeck : [];
    $('#playerDeckHint').textContent = pDeck.length
      ? `Đang khóa ${pDeck.length} lá cố định cho màn này:`
      : 'Chế độ Tự do (người chơi tự chọn 6 lá từ bộ sưu tập):';
    $('#playerDeckGrid').innerHTML = FOOD_COLLECTION.map((id) => {
      const card = CARDS[id];
      if (!card) return '';
      const on = pDeck.includes(id);
      return `<div class="mini-chip ${on ? 'on' : ''}" data-player-card="${id}" title="${card.name} (${card.ref || ''})">${card.emoji} ${card.name.split(' ')[0]}${on ? ' ✓' : ''}</div>`;
    }).join('');

    $('#fBotEnabled').checked = !!lv.botAI.enabled;
    $('#botFields').style.opacity = lv.botAI.enabled ? '1' : '0.45';
    $('#fBotLv').value = lv.botAI.cardLevel;
    $('#fBotRegen').value = lv.botAI.energyRegenMult;
    $('#fBotThink').value = lv.botAI.thinkInterval;
    $('#fBotPush').value = lv.botAI.pushThreshold;
    $('#fBotCluster').value = lv.botAI.clusterSpellMin;

    $('#botDeckGrid').innerHTML = MOLD_DECK.map((id) => {
      const on = lv.botAI.deck.includes(id);
      return `<div class="mini-chip ${on ? 'on' : ''}" data-bot-card="${id}">${unitIcon(id)} ${CARDS[id].name.split(' ')[0]}</div>`;
    }).join('');

    $('#fGold').value = lv.rewards.gold;
    $('#fGems').value = lv.rewards.firstClearGems;
  }

  function bindLeftPanelEvents() {
    const onField = (id, fn) => {
      $(id).addEventListener('input', () => { fn($(id)); onLevelChanged(); });
    };
    onField('#fId', (el) => {
      const val = el.value.trim().replace(/\s+/g, '_').toUpperCase();
      if (val) { currentLevel.levelId = val; currentId = val; }
    });
    onField('#fChapter', (el) => { currentLevel.chapter = clamp(+el.value || 1, 1, 20); });
    onField('#fStage', (el) => { currentLevel.stage = clamp(+el.value || 1, 1, 50); });
    onField('#fName', (el) => { currentLevel.name = el.value; });
    onField('#fDesc', (el) => { currentLevel.description = el.value; });
    onField('#fRecLv', (el) => { currentLevel.recommendedPlayerLevel = clamp(+el.value || 11, 1, 16); });
    onField('#fDuration', (el) => { currentLevel.matchDuration = clamp(+el.value || 120, 60, 240); });
    onField('#fDoubleAt', (el) => { currentLevel.doubleEnergyAt = clamp(+el.value || 60, 0, currentLevel.matchDuration); });

    onField('#fTowerLv', (el) => { currentLevel.towers.enemyLevel = clamp(+el.value || 11, 1, 16); });
    onField('#fStepMult', (el) => { currentLevel.towers.stepTowerHpMult = clamp(+el.value || 1, 0.3, 5); });
    onField('#fMainMult', (el) => { currentLevel.towers.mainTowerHpMult = clamp(+el.value || 1, 0.3, 5); });
    $('#fMainAwake').addEventListener('change', (e) => { currentLevel.towers.mainStartAwake = e.target.checked; onLevelChanged(); });

    $('#fBotEnabled').addEventListener('change', (e) => { currentLevel.botAI.enabled = e.target.checked; onLevelChanged(); });
    onField('#fBotLv', (el) => { currentLevel.botAI.cardLevel = clamp(+el.value || 11, 1, 16); });
    onField('#fBotRegen', (el) => { currentLevel.botAI.energyRegenMult = clamp(+el.value || 0.7, 0.3, 2.0); });
    onField('#fBotThink', (el) => { currentLevel.botAI.thinkInterval = clamp(+el.value || 1.0, 0.3, 3.0); });
    onField('#fBotPush', (el) => { currentLevel.botAI.pushThreshold = clamp(+el.value || 8, 4, 10); });
    onField('#fBotCluster', (el) => { currentLevel.botAI.clusterSpellMin = clamp(+el.value || 3, 2, 8); });

    $('#playerDeckGrid').addEventListener('click', (e) => {
      const chip = e.target.closest('.mini-chip');
      if (!chip) return;
      const id = chip.dataset.playerCard;
      if (!Array.isArray(currentLevel.playerDeck)) currentLevel.playerDeck = [];
      const idx = currentLevel.playerDeck.indexOf(id);
      if (idx >= 0) currentLevel.playerDeck.splice(idx, 1);
      else if (currentLevel.playerDeck.length < C.DECK_SIZE) currentLevel.playerDeck.push(id);
      onLevelChanged();
    });
    $('#btnClearPlayerDeck').onclick = () => {
      currentLevel.playerDeck = [];
      onLevelChanged();
      toast('Đã bỏ khóa bộ bài người chơi (tự do chọn 6 lá)');
    };

    $('#botDeckGrid').addEventListener('click', (e) => {
      const chip = e.target.closest('.mini-chip');
      if (!chip) return;
      const id = chip.dataset.botCard;
      const idx = currentLevel.botAI.deck.indexOf(id);
      if (idx >= 0 && currentLevel.botAI.deck.length > 1) currentLevel.botAI.deck.splice(idx, 1);
      else if (idx < 0) currentLevel.botAI.deck.push(id);
      onLevelChanged();
    });

    onField('#fGold', (el) => { currentLevel.rewards.gold = Math.max(0, +el.value || 0); });
    onField('#fGems', (el) => { currentLevel.rewards.firstClearGems = Math.max(0, +el.value || 0); });
  }

  // ---------- RIGHT PANEL: WAVE INSPECTOR ----------
  function renderInspector() {
    const w = getSelectedWave();
    $('#noWaveSelected').classList.toggle('hidden', !!w);
    $('#waveForm').classList.toggle('hidden', !w);

    if (w) {
      const trig = TRIGGER_TYPES[w.triggerType] || TRIGGER_TYPES.Time;
      $('#wBadge').textContent = `${w.id} · ${trig.short}`;
      $('#wTriggerType').value = w.triggerType;
      $('#wTriggerValWrap').classList.toggle('hidden', w.triggerType === 'OnStepTowerDestroyed');
      $('#wTriggerValLabel').textContent = w.triggerType === 'Time'
        ? 'Thời điểm thả (giây)'
        : 'Ngưỡng kích hoạt (% HP còn lại)';
      $('#wTriggerVal').min = trig.min;
      $('#wTriggerVal').max = w.triggerType === 'Time' ? currentLevel.matchDuration : trig.max;
      $('#wTriggerVal').value = w.triggerValue;

      $('#wUnitId').value = w.unitId;
      $('#wUnitLv').value = w.unitLevel;
      $('#wCount').value = w.count;
      $('#wInterval').value = w.spawnInterval;

      const isTime = w.triggerType === 'Time';
      $('#wRepeatBox').classList.toggle('hidden', !isTime);
      $('#wRepeatEvery').value = w.repeatEvery || 0;
      $('#wRepeatCount').value = w.repeatCount || 1;
      $('#wNote').value = w.note || '';

      const scaled = getCardAtLevel(CARDS[w.unitId], w.unitLevel);
      const repMult = isTime && w.repeatEvery > 0 ? Math.max(1, w.repeatCount || 1) : 1;
      const totalCasts = (w.count || 1) * repMult;
      const totalElixir = totalCasts * scaled.cost;
      const perCastUnits = scaled.count || 1;
      $('#wUnitStats').innerHTML = scaled.type === 'spell'
        ? `<b>${unitIcon(w.unitId)} ${scaled.name}</b> (${scaled.rarity} · Lv${scaled.level})<br>` +
          `💧 ${scaled.cost}/lần · Bán kính R=${scaled.radius} đv<br>` +
          `⚔️ ST lính: <b>${scaled.dmg}</b> · ST trụ: <b>${scaled.towerDmg}</b><br>` +
          `📦 Tổng wave này: <b>${totalCasts} lần</b> (${totalElixir}💧)`
        : `<b>${unitIcon(w.unitId)} ${scaled.name}</b> (${scaled.rarity} · Lv${scaled.level})<br>` +
          `💧 ${scaled.cost}/thẻ · Ra <b>${perCastUnits} con</b>/lần · Tầm ${scaled.range} đv<br>` +
          `❤️ HP: <b>${scaled.hp}</b>/con · ⚔️ ST: <b>${scaled.dmg}</b>/${scaled.rate}s<br>` +
          `📦 Tổng wave này: <b>${totalCasts * perCastUnits} con</b> (${totalElixir}💧)`;
    }

    // Mini list of all waves
    $('#waveTotalCount').textContent = currentLevel.waves.length;
    $('#waveListMini').innerHTML = currentLevel.waves.map((item) => {
      const t = item.triggerType === 'Time'
        ? fmtTime(item.triggerValue) + (item.repeatEvery > 0 ? ` ↻${item.repeatEvery}s×${item.repeatCount}` : '')
        : item.triggerType === 'OnStepTowerDestroyed' ? '💥 Mất Trụ'
        : `${TRIGGER_TYPES[item.triggerType].short} ${item.triggerValue}%`;
      return `<div class="wave-row ${item.id === selectedWaveId ? 'selected' : ''}" data-wid="${item.id}">
        <span>${unitIcon(item.unitId)} <b>${CARDS[item.unitId].name}</b> ×${item.count} <small style="color:#93a3b5">Lv${item.unitLevel}</small></span>
        <span class="wr-time">${t}</span>
      </div>`;
    }).join('');

    // Conditional triggers bar
    const condWaves = currentLevel.waves.filter((x) => x.triggerType !== 'Time');
    const condEl = $('#condList');
    if (!condWaves.length) {
      condEl.innerHTML = `<span class="cond-empty">Chưa có sự kiện theo mốc máu hoặc phá trụ. Bấm "+ Thêm Trigger Công Trình" để tạo pha phản công / Boss phase.</span>`;
    } else {
      condEl.innerHTML = condWaves.map((cw) => {
        const trigLabel = cw.triggerType === 'OnStepTowerDestroyed'
          ? '💥 Khi mất Trụ bậc thềm'
          : `${TRIGGER_TYPES[cw.triggerType].short.replace('%HP', cw.triggerValue + '% HP')}`;
        return `<div class="cond-pill ${cw.id === selectedWaveId ? 'selected' : ''}" data-wid="${cw.id}">
          <span>${trigLabel}</span> → <b>${unitIcon(cw.unitId)} ${CARDS[cw.unitId].name} ×${cw.count}</b> <small>(Lv${cw.unitLevel})</small>
        </div>`;
      }).join('');
    }

    // Live JSON preview
    $('#jsonPreview').textContent = JSON.stringify(cleanExportObj(currentLevel), null, 2);
  }

  function bindInspectorEvents() {
    const updateW = (fn) => {
      const w = getSelectedWave();
      if (!w) return;
      fn(w);
      onLevelChanged();
    };
    $('#wTriggerType').addEventListener('change', (e) => updateW((w) => {
      w.triggerType = e.target.value;
      w.triggerValue = TRIGGER_TYPES[w.triggerType].defaultVal;
      if (w.triggerType !== 'Time') { w.repeatEvery = 0; w.repeatCount = 1; }
    }));
    $('#wTriggerVal').addEventListener('input', (e) => updateW((w) => {
      const trig = TRIGGER_TYPES[w.triggerType];
      const max = w.triggerType === 'Time' ? currentLevel.matchDuration : trig.max;
      w.triggerValue = clamp(+e.target.value || 0, trig.min, max);
    }));
    $('#wUnitId').addEventListener('change', (e) => updateW((w) => {
      w.unitId = e.target.value;
      const minLv = (RARITY_INFO[CARDS[w.unitId].rarity] || RARITY_INFO.Common).minLv;
      if (w.unitLevel < minLv) w.unitLevel = minLv;
    }));
    $('#wUnitLv').addEventListener('input', (e) => updateW((w) => {
      const minLv = (RARITY_INFO[CARDS[w.unitId].rarity] || RARITY_INFO.Common).minLv;
      w.unitLevel = clamp(+e.target.value || minLv, minLv, 16);
    }));
    $('#wCount').addEventListener('input', (e) => updateW((w) => { w.count = clamp(+e.target.value || 1, 1, 10); }));
    $('#wInterval').addEventListener('input', (e) => updateW((w) => { w.spawnInterval = clamp(+e.target.value || 1, 0.2, 15); }));
    $('#wRepeatEvery').addEventListener('input', (e) => updateW((w) => { w.repeatEvery = clamp(+e.target.value || 0, 0, 120); }));
    $('#wRepeatCount').addEventListener('input', (e) => updateW((w) => { w.repeatCount = clamp(+e.target.value || 1, 1, 20); }));
    $('#wNote').addEventListener('input', (e) => updateW((w) => { w.note = e.target.value; }));

    $('#waveListMini').addEventListener('click', (e) => {
      const row = e.target.closest('.wave-row');
      if (!row) return;
      selectedWaveId = row.dataset.wid;
      renderAllVisuals();
    });
    $('#condList').addEventListener('click', (e) => {
      const pill = e.target.closest('.cond-pill');
      if (!pill) return;
      selectedWaveId = pill.dataset.wid;
      renderAllVisuals();
    });

    $('#btnDupWave').onclick = () => {
      const w = getSelectedWave();
      if (!w) return;
      const copy = cloneLevel(w);
      copy.id = nextWaveId();
      if (copy.triggerType === 'Time') copy.triggerValue = Math.min(currentLevel.matchDuration, copy.triggerValue + 6);
      currentLevel.waves.push(copy);
      selectedWaveId = copy.id;
      onLevelChanged();
      toast('Đã nhân bản Wave ' + copy.id);
    };
    $('#btnDelWave').onclick = () => {
      const idx = currentLevel.waves.findIndex((x) => x.id === selectedWaveId);
      if (idx < 0) return;
      currentLevel.waves.splice(idx, 1);
      selectedWaveId = currentLevel.waves[0] ? currentLevel.waves[0].id : null;
      onLevelChanged();
      toast('Đã xóa Wave');
    };
  }

  // ---------- VISUAL TIMELINE CANVAS ----------
  function resizeCanvases() {
    const dpr = window.devicePixelRatio || 1;
    for (const [cv, ctx] of [[tlCanvas, tlCtx], [chCanvas, chCtx]]) {
      const r = cv.parentElement.getBoundingClientRect();
      cv.width = Math.max(200, r.width) * dpr;
      cv.height = Math.max(110, r.height) * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const r = tlCanvas.parentElement.getBoundingClientRect();
    tlRect.w = Math.max(200, r.width);
    tlRect.h = Math.max(110, r.height);
  }

  function timeToX(sec) {
    const dur = currentLevel.matchDuration || 120;
    const innerW = tlRect.w - tlRect.padL - tlRect.padR;
    return tlRect.padL + (clamp(sec, 0, dur) / dur) * innerW;
  }

  function xToTime(px) {
    const dur = currentLevel.matchDuration || 120;
    const innerW = tlRect.w - tlRect.padL - tlRect.padR;
    return Math.round(clamp(((px - tlRect.padL) / innerW) * dur, 0, dur));
  }

  function renderTimeline() {
    const ctx = tlCtx;
    const { w, h, padL, padR, padT, padB } = tlRect;
    const dur = currentLevel.matchDuration || 120;
    const doubleStart = Math.max(0, dur - (currentLevel.doubleEnergyAt || 60));
    const laneH = (h - padT - padB) / UNIT_LANES.length;
    ctx.clearRect(0, 0, w, h);

    // Background x2 zone
    if (doubleStart < dur) {
      const x2 = timeToX(doubleStart);
      ctx.fillStyle = 'rgba(41, 217, 194, 0.06)';
      ctx.fillRect(x2, padT, w - padR - x2, h - padT - padB);
    }

    // Horizontal lanes
    UNIT_LANES.forEach((lane, i) => {
      const y = padT + i * laneH;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.008)';
      ctx.fillRect(0, y, w, laneH);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();

      // Lane label
      ctx.fillStyle = '#dce6f0';
      ctx.font = '600 11.5px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.label, 8, y + laneH / 2);
    });

    // Vertical divider after labels
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.moveTo(padL, 0); ctx.lineTo(padL, h); ctx.stroke();

    // Time grid every 10s
    for (let s = 0; s <= dur; s += 10) {
      const x = timeToX(s);
      ctx.strokeStyle = s % 30 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, h - padB); ctx.stroke();
      ctx.fillStyle = s === doubleStart ? '#29d9c2' : '#8e9eb0';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtTime(s), x, padT / 2);
    }

    // Double Energy marker line
    if (doubleStart < dur && doubleStart > 0) {
      const x2 = timeToX(doubleStart);
      ctx.save();
      ctx.strokeStyle = '#29d9c2';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x2, padT); ctx.lineTo(x2, h - padB); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#29d9c2';
      ctx.font = '700 10px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('⚡ x2', x2 + 4, padT + 10);
    }

    // Draw Timed Waves & Repeat Ghosts
    waveHitboxes = [];
    for (const wave of currentLevel.waves) {
      if (wave.triggerType !== 'Time') continue;
      const laneIdx = UNIT_LANES.findIndex((u) => u.id === wave.unitId);
      if (laneIdx < 0) continue;
      const lane = UNIT_LANES[laneIdx];
      const cy = padT + laneIdx * laneH + laneH / 2;
      const x0 = timeToX(wave.triggerValue);
      const isSel = wave.id === selectedWaveId;

      // Repeat ghost markers
      if (wave.repeatEvery > 0 && (wave.repeatCount || 1) > 1) {
        ctx.save();
        ctx.strokeStyle = lane.color;
        ctx.globalAlpha = 0.45;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x0, cy);
        let lastX = x0;
        for (let r = 1; r < wave.repeatCount; r++) {
          const rt = wave.triggerValue + r * wave.repeatEvery;
          if (rt > dur) break;
          lastX = timeToX(rt);
        }
        ctx.lineTo(lastX, cy);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let r = 1; r < wave.repeatCount; r++) {
          const rt = wave.triggerValue + r * wave.repeatEvery;
          if (rt > dur) break;
          const rx = timeToX(rt);
          ctx.fillStyle = lane.color;
          ctx.beginPath(); ctx.arc(rx, cy, 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // Main wave block
      const pw = Math.max(38, Math.min(68, (wave.count || 1) * 14 + 28));
      const ph = Math.min(26, laneH - 6);
      const bx = x0 - pw / 2;
      const by = cy - ph / 2;

      ctx.save();
      ctx.fillStyle = isSel ? lane.color : 'rgba(28, 36, 48, 0.92)';
      ctx.strokeStyle = isSel ? '#ffffff' : lane.color;
      ctx.lineWidth = isSel ? 2.2 : 1.5;
      roundRect(ctx, bx, by, pw, ph, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSel ? '#0b1116' : '#ffffff';
      ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txt = `${unitIcon(wave.unitId)}×${wave.count}`;
      ctx.fillText(txt, x0, cy);
      ctx.restore();

      waveHitboxes.push({ wave, x: bx, y: by, w: pw, h: ph });
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Timeline mouse / pointer events (Click to add / Drag to reschedule)
  tlCanvas.addEventListener('pointerdown', (e) => {
    const r = tlCanvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;

    // 1) Check hit existing wave
    for (let i = waveHitboxes.length - 1; i >= 0; i--) {
      const hb = waveHitboxes[i];
      if (px >= hb.x && px <= hb.x + hb.w && py >= hb.y && py <= hb.y + hb.h) {
        selectedWaveId = hb.wave.id;
        draggingWave = { wave: hb.wave, moved: false };
        tlCanvas.setPointerCapture(e.pointerId);
        renderAllVisuals();
        return;
      }
    }

    // 2) Click empty area on a lane -> Quick Add Wave
    if (px >= tlRect.padL && px <= tlRect.w - tlRect.padR && py >= tlRect.padT && py <= tlRect.h - tlRect.padB) {
      const laneH = (tlRect.h - tlRect.padT - tlRect.padB) / UNIT_LANES.length;
      const laneIdx = clamp(Math.floor((py - tlRect.padT) / laneH), 0, UNIT_LANES.length - 1);
      const unitId = UNIT_LANES[laneIdx].id;
      const sec = xToTime(px);
      const minLv = (RARITY_INFO[CARDS[unitId].rarity] || RARITY_INFO.Common).minLv;
      const lv = Math.max(minLv, currentLevel.towers.enemyLevel || 11);
      const newW = {
        id: nextWaveId(),
        triggerType: 'Time',
        triggerValue: sec,
        unitId,
        unitLevel: lv,
        count: 1,
        spawnInterval: 1.2,
        repeatEvery: 0,
        repeatCount: 1,
        note: '',
      };
      currentLevel.waves.push(newW);
      selectedWaveId = newW.id;
      draggingWave = { wave: newW, moved: false };
      tlCanvas.setPointerCapture(e.pointerId);
      onLevelChanged();
      toast(`Đã thêm ${CARDS[unitId].name} tại ${fmtTime(sec)}`);
    }
  });

  tlCanvas.addEventListener('pointermove', (e) => {
    const r = tlCanvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    if (draggingWave) {
      const newSec = xToTime(px);
      if (newSec !== draggingWave.wave.triggerValue) {
        draggingWave.wave.triggerValue = newSec;
        draggingWave.moved = true;
        renderInspector();
        renderTimeline();
        renderAnalytics();
      }
      tlCanvas.style.cursor = 'grabbing';
      return;
    }
    const over = waveHitboxes.some((hb) => px >= hb.x && px <= hb.x + hb.w && py >= hb.y && py <= hb.y + hb.h);
    tlCanvas.style.cursor = over ? 'grab' : (px >= tlRect.padL ? 'crosshair' : 'default');
  });

  tlCanvas.addEventListener('pointerup', () => {
    if (draggingWave) {
      if (draggingWave.moved) persistCurrentLevel();
      draggingWave = null;
    }
  });

  // ---------- DIFFICULTY & ELIXIR CURVE ANALYTICS ----------
  function renderAnalytics() {
    const lv = currentLevel;
    const dur = lv.matchDuration || 120;
    const doubleStart = Math.max(0, dur - (lv.doubleEnergyAt || 60));
    const bucketSize = 10;
    const numBuckets = Math.ceil(dur / bucketSize);

    const waveElixir = new Array(numBuckets).fill(0);
    const botElixir = new Array(numBuckets).fill(0);
    const playerBudget = new Array(numBuckets).fill(0);

    // Player Elixir budget per 10s bucket
    for (let b = 0; b < numBuckets; b++) {
      const t0 = b * bucketSize;
      const t1 = Math.min(dur, t0 + bucketSize);
      let el = b === 0 ? C.ENERGY_START : 0;
      for (let s = t0; s < t1; s++) {
        const mult = s >= doubleStart ? 2 : 1;
        el += mult / C.ENERGY_REGEN_SEC;
      }
      playerBudget[b] = el;
      if (lv.botAI.enabled) {
        let bel = b === 0 ? C.ENERGY_START * 0.5 : 0;
        for (let s = t0; s < t1; s++) {
          const mult = s >= doubleStart ? 2 : 1;
          bel += (mult * (lv.botAI.energyRegenMult || 0.7)) / C.ENERGY_REGEN_SEC;
        }
        botElixir[b] = bel * 0.85; // ước lượng hiệu suất tiêu năng lượng thực tế của Bot AI
      }
    }

    // Enemy Timed Waves Elixir + Composition stats
    const expanded = expandTimedSpawns(lv);
    let totalHp = 0, totalWaveElixir = 0, totalUnits = 0;
    let flyingElixir = 0, tankElixir = 0, spellElixir = 0;
    for (const ev of expanded) {
      const scaled = getCardAtLevel(CARDS[ev.unitId], ev.unitLevel);
      const b = clamp(Math.floor(ev.time / bucketSize), 0, numBuckets - 1);
      waveElixir[b] += scaled.cost;
      totalWaveElixir += scaled.cost;
      totalHp += scaled.hp * (scaled.count || 1);
      totalUnits += scaled.type === 'spell' ? 0 : (scaled.count || 1);
      if (scaled.flying) flyingElixir += scaled.cost;
      if (scaled.buildingsOnly) tankElixir += scaled.cost;
      if (scaled.type === 'spell') spellElixir += scaled.cost;
    }

    // Conditional triggers summary
    const condWaves = lv.waves.filter((w) => w.triggerType !== 'Time');
    let condElixir = 0;
    for (const cw of condWaves) {
      const scaled = getCardAtLevel(CARDS[cw.unitId], cw.unitLevel);
      condElixir += scaled.cost * (cw.count || 1);
      totalHp += scaled.hp * (scaled.count || 1) * (cw.count || 1);
    }

    const sumPlayer = playerBudget.reduce((a, b) => a + b, 0);
    const sumEnemy = waveElixir.reduce((a, b) => a + b, 0) + botElixir.reduce((a, b) => a + b, 0) + condElixir;
    const ratio = sumPlayer > 0 ? sumEnemy / sumPlayer : 0;

    // Difficulty badge
    const badge = $('#difficultyBadge');
    if (ratio < 0.78) {
      badge.className = 'diff-badge easy';
      badge.textContent = `Độ khó: Dễ (${ratio.toFixed(2)}x 💧)`;
    } else if (ratio <= 1.08) {
      badge.className = 'diff-badge med';
      badge.textContent = `Độ khó: Cân bằng (${ratio.toFixed(2)}x 💧)`;
    } else {
      badge.className = 'diff-badge hard';
      badge.textContent = `Độ khó: Khó / Boss (${ratio.toFixed(2)}x 💧)`;
    }

    // KPI bar
    $('#kpiBar').innerHTML = `
      <div class="kpi"><span>Tổng 💧 Địch / Người chơi</span><b>${Math.round(sumEnemy)} / ${Math.round(sumPlayer)}</b></div>
      <div class="kpi"><span>Tổng HP Wave Địch</span><b>${totalHp.toLocaleString()}</b></div>
      <div class="kpi"><span>Số Wave (Giây / Trụ)</span><b>${lv.waves.length - condWaves.length} / ${condWaves.length}</b></div>
      <div class="kpi"><span>Tổng lính theo giây</span><b>${totalUnits} con</b></div>
    `;

    // Insights & Warnings
    const insights = [];
    const spikes = [];
    let deadRun = 0, maxDead = 0;
    for (let b = 0; b < numBuckets; b++) {
      const enemyB = waveElixir[b] + botElixir[b];
      if (enemyB > playerBudget[b] * 1.55) spikes.push(fmtTime(b * bucketSize));
      if (enemyB < 0.5) { deadRun++; maxDead = Math.max(maxDead, deadRun); } else deadRun = 0;
    }
    if (spikes.length) insights.push(`<span class="insight warn">⚠️ Đột biến áp lực (>1.55x) tại: ${spikes.join(', ')}</span>`);
    if (maxDead >= 2) insights.push(`<span class="insight warn">⚠️ Có khoảng trống ${maxDead * 10}s không có lính địch (Dead time)</span>`);
    if (totalWaveElixir > 0) {
      if (flyingElixir / totalWaveElixir >= 0.25) insights.push(`<span class="insight">🎯 Nhiều Quân Bay (${Math.round(flyingElixir / totalWaveElixir * 100)}%) → Khắc chế: Milky, Boba Bob, Muối Hột</span>`);
      if (tankElixir / totalWaveElixir >= 0.25) insights.push(`<span class="insight">🎯 Nhiều Tanker đập trụ (${Math.round(tankElixir / totalWaveElixir * 100)}%) → Khắc chế: Avocador, Sir Tom</span>`);
      if (spellElixir > 0) insights.push(`<span class="insight">☁️ Màn có Phép Nấm Mốc — hạn chế dồn bầy Chips gần nhau</span>`);
    }
    if (!insights.length) insights.push(`<span class="insight">✅ Nhịp độ phân bổ đều, không phát hiện đột biến bất thường.</span>`);
    $('#insightsBar').innerHTML = insights.join('');

    // Draw Bar + Line Chart
    const r = chCanvas.parentElement.getBoundingClientRect();
    const W = Math.max(200, r.width), H = Math.max(110, r.height);
    const padL = 36, padR = 14, padT = 18, padB = 22;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    chCtx.clearRect(0, 0, W, H);

    const maxVal = Math.max(12, ...playerBudget, ...waveElixir.map((v, i) => v + botElixir[i])) * 1.15;
    const yOf = (val) => padT + plotH - (val / maxVal) * plotH;
    const bw = plotW / numBuckets;

    // Horizontal guide lines
    for (let k = 0; k <= 3; k++) {
      const val = (maxVal / 3) * k;
      const y = yOf(val);
      chCtx.strokeStyle = 'rgba(255,255,255,0.07)';
      chCtx.beginPath(); chCtx.moveTo(padL, y); chCtx.lineTo(W - padR, y); chCtx.stroke();
      chCtx.fillStyle = '#8e9eb0';
      chCtx.font = '10px "JetBrains Mono", monospace';
      chCtx.textAlign = 'right';
      chCtx.textBaseline = 'middle';
      chCtx.fillText(Math.round(val) + '💧', padL - 5, y);
    }

    // Bars (Wave Elixir + Bot AI Elixir)
    for (let b = 0; b < numBuckets; b++) {
      const x = padL + b * bw + 4;
      const barW = Math.max(8, bw - 8);
      const totalB = waveElixir[b] + botElixir[b];
      const isSpike = totalB > playerBudget[b] * 1.55;

      // Wave bar
      const hWave = (waveElixir[b] / maxVal) * plotH;
      chCtx.fillStyle = isSpike ? '#ff5d6c' : '#ffc857';
      chCtx.fillRect(x, padT + plotH - hWave, barW, hWave);

      // Stacked Bot AI bar
      if (botElixir[b] > 0) {
        const hBot = (botElixir[b] / maxVal) * plotH;
        chCtx.fillStyle = 'rgba(155, 89, 255, 0.72)';
        chCtx.fillRect(x, padT + plotH - hWave - hBot, barW, hBot);
      }

      // X-axis label
      chCtx.fillStyle = '#93a3b5';
      chCtx.font = '10px "JetBrains Mono", monospace';
      chCtx.textAlign = 'center';
      chCtx.textBaseline = 'top';
      chCtx.fillText(fmtTime(b * bucketSize), x + barW / 2, padT + plotH + 5);
    }

    // Player Elixir Budget Line
    chCtx.save();
    chCtx.strokeStyle = '#ffffff';
    chCtx.lineWidth = 2;
    chCtx.beginPath();
    for (let b = 0; b < numBuckets; b++) {
      const cx = padL + b * bw + bw / 2;
      const cy = yOf(playerBudget[b]);
      if (b === 0) chCtx.moveTo(cx, cy);
      else chCtx.lineTo(cx, cy);
    }
    chCtx.stroke();
    for (let b = 0; b < numBuckets; b++) {
      const cx = padL + b * bw + bw / 2;
      const cy = yOf(playerBudget[b]);
      chCtx.fillStyle = '#29d9c2';
      chCtx.beginPath(); chCtx.arc(cx, cy, 3.2, 0, Math.PI * 2); chCtx.fill();
    }
    chCtx.restore();

    // Legend
    chCtx.font = '600 10.5px "Be Vietnam Pro", sans-serif';
    chCtx.textAlign = 'right';
    chCtx.textBaseline = 'top';
    chCtx.fillStyle = '#ffc857'; chCtx.fillText('■ Wave Địch', W - 180, 3);
    chCtx.fillStyle = '#b482ff'; chCtx.fillText('■ Bot AI', W - 115, 3);
    chCtx.fillStyle = '#ffffff'; chCtx.fillText('— Ngân sách 💧 Bạn', W - 10, 3);
  }

  // ---------- SYNC & ACTIONS ----------
  function renderAllVisuals() {
    renderInspector();
    renderTimeline();
    renderAnalytics();
  }

  function syncAllUI() {
    renderLevelSelect();
    renderLeftPanel();
    renderAllVisuals();
  }

  function onLevelChanged() {
    persistCurrentLevel();
    renderLeftPanel();
    renderAllVisuals();
  }

  function downloadJson(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function bindToolbarEvents() {
    $('#levelSelect').addEventListener('change', (e) => loadLevelById(e.target.value));

    $('#btnNew').onclick = () => {
      const id = 'CUSTOM_' + (allLevels.length + 1);
      const fresh = {
        schemaVersion: 1,
        levelId: id,
        chapter: 1,
        stage: allLevels.length + 1,
        name: 'Phó bản mới ' + (allLevels.length + 1),
        description: 'Mô tả chiến thuật của phó bản mới...',
        recommendedPlayerLevel: 11,
        matchDuration: 120,
        suddenDeathDuration: 60,
        doubleEnergyAt: 60,
        towers: { enemyLevel: 11, stepTowerHpMult: 1.0, mainTowerHpMult: 1.0, mainStartAwake: false },
        waves: [
          { id: 'w1', triggerType: 'Time', triggerValue: 5, unitId: 'spores', unitLevel: 11, count: 1, spawnInterval: 1.0, repeatEvery: 20, repeatCount: 3, note: 'Đợt mở màn' },
        ],
        botAI: { enabled: false, deck: MOLD_DECK.slice(), cardLevel: 11, energyRegenMult: 0.7, thinkInterval: 1.2, pushThreshold: 9, clusterSpellMin: 4 },
        rewards: { gold: 150, firstClearGems: 10, unlockCardId: '' },
      };
      currentId = id;
      currentLevel = fresh;
      selectedWaveId = 'w1';
      onLevelChanged();
      toast('Đã tạo phó bản mới: ' + id);
    };

    $('#btnDup').onclick = () => {
      const copy = cleanExportObj(currentLevel);
      copy.levelId = copy.levelId + '_COPY';
      copy.name = copy.name + ' (Bản sao)';
      currentId = copy.levelId;
      currentLevel = copy;
      selectedWaveId = copy.waves[0] ? copy.waves[0].id : null;
      onLevelChanged();
      toast('Đã nhân bản sang ' + copy.levelId);
    };

    $('#btnDel').onclick = () => {
      const custom = loadCustomLevels();
      const idx = custom.findIndex((x) => x.levelId === currentId);
      if (idx < 0) {
        toast('Đây là màn Preset gốc (chưa chỉnh sửa).');
        return;
      }
      custom.splice(idx, 1);
      saveCustomLevels(custom);
      allLevels = getAllLevels();
      loadLevelById(allLevels[0].levelId);
      toast('Đã xóa bản tùy chỉnh / khôi phục preset');
    };

    $('#btnAddTimeWave').onclick = () => {
      const w = {
        id: nextWaveId(), triggerType: 'Time', triggerValue: 15, unitId: 'slime',
        unitLevel: currentLevel.towers.enemyLevel || 11, count: 1, spawnInterval: 1.2,
        repeatEvery: 0, repeatCount: 1, note: '',
      };
      currentLevel.waves.push(w);
      selectedWaveId = w.id;
      onLevelChanged();
    };

    $('#btnAddCondWave').onclick = () => {
      const w = {
        id: nextWaveId(), triggerType: 'StepTowerHpBelow', triggerValue: 50, unitId: 'flies',
        unitLevel: currentLevel.towers.enemyLevel || 11, count: 2, spawnInterval: 1.5,
        repeatEvery: 0, repeatCount: 1, note: 'Đợt phản công khi trụ dưới 50% HP',
      };
      currentLevel.waves.push(w);
      selectedWaveId = w.id;
      onLevelChanged();
    };

    $('#btnSortWaves').onclick = () => {
      currentLevel.waves.sort((a, b) => {
        if (a.triggerType === 'Time' && b.triggerType !== 'Time') return -1;
        if (a.triggerType !== 'Time' && b.triggerType === 'Time') return 1;
        return (a.triggerValue || 0) - (b.triggerValue || 0);
      });
      onLevelChanged();
      toast('Đã sắp xếp lại danh sách Wave');
    };

    $('#btnExport').onclick = () => {
      const clean = cleanExportObj(currentLevel);
      downloadJson(`${clean.levelId}.json`, clean);
      toast(`Đã xuất ${clean.levelId}.json (chuẩn Unity)`);
    };

    $('#btnExportAll').onclick = () => {
      const pack = { schemaVersion: 1, levels: allLevels.map(cleanExportObj) };
      downloadJson('pve_levels_pack.json', pack);
      toast(`Đã xuất gói ${pack.levels.length} màn chơi`);
    };

    $('#btnImport').onclick = () => $('#fileImport').click();
    $('#fileImport').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const imported = Array.isArray(data.levels) ? data.levels : [data];
          const custom = loadCustomLevels();
          for (const lv of imported) {
            if (!lv.levelId || !Array.isArray(lv.waves)) throw new Error('Sai định dạng LevelData');
            const idx = custom.findIndex((x) => x.levelId === lv.levelId);
            if (idx >= 0) custom[idx] = lv; else custom.push(lv);
          }
          saveCustomLevels(custom);
          allLevels = getAllLevels();
          loadLevelById(imported[0].levelId);
          toast(`Đã nhập thành công ${imported.length} phó bản!`);
        } catch (err) {
          toast('Lỗi đọc JSON: ' + err.message);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    $('#btnCopyJson').onclick = () => {
      navigator.clipboard?.writeText($('#jsonPreview').textContent);
      toast('Đã copy JSON vào clipboard!');
    };

    $('#btnPlaytest').onclick = () => {
      const clean = cleanExportObj(currentLevel);
      persistCurrentLevel();
      localStorage.setItem(PLAYTEST_STORAGE_KEY, JSON.stringify(clean));
      window.location.href = 'index.html?playtest=1';
    };

    // Right panel tabs
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
        const t = btn.dataset.tab;
        $('#tabInspector').classList.toggle('hidden', t !== 'inspector');
        $('#tabJson').classList.toggle('hidden', t !== 'json');
      });
    });
  }

  // ---------- START ----------
  initStaticControls();
  bindLeftPanelEvents();
  bindInspectorEvents();
  bindToolbarEvents();
  window.addEventListener('resize', () => { resizeCanvases(); renderTimeline(); renderAnalytics(); });
  resizeCanvases();

  // Nếu từ màn playtest quay lại editor -> mở đúng màn đang test
  const params = new URLSearchParams(window.location.search);
  const openId = params.get('level');
  loadLevelById(openId || allLevels[0].levelId);
})();
