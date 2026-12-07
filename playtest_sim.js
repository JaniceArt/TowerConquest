'use strict';

(() => {
  const C = CONFIG;

  const dirOf = (t) => (t === 0 ? 1 : -1);
  const mainXOf = (t) => (t === 0 ? C.MAIN_X.at(0) : C.MAIN_X.at(1));
  const spawnXOf = (t) => mainXOf(t) + dirOf(t) * C.SPAWN_OFFSET;

  const neutralStart = () =>
    mainXOf(0) + C.SPICE_OFFSET + C.SPICE.range;

  const neutralEnd = () =>
    mainXOf(1) - C.SPICE_OFFSET - C.SPICE.range;

  const cellOf = (x) => Math.floor(x / C.CELL);
  const cellCenter = (i) => i * C.CELL + C.CELL / 2;

  const canCastSpell = (cell) => {
    const x0 = cell * C.CELL;
    const x1 = x0 + C.CELL;

    return (
      x0 >= mainXOf(0) - C.REAR_OFFSET &&
      x1 <= mainXOf(1) + C.REAR_OFFSET
    );
  };

  const canHit = (card, target) =>
    !target.card.flying || !!card.hitsAir;

  // Cấu hình 3 cấp độ trình độ người chơi
  const SKILL_PROFILES = {
    newbie: {
      label: 'TanThu',
      thinkMin: 1.6,
      thinkMax: 2.6,
      smartCounter: 0.25,
      pushThreshold: 5.5,
      spellMinGroup: 4,
    },

    average: {
      label: 'PhoThong',
      thinkMin: 0.7,
      thinkMax: 1.3,
      smartCounter: 0.70,
      pushThreshold: 7.5,
      spellMinGroup: 3,
    },

    pro: {
      label: 'CaoThu',
      thinkMin: 0.25,
      thinkMax: 0.55,
      smartCounter: 1.00,
      pushThreshold: 8.5,
      spellMinGroup: 2,
    },
  };

  function runSingleMatch(
    level,
    playerDeckList,
    skillTier = 'average',
    overrideCardLv = null
  ) {
    const dt = 0.05;

    const profile =
      SKILL_PROFILES[skillTier] || SKILL_PROFILES.average;

    const matchDur = level.matchDuration || C.MATCH_SEC;
    const suddenDur = level.suddenDeathDuration || C.SUDDEN_SEC;

    const doubleAt =
      level.doubleEnergyAt != null
        ? level.doubleEnergyAt
        : C.DOUBLE_LAST_SEC;

    let time = matchDur;
    let elapsed = 0;
    let sudden = false;
    let over = false;
    let winner = -1;

    const pLv =
      overrideCardLv || level.recommendedPlayerLevel || 11;

    const eLv =
      (level.towers && level.towers.enemyLevel) || 11;

    const botCfg = level.botAI || {
      enabled: false,
      deck: MOLD_DECK,
      cardLevel: eLv,
      energyRegenMult: 1,
      thinkInterval: 1.0,
      pushThreshold: 8,
      clusterSpellMin: 3,
    };

    let pEnergy = C.ENERGY_START;
    let bEnergy = C.ENERGY_START;

    let playerThinkTimer =
      profile.thinkMin +
      Math.random() * (profile.thinkMax - profile.thinkMin);

    let botTimer = 1.8;

    const cleanPDeck = playerDeckList
      .filter((id) => !!CARDS[id])
      .slice(0, C.DECK_SIZE);

    const shuffledP = cleanPDeck
      .slice()
      .sort(() => Math.random() - 0.5);

    const pHand = shuffledP.slice(0, C.HAND_SIZE);
    const pQueue = shuffledP.slice(C.HAND_SIZE);

    const cleanBDeck = (
      botCfg.deck && botCfg.deck.length
        ? botCfg.deck
        : MOLD_DECK
    )
      .filter((id) => !!CARDS[id])
      .slice(0, C.DECK_SIZE);

    const shuffledB = cleanBDeck
      .slice()
      .sort(() => Math.random() - 0.5);

    const bHand = shuffledB.slice(0, C.HAND_SIZE);
    const bQueue = shuffledB.slice(C.HAND_SIZE);

    const holdTimers = {};

    pHand.forEach((id) => {
      holdTimers[id] = 0;
    });

    let lastPlayTime = -10;
    let totalCardsPlayed = 0;

    const cardStats = {};

    cleanPDeck.forEach((id) => {
      const sc = getCardAtLevel(CARDS[id], pLv);

      cardStats[id] = {
        cardId: id,
        cost: sc.cost,
        timesDrawn: pHand.includes(id) ? 1 : 0,
        timesPlayed: 0,
        spamCycleCount: 0,
        totalHoldTime: 0,
        totalDmgDealt: 0,
        totalDmgTaken: 0,
      };
    });

    const makeTower = (
      team,
      kind,
      x,
      lv,
      hpMult = 1,
      forceAwake = false
    ) => {
      const b = kind === 'main' ? C.MAIN : C.SPICE;
      const hp = Math.round(scaleStat(b.hp, lv) * hpMult);

      return {
        team,
        kind,
        x,
        size: b.size,
        range: b.range,
        hp,
        maxHp: hp,
        dmg: scaleStat(b.dmg, lv),
        rate: b.rate,
        cd: 0,
        awake: kind === 'spice' || forceAwake,
        alive: true,
      };
    };

    const towers = new Array(
      makeTower(0, 'main', mainXOf(0), pLv, 1, false),

      makeTower(
        0,
        'spice',
        mainXOf(0) + C.SPICE_OFFSET,
        pLv,
        1,
        true
      ),

      makeTower(
        1,
        'main',
        mainXOf(1),
        eLv,
        level.towers?.mainTowerHpMult || 1,
        !!level.towers?.mainStartAwake
      ),

      makeTower(
        1,
        'spice',
        mainXOf(1) - C.SPICE_OFFSET,
        eLv,
        level.towers?.stepTowerHpMult || 1,
        true
      )
    );

    const getTower = (team, kind) =>
      towers.find((t) => t.team === team && t.kind === kind);

    const units = new Array();
    const projectiles = new Array();
    const spells = new Array();
    const pendingSpawns = new Array();

    let pCrowns = 0;
    let bCrowns = 0;

    const timedQueue =
      typeof expandTimedSpawns === 'function'
        ? expandTimedSpawns(level)
        : new Array();

    let timedIdx = 0;

    const condWaves = (level.waves || new Array())
      .filter((w) => w.triggerType !== 'Time')
      .map((w) => Object.assign({}, w, { fired: false }));

    const result = {
      levelId: level.levelId,
      skillTier: profile.label,
      isWin: false,

      avgDeckCost:
        cleanPDeck.reduce(
          (s, id) => s + getCardAtLevel(CARDS[id], pLv).cost,
          0
        ) / cleanPDeck.length,

      duration: 0,
      remainingBaseHp: 0,
      firstCardTime: -1,
      subTowerLostTime: -1,
      lostSubTowerEarly: false,
      energyLeakTime: 0,
      energyAtLoss: 0,
      avgCycleTime: 0,
      avgCombatX: 3500,
      hpLostByBlock: {},
      baseDmgByEnemy: {},
      cardStats,
    };

    let combatXSum = 0;
    let combatSamples = 0;

    function cycleHand(hand, queue, idx) {
      if (!queue.length) return null;

      const used = hand.at(idx);
      const next = queue.shift();

      hand.splice(idx, 1, next);
      queue.push(used);

      return next;
    }

    function dealDamage(
      target,
      rawDmg,
      srcTeam,
      srcCardId,
      srcName
    ) {
      if (over || rawDmg <= 0) return;

      if (target.kind) {
        if (!target.alive) return;

        const actual = Math.min(target.hp, rawDmg);
        target.hp -= actual;

        if (
          srcTeam === 0 &&
          srcCardId &&
          cardStats[srcCardId]
        ) {
          cardStats[srcCardId].totalDmgDealt += actual;
        }

        if (target.team === 0 && srcTeam === 1) {
          const blk = Math.floor(elapsed / 30) * 30;

          result.hpLostByBlock[blk] =
            (result.hpLostByBlock[blk] || 0) + actual;

          if (target.kind === 'main' && srcName) {
            result.baseDmgByEnemy[srcName] =
              (result.baseDmgByEnemy[srcName] || 0) + actual;
          }
        }

        if (target.kind === 'main' && !target.awake) {
          target.awake = true;
        }

        if (target.hp <= 0) {
          target.alive = false;
          target.hp = 0;

          if (target.kind === 'spice') {
            if (srcTeam === 0) {
              pCrowns += 1;
            } else {
              bCrowns += 1;
            }

            getTower(target.team, 'main').awake = true;

            if (
              target.team === 0 &&
              result.subTowerLostTime < 0
            ) {
              result.subTowerLostTime = elapsed;
              result.lostSubTowerEarly =
                elapsed <= matchDur * 0.5;
            }

            if (sudden) {
              over = true;
              winner = srcTeam;
            }
          } else {
            if (srcTeam === 0) {
              pCrowns = 3;
            } else {
              bCrowns = 3;
            }

            over = true;
            winner = srcTeam;
          }
        }
      } else {
        if (target.hp <= 0) return;

        const actual = Math.min(target.hp, rawDmg);
        target.hp -= actual;

        if (
          srcTeam === 0 &&
          srcCardId &&
          cardStats[srcCardId]
        ) {
          cardStats[srcCardId].totalDmgDealt += actual;
        }

        if (
          target.team === 0 &&
          target.cardId &&
          cardStats[target.cardId]
        ) {
          cardStats[target.cardId].totalDmgTaken += actual;
        }

        if (target.hp <= 0 && target.card.deathDmg) {
          const c = target.card;

          for (const e of units) {
            if (
              e.team !== target.team &&
              e.hp > 0 &&
              Math.abs(e.x - target.x) <= c.deathR
            ) {
              dealDamage(
                e,
                c.deathDmg,
                target.team,
                target.cardId,
                c.name
              );
            }
          }

          for (const t of towers) {
            if (
              t.team !== target.team &&
              t.alive &&
              Math.abs(t.x - target.x) <= c.deathR + t.size / 2
            ) {
              dealDamage(
                t,
                c.deathTowerDmg || c.deathDmg,
                target.team,
                target.cardId,
                c.name
              );
            }
          }
        }
      }
    }

    function spawnUnits(
      team,
      cardId,
      lv,
      sourceCardIdForStat
    ) {
      const baseCard = CARDS[cardId];
      if (!baseCard) return;

      const card = getCardAtLevel(baseCard, lv);
      const d = dirOf(team);
      const gateX = spawnXOf(team);
      const count = card.count || 1;

      for (let k = 0; k < count; k++) {
        const targetX = gateX - d * k * C.MULTI_SPACING;

        units.push({
          team,
          card,
          cardId: sourceCardIdForStat,
          x: targetX,
          spawnFromX: mainXOf(team),
          spawnToX: targetX,
          hp: card.hp,
          maxHp: card.hp,
          cd: 0.25 + k * 0.06,
          drop: C.DROP_TIME + k * 0.08,
          dropTotal: C.DROP_TIME + k * 0.08,
        });
      }
    }

    function deployCard(team, hand, queue, handIdx, spellCell) {
      const cardId = hand.at(handIdx);
      const baseCard = CARDS[cardId];
      const curEn = team === 0 ? pEnergy : bEnergy;

      if (!baseCard || curEn < baseCard.cost) return false;

      const lv = team === 0 ? pLv : botCfg.cardLevel || eLv;
      const card = getCardAtLevel(baseCard, lv);

      if (card.type === 'spell') {
        const cell =
          spellCell != null
            ? spellCell
            : cellOf(
                mainXOf(1 - team) +
                dirOf(1 - team) * C.SPICE_OFFSET
              );

        if (!canCastSpell(cell)) return false;

        if (team === 0) {
          pEnergy -= card.cost;
        } else {
          bEnergy -= card.cost;
        }

        spells.push({
          team,
          card,
          cardId: team === 0 ? cardId : null,
          x: cellCenter(cell),
          t: card.delay,
        });
      } else {
        if (team === 0) {
          pEnergy -= card.cost;
        } else {
          bEnergy -= card.cost;
        }

        spawnUnits(
          team,
          cardId,
          lv,
          team === 0 ? cardId : null
        );
      }

      if (team === 0) {
        if (result.firstCardTime < 0) {
          result.firstCardTime = elapsed;
        }

        const st = cardStats[cardId];

        st.timesPlayed++;
        st.totalHoldTime += holdTimers[cardId] || 0;

        if (
          elapsed - lastPlayTime <= 1.5 &&
          card.cost <= 2
        ) {
          st.spamCycleCount++;
        }

        lastPlayTime = elapsed;
        totalCardsPlayed++;

        const nextId = cycleHand(hand, queue, handIdx);

        if (nextId) {
          delete holdTimers[cardId];
          holdTimers[nextId] = 0;

          if (cardStats[nextId]) {
            cardStats[nextId].timesDrawn++;
          }
        } else {
          holdTimers[cardId] = 0;

          if (cardStats[cardId]) {
            cardStats[cardId].timesDrawn++;
          }
        }
      } else {
        cycleHand(hand, queue, handIdx);
      }

      return true;
    }
        function updatePlayerAI(dtStep) {
      playerThinkTimer -= dtStep;

      if (playerThinkTimer > 0) return;

      playerThinkTimer =
        profile.thinkMin +
        Math.random() * (profile.thinkMax - profile.thinkMin);

      const can = (id) => {
        const i = pHand.indexOf(id);

        return (
          i >= 0 &&
          CARDS[id] &&
          CARDS[id].cost <= pEnergy
        )
          ? i
          : -1;
      };

      // Nếu AI đánh ngẫu nhiên (mô phỏng người mới chưa thuộc bài khắc chế)
      if (Math.random() > profile.smartCounter) {
        const affordableIdx = new Array();

        pHand.forEach((id, idx) => {
          if (CARDS[id] && CARDS[id].cost <= pEnergy) {
            affordableIdx.push(idx);
          }
        });

        if (
          affordableIdx.length > 0 &&
          pEnergy >= profile.pushThreshold
        ) {
          const rIdx = affordableIdx.at(
            Math.floor(Math.random() * affordableIdx.length)
          );

          const cId = pHand.at(rIdx);

          const enemies = units.filter(
            (u) => u.team === 1 && u.hp > 0
          );

          const cell =
            CARDS[cId].type === 'spell' && enemies.length
              ? cellOf(enemies.at(0).x)
              : null;

          deployCard(0, pHand, pQueue, rIdx, cell);
        }

        return;
      }

      const threats = units
        .filter(
          (u) =>
            u.team === 1 &&
            u.hp > 0 &&
            u.x < neutralEnd()
        )
        .sort((a, b) => a.x - b.x);

      if (threats.length) {
        for (const th of threats) {
          const grp = threats.filter(
            (o) => Math.abs(o.x - th.x) <= 280
          );

          if (
            grp.length >= profile.spellMinGroup ||
            (grp.length >= 2 && th.hp >= 900)
          ) {
            const spellList = new Array('salt', 'vinegar');

            for (const spId of spellList) {
              const i = can(spId);

              if (
                i >= 0 &&
                deployCard(0, pHand, pQueue, i, cellOf(th.x))
              ) {
                return;
              }
            }
          }
        }

        const front = threats.at(0);

        const prefs = front.card.flying
          ? new Array('milky', 'boba', 'lemonade', 'donuts')
          : front.card.buildingsOnly
            ? new Array(
                'avocador',
                'tom',
                'berry',
                'chips',
                'broco'
              )
            : new Array(
                'broco',
                'berry',
                'avocador',
                'milky',
                'boba',
                'lemonade',
                'chips',
                'donuts',
                'tom'
              );

        for (const id of prefs) {
          const i = can(id);

          if (
            i >= 0 &&
            deployCard(0, pHand, pQueue, i, null)
          ) {
            return;
          }
        }
      }

      if (pEnergy >= profile.pushThreshold) {
        const pushOrder = new Array(
          'valentino',
          'broco',
          'milky',
          'lemonade',
          'avocador',
          'boba',
          'donuts',
          'berry',
          'tom',
          'chips'
        );

        for (const id of pushOrder) {
          const i = can(id);

          if (
            i >= 0 &&
            deployCard(0, pHand, pQueue, i, null)
          ) {
            return;
          }
        }
      }
    }

    function updateMoldBot(dtStep) {
      if (!botCfg.enabled) return;

      botTimer -= dtStep;

      if (botTimer > 0) return;

      botTimer =
        (botCfg.thinkInterval || 1.0) *
        (0.8 + Math.random() * 0.4);

      const can = (id) => {
        const i = bHand.indexOf(id);

        return (
          i >= 0 &&
          CARDS[id] &&
          CARDS[id].cost <= bEnergy
        )
          ? i
          : -1;
      };

      const threats = units
        .filter(
          (u) =>
            u.team === 0 &&
            u.hp > 0 &&
            u.x > neutralStart()
        )
        .sort((a, b) => b.x - a.x);

      if (threats.length) {
        for (const th of threats) {
          const grp = threats.filter(
            (o) => Math.abs(o.x - th.x) <= 260
          );

          if (grp.length >= (botCfg.clusterSpellMin || 3)) {
            const i = can('cloud');

            if (
              i >= 0 &&
              deployCard(1, bHand, bQueue, i, cellOf(th.x))
            ) {
              return;
            }
          }
        }

        const front = threats.at(0);

        const prefs = front.card.flying
          ? new Array('spitter', 'flies', 'green_shroom')
          : front.card.buildingsOnly
            ? new Array(
                'green_shroom',
                'slime',
                'spores',
                'flies',
                'spitter'
              )
            : new Array(
                'green_shroom',
                'slime',
                'spitter',
                'spores',
                'flies',
                'brute'
              );

        for (const id of prefs) {
          const i = can(id);

          if (
            i >= 0 &&
            deployCard(1, bHand, bQueue, i, null)
          ) {
            return;
          }
        }

        return;
      }

      const mine = units.filter(
        (u) => u.team === 1 && u.hp > 0
      );

      if (mine.length && bEnergy >= 6) {
        const supList = new Array(
          'spitter',
          'flies',
          'green_shroom',
          'spores',
          'slime'
        );

        for (const id of supList) {
          const i = can(id);

          if (
            i >= 0 &&
            deployCard(1, bHand, bQueue, i, null)
          ) {
            return;
          }
        }
      }

      if (bEnergy >= (botCfg.pushThreshold || 8)) {
        const pushList = new Array(
          'brute',
          'slime',
          'green_shroom',
          'spitter',
          'flies',
          'spores'
        );

        for (const id of pushList) {
          const i = can(id);

          if (
            i >= 0 &&
            deployCard(1, bHand, bQueue, i, null)
          ) {
            return;
          }
        }
      }
    }

    while (!over) {
      elapsed += dt;
      time -= dt;

      const isDouble = sudden || time <= doubleAt;

      if (time <= 0) {
        if (!sudden) {
          if (pCrowns !== bCrowns) {
            over = true;
            winner = pCrowns > bCrowns ? 0 : 1;
            break;
          }

          sudden = true;
          time = suddenDur;
        } else {
          over = true;
          winner = -1;
          break;
        }
      }

      const mult = isDouble ? 2 : 1;

      if (pEnergy >= C.ENERGY_MAX) {
        pEnergy = C.ENERGY_MAX;
        result.energyLeakTime += dt;
      } else {
        pEnergy = Math.min(
          C.ENERGY_MAX,
          pEnergy + (dt * mult) / C.ENERGY_REGEN_SEC
        );
      }

      if (botCfg.enabled) {
        bEnergy = Math.min(
          C.ENERGY_MAX,
          bEnergy +
            (dt * mult * (botCfg.energyRegenMult || 1)) /
              C.ENERGY_REGEN_SEC
        );
      }

      pHand.forEach((id) => {
        holdTimers[id] += dt;
      });

      for (const u of units) {
        if (u.hp <= 0) continue;

        if (u.drop > 0) {
          u.drop -= dt;

          const p = Math.max(
            0,
            Math.min(
              1,
              1 - Math.max(0, u.drop) / u.dropTotal
            )
          );

          u.x =
            u.spawnFromX +
            (u.spawnToX - u.spawnFromX) * p;

          if (u.drop <= 0) {
            u.x = u.spawnToX;
          }

          continue;
        }

        const c = u.card;
        const d = dirOf(u.team);

        let target = null;
        let bd = Infinity;

        if (!c.buildingsOnly) {
          for (const e of units) {
            if (
              e.team === u.team ||
              e.hp <= 0 ||
              e.drop > 0 ||
              !canHit(c, e)
            ) {
              continue;
            }

            const dist = Math.abs(e.x - u.x);

            if (
              dist <= c.range + C.UNIT_HIT_PAD &&
              dist < bd
            ) {
              bd = dist;
              target = e;
            }
          }
        }

        if (!target) {
          const es = getTower(1 - u.team, 'spice');
          const tt = es.alive
            ? es
            : getTower(1 - u.team, 'main');

          if (
            tt.alive &&
            Math.abs(tt.x - u.x) <= c.range + tt.size / 2
          ) {
            target = tt;
          } else if (tt.alive) {
            u.x = Math.max(
              0,
              Math.min(
                C.WORLD_W,
                u.x + d * c.speed * dt
              )
            );
          }
        }

        u.cd = Math.max(0, u.cd - dt);

        if (target && u.cd <= 0) {
          u.cd = c.rate;

          combatXSum += u.x;
          combatSamples++;

          if (c.range > 150) {
            projectiles.push({
              team: u.team,
              x: u.x,
              target,
              dmg: c.dmg,
              splash: c.splash || 0,
              hitsAir: !!c.hitsAir,
              speed: 1450,
              cardId: u.cardId,
              name: c.name,
            });
          } else {
            dealDamage(
              target,
              c.dmg,
              u.team,
              u.cardId,
              c.name
            );
          }
        }
      }

      for (const t of towers) {
        if (!t.alive || !t.awake) continue;

        t.cd = Math.max(0, t.cd - dt);

        let best = null;
        let bd = Infinity;

        for (const u of units) {
          if (
            u.team === t.team ||
            u.hp <= 0 ||
            u.drop > 0
          ) {
            continue;
          }

          const dist = Math.abs(u.x - t.x);

          if (dist <= t.range && dist < bd) {
            bd = dist;
            best = u;
          }
        }

        if (best && t.cd <= 0) {
          t.cd = t.rate;

          projectiles.push({
            team: t.team,
            x: t.x,
            target: best,
            dmg: t.dmg,
            splash: 0,
            hitsAir: true,
            speed: 1800,
            cardId: null,
            name: 'Tower',
          });
        }
      }
            for (const p of projectiles) {
        const alive = p.target.kind
          ? p.target.alive
          : p.target.hp > 0;

        if (!alive) {
          p.dead = true;
          continue;
        }

        const dx = p.target.x - p.x;
        const dist = Math.abs(dx);
        const step = p.speed * dt;

        if (dist <= step + 10) {
          p.dead = true;

          if (p.splash > 0) {
            const cx = p.target.x;

            for (const u of units) {
              if (
                u.team === p.team ||
                u.hp <= 0 ||
                u.drop > 0
              ) {
                continue;
              }

              if (u.card.flying && !p.hitsAir) continue;

              if (Math.abs(u.x - cx) <= p.splash) {
                dealDamage(
                  u,
                  p.dmg,
                  p.team,
                  p.cardId,
                  p.name
                );
              }
            }

            if (p.target.kind && p.target.alive) {
              dealDamage(
                p.target,
                p.dmg,
                p.team,
                p.cardId,
                p.name
              );
            }
          } else {
            dealDamage(
              p.target,
              p.dmg,
              p.team,
              p.cardId,
              p.name
            );
          }
        } else {
          p.x += Math.sign(dx) * step;
        }
      }

      for (let i = projectiles.length - 1; i >= 0; i--) {
        if (projectiles.at(i).dead) {
          projectiles.splice(i, 1);
        }
      }

      for (const s of spells) {
        s.t -= dt;

        if (s.t > 0) continue;

        s.done = true;

        const c = s.card;

        for (const u of units) {
          if (
            u.team !== s.team &&
            u.hp > 0 &&
            Math.abs(u.x - s.x) <= c.radius
          ) {
            dealDamage(
              u,
              c.dmg,
              s.team,
              s.cardId,
              c.name
            );
          }
        }

        for (const t of towers) {
          if (
            t.team !== s.team &&
            t.alive &&
            Math.abs(t.x - s.x) <= c.radius + t.size / 2
          ) {
            dealDamage(
              t,
              c.towerDmg,
              s.team,
              s.cardId,
              c.name
            );
          }
        }
      }

      for (let i = spells.length - 1; i >= 0; i--) {
        if (spells.at(i).done) {
          spells.splice(i, 1);
        }
      }

      for (let i = units.length - 1; i >= 0; i--) {
        if (units.at(i).hp <= 0) {
          units.splice(i, 1);
        }
      }

      if (over) break;

      while (
        timedIdx < timedQueue.length &&
        elapsed >= timedQueue.at(timedIdx).time
      ) {
        const ev = timedQueue.at(timedIdx++);
        const bc = CARDS[ev.unitId];

        if (bc && bc.type === 'spell') {
          const sc = getCardAtLevel(bc, ev.unitLevel);

          const enemies = units.filter(
            (u) => u.team === 0 && u.hp > 0
          );

          const tx = enemies.length
            ? enemies.sort((a, b) => b.x - a.x).at(0).x
            : mainXOf(0) + C.SPICE_OFFSET;

          spells.push({
            team: 1,
            card: sc,
            cardId: null,
            x: tx,
            t: sc.delay,
          });
        } else {
          spawnUnits(1, ev.unitId, ev.unitLevel, null);
        }
      }

      const eStep = getTower(1, 'spice');
      const eMain = getTower(1, 'main');

      const stepPct =
        eStep.maxHp > 0
          ? (eStep.hp / eStep.maxHp) * 100
          : 0;

      const mainPct =
        eMain.maxHp > 0
          ? (eMain.hp / eMain.maxHp) * 100
          : 0;

      for (const w of condWaves) {
        if (w.fired) continue;

        if (
          (
            w.triggerType === 'StepTowerHpBelow' &&
            eStep.alive &&
            stepPct <= w.triggerValue
          ) ||
          (
            w.triggerType === 'OnStepTowerDestroyed' &&
            !eStep.alive
          ) ||
          (
            w.triggerType === 'MainTowerHpBelow' &&
            eMain.alive &&
            mainPct <= w.triggerValue
          )
        ) {
          w.fired = true;

          for (let k = 0; k < (w.count || 1); k++) {
            pendingSpawns.push({
              delay: k * (w.spawnInterval || 1),
              unitId: w.unitId,
              unitLevel: w.unitLevel || eLv,
            });
          }
        }
      }

      for (const ps of pendingSpawns) {
        ps.delay -= dt;

        if (ps.delay <= 0) {
          ps.done = true;
          spawnUnits(1, ps.unitId, ps.unitLevel, null);
        }
      }

      for (
        let i = pendingSpawns.length - 1;
        i >= 0;
        i--
      ) {
        if (pendingSpawns.at(i).done) {
          pendingSpawns.splice(i, 1);
        }
      }

      updatePlayerAI(dt);
      updateMoldBot(dt);
    }

    const pMain = getTower(0, 'main');

    result.isWin = winner === 0;
    result.duration = elapsed;
    result.remainingBaseHp = Math.max(0, pMain.hp);
    result.energyAtLoss = result.isWin ? 0 : pEnergy;

    result.avgCombatX =
      combatSamples > 0
        ? combatXSum / combatSamples
        : 3500;

    result.avgCycleTime =
      totalCardsPlayed >= cleanPDeck.length
        ? elapsed / (totalCardsPlayed / cleanPDeck.length)
        : elapsed;

    return result;
  }

  // ==========================================
  // CSV EXPORT
  // ==========================================

  function csvCell(value) {
    const s = value == null ? '' : String(value);

    return /[",\r\n]/.test(s)
      ? '"' + s.replace(/"/g, '""') + '"'
      : s;
  }

  function downloadCsv(filename, text) {
    const blob = new Blob(
      new Array('\uFEFF' + text),
      {
        type: 'text/csv;charset=utf-8;',
      }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = filename;

    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
  }

  // ==========================================
  // CARD REPORT
  // ==========================================

  function buildCardReportRows(results, levelLabel, pool) {
    const rows = new Array();

    const globalWin = results.length
      ? (
          results.filter((r) => r.isWin).length /
          results.length
        ) * 100
      : 0;

    for (const id of pool) {
      const cfg = CARDS[id];

      const matches = results.filter(
        (r) => r.cardStats[id]
      );

      if (!matches.length) continue;

      let drawn = 0;
      let played = 0;
      let unused = 0;
      let spam = 0;
      let hold = 0;
      let dmg = 0;
      let tank = 0;
      let energySpent = 0;

      matches.forEach((r) => {
        const s = r.cardStats[id];

        drawn += s.timesDrawn;
        played += s.timesPlayed;

        if (s.timesPlayed === 0) {
          unused++;
        }

        spam += s.spamCycleCount;
        hold += s.totalHoldTime;
        dmg += s.totalDmgDealt;
        tank += s.totalDmgTaken;

        energySpent += s.timesPlayed * s.cost;
      });

      const pickRate =
        drawn > 0 ? (played / drawn) * 100 : 0;

      const unusedRate =
        (unused / matches.length) * 100;

      const avgHold =
        played > 0 ? hold / played : 0;

      const spamRate =
        played > 0 ? (spam / played) * 100 : 0;

      const dmgPerEn =
        energySpent > 0 ? dmg / energySpent : 0;

      const tankPerEn =
        energySpent > 0 ? tank / energySpent : 0;

      const cWin =
        (
          matches.filter((r) => r.isWin).length /
          matches.length
        ) * 100;

      const delta = cWin - globalWin;

      rows.push(
        new Array(
          levelLabel,
          id,
          cfg.name,
          cfg.rarity,
          cfg.cost,
          matches.length,
          pickRate.toFixed(1),
          unusedRate.toFixed(1),
          avgHold.toFixed(2),
          spamRate.toFixed(1),
          dmgPerEn.toFixed(1),
          tankPerEn.toFixed(1),
          cWin.toFixed(1),
          (delta >= 0 ? '+' : '') + delta.toFixed(1)
        )
          .map(csvCell)
          .join(',')
      );
    }

    return rows;
  }

  // ==========================================
  // 1. BATCH PLAYTEST
  // Hỗ trợ: newbie | average | pro
  // ==========================================

  window.runBatchPlaytest = function (
    levels,
    runsPerLevel = 500,
    skillTier = 'average',
    overrideCardLv = null
  ) {
    const allResults = new Array();

    const pool = FOOD_COLLECTION.filter(
      (id) => !!CARDS[id]
    );

    for (const lv of levels) {
      const locked = Array.isArray(lv.playerDeck)
        ? lv.playerDeck.filter((id) => !!CARDS[id])
        : new Array();

      for (let i = 0; i < runsPerLevel; i++) {
        const deck =
          locked.length > 0
            ? locked.slice()
            : pool
                .slice()
                .sort(() => Math.random() - 0.5)
                .slice(0, C.DECK_SIZE);

        allResults.push(
          runSingleMatch(
            lv,
            deck,
            skillTier,
            overrideCardLv
          )
        );
      }
    }

    const lvlRows = new Array(
      'LevelId,LevelName,SkillTier,WinRate(%),AvgDeckCost,AvgClearTime(s),AvgBaseHpOnWin,AvgFirstCardTime(s),AvgDeckCycleTime(s),AvgCombatX(700-6300),AvgElixirLeak(s),AvgEnergyOnLoss,WinRateAfterEarlySubLoss(%),WorstTimeBlock(s),TopBaseDamagingEnemy'
    );

    for (const lv of levels) {
      const res = allResults.filter(
        (r) => r.levelId === lv.levelId
      );

      if (!res.length) continue;

      const wins = res.filter((r) => r.isWin);
      const losses = res.filter((r) => !r.isWin);
      const earlySub = res.filter(
        (r) => r.lostSubTowerEarly
      );

      const winRate =
        (wins.length / res.length) * 100;

      const avgCost =
        res.reduce((s, r) => s + r.avgDeckCost, 0) /
        res.length;

      const avgDur =
        res.reduce((s, r) => s + r.duration, 0) /
        res.length;

      const avgHpWin = wins.length
        ? wins.reduce(
            (s, r) => s + r.remainingBaseHp,
            0
          ) / wins.length
        : 0;

      const validFirst = res.filter(
        (r) => r.firstCardTime >= 0
      );

      const avgFirst = validFirst.length
        ? validFirst.reduce(
            (s, r) => s + r.firstCardTime,
            0
          ) / validFirst.length
        : 0;

      const avgCycle =
        res.reduce((s, r) => s + r.avgCycleTime, 0) /
        res.length;

      const avgX =
        res.reduce((s, r) => s + r.avgCombatX, 0) /
        res.length;

      const avgLeak =
        res.reduce((s, r) => s + r.energyLeakTime, 0) /
        res.length;

      const avgLossEn = losses.length
        ? losses.reduce(
            (s, r) => s + r.energyAtLoss,
            0
          ) / losses.length
        : 0;

      const winEarlySub = earlySub.length
        ? (
            earlySub.filter((r) => r.isWin).length /
            earlySub.length
          ) * 100
        : 0;

      const blockTotals = {};
      const enemyTotals = {};

      res.forEach((r) => {
        Object.entries(r.hpLostByBlock).forEach(
          ([k, v]) => {
            blockTotals[k] =
              (blockTotals[k] || 0) + v;
          }
        );

        Object.entries(r.baseDmgByEnemy).forEach(
          ([k, v]) => {
            enemyTotals[k] =
              (enemyTotals[k] || 0) + v;
          }
        );
      });

      const sortedBlocks = Object.entries(blockTotals)
        .sort((a, b) => b.at(1) - a.at(1));

      const sortedEnemies = Object.entries(enemyTotals)
        .sort((a, b) => b.at(1) - a.at(1));

      const worstBlk = sortedBlocks.length
        ? sortedBlocks.at(0).at(0)
        : 0;

      const topEnemy = sortedEnemies.length
        ? sortedEnemies.at(0).at(0)
        : 'None';

      lvlRows.push(
        new Array(
          lv.levelId,
          lv.name,
          skillTier,
          winRate.toFixed(1),
          avgCost.toFixed(2),
          avgDur.toFixed(1),
          Math.round(avgHpWin),
          avgFirst.toFixed(2),
          avgCycle.toFixed(1),
          Math.round(avgX),
          avgLeak.toFixed(2),
          avgLossEn.toFixed(1),
          winEarlySub.toFixed(1),
          Number(worstBlk) +
            '-' +
            (Number(worstBlk) + 30) +
            's',
          topEnemy
        )
          .map(csvCell)
          .join(',')
      );
    }

    downloadCsv(
      'Level_Report_' + skillTier + '.csv',
      lvlRows.join('\n')
    );

    // Xuất báo cáo thẻ tách riêng theo TỪNG MÀN
    const cardHeader =
      'LevelId,CardId,Name,Rarity,Cost,MatchesInDeck,PickWhenDrawn(%),UnusedMatchRate(%),AvgHoldTime(s),SpamCycleRate(%),DmgPerEnergy,TankPerEnergy,CardWinRate(%),WinRateDelta(%)';

    const perLevelCardRows = new Array(cardHeader);

    for (const lv of levels) {
      const resLv = allResults.filter(
        (r) => r.levelId === lv.levelId
      );

      perLevelCardRows.push(
        ...buildCardReportRows(resLv, lv.levelId, pool)
      );
    }

    downloadCsv(
      'Card_By_Level_' + skillTier + '.csv',
      perLevelCardRows.join('\n')
    );
  };

  // ==========================================
  // 2. TEST MỘT CARD Ở MỘT LEVEL CỤ THỂ
  // Ép card đó luôn có mặt trong mọi deck
  // ==========================================

  window.testSingleCardInLevel = function (
    levelId,
    cardId,
    runs = 500,
    skillTier = 'average',
    overrideCardLv = null
  ) {
    const lv = getAllLevels().find(
      (x) => x.levelId === levelId
    );

    if (!lv) {
      return console.error(
        'Khong tim thay levelId:',
        levelId
      );
    }

    if (!CARDS[cardId]) {
      return console.error(
        'Khong tim thay cardId:',
        cardId
      );
    }

    const pool = FOOD_COLLECTION.filter(
      (id) => !!CARDS[id] && id !== cardId
    );

    const results = new Array();

    for (let i = 0; i < runs; i++) {
      // Ép cardId luôn nằm trong bộ 6 thẻ
      // + 5 thẻ ngẫu nhiên còn lại
      const others = pool
        .slice()
        .sort(() => Math.random() - 0.5)
        .slice(0, (C.DECK_SIZE || 6) - 1);

      const deck = new Array(cardId).concat(others);

      results.push(
        runSingleMatch(
          lv,
          deck,
          skillTier,
          overrideCardLv
        )
      );
    }

    const header =
      'LevelId,CardId,Name,Rarity,Cost,MatchesInDeck,PickWhenDrawn(%),UnusedMatchRate(%),AvgHoldTime(s),SpamCycleRate(%),DmgPerEnergy,TankPerEnergy,CardWinRate(%),WinRateDelta(%)';

    const rows = new Array(header).concat(
      buildCardReportRows(
        results,
        levelId + '' + skillTier,
        new Array(cardId)
      )
    );

    downloadCsv(
      'SingleCard' +
        levelId +
        '' +
        cardId +
        '' +
        skillTier +
        '.csv',
      rows.join('\n')
    );
  };

  // ==========================================
  // 3. SO SÁNH 3 TRÌNH ĐỘ NGƯỜI CHƠI
  // Tân thủ vs Phổ thông vs Cao thủ
  // ==========================================

  window.testAllSkillTiers = function (
    levels,
    runsPerTier = 500
  ) {
    new Array('newbie', 'average', 'pro').forEach(
      (tier) => {
        runBatchPlaytest(levels, runsPerTier, tier);
      }
    );
  };
})();