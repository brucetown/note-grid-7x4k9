/* 《破阵：秦俑》V2 核心引擎（对接 renderer.js · 四关连战 · 新首领AI · 轻口令门禁） */
(function () {
  'use strict';

  const {
    ROUTE_META,
    RANK_TITLES,
    SKILLS,
    ENEMIES,
    STAGES,
    GAME_CONSTANTS: C
  } = window.QIN_DATA;
  const SFX = window.QIN_AUDIO;
  const RENDERER = window.QIN_RENDERER;

  // 内测轻量口令配置（本地调试自动放行；公网支持 ?k=口令 免输直进）
  const ACCESS_CODE = 'qy2026';
  const GATE_STORAGE_KEY = 'sb_preview_ok_v2';

  // ---------- DOM 引用 ----------
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const lowHpVignette = document.getElementById('low-hp-vignette');
  const hud = document.getElementById('hud');
  const expFill = document.getElementById('exp-fill');
  const expLabel = document.getElementById('exp-label');
  const hpFill = document.getElementById('hp-fill');
  const hpText = document.getElementById('hp-text');
  const stageTagEl = document.getElementById('stage-tag');
  const killCountEl = document.getElementById('kill-count');
  const squadCountEl = document.getElementById('squad-count');
  const timerEl = document.getElementById('timer');
  const phaseBadgeEl = document.getElementById('phase-badge');
  const bossHud = document.getElementById('boss-hud');
  const bossTitleEl = document.getElementById('boss-title');
  const bossHpFill = document.getElementById('boss-hp-fill');
  const bossHpText = document.getElementById('boss-hp-text');
  const muteBtn = document.getElementById('mute-btn');
  const pauseBtn = document.getElementById('pause-btn');

  const gateOverlay = document.getElementById('gate-overlay');
  const gateInput = document.getElementById('gate-input');
  const gateError = document.getElementById('gate-error');
  const gateBtn = document.getElementById('gate-btn');

  const startOverlay = document.getElementById('start-overlay');
  const startBtn = document.getElementById('start-btn');
  const levelupOverlay = document.getElementById('levelup-overlay');
  const levelupSub = document.getElementById('levelup-sub');
  const cardContainer = document.getElementById('card-container');
  const rerollBtn = document.getElementById('reroll-btn');
  const rerollLeftEl = document.getElementById('reroll-left');

  const pauseOverlay = document.getElementById('pause-overlay');
  const pauseSkillsEl = document.getElementById('pause-skills');
  const resumeBtn = document.getElementById('resume-btn');
  const restartFromPauseBtn = document.getElementById('restart-from-pause-btn');
  const backMenuBtn = document.getElementById('back-menu-btn');

  const reviveOverlay = document.getElementById('revive-overlay');
  const reviveAdBtn = document.getElementById('revive-ad-btn');
  const giveupBtn = document.getElementById('giveup-btn');

  const resultOverlay = document.getElementById('result-overlay');
  const resultTitle = document.getElementById('result-title');
  const resultSub = document.getElementById('result-sub');
  const statTime = document.getElementById('stat-time');
  const statKills = document.getElementById('stat-kills');
  const statLevel = document.getElementById('stat-level');
  const statRank = document.getElementById('stat-rank');
  const dmgBars = document.getElementById('dmg-bars');
  const nextStageBtn = document.getElementById('next-stage-btn');
  const retryBtn = document.getElementById('retry-btn');
  const resultMenuBtn = document.getElementById('result-menu-btn');

  const adToast = document.getElementById('ad-toast');
  const adToastText = document.getElementById('ad-toast-text');
  const bannerToast = document.getElementById('banner-toast');

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = C.WIDTH * dpr;
    canvas.height = C.HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // ---------- 全局运行态 ----------
  const selectedStageIdx = 0;
  let state = null;
  let lastFrameTime = 0;
  let bannerTimer = 0;
  let adBusy = false;

  const keys = {};
  const joystick = {
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    curX: 0,
    curY: 0,
    dx: 0,
    dy: 0,
    maxR: 48
  };

  function getStage(idx) {
    return STAGES[clamp(idx, 0, STAGES.length - 1)];
  }

  function getSkillDef(id) {
    return SKILLS.find((s) => s.id === id);
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function getRankIndex() {
    if (!state) return 0;
    const generalRankLv = state.skills.general_rank || 0;
    const byLv = Math.floor((state.player.level - 1) / 3);
    return Math.min(RANK_TITLES.length - 1, Math.max(generalRankLv, byLv));
  }

  function showBanner(text, dur = 2.4) {
    bannerToast.textContent = text;
    bannerToast.classList.remove('hidden');
    bannerTimer = dur;
  }

  function addShake(amount) {
    if (!state) return;
    state.shake = Math.min(11, Math.max(state.shake, amount));
  }

  function addFloatText(x, y, text, color = '#fff', size = 12, vy = -44) {
    if (state.floats.length > 65) state.floats.shift();
    state.floats.push({ x, y, text, color, size, vy, life: 0.58, maxLife: 0.58 });
  }

  function spawnParticles(x, y, color, count = 6, speed = 95) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length > 180) state.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.45 + Math.random() * 0.75);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2.5 + Math.random() * 3.5,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 9,
        color,
        life: 0.34 + Math.random() * 0.22,
        maxLife: 0.56
      });
    }
  }

  function recordDamage(key, amount) {
    if (!key || !amount) return;
    state.damageStats[key] = (state.damageStats[key] || 0) + amount;
  }

  // ---------- 轻口令访问门 ----------
  function isLocalHost() {
    const h = window.location.hostname;
    return h === '127.0.0.1' || h === 'localhost' || h.startsWith('192.168.') || h.startsWith('10.') || h === '';
  }

  function checkAccessGate() {
    if (isLocalHost()) return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('k') === ACCESS_CODE) {
      try { localStorage.setItem(GATE_STORAGE_KEY, '1'); } catch (_) {}
      return true;
    }
    try {
      if (localStorage.getItem(GATE_STORAGE_KEY) === '1') return true;
    } catch (_) {}
    return false;
  }

  function tryUnlockGate() {
    const val = (gateInput.value || '').trim();
    if (val === ACCESS_CODE) {
      try { localStorage.setItem(GATE_STORAGE_KEY, '1'); } catch (_) {}
      gateOverlay.classList.add('hidden');
      gateError.classList.add('hidden');
      startOverlay.classList.remove('hidden');
    } else {
      gateError.classList.remove('hidden');
    }
  }

  // ---------- 状态构建（支持新建 & 连战继承） ----------
  function createStageState(stageIdx, carry = null) {
    const stage = getStage(stageIdx);
    const skillLevels = {};
    SKILLS.forEach((s) => {
      skillLevels[s.id] = carry ? (carry.skills[s.id] || 0) : 0;
    });

    const baseHp = carry ? carry.player.maxHp : 120;
    const startHp = carry ? Math.min(baseHp, Math.round(carry.player.hp + baseHp * 0.5)) : baseHp;
    const startRadius = carry ? carry.player.radius : 14;

    const st = {
      mode: 'playing',
      stageIndex: stageIdx,
      arenaHalfW: C.ARENA_HALF_W || 460,
      arenaHalfH: C.ARENA_HALF_H || 690,
      elapsed: 0,
      kills: carry ? carry.kills : 0,
      shockKillCounter: 0,
      spawnTimer: 0.4,
      relicTimer: 7.5,
      bossAddTimer: 5.0,
      bossHealTimer: 11.0,
      eliteSpawned: false,
      bossSpawned: false,
      bossDefeated: false,
      rerollsLeft: carry ? Math.max(2, carry.rerollsLeft) : 2,
      reviveUsed: false,
      pendingLevelUps: 0,
      currentChoices: [],
      shake: 0,
      invulnTimer: 0,
      damageStats: carry ? { ...carry.damageStats } : {
        halberd: 0, legion_infantry: 0, legion_crossbow: 0, legion_charge: 0,
        general_bash: 0, general_shock: 0, mohist_turret: 0, mohist_kite: 0, mohist_mercury: 0,
        duo_venom: 0, duo_xbow_blast: 0, duo_blade: 0
      },
      player: {
        x: 0, y: 0, vx: 0, vy: 0, facingX: 0, facingY: -1,
        baseRadius: 14, radius: startRadius,
        hp: startHp, hpGhost: startHp, maxHp: baseHp,
        baseSpeed: 160,
        xp: carry ? carry.player.xp : 0,
        level: carry ? carry.player.level : 1,
        xpNeed: carry ? carry.player.xpNeed : 24,
        halberdTimer: 0.35, turretTimer: 1.0, mercuryTimer: 1.2
      },
      camera: { x: 0, y: 0 },
      skills: skillLevels,
      enemies: [],
      allies: carry ? carry.allies.map((a) => ({ ...a, respawnTimer: 0, x: (Math.random() - 0.5) * 40, y: (Math.random() - 0.5) * 40 })) : [],
      turrets: [],
      kites: [],
      bombs: [],
      mercuryPools: [],
      slashes: [],
      shockwaves: [],
      lightningLinks: [],
      projectiles: [],
      enemyBullets: [],
      warnZones: [],
      traps: [],
      riverBands: [],
      gems: [],
      relics: [],
      particles: [],
      floats: []
    };

    // 第 2 关：十字暗弩陷阱格
    if (stage.hazard === 'crossbow_traps') {
      const coords = [
        [-140, -180], [140, -180], [-140, 180], [140, 180], [0, -280], [0, 280]
      ];
      coords.forEach(([tx, ty], i) => {
        st.traps.push({ x: tx, y: ty, size: 58, state: 'idle', timer: 1.8 + (i % 3) * 0.9 });
      });
    }

    // 第 3 关：水银暗河带
    if (stage.hazard === 'mercury_river') {
      st.riverBands.push({ y: -180, halfH: 42 });
      st.riverBands.push({ y: 200, halfH: 42 });
    }

    return st;
  }

  // ---------- 辅助检索 ----------
  function findNearestEnemy(x, y, maxDist = 420) {
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const d = dist(x, y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function findDensestEnemyCluster(originX, originY, maxDist = 360) {
    if (state.enemies.length === 0) return null;
    let best = null;
    let bestScore = -1;
    const step = state.enemies.length > 40 ? 2 : 1;
    for (let i = 0; i < state.enemies.length; i += step) {
      const e = state.enemies[i];
      if (dist(originX, originY, e.x, e.y) > maxDist) continue;
      let score = e.isBoss ? 9 : e.isElite ? 5 : 1;
      for (let j = 0; j < state.enemies.length; j += step) {
        if (i === j) continue;
        const o = state.enemies[j];
        if (Math.abs(o.x - e.x) < 70 && Math.abs(o.y - e.y) < 70) score++;
      }
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best || findNearestEnemy(originX, originY, 520);
  }

  function calcPlayerCritChance() {
    return 0.05 + (state.skills.general_aura || 0) * 0.12;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return dist(px, py, x1, y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
    return dist(px, py, x1 + t * dx, y1 + t * dy);
  }

  // ---------- 伤害与死亡 ----------
  function damageEnemy(enemy, rawDmg, srcKey, knockX = 0, knockY = 0, allowCrit = false) {
    if (!enemy || enemy.dead) return false;
    let dmg = rawDmg;
    let isCrit = false;
    if (allowCrit && Math.random() < calcPlayerCritChance()) {
      isCrit = true;
      dmg = Math.round(dmg * 1.9);
    } else {
      dmg = Math.round(dmg);
    }

    enemy.hp -= dmg;
    enemy.flash = 0.065;
    recordDamage(srcKey, dmg);

    if (knockX || knockY) {
      const mul = 1 - (enemy.knockResist || 0);
      enemy.vx += knockX * mul;
      enemy.vy += knockY * mul;
    }

    if (isCrit) {
      addFloatText(enemy.x + (Math.random() - 0.5) * 14, enemy.y - enemy.radius - 4, `${dmg}!`, '#ffdf6b', 16, -58);
      if (state.skills.general_aura > 0 && srcKey !== 'general_shock') {
        triggerShockwave(state.player.x, state.player.y, false);
      }
    } else if (srcKey !== 'mohist_mercury' || Math.random() < 0.35) {
      addFloatText(
        enemy.x + (Math.random() - 0.5) * 12,
        enemy.y - enemy.radius - 2,
        String(dmg),
        srcKey === 'mohist_mercury' ? '#74c0fc' : '#f4ece1',
        11,
        -38
      );
    }

    if (enemy.hp <= 0) {
      enemy.dead = true;
      handleEnemyDeath(enemy, isCrit);
      return true;
    }
    return false;
  }

  function handleEnemyDeath(e, isCrit) {
    state.kills++;
    SFX.hitBreak(isCrit || e.isElite || e.isBoss);
    spawnParticles(e.x, e.y, e.color, e.isBoss ? 32 : e.isElite ? 16 : 6, e.isBoss ? 200 : 105);

    if (e.isBoss) {
      state.bossDefeated = true;
      addShake(11);
      SFX.victory();
      finishGame(true);
      return;
    }

    if (e.isElite) {
      addShake(7);
      state.gems.push({ x: e.x, y: e.y, kind: 'chest', xp: 0, r: 12 });
      state.gems.push({ x: e.x + 22, y: e.y, kind: 'heal', xp: 0, r: 11 });
      showBanner('击败百戏大力士！沿箭头拾取黄金虎符匣！', 3.0);
    } else {
      state.gems.push({ x: e.x, y: e.y, kind: 'xp', xp: e.xp, r: e.radius >= 13 ? 6.5 : 5.5 });
      // 重甲/远程怪有概率掉落【大秦醴泉玉爵】（血量低于50%掉率翻倍）
      if (e.id === 'guard' || e.id === 'thrower' || e.id === 'alchemist' || e.id === 'crane') {
        const lowHp = state.player.hp < state.player.maxHp * 0.5;
        if (Math.random() < (lowHp ? 0.16 : 0.08)) {
          state.gems.push({ x: e.x + (Math.random() - 0.5) * 16, y: e.y + (Math.random() - 0.5) * 16, kind: 'heal', xp: 0, r: 10 });
        }
      }
    }

    if (state.skills.general_aura > 0) {
      state.shockKillCounter++;
      if (state.shockKillCounter >= 10) {
        state.shockKillCounter = 0;
        triggerShockwave(state.player.x, state.player.y, true);
      }
    }
  }

  function triggerShockwave(x, y, forceBig = false) {
    const lv = state.skills.general_aura || 0;
    if (lv <= 0) return;
    const maxR = (forceBig ? 132 : 102) + lv * 16;
    const dmg = Math.round(state.player.maxHp * (0.14 + lv * 0.06) + lv * 10);
    state.shockwaves.push({ x, y, r: 18, maxR, life: 0.28, maxLife: 0.28, color: '#f0b941' });
    SFX.shockwave();
    addShake(forceBig ? 6 : 4);
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const d = dist(x, y, e.x, e.y);
      if (d <= maxR + e.radius) {
        const ang = Math.atan2(e.y - y, e.x - x);
        damageEnemy(e, dmg, 'general_shock', Math.cos(ang) * 220, Math.sin(ang) * 220, false);
      }
    }
  }

  // ---------- 实体生成 ----------
  function clampToArena(obj, pad = 20) {
    const hw = state.arenaHalfW - pad;
    const hh = state.arenaHalfH - pad;
    obj.x = clamp(obj.x, -hw, hw);
    obj.y = clamp(obj.y, -hh, hh);
  }

  function spawnEnemy(typeId, x, y, hpScale = 1) {
    const tpl = ENEMIES[typeId];
    if (!tpl) return null;
    if (x === undefined || y === undefined) {
      const ang = Math.random() * Math.PI * 2;
      const distR = 260 + Math.random() * 140;
      x = clamp(state.player.x + Math.cos(ang) * distR, -state.arenaHalfW + 30, state.arenaHalfW - 30);
      y = clamp(state.player.y + Math.sin(ang) * distR, -state.arenaHalfH + 30, state.arenaHalfH - 30);
    }
    const maxHp = Math.round(tpl.hp * hpScale);
    const e = {
      id: tpl.id, name: tpl.name, shape: tpl.shape, radius: tpl.radius,
      x, y, vx: 0, vy: 0, hp: maxHp, maxHp,
      speed: tpl.speed, dmg: tpl.dmg, xp: tpl.xp,
      color: tpl.color, eyeColor: tpl.eyeColor || '#ff6b6b',
      knockResist: tpl.knockResist, isElite: !!tpl.isElite, isBoss: !!tpl.isBoss,
      isRanged: !!tpl.isRanged, rangedCd: 1.6 + Math.random() * 1.4,
      flash: 0, slowTimer: 0, hitByPlayerCd: 0, dead: false,
      aiState: 'chase', aiTimer: 1.8, chargeAngle: 0, chargeLen: 360,
      jumpOffset: 0, jumpTx: 0, jumpTy: 0, jumpSx: 0, jumpSy: 0,
      enragedTriggered: false
    };
    state.enemies.push(e);
    return e;
  }

  function spawnRelicAroundPlayer(minD = 120, maxD = 300) {
    if (state.relics.length >= 10) return;
    const ang = Math.random() * Math.PI * 2;
    const d = minD + Math.random() * (maxD - minD);
    state.relics.push({
      x: clamp(state.player.x + Math.cos(ang) * d, -state.arenaHalfW + 40, state.arenaHalfW - 40),
      y: clamp(state.player.y + Math.sin(ang) * d, -state.arenaHalfH + 40, state.arenaHalfH - 40),
      size: 16, pulse: Math.random() * Math.PI * 2
    });
  }

  function addAlly(kind, x, y) {
    if (state.allies.length >= C.MAX_LEGION) return false;
    state.allies.push({
      kind,
      x: x !== undefined ? x : state.player.x + (Math.random() - 0.5) * 40,
      y: y !== undefined ? y : state.player.y + (Math.random() - 0.5) * 40,
      cd: 0.25 + Math.random() * 0.4,
      hitCd: 0,
      respawnTimer: 0
    });
    return true;
  }

  function syncKitesCount() {
    const target = state.skills.mohist_kite || 0;
    while (state.kites.length < target) {
      const idx = state.kites.length;
      state.kites.push({
        orbitAngle: (idx * Math.PI * 2) / Math.max(1, target),
        orbitR: 88 + (idx % 2) * 26,
        x: state.player.x, y: state.player.y,
        cd: 1.0 + idx * 0.35
      });
    }
    state.kites.forEach((k, idx) => {
      k.orbitAngle = (idx * Math.PI * 2) / Math.max(1, state.kites.length);
    });
  }

  function applySkillUpgrade(skillId) {
    const def = getSkillDef(skillId);
    if (!def) return;
    const cur = state.skills[skillId] || 0;
    if (cur >= def.maxLevel) return;
    const next = cur + 1;
    state.skills[skillId] = next;

    const p = state.player;
    if (skillId === 'legion_infantry') {
      addAlly('infantry', p.x + 28, p.y);
      addAlly('infantry', p.x - 28, p.y);
      spawnParticles(p.x, p.y, '#e0533c', 12, 95);
    } else if (skillId === 'legion_crossbow') {
      addAlly('crossbow', p.x + 24, p.y + 24);
      addAlly('crossbow', p.x - 24, p.y + 24);
      spawnParticles(p.x, p.y, '#ff8e7a', 12, 95);
    } else if (skillId === 'legion_banner') {
      if (next === 5) showBanner('满级质变：锋矢冲锋已觉醒！', 2.4);
    } else if (skillId === 'general_rank') {
      const scale = Math.min(2.0, 1 + next * 0.2);
      p.radius = Math.round(p.baseRadius * scale);
      p.maxHp += 35;
      p.hp = Math.min(p.maxHp, p.hp + 45);
      p.hpGhost = Math.max(p.hpGhost, p.hp);
      addFloatText(p.x, p.y - p.radius - 14, `晋升：${RANK_TITLES[getRankIndex()]}`, '#ffdf8a', 13, -34);
    } else if (skillId === 'general_halberd') {
      if (next === 5) showBanner('满级质变：360°旋风巨戈！', 2.4);
    } else if (skillId === 'mohist_turret') {
      spawnTurretAt(p.x + 12, p.y + 12);
      if (next === 5) showBanner('满级质变：弩塔雷霆矩阵！', 2.4);
    } else if (skillId === 'mohist_kite') {
      syncKitesCount();
    } else if (skillId === 'mohist_mercury') {
      spawnMercuryPool(p.x, p.y);
    }
  }

  function spawnTurretAt(x, y) {
    const lv = state.skills.mohist_turret || 0;
    if (lv <= 0) return;
    if (state.turrets.length >= lv) state.turrets.shift();
    state.turrets.push({ x, y, angle: 0, cd: 0.25, life: 16, maxLife: 16 });
    spawnParticles(x, y, '#38d9a9', 8, 70);
  }

  function spawnMercuryPool(x, y) {
    const lv = state.skills.mohist_mercury || 0;
    if (lv <= 0) return;
    const r = 48 + lv * 10;
    state.mercuryPools.push({ x, y, r, life: 5.5 + lv * 0.6, maxLife: 5.5 + lv * 0.6, tickCd: 0.08, dmg: 6 + lv * 4 });
    if (state.mercuryPools.length > 6) state.mercuryPools.shift();
  }

  // ---------- 升级三选一 & 模拟广告 ----------
  const XP_TABLE = [24, 42, 65, 95, 135, 185, 245, 315];
  function getXpNeedForLevel(lv) {
    if (lv <= XP_TABLE.length) return XP_TABLE[lv - 1];
    return Math.round(315 + (lv - XP_TABLE.length) * 85);
  }

  function healPlayer(amount, labelText) {
    const p = state.player;
    const real = Math.round(amount);
    if (real <= 0) return;
    p.hp = Math.min(p.maxHp, p.hp + real);
    p.hpGhost = Math.max(p.hpGhost, p.hp);
    addFloatText(p.x, p.y - p.radius - 16, labelText || `+${real} 血`, '#63e6be', 13, -44);
  }

  function gainXp(amount) {
    const p = state.player;
    p.xp += amount;
    while (p.xp >= p.xpNeed) {
      p.xp -= p.xpNeed;
      p.level++;
      p.xpNeed = getXpNeedForLevel(p.level);
      state.pendingLevelUps++;
    }
    if (state.pendingLevelUps > 0 && state.mode === 'playing') {
      openLevelUpPanel();
    }
  }

  function isSkillEligible(s) {
    if ((state.skills[s.id] || 0) >= s.maxLevel) return false;
    if (s.requires && s.requires.some((reqId) => (state.skills[reqId] || 0) < 1)) return false;
    return true;
  }

  function rollSkillChoices() {
    const avail = SKILLS.filter(isSkillEligible);
    if (avail.length === 0) return [];
    const chosen = [];
    const usedIds = new Set();

    // 优先保证已解锁的双系合击虎符至少有 1 张进入候选
    const duoPool = avail.filter((s) => s.route === 'duo');
    if (duoPool.length > 0) {
      const pick = duoPool[Math.floor(Math.random() * duoPool.length)];
      chosen.push(pick);
      usedIds.add(pick.id);
    }

    if (state.player.level <= 4) {
      ['legion', 'general', 'mohist'].forEach((route) => {
        const pool = avail.filter((s) => s.route === route && !usedIds.has(s.id));
        if (pool.length > 0 && chosen.length < 3) {
          const pick = pool[Math.floor(Math.random() * pool.length)];
          chosen.push(pick);
          usedIds.add(pick.id);
        }
      });
    }

    const rest = avail.filter((s) => !usedIds.has(s.id));
    while (chosen.length < 3 && rest.length > 0) {
      const idx = Math.floor(Math.random() * rest.length);
      chosen.push(rest.splice(idx, 1)[0]);
    }
    return chosen;
  }

  function renderLevelUpCards(choices) {
    cardContainer.innerHTML = '';
    choices.forEach((def) => {
      const nextLv = (state.skills[def.id] || 0) + 1;
      const meta = ROUTE_META[def.route];
      const btn = document.createElement('button');
      btn.className = 'talisman-card';
      btn.dataset.route = def.route;
      btn.innerHTML = `
        <div class="card-icon">${def.icon}</div>
        <div class="card-body">
          <div class="card-title-row">
            <span class="card-name">${def.name}</span>
            <span class="card-lv">${nextLv === 1 ? '新习得' : `LV.${nextLv}`}</span>
          </div>
          <div class="card-route-tag">${meta.name}</div>
          <div class="card-desc">${def.shortDesc(nextLv)}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        SFX.unlock();
        applySkillUpgrade(def.id);
        // 每次升级固定回复 6% 最大生命值
        healPlayer(Math.max(1, Math.round(state.player.maxHp * 0.06)), `升级 +${Math.max(1, Math.round(state.player.maxHp * 0.06))}血`);
        SFX.recruit();
        state.pendingLevelUps = Math.max(0, state.pendingLevelUps - 1);
        if (state.pendingLevelUps > 0 && SKILLS.some(isSkillEligible)) {
          openLevelUpPanel();
        } else {
          state.pendingLevelUps = 0;
          levelupOverlay.classList.add('hidden');
          state.mode = 'playing';
          lastFrameTime = performance.now();
        }
        updateHUD();
      });
      cardContainer.appendChild(btn);
    });
    rerollLeftEl.textContent = String(state.rerollsLeft);
    rerollBtn.disabled = state.rerollsLeft <= 0;
  }

  function openLevelUpPanel() {
    const choices = rollSkillChoices();
    if (choices.length === 0) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 45);
      state.pendingLevelUps = 0;
      return;
    }
    state.mode = 'levelup';
    joystick.active = false;
    joystick.dx = 0;
    joystick.dy = 0;
    state.currentChoices = choices;
    const bonusText = state.pendingLevelUps > 1 ? `（还剩 ${state.pendingLevelUps} 次免费选择）` : '';
    levelupSub.textContent = `LV.${state.player.level} · 军阶：${RANK_TITLES[getRankIndex()]} ${bonusText}`;
    renderLevelUpCards(choices);
    levelupOverlay.classList.remove('hidden');
    SFX.levelUp();
  }

  function runMockAd(label, callback) {
    if (adBusy) return;
    adBusy = true;
    adToastText.textContent = label;
    adToast.classList.remove('hidden');
    setTimeout(() => {
      adToast.classList.add('hidden');
      adBusy = false;
      callback();
    }, 520);
  }

  // ---------- 逻辑更新 ----------
  function isInMercuryRiver(y) {
    if (!state.riverBands || state.riverBands.length === 0) return false;
    return state.riverBands.some((b) => Math.abs(y - b.y) <= b.halfH);
  }

  function updatePlayer(dt) {
    const p = state.player;
    let mx = joystick.dx;
    let my = joystick.dy;

    if (!joystick.active) {
      let kx = 0;
      let ky = 0;
      if (keys.ArrowLeft || keys.KeyA) kx -= 1;
      if (keys.ArrowRight || keys.KeyD) kx += 1;
      if (keys.ArrowUp || keys.KeyW) ky -= 1;
      if (keys.ArrowDown || keys.KeyS) ky += 1;
      if (kx || ky) {
        const len = Math.hypot(kx, ky);
        mx = kx / len;
        my = ky / len;
      }
    }

    const riverSlow = isInMercuryRiver(p.y) ? 0.72 : 1;
    p.vx = mx * p.baseSpeed * riverSlow;
    p.vy = my * p.baseSpeed * riverSlow;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToArena(p, p.radius + 4);

    if (Math.abs(mx) > 0.08 || Math.abs(my) > 0.08) {
      const len = Math.hypot(mx, my);
      p.facingX = mx / len;
      p.facingY = my / len;
    }

    // 随身血条白色残影缓降
    if (p.hpGhost > p.hp) {
      p.hpGhost = Math.max(p.hp, p.hpGhost - p.maxHp * 0.9 * dt);
    } else {
      p.hpGhost = p.hp;
    }

    state.camera.x += (p.x - state.camera.x) * Math.min(1, dt * 8.5);
    state.camera.y += (p.y - state.camera.y) * Math.min(1, dt * 8.5);

    if (state.invulnTimer > 0) state.invulnTimer -= dt;

    const halberdLv = state.skills.general_halberd || 0;
    p.halberdTimer -= dt;
    if (p.halberdTimer <= 0) {
      p.halberdTimer = Math.max(0.45, 0.9 - halberdLv * 0.08);
      performHalberdSlash();
    }

    if ((state.skills.mohist_turret || 0) > 0) {
      p.turretTimer -= dt;
      if (p.turretTimer <= 0) { p.turretTimer = 4.0; spawnTurretAt(p.x, p.y); }
    }

    const mercuryLv = state.skills.mohist_mercury || 0;
    if (mercuryLv > 0) {
      p.mercuryTimer -= dt;
      if (p.mercuryTimer <= 0) {
        p.mercuryTimer = Math.max(1.7, 3.3 - mercuryLv * 0.3);
        spawnMercuryPool(p.x, p.y);
      }
    }
  }

  function performHalberdSlash() {
    const p = state.player;
    const lv = state.skills.general_halberd || 0;
    const nearest = findNearestEnemy(p.x, p.y, 180 + lv * 18);
    const angle = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : Math.atan2(p.facingY, p.facingX);
    const isFull = lv >= 5;
    const arc = isFull ? Math.PI * 2 : (Math.PI * (94 + lv * 28)) / 180;
    const radius = 66 + lv * 13 + (p.radius - p.baseRadius) * 1.3;
    const dmg = Math.round(19 * Math.pow(1.35, lv));
    const knock = 128 + lv * 32;

    state.slashes.push({ x: p.x, y: p.y, angle, arc, radius, life: 0.17, maxLife: 0.17, color: lv > 0 ? '#f0b941' : '#f4a261', isFull });
    SFX.swing();
    if (isFull) addShake(2.8);

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (dist(p.x, p.y, e.x, e.y) > radius + e.radius) continue;
      if (!isFull) {
        let diff = Math.atan2(e.y - p.y, e.x - p.x) - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > arc * 0.55) continue;
      }
      const ka = Math.atan2(e.y - p.y, e.x - p.x);
      damageEnemy(e, dmg, 'halberd', Math.cos(ka) * knock, Math.sin(ka) * knock, true);
    }

    // 双系合击【机关旋刃】：每次挥戈甩出 2 道高速青铜弹射刃
    if ((state.skills.duo_ricochet_blade || 0) > 0) {
      for (const offset of [-0.36, 0.36]) {
        const a = angle + offset;
        state.projectiles.push({
          kind: 'blade',
          x: p.x + Math.cos(a) * 18,
          y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 360,
          vy: Math.sin(a) * 360,
          dmg: Math.round(24 + lv * 7),
          pierce: 1,
          bouncesLeft: 3,
          hitSet: new Set(),
          life: 1.8,
          color: '#38d9a9',
          srcKey: 'duo_blade'
        });
      }
    }
  }

  function updateAllies(dt) {
    const p = state.player;
    const infLv = state.skills.legion_infantry || 0;
    const xbowLv = state.skills.legion_crossbow || 0;
    const bannerLv = state.skills.legion_banner || 0;
    const haste = 1 + bannerLv * 0.2;
    const isWedge = bannerLv >= 5 && Math.hypot(p.vx, p.vy) > 25;
    const moveAngle = Math.atan2(p.facingY, p.facingX);

    const hasVenom = (state.skills.duo_venom_legion || 0) > 0;
    const infList = state.allies.filter((a) => a.kind === 'infantry');
    const xbowList = state.allies.filter((a) => a.kind === 'crossbow');

    infList.forEach((a, idx) => {
      if (a.respawnTimer > 0) {
        a.respawnTimer -= dt;
      }
      let tx;
      let ty;
      if (isWedge) {
        const row = Math.floor(idx / 2);
        const side = idx % 2 === 0 ? 1 : -1;
        const forward = 48 - row * 18;
        const lateral = side * (16 + row * 14);
        tx = p.x + Math.cos(moveAngle) * forward - Math.sin(moveAngle) * lateral;
        ty = p.y + Math.sin(moveAngle) * forward + Math.cos(moveAngle) * lateral;
      } else {
        const orbitAng = state.elapsed * 0.72 + (idx * Math.PI * 2) / Math.max(1, infList.length);
        const r = p.radius + 32 + (infList.length > 8 ? 8 : 0);
        tx = p.x + Math.cos(orbitAng) * r;
        ty = p.y + Math.sin(orbitAng) * r;
      }
      a.x += (tx - a.x) * Math.min(1, dt * 8.5);
      a.y += (ty - a.y) * Math.min(1, dt * 8.5);
      clampToArena(a, 12);
      if (a.respawnTimer > 0) return; // 挡箭虚影重塑期不攻击

      a.cd -= dt * haste;
      if (a.hitCd > 0) a.hitCd -= dt;

      if (isWedge && a.hitCd <= 0) {
        for (let i = 0; i < state.enemies.length; i++) {
          const e = state.enemies[i];
          if (dist(a.x, a.y, e.x, e.y) < e.radius + 11) {
            a.hitCd = 0.38;
            damageEnemy(e, 15 + infLv * 4, 'legion_charge', Math.cos(moveAngle) * 240, Math.sin(moveAngle) * 240, false);
            if (hasVenom) { e.slowTimer = 1.4; damageEnemy(e, 10, 'duo_venom', 0, 0, false); }
            break;
          }
        }
      }

      if (a.cd <= 0) {
        const target = findNearestEnemy(a.x, a.y, 46);
        if (target) {
          a.cd = 0.66;
          const ka = Math.atan2(target.y - a.y, target.x - a.x);
          state.slashes.push({ x: a.x, y: a.y, angle: ka, arc: Math.PI * 0.45, radius: 26, life: 0.1, maxLife: 0.1, color: hasVenom ? '#4dabf7' : '#e0533c', isFull: false });
          damageEnemy(target, 12 + infLv * 3, 'legion_infantry', Math.cos(ka) * 85, Math.sin(ka) * 85, false);
          if (hasVenom) { target.slowTimer = 1.4; damageEnemy(target, 10, 'duo_venom', 0, 0, false); }
        }
      }
    });

    xbowList.forEach((a, idx) => {
      const spread = (idx - (xbowList.length - 1) / 2) * 0.46;
      const rearAng = moveAngle + Math.PI + spread;
      const r = p.radius + 46 + (idx % 2) * 10;
      a.x += (p.x + Math.cos(rearAng) * r - a.x) * Math.min(1, dt * 6.5);
      a.y += (p.y + Math.sin(rearAng) * r - a.y) * Math.min(1, dt * 6.5);
      clampToArena(a, 12);
      a.cd -= dt * haste;
      if (a.cd <= 0) {
        const target = findNearestEnemy(a.x, a.y, 265);
        if (target) {
          a.cd = 1.15;
          const ang = Math.atan2(target.y - a.y, target.x - a.x);
          state.projectiles.push({
            x: a.x, y: a.y, vx: Math.cos(ang) * 390, vy: Math.sin(ang) * 390,
            dmg: 12 + xbowLv * 4, pierce: 1 + Math.floor(xbowLv / 2),
            hitSet: new Set(), life: 1.0, color: '#fff9db', srcKey: 'legion_crossbow'
          });
          SFX.crossbow();
        }
      }
    });
  }

  function updateMohistGear(dt) {
    const turretLv = state.skills.mohist_turret || 0;
    const kiteLv = state.skills.mohist_kite || 0;

    for (let i = state.turrets.length - 1; i >= 0; i--) {
      const t = state.turrets[i];
      t.life -= dt;
      if (t.life <= 0) { state.turrets.splice(i, 1); continue; }
      t.cd -= dt;
      const target = findNearestEnemy(t.x, t.y, 245);
      if (target) {
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.cd <= 0) {
          t.cd = Math.max(0.28, 0.56 - turretLv * 0.05);
          state.projectiles.push({
            x: t.x, y: t.y, vx: Math.cos(t.angle) * 370, vy: Math.sin(t.angle) * 370,
            dmg: 12 + turretLv * 4, pierce: 1, hitSet: new Set(),
            life: 0.9, color: '#38d9a9', srcKey: 'mohist_turret'
          });
          SFX.crossbow();
        }
      } else {
        t.angle += dt * 1.2;
      }
    }

    if (turretLv >= 5 && state.turrets.length >= 2 && Math.random() < dt * 7) {
      for (let i = 0; i < state.turrets.length; i++) {
        const a = state.turrets[i];
        const b = state.turrets[(i + 1) % state.turrets.length];
        if (dist(a.x, a.y, b.x, b.y) > 360) continue;
        state.lightningLinks.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, life: 0.14 });
        for (let k = 0; k < state.enemies.length; k++) {
          const e = state.enemies[k];
          if (pointToSegmentDist(e.x, e.y, a.x, a.y, b.x, b.y) <= e.radius + 10) {
            damageEnemy(e, 14, 'mohist_turret', 0, 0, false);
          }
        }
      }
    }

    state.kites.forEach((k) => {
      k.orbitAngle += dt * 1.15;
      k.x = state.player.x + Math.cos(k.orbitAngle) * k.orbitR;
      k.y = state.player.y + Math.sin(k.orbitAngle) * k.orbitR * 0.85;
      k.cd -= dt;
      if (k.cd <= 0) {
        const target = findDensestEnemyCluster(k.x, k.y, 320);
        if (target) {
          k.cd = Math.max(1.5, 2.5 - kiteLv * 0.18);
          state.bombs.push({ sx: k.x, sy: k.y, tx: target.x, ty: target.y, t: 0, dur: 0.48, dmg: 28 + kiteLv * 12, r: 54 + kiteLv * 8 });
        }
      }
    });

    for (let i = state.bombs.length - 1; i >= 0; i--) {
      const b = state.bombs[i];
      b.t += dt;
      if (b.t >= b.dur) {
        SFX.explosion();
        addShake(3.2);
        spawnParticles(b.tx, b.ty, '#ff922b', 14, 130);
        state.shockwaves.push({ x: b.tx, y: b.ty, r: 8, maxR: b.r, life: 0.22, maxLife: 0.22, color: '#ff922b' });
        for (let j = 0; j < state.enemies.length; j++) {
          const e = state.enemies[j];
          if (dist(b.tx, b.ty, e.x, e.y) <= b.r + e.radius) {
            const ang = Math.atan2(e.y - b.ty, e.x - b.tx);
            damageEnemy(e, b.dmg, 'mohist_kite', Math.cos(ang) * 140, Math.sin(ang) * 140, false);
          }
        }
        state.bombs.splice(i, 1);
      }
    }

    for (let i = state.mercuryPools.length - 1; i >= 0; i--) {
      const m = state.mercuryPools[i];
      m.life -= dt;
      if (m.life <= 0) { state.mercuryPools.splice(i, 1); continue; }
      m.tickCd -= dt;
      const doTick = m.tickCd <= 0;
      if (doTick) m.tickCd = 0.42;
      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (dist(m.x, m.y, e.x, e.y) <= m.r + e.radius) {
          e.slowTimer = 0.35;
          if (doTick) damageEnemy(e, m.dmg, 'mohist_mercury', 0, 0, false);
        }
      }
    }
  }

  function updateTrapsAndWarnZones(dt) {
    const p = state.player;
    // 第 2 关：地面暗弩陷阱格
    state.traps.forEach((tr) => {
      tr.timer -= dt;
      if (tr.timer <= 0) {
        if (tr.state === 'idle') {
          tr.state = 'warn';
          tr.timer = 1.05;
        } else if (tr.state === 'warn') {
          tr.state = 'active';
          tr.timer = 0.4;
          SFX.crossbow();
          // 发射十字 4 向暗弩毒矢（降速 15%，黑边猩红尖锥）
          for (let k = 0; k < 4; k++) {
            const a = k * (Math.PI / 2);
            state.enemyBullets.push({ x: tr.x, y: tr.y, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195, dmg: 12, life: 1.7, kind: 'dart' });
          }
          if (Math.abs(p.x - tr.x) < tr.size * 0.55 && Math.abs(p.y - tr.y) < tr.size * 0.55) {
            hurtPlayer(14);
          }
        } else {
          tr.state = 'idle';
          tr.timer = 3.2;
        }
      }
    });

    // 通用延时预警区（砸地圈 / 陨落圈 / 飞剑瞄准线）
    for (let i = state.warnZones.length - 1; i >= 0; i--) {
      const z = state.warnZones[i];
      z.timer -= dt;
      if (z.timer <= 0) {
        if (z.onTrigger) z.onTrigger();
        state.warnZones.splice(i, 1);
      }
    }
  }

  function updateProjectiles(dt) {
    const hasCritXbow = (state.skills.duo_crit_crossbow || 0) > 0;
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0) { state.projectiles.splice(i, 1); continue; }
      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (e.dead || pr.hitSet.has(e)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) <= e.radius + (pr.kind === 'blade' ? 8 : 5)) {
          pr.hitSet.add(e);
          const ang = Math.atan2(pr.vy, pr.vx);
          const allowCrit = hasCritXbow && pr.srcKey === 'legion_crossbow';
          const isCritBlast = allowCrit && Math.random() < calcPlayerCritChance();
          damageEnemy(e, isCritBlast ? pr.dmg * 1.9 : pr.dmg, pr.srcKey, Math.cos(ang) * 55, Math.sin(ang) * 55, false);

          // 双系合击【爆裂秦弩】：暴击炸开金色范围破片
          if (isCritBlast) {
            state.shockwaves.push({ x: e.x, y: e.y, r: 6, maxR: 52, life: 0.2, maxLife: 0.2, color: '#ffe066' });
            spawnParticles(e.x, e.y, '#ffe066', 8, 105);
            for (let k = 0; k < state.enemies.length; k++) {
              const oe = state.enemies[k];
              if (oe !== e && !oe.dead && dist(e.x, e.y, oe.x, oe.y) <= 52 + oe.radius) {
                damageEnemy(oe, Math.round(pr.dmg * 0.85), 'duo_xbow_blast', 0, 0, false);
              }
            }
          }

          // 双系合击【机关旋刃】：自动弹射下一目标
          if (pr.kind === 'blade' && pr.bouncesLeft > 0) {
            let nextTarget = null;
            let bestD = 220;
            for (let k = 0; k < state.enemies.length; k++) {
              const oe = state.enemies[k];
              if (!oe.dead && !pr.hitSet.has(oe)) {
                const d = dist(pr.x, pr.y, oe.x, oe.y);
                if (d < bestD) { bestD = d; nextTarget = oe; }
              }
            }
            if (nextTarget) {
              pr.bouncesLeft--;
              const na = Math.atan2(nextTarget.y - pr.y, nextTarget.x - pr.x);
              pr.vx = Math.cos(na) * 360;
              pr.vy = Math.sin(na) * 360;
              break;
            }
          }

          pr.pierce--;
          if (pr.pierce <= 0) { state.projectiles.splice(i, 1); break; }
        }
      }
    }

    const p = state.player;
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || Math.abs(b.x) > state.arenaHalfW || Math.abs(b.y) > state.arenaHalfH) {
        state.enemyBullets.splice(i, 1);
        continue;
      }

      // 兵家护卫步兵替主格挡敌方飞行道具（挡完虚影重塑 3.5s）
      let blocked = false;
      for (let aIdx = 0; aIdx < state.allies.length; aIdx++) {
        const ally = state.allies[aIdx];
        if (ally.kind !== 'infantry' || ally.respawnTimer > 0) continue;
        if (dist(b.x, b.y, ally.x, ally.y) <= 11 + (b.r || 5)) {
          ally.respawnTimer = 3.5;
          spawnParticles(ally.x, ally.y, '#8ff0d2', 6, 80);
          addFloatText(ally.x, ally.y - 10, '挡箭', '#8ff0d2', 10, -32);
          state.enemyBullets.splice(i, 1);
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      if (dist(b.x, b.y, p.x, p.y) <= p.radius + (b.r || 5)) {
        hurtPlayer(b.dmg);
        state.enemyBullets.splice(i, 1);
      }
    }
  }

  function pickWeightedEnemy(pool) {
    const entries = Object.entries(pool);
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let r = Math.random() * total;
    for (const [id, w] of entries) {
      r -= w;
      if (r <= 0) return id;
    }
    return entries[0][0];
  }

  function updateSpawner(dt) {
    const stage = getStage(state.stageIndex);
    if (state.bossSpawned) {
      // Boss 战期间定时伴生少量小怪（供技能充能）与回血【醴泉玉爵】
      state.bossAddTimer -= dt;
      if (state.bossAddTimer <= 0 && state.enemies.length < 18) {
        state.bossAddTimer = 5.0;
        const lastWave = stage.waves[stage.waves.length - 1];
        for (let i = 0; i < 2; i++) {
          spawnEnemy(pickWeightedEnemy(lastWave.pool), undefined, undefined, lastWave.hpScale * 0.85);
        }
      }
      state.bossHealTimer -= dt;
      if (state.bossHealTimer <= 0) {
        state.bossHealTimer = 11.0;
        const rx = (Math.random() - 0.5) * (state.arenaHalfW * 1.45);
        const ry = (Math.random() - 0.5) * (state.arenaHalfH * 1.45);
        state.gems.push({ x: rx, y: ry, kind: 'heal', xp: 0, r: 10 });
        showBanner('大殿出现【醴泉玉爵】，走位拾取回血！', 2.2);
      }
      return;
    }

    if (!state.eliteSpawned && state.elapsed >= stage.eliteTime) {
      state.eliteSpawned = true;
      spawnEnemy('elite', undefined, undefined, 1 + state.stageIndex * 0.25);
      showBanner('警告：百戏大力士俑现身！击败掉落虎符匣', 2.8);
      addShake(4);
    }

    if (state.elapsed >= stage.bossTime) {
      state.bossSpawned = true;
      state.enemies = state.enemies.filter((e) => e.isElite);
      const boss = spawnEnemy(stage.bossId, state.player.x, state.player.y - 250, 1);
      bossTitleEl.textContent = boss.name;
      bossHud.classList.remove('hidden');
      SFX.bossHorn();
      showBanner(`镇关首领登场：${boss.name}！`, 3.4);
      addShake(6.5);
      return;
    }

    state.relicTimer -= dt;
    if (state.relicTimer <= 0) {
      state.relicTimer = (state.skills.legion_infantry || 0) > 0 ? 6.2 : 9.8;
      spawnRelicAroundPlayer(145, 310);
    }

    const wave = stage.waves.find((w) => state.elapsed >= w.start && state.elapsed < w.end) || stage.waves[stage.waves.length - 1];
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.enemies.length < C.MAX_ENEMIES) {
      state.spawnTimer = wave.interval;
      const batch = state.elapsed > stage.bossTime * 0.55 ? 2 : 1;
      for (let i = 0; i < batch; i++) {
        spawnEnemy(pickWeightedEnemy(wave.pool), undefined, undefined, wave.hpScale);
      }
    }
  }

  function updateEnemies(dt) {
    const p = state.player;
    const generalLv = state.skills.general_rank || 0;
    const bashDmg = generalLv > 0 ? 12 + generalLv * 8 : 0;

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.dead) { state.enemies.splice(i, 1); continue; }

      if (e.flash > 0) e.flash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.hitByPlayerCd > 0) e.hitByPlayerCd -= dt;

      const riverSlow = isInMercuryRiver(e.y) ? 0.65 : 1;
      const slowMul = (e.slowTimer > 0 ? 0.6 : 1) * riverSlow;

      if (e.isBoss) {
        updateBossAI(e, dt, slowMul);
      } else {
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        const dToP = dist(e.x, e.y, p.x, p.y);
        if (e.isRanged && dToP < 210 && dToP > 110) {
          e.vx *= 0.85;
          e.vy *= 0.85;
        } else {
          const sp = e.speed * slowMul;
          e.vx += (Math.cos(ang) * sp - e.vx) * Math.min(1, dt * 6);
          e.vy += (Math.sin(ang) * sp - e.vy) * Math.min(1, dt * 6);
        }

        // 远程杂兵攻击（敌方弹幕降速 15% + 高危形态区分）
        if (e.isRanged) {
          e.rangedCd -= dt;
          if (e.rangedCd <= 0 && dToP < 310) {
            e.rangedCd = e.id === 'alchemist' ? 2.7 : 2.3;
            const speed = e.id === 'alchemist' ? 120 : 178;
            state.enemyBullets.push({
              x: e.x, y: e.y,
              vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
              dmg: e.id === 'alchemist' ? 14 : 11,
              life: 2.6,
              r: e.id === 'alchemist' ? 7 : 6,
              kind: e.id === 'thrower' ? 'saw' : 'orb',
              color: e.id === 'alchemist' ? '#c084fc' : '#ff1e38'
            });
          }
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      clampToArena(e, e.radius + 4);

      if (!e.isBoss && i % 2 === 0 && state.enemies.length < 95) {
        for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
          const o = state.enemies[j];
          const dx = e.x - o.x;
          const dy = e.y - o.y;
          const minD = e.radius + o.radius - 2;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0 && d2 < minD * minD) {
            const d = Math.sqrt(d2);
            const push = (minD - d) * 0.25;
            e.x += (dx / d) * push;
            e.y += (dy / d) * push;
          }
        }
      }

      // 主角碰撞（若 Boss 正在跃空跳过碰撞）
      if (!e.jumpOffset || e.jumpOffset < 18) {
        if (dist(e.x, e.y, p.x, p.y) <= e.radius + p.radius) {
          if (generalLv > 0 && !e.isBoss && e.hitByPlayerCd <= 0) {
            e.hitByPlayerCd = 0.45;
            const ka = Math.atan2(e.y - p.y, e.x - p.x);
            damageEnemy(e, bashDmg, 'general_bash', Math.cos(ka) * 260, Math.sin(ka) * 260, false);
          }
          hurtPlayer(e.dmg);
        }
      }
    }
  }

  function updateBossAI(boss, dt, slowMul) {
    const p = state.player;
    boss.aiTimer -= dt;

    // ===== Boss 1：秦陵铜车马 =====
    if (boss.id === 'boss_chariot') {
      if (boss.aiState === 'chase') {
        const ang = Math.atan2(p.y - boss.y, p.x - boss.x);
        boss.vx += (Math.cos(ang) * boss.speed * slowMul - boss.vx) * Math.min(1, dt * 4);
        boss.vy += (Math.sin(ang) * boss.speed * slowMul - boss.vy) * Math.min(1, dt * 4);
        if (boss.aiTimer <= 0) {
          boss.aiState = 'windup'; boss.aiTimer = 1.15; boss.chargeAngle = ang;
          boss.vx = 0; boss.vy = 0; boss.chargeLen = Math.min(390, dist(boss.x, boss.y, p.x, p.y) + 160);
        }
      } else if (boss.aiState === 'windup') {
        if (boss.aiTimer <= 0) {
          boss.aiState = 'charge'; boss.aiTimer = 0.72;
          boss.vx = Math.cos(boss.chargeAngle) * 430; boss.vy = Math.sin(boss.chargeAngle) * 430;
          SFX.shockwave(); addShake(5);
        }
      } else if (boss.aiState === 'charge') {
        if (boss.aiTimer <= 0) {
          boss.aiState = 'recover'; boss.aiTimer = 1.15; boss.vx *= 0.2; boss.vy *= 0.2;
          addShake(4);
          const baseAng = Math.atan2(p.y - boss.y, p.x - boss.x);
          for (let k = -2; k <= 2; k++) {
            const a = baseAng + k * 0.24;
            state.enemyBullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 174, vy: Math.sin(a) * 174, dmg: 14, life: 2.5, kind: 'dart' });
          }
          SFX.crossbow();
        }
      } else {
        boss.vx *= 0.9; boss.vy *= 0.9;
        if (boss.aiTimer <= 0) { boss.aiState = 'chase'; boss.aiTimer = 2.0; }
      }
      return;
    }

    // ===== Boss 2：扛鼎霸王力士俑 =====
    if (boss.id === 'boss_titan') {
      if (boss.aiState === 'chase') {
        const ang = Math.atan2(p.y - boss.y, p.x - boss.x);
        boss.vx += (Math.cos(ang) * boss.speed * slowMul - boss.vx) * Math.min(1, dt * 4);
        boss.vy += (Math.sin(ang) * boss.speed * slowMul - boss.vy) * Math.min(1, dt * 4);
        if (boss.aiTimer <= 0) {
          boss.aiState = 'jump'; boss.aiTimer = 1.1; boss.jumpSx = boss.x; boss.jumpSy = boss.y;
          boss.jumpTx = p.x; boss.jumpTy = p.y; boss.vx = 0; boss.vy = 0;
          state.warnZones.push({ kind: 'circle', x: p.x, y: p.y, r: 92, timer: 1.1, maxTimer: 1.1, color: '#ff6b4a' });
          SFX.swordCharge();
        }
      } else if (boss.aiState === 'jump') {
        const prog = clamp(1 - boss.aiTimer / 1.1, 0, 1);
        boss.x = boss.jumpSx + (boss.jumpTx - boss.jumpSx) * prog;
        boss.y = boss.jumpSy + (boss.jumpTy - boss.jumpSy) * prog;
        boss.jumpOffset = Math.sin(prog * Math.PI) * 90;
        if (boss.aiTimer <= 0) {
          boss.jumpOffset = 0; boss.aiState = 'recover'; boss.aiTimer = 1.3;
          SFX.explosion(); addShake(8);
          state.shockwaves.push({ x: boss.x, y: boss.y, r: 16, maxR: 112, life: 0.34, maxLife: 0.34, color: '#ff6b4a' });
          if (dist(p.x, p.y, boss.x, boss.y) <= 95 + p.radius) hurtPlayer(24);
          // 环形抛出黑边猩红火球鼎（降速 15%）
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI * 2) / 8;
            state.enemyBullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 157, vy: Math.sin(a) * 157, dmg: 14, life: 2.6, r: 7, kind: 'orb' });
          }
        }
      } else {
        boss.vx *= 0.9; boss.vy *= 0.9;
        if (boss.aiTimer <= 0) { boss.aiState = 'chase'; boss.aiTimer = 2.1; }
      }
      return;
    }

    // ===== Boss 3：护陵机关玄鸟 =====
    if (boss.id === 'boss_bird') {
      if (boss.aiState === 'chase') {
        const ang = Math.atan2(p.y - boss.y, p.x - boss.x);
        boss.vx += (Math.cos(ang) * boss.speed * slowMul - boss.vx) * Math.min(1, dt * 4);
        boss.vy += (Math.sin(ang) * boss.speed * slowMul - boss.vy) * Math.min(1, dt * 4);
        if (boss.aiTimer <= 0) {
          boss.aiState = 'swoop'; boss.aiTimer = 0.95; boss.chargeAngle = ang;
          boss.vx = Math.cos(ang) * 320; boss.vy = Math.sin(ang) * 320;
          boss.bombTick = 0.16; SFX.bossHorn();
        }
      } else if (boss.aiState === 'swoop') {
        boss.bombTick -= dt;
        if (boss.bombTick <= 0) {
          boss.bombTick = 0.22;
          const bx = boss.x; const by = boss.y;
          state.warnZones.push({
            kind: 'circle', x: bx, y: by, r: 58, timer: 0.72, maxTimer: 0.72, color: '#74c0fc',
            onTrigger: () => {
              SFX.explosion(); addShake(4);
              spawnParticles(bx, by, '#74c0fc', 10, 110);
              if (dist(p.x, p.y, bx, by) <= 58 + p.radius) hurtPlayer(16);
            }
          });
        }
        if (boss.aiTimer <= 0) {
          boss.aiState = 'recover'; boss.aiTimer = 1.1; boss.vx *= 0.25; boss.vy *= 0.25;
          // 旋转十字青铜风刃（黑边猩红飞轮，降速 15%）
          const base = state.elapsed * 2;
          for (let k = 0; k < 12; k++) {
            const a = base + (k * Math.PI * 2) / 12;
            state.enemyBullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 166, vy: Math.sin(a) * 166, dmg: 14, life: 2.6, kind: 'saw' });
          }
        }
      } else {
        boss.vx *= 0.9; boss.vy *= 0.9;
        if (boss.aiTimer <= 0) { boss.aiState = 'chase'; boss.aiTimer = 1.85; }
      }
      return;
    }

    // ===== 终极 Boss 4：镇陵十二金人 · 玄甲巨神（双阶段） =====
    if (boss.id === 'boss_colossus') {
      const enraged = boss.hp < boss.maxHp * 0.5;
      if (enraged && !boss.enragedTriggered) {
        boss.enragedTriggered = true;
        SFX.bossHorn(); addShake(9);
        showBanner('巨神狂暴！金甲盾卫护驾！', 3.2);
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI * 2) / 4;
          spawnEnemy('colossus_guard', boss.x + Math.cos(a) * 78, boss.y + Math.sin(a) * 78, 1);
        }
        for (let k = 0; k < 16; k++) {
          const a = (k * Math.PI * 2) / 16;
          state.enemyBullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 215, vy: Math.sin(a) * 215, dmg: 16, life: 2.6, kind: 'sword' });
        }
      }

      if (boss.aiState === 'chase') {
        const ang = Math.atan2(p.y - boss.y, p.x - boss.x);
        boss.vx += (Math.cos(ang) * boss.speed * (enraged ? 1.25 : 1) * slowMul - boss.vx) * Math.min(1, dt * 4);
        boss.vy += (Math.sin(ang) * boss.speed * (enraged ? 1.25 : 1) * slowMul - boss.vy) * Math.min(1, dt * 4);
        if (boss.aiTimer <= 0) {
          boss.vx = 0; boss.vy = 0;
          if (Math.random() < 0.5) {
            // 技能 1：泰山压顶 3 连金色天罚圈
            boss.aiState = 'cast'; boss.aiTimer = 1.6;
            for (let k = 0; k < 3; k++) {
              const tx = p.x + (Math.random() - 0.5) * 140;
              const ty = p.y + (Math.random() - 0.5) * 140;
              const delay = 0.85 + k * 0.25;
              state.warnZones.push({
                kind: 'circle', x: tx, y: ty, r: 74, timer: delay, maxTimer: delay, color: '#ffdf6b',
                onTrigger: () => {
                  SFX.explosion(); addShake(6);
                  spawnParticles(tx, ty, '#f0b941', 14, 140);
                  state.shockwaves.push({ x: tx, y: ty, r: 10, maxR: 78, life: 0.25, maxLife: 0.25, color: '#f0b941' });
                  if (dist(p.x, p.y, tx, ty) <= 74 + p.radius) hurtPlayer(20);
                }
              });
            }
          } else {
            // 技能 2：始皇剑阵（8柄飞剑拉细红线依次飞刺）
            boss.aiState = 'cast'; boss.aiTimer = 1.5;
            SFX.swordCharge();
            const count = enraged ? 10 : 8;
            const aimAng = Math.atan2(p.y - boss.y, p.x - boss.x);
            for (let k = 0; k < count; k++) {
              const oa = (k * Math.PI * 2) / count;
              const sx = boss.x + Math.cos(oa) * 66;
              const sy = boss.y + Math.sin(oa) * 66;
              const fireAng = aimAng + (k - count / 2) * 0.14;
              state.warnZones.push({
                kind: 'line', x1: sx, y1: sy, x2: sx + Math.cos(fireAng) * 320, y2: sy + Math.sin(fireAng) * 320,
                timer: 0.78 + k * 0.06, maxTimer: 0.78 + k * 0.06,
                onTrigger: () => {
                  SFX.crossbow();
                  state.enemyBullets.push({ x: sx, y: sy, vx: Math.cos(fireAng) * 320, vy: Math.sin(fireAng) * 320, dmg: 16, life: 1.9, kind: 'sword' });
                }
              });
            }
          }
        }
      } else {
        boss.vx *= 0.88; boss.vy *= 0.88;
        if (boss.aiTimer <= 0) { boss.aiState = 'chase'; boss.aiTimer = enraged ? 1.5 : 2.1; }
      }
    }
  }

  function hurtPlayer(rawDmg) {
    if (state.invulnTimer > 0 || state.mode !== 'playing') return;
    const generalLv = state.skills.general_rank || 0;
    const dmgReduction = Math.min(0.42, generalLv * 0.08);
    const dmg = Math.max(2, Math.round(rawDmg * (1 - dmgReduction)));
    state.player.hp = Math.max(0, state.player.hp - dmg);
    state.invulnTimer = 0.58;
    SFX.playerHurt();
    addShake(4.5);
    addFloatText(state.player.x, state.player.y - state.player.radius - 10, `-${dmg}`, '#ff5c4d', 14, -46);

    if (state.player.hp <= 0) {
      if (!state.reviveUsed) {
        state.mode = 'revive';
        joystick.active = false; joystick.dx = 0; joystick.dy = 0;
        reviveOverlay.classList.remove('hidden');
      } else {
        finishGame(false);
      }
    }
  }

  function updatePickupsAndRelics(dt) {
    const p = state.player;
    const magnetR = 82 + (state.skills.general_rank || 0) * 6;

    for (let i = state.gems.length - 1; i >= 0; i--) {
      const g = state.gems[i];
      const d = dist(g.x, g.y, p.x, p.y);
      if (d < magnetR || g.kind === 'chest') {
        if (d < magnetR * 1.45) {
          const pull = g.kind === 'chest' ? 185 : 290;
          g.x += ((p.x - g.x) / Math.max(1, d)) * pull * dt;
          g.y += ((p.y - g.y) / Math.max(1, d)) * pull * dt;
        }
      }
      if (d <= p.radius + g.r + 7) {
        if (g.kind === 'chest') {
          healPlayer(Math.round(p.maxHp * 0.3), '虎符匣回血');
          state.pendingLevelUps++;
          spawnParticles(p.x, p.y, '#f0b941', 16, 120);
          state.gems.splice(i, 1);
          openLevelUpPanel();
          return;
        }
        if (g.kind === 'heal') {
          healPlayer(Math.round(p.maxHp * 0.28), '玉爵回血');
          SFX.xp();
          spawnParticles(p.x, p.y, '#63e6be', 10, 90);
          state.gems.splice(i, 1);
          continue;
        }
        SFX.xp();
        state.gems.splice(i, 1);
        gainXp(g.xp);
        if (state.mode !== 'playing') return;
      }
    }

    for (let i = state.relics.length - 1; i >= 0; i--) {
      const r = state.relics[i];
      r.pulse += dt * 3.2;
      if (dist(r.x, r.y, p.x, p.y) <= p.radius + r.size * 0.78) {
        state.relics.splice(i, 1);
        if ((state.skills.legion_infantry || 0) > 0) {
          if (state.allies.length < C.MAX_LEGION) {
            addAlly('infantry', r.x, r.y);
            healPlayer(10, '+1秦卒 +10血');
            spawnParticles(r.x, r.y, '#e0533c', 9, 85);
          } else {
            healPlayer(20, '满编碎俑 +20血');
            spawnParticles(r.x, r.y, '#63e6be', 9, 85);
          }
          SFX.recruit();
        } else {
          healPlayer(20, '碎俑 +20血');
          SFX.xp();
          spawnParticles(r.x, r.y, '#a79b8e', 8, 85);
        }
      }
    }
  }

  function updateEffects(dt) {
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) bannerToast.classList.add('hidden');
    }
    for (let i = state.slashes.length - 1; i >= 0; i--) {
      state.slashes[i].life -= dt;
      if (state.slashes[i].life <= 0) state.slashes.splice(i, 1);
    }
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (0.2 + (1 - Math.max(0, sw.life / sw.maxLife)) * 0.8);
      if (sw.life <= 0) state.shockwaves.splice(i, 1);
    }
    for (let i = state.lightningLinks.length - 1; i >= 0; i--) {
      state.lightningLinks[i].life -= dt;
      if (state.lightningLinks[i].life <= 0) state.lightningLinks.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vx *= 0.92; pt.vy *= 0.92; pt.rot += pt.vRot * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i--) {
      const f = state.floats[i];
      f.y += f.vy * dt; f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
  }

  function updateHUD() {
    if (!state) return;
    const p = state.player;
    const stage = getStage(state.stageIndex);

    expFill.style.width = `${clamp((p.xp / Math.max(1, p.xpNeed)) * 100, 0, 100)}%`;
    expLabel.textContent = `LV.${p.level} ${RANK_TITLES[getRankIndex()]}`;

    const hpPct = clamp((p.hp / Math.max(1, p.maxHp)) * 100, 0, 100);
    hpFill.style.width = `${hpPct}%`;
    hpFill.style.background = hpPct > 55
      ? 'linear-gradient(90deg, #1aa37d, #38d9a9)'
      : hpPct > 30
        ? 'linear-gradient(90deg, #d99b1e, #ffd43b)'
        : 'linear-gradient(90deg, #b82520, #ff5c4d)';
    hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;

    // 残血屏幕边缘呼吸红光
    if (hpPct < 35 && state.mode === 'playing') {
      lowHpVignette.classList.remove('hidden');
    } else {
      lowHpVignette.classList.add('hidden');
    }

    stageTagEl.textContent = stage.shortName;
    killCountEl.textContent = `击破 ${state.kills}`;
    if (state.allies.length > 0) {
      squadCountEl.classList.remove('hidden');
      squadCountEl.textContent = `秦卒 ${state.allies.length}`;
    } else {
      squadCountEl.classList.add('hidden');
    }

    timerEl.textContent = formatTime(state.elapsed);
    if (state.bossSpawned) {
      phaseBadgeEl.textContent = '首领决战';
      const boss = state.enemies.find((e) => e.isBoss);
      if (boss) {
        bossHud.classList.remove('hidden');
        bossHpFill.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
        bossHpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      }
    } else {
      bossHud.classList.add('hidden');
      const wave = stage.waves.find((w) => state.elapsed >= w.start && state.elapsed < w.end) || stage.waves[stage.waves.length - 1];
      phaseBadgeEl.textContent = wave.phase;
    }
  }

  // ---------- 主循环与流程 ----------
  function loop(now) {
    requestAnimationFrame(loop);
    if (!state) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (state.mode === 'playing') {
      state.elapsed += dt;
      updatePlayer(dt);
      updateAllies(dt);
      updateMohistGear(dt);
      updateTrapsAndWarnZones(dt);
      updateProjectiles(dt);
      updateSpawner(dt);
      updateEnemies(dt);
      updatePickupsAndRelics(dt);
      updateEffects(dt);
      updateHUD();
    }

    RENDERER.renderFrame(ctx, state, getStage(state.stageIndex), joystick, C.WIDTH, C.HEIGHT);
  }

  function startStage(stageIdx, carry = null) {
    SFX.unlock();
    state = createStageState(stageIdx, carry);
    if (carry) {
      syncKitesCount();
    }
    for (let i = 0; i < C.INITIAL_RELICS; i++) spawnRelicAroundPlayer(115, 290);

    startOverlay.classList.add('hidden');
    levelupOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    reviveOverlay.classList.add('hidden');
    resultOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    bossHud.classList.add('hidden');
    lowHpVignette.classList.add('hidden');

    const st = getStage(stageIdx);
    showBanner(`${st.shortName} · ${st.name}`, 2.6);
    updateHUD();
    lastFrameTime = performance.now();

    if (state.pendingLevelUps > 0) {
      openLevelUpPanel();
    }
  }

  function backToMenu() {
    state = createStageState(0, null);
    state.mode = 'menu';
    for (let i = 0; i < 4; i++) spawnRelicAroundPlayer(95, 190);
    hud.classList.add('hidden');
    bossHud.classList.add('hidden');
    lowHpVignette.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    reviveOverlay.classList.add('hidden');
    resultOverlay.classList.add('hidden');
    levelupOverlay.classList.add('hidden');
    startOverlay.classList.remove('hidden');
  }

  function finishGame(isWin) {
    state.mode = 'result';
    joystick.active = false; joystick.dx = 0; joystick.dy = 0;
    hud.classList.add('hidden');
    lowHpVignette.classList.add('hidden');
    reviveOverlay.classList.add('hidden');

    const st = getStage(state.stageIndex);
    const hasNext = isWin && state.stageIndex < STAGES.length - 1;
    if (isWin && !hasNext) {
      resultTitle.textContent = '皇陵平定 · 终极通关！';
      resultSub.textContent = '镇陵十二金人已破，大秦战魂威震千古！';
    } else if (isWin) {
      resultTitle.textContent = `${st.shortName} · 破阵大捷`;
      resultSub.textContent = `${ENEMIES[st.bossId].name}已溃！是否继承流派继续深入？`;
    } else {
      resultTitle.textContent = '战死沙场';
      resultSub.textContent = '陶躯虽碎，下次可换个流派再试。';
    }
    resultTitle.className = isWin ? 'gold-text' : 'danger-text';

    nextStageBtn.classList.toggle('hidden', !hasNext);
    if (hasNext) {
      const nextSt = getStage(state.stageIndex + 1);
      nextStageBtn.textContent = `乘胜追击 · ${nextSt.shortName}《${nextSt.name}》`;
    }

    statTime.textContent = formatTime(state.elapsed);
    statKills.textContent = String(state.kills);
    statLevel.textContent = `LV.${state.player.level}`;
    statRank.textContent = RANK_TITLES[getRankIndex()];

    const labels = {
      halberd: { name: '青铜巨戈', color: '#f0b941' },
      legion_infantry: { name: '护卫步兵俑', color: '#e0533c' },
      legion_crossbow: { name: '秦弩方阵', color: '#ff922b' },
      legion_charge: { name: '锋矢冲锋', color: '#ff6b6b' },
      general_bash: { name: '巨躯冲撞', color: '#ffd43b' },
      general_shock: { name: '震地冲击波', color: '#ffe066' },
      mohist_turret: { name: '墨家连弩塔', color: '#38d9a9' },
      mohist_kite: { name: '公输木鸢', color: '#63e6be' },
      mohist_mercury: { name: '水银毒池', color: '#4dabf7' },
      duo_venom: { name: '合击·淬毒秦军', color: '#74c0fc' },
      duo_xbow_blast: { name: '合击·爆裂秦弩', color: '#ffe066' },
      duo_blade: { name: '合击·机关旋刃', color: '#63e6be' }
    };
    const entries = Object.entries(state.damageStats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((acc, [, v]) => acc + v, 0) || 1;
    dmgBars.innerHTML = entries.length === 0
      ? '<div style="font-size:11px;color:#9c8f7d;">暂无伤害记录</div>'
      : entries.map(([k, v]) => {
          const pct = Math.round((v / total) * 100);
          const meta = labels[k] || { name: k, color: '#f0b941' };
          return `<div class="dmg-row"><div class="dmg-meta"><span>${meta.name}</span><span>${v} (${pct}%)</span></div><div class="dmg-track"><div class="dmg-fill" style="width:${pct}%;background:${meta.color};"></div></div></div>`;
        }).join('');

    resultOverlay.classList.remove('hidden');
  }

  function renderPauseSkills() {
    const owned = SKILLS.filter((s) => (state.skills[s.id] || 0) > 0);
    pauseSkillsEl.innerHTML = owned.length === 0
      ? '<span style="font-size:12px;color:#9c8f7d;">尚未习得名将虎符</span>'
      : owned.map((s) => {
          const meta = ROUTE_META[s.route];
          return `<span class="skill-pill" style="border-color:${meta.color};color:${meta.color};">${s.name} LV.${state.skills[s.id]}</span>`;
        }).join('');
  }

  // ---------- 触控浮动摇杆 ----------
  function toLogicalPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: ((clientX - rect.left) / rect.width) * C.WIDTH, y: ((clientY - rect.top) / rect.height) * C.HEIGHT };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!state || state.mode !== 'playing') return;
    SFX.unlock();
    if (joystick.active) return;
    const pt = toLogicalPos(e.clientX, e.clientY);
    joystick.active = true; joystick.pointerId = e.pointerId;
    joystick.originX = pt.x; joystick.originY = pt.y;
    joystick.curX = pt.x; joystick.curY = pt.y;
    joystick.dx = 0; joystick.dy = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!joystick.active || e.pointerId !== joystick.pointerId) return;
    const pt = toLogicalPos(e.clientX, e.clientY);
    const dx = pt.x - joystick.originX;
    const dy = pt.y - joystick.originY;
    const d = Math.hypot(dx, dy);
    if (d > joystick.maxR) {
      joystick.curX = joystick.originX + (dx / d) * joystick.maxR;
      joystick.curY = joystick.originY + (dy / d) * joystick.maxR;
      joystick.dx = dx / d; joystick.dy = dy / d;
    } else {
      joystick.curX = pt.x; joystick.curY = pt.y;
      joystick.dx = d > 4 ? dx / joystick.maxR : 0;
      joystick.dy = d > 4 ? dy / joystick.maxR : 0;
    }
  });

  function endJoystick(e) {
    if (joystick.active && e.pointerId === joystick.pointerId) {
      joystick.active = false; joystick.pointerId = null; joystick.dx = 0; joystick.dy = 0;
    }
  }
  canvas.addEventListener('pointerup', endJoystick);
  canvas.addEventListener('pointercancel', endJoystick);
  window.addEventListener('keydown', (e) => { keys[e.code] = true; });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  // ---------- 按钮绑定 ----------
  gateBtn.addEventListener('click', tryUnlockGate);
  gateInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlockGate(); });

  startBtn.addEventListener('click', () => startStage(selectedStageIdx, null));
  nextStageBtn.addEventListener('click', () => startStage(state.stageIndex + 1, state));
  retryBtn.addEventListener('click', () => startStage(state.stageIndex, null));
  restartFromPauseBtn.addEventListener('click', () => startStage(state.stageIndex, null));
  backMenuBtn.addEventListener('click', backToMenu);
  resultMenuBtn.addEventListener('click', backToMenu);

  muteBtn.addEventListener('click', () => {
    SFX.unlock();
    muteBtn.textContent = SFX.toggleMute() ? '🔇' : '🔊';
  });

  pauseBtn.addEventListener('click', () => {
    if (!state || state.mode !== 'playing') return;
    state.mode = 'paused';
    joystick.active = false; joystick.dx = 0; joystick.dy = 0;
    renderPauseSkills();
    pauseOverlay.classList.remove('hidden');
  });

  resumeBtn.addEventListener('click', () => {
    if (!state || state.mode !== 'paused') return;
    pauseOverlay.classList.add('hidden');
    state.mode = 'playing';
    lastFrameTime = performance.now();
  });

  rerollBtn.addEventListener('click', () => {
    if (!state || state.rerollsLeft <= 0 || state.mode !== 'levelup') return;
    runMockAd('模拟激励广告：刷新虎符中...', () => {
      state.rerollsLeft--;
      const choices = rollSkillChoices();
      state.currentChoices = choices;
      renderLevelUpCards(choices);
      SFX.levelUp();
    });
  });

  reviveAdBtn.addEventListener('click', () => {
    if (!state || state.mode !== 'revive') return;
    runMockAd('模拟激励广告：重塑陶躯中...', () => {
      state.reviveUsed = true;
      state.player.hp = state.player.maxHp;
      state.player.hpGhost = state.player.maxHp;
      state.invulnTimer = 2.0;
      reviveOverlay.classList.add('hidden');
      state.mode = 'playing';
      state.shockwaves.push({ x: state.player.x, y: state.player.y, r: 20, maxR: 260, life: 0.4, maxLife: 0.4, color: '#38d9a9' });
      state.enemies.forEach((e) => {
        const d = dist(state.player.x, state.player.y, e.x, e.y);
        if (d < 260 && !e.isBoss) {
          const ang = Math.atan2(e.y - state.player.y, e.x - state.player.x);
          e.vx += Math.cos(ang) * 380; e.vy += Math.sin(ang) * 380;
        }
      });
      SFX.victory();
      showBanner('战魂重塑！满血再战！', 2.2);
      lastFrameTime = performance.now();
    });
  });

  giveupBtn.addEventListener('click', () => finishGame(false));

  // 初始化
  if (!checkAccessGate()) {
    startOverlay.classList.add('hidden');
    gateOverlay.classList.remove('hidden');
  }
  state = createStageState(0, null);
  state.mode = 'menu';
  for (let i = 0; i < 4; i++) spawnRelicAroundPlayer(95, 190);
  lastFrameTime = performance.now();
  loop(lastFrameTime);
})();
