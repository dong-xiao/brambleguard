/* Brambleguard — game state, simulation, input and glue. */
(() => {
  'use strict';
  const BG = window.BG;
  const D = BG.data;
  const A = BG.audio;
  const ART = BG.art;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const TAU = Math.PI * 2;
  const SAVE_KEY = 'brambleguard.save.v1';
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  function weightedPick(weights, allowed = null) {
    const keys = Object.keys(weights).filter((k) => weights[k] > 0 && (!allowed || allowed.has(k)));
    if (!keys.length) return null;
    let total = 0;
    for (const k of keys) total += weights[k];
    let r = Math.random() * total;
    for (const k of keys) {
      r -= weights[k];
      if (r <= 0) return k;
    }
    return keys[keys.length - 1];
  }

  function blankHover() {
    return { x: -1, y: -1, cell: null, sun: null, uiSeed: -1, uiTrowel: false, uiTitle: null, uiScene: -1, uiButton: null };
  }

  const G = {
    time: 0,
    elapsed: 0,
    state: 'title',
    mode: 'boss',
    scene: 0,
    sun: 150,
    seedCooldowns: [0, 0, 0, 0, 0, 0],
    selectedSeed: -1,
    trowelMode: false,
    hearth: 100,
    hearthPulse: 0,
    hurtFlash: 0,
    plants: [],
    enemies: [],
    projectiles: [],
    suns: [],
    particles: [],
    rings: [],
    floaters: [],
    mowers: [],
    boss: null,
    telegraphs: [],
    wave: 0,
    waveState: 'intermission',
    waveTimer: 0,
    waveQueue: [],
    waveTotal: 0,
    waveSpawnTimer: 0,
    waveInterval: 1.7,
    skySunTimer: 3.6,
    stats: { kills: 0, plantsPlanted: 0, sunCollected: 0 },
    announce: null,
    titleNotice: { text: '', t: 0 },
    victory: null,
    runSummary: null,
    hover: blankHover(),
    guideOpen: false,
    scorched: [],
    cardFreeze: [0, 0, 0, 0, 0, 0],
    frostTimer: 0,
    save: {
      scenesCleared: [false, false, false, false],
      endlessUnlocked: false,
      bestWave: 0,
      bossWins: 0,
      muted: false,
      selectedScene: 0,
    },
  };
  let audioReady = false;
  let autoPauseOnHide = true;
  function ensureAudio() {
    if (!audioReady) {
      audioReady = true;
      A.setMuted(!!G.save.muted);
      A.ensure();
    } else {
      A.ensure();
    }
  }

  // -------------------------------------------------------------------------
  // Persistence
  // -------------------------------------------------------------------------
  function loadSave() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        const legacyUnlocked = !!data.endlessUnlocked;
        let cleared;
        if (Array.isArray(data.scenesCleared)) {
          cleared = [0, 1, 2, 3].map((i) => !!data.scenesCleared[i]);
        } else if (legacyUnlocked) {
          // Old save had only one boss scene; treat its completed campaign as all four scenes cleared.
          cleared = [true, true, true, true];
        } else if (Number(data.bossWins) > 0) {
          cleared = [true, false, false, false];
        } else {
          cleared = [false, false, false, false];
        }
        const allCleared = cleared.every(Boolean);
        G.save = {
          scenesCleared: cleared,
          endlessUnlocked: !!(legacyUnlocked || allCleared),
          bestWave: Math.max(0, Number(data.bestWave) || 0),
          bossWins: Math.max(0, Number(data.bossWins) || 0),
          muted: !!data.muted,
          selectedScene: Math.max(0, Math.min(3, Math.floor(Number(data.selectedScene) || 0))),
        };
      }
    } catch (_err) { /* storage unavailable */ }
    if (!isSceneUnlocked(G.save.selectedScene)) G.save.selectedScene = highestUnlockedScene();
    A.setMuted(!!G.save.muted);
  }
  function saveGame() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(G.save));
    } catch (_err) { /* ignore */ }
  }
  function sceneDef() {
    return D.SCENES[G.scene] || D.SCENES[0];
  }
  function isSceneUnlocked(i) {
    if (i <= 0) return true;
    if (G.save.endlessUnlocked) return true;
    return !!(G.save.scenesCleared && G.save.scenesCleared[i - 1]);
  }
  function highestUnlockedScene() {
    let best = 0;
    for (let i = 0; i < D.SCENES.length; i++) if (isSceneUnlocked(i)) best = i;
    return best;
  }
  function isCellBlocked(row, col) {
    if (row < 0 || col < 0 || row >= D.LAWN.rows || col >= D.LAWN.cols) return true;
    const scene = sceneDef();
    if (scene.blockedSet && scene.blockedSet.has(row * D.LAWN.cols + col)) return true;
    for (const sc of G.scorched) if (sc.timer > 0 && sc.row === row && sc.col === col) return true;
    return false;
  }

  // -------------------------------------------------------------------------
  // Entity factories and helpers
  // -------------------------------------------------------------------------
  function createMowers() {
    const arr = [];
    for (let i = 0; i < D.LAWN.rows; i++) arr.push({ available: true, active: false, x: D.MOWER_X });
    return arr;
  }

  function createPlant(type, row, col) {
    const def = D.PLANTS[type];
    const c = D.cellCenter(row, col);
    return {
      type, row, col, x: c.x, y: c.y,
      hp: def.hp, maxHp: def.hp,
      phase: Math.random() * TAU,
      fireAnim: 0,
      cooldown: rand(0.25, 0.55),
      altFire: 0,
      prodTimer: def.first || 0,
      prodPulse: 0,
      fuse: def.fuse || 0,
      maxFuse: def.fuse || 0.95,
      flash: 0,
      dead: false,
    };
  }

  function createBoss() {
    const scene = sceneDef();
    return {
      x: D.BOSS_X,
      baseY: D.BOSS_BASE_Y,
      name: scene.bossName,
      maxHp: scene.boss.maxHp,
      hp: scene.boss.maxHp,
      phase: 1,
      dead: false,
      flash: 0,
      pose: null,
      poseTimer: 0,
      stompTimer: scene.boss.prep.stomp,
      boulderTimer: 999,
      addTimer: scene.boss.prep.add,
    };
  }

  function spawnEnemy(type, lane, opts = {}) {
    const def = D.ENEMIES[type];
    const hpMul = opts.hpMul == null ? 1 : opts.hpMul;
    const speedMul = opts.speedMul == null ? 1 : opts.speedMul;
    const biteMul = opts.biteMul == null ? 1 : opts.biteMul;
    const x = opts.x == null ? D.LAWN.right + rand(32, 68) : opts.x;
    const maxHp = Math.max(1, Math.round(def.hp * hpMul));
    const e = {
      type, lane, x, y: D.laneY(lane), r: def.r,
      hp: maxHp, maxHp,
      speed: def.speed * speedMul,
      bite: def.bite * biteMul,
      biteInterval: def.biteInterval,
      biteTimer: rand(0.35, 0.7),
      slowTimer: 0,
      flash: 0,
      phase: rand(0, TAU),
      attacking: false,
      dead: false,
    };
    G.enemies.push(e);
    return e;
  }

  function plantAt(row, col) {
    for (const p of G.plants) if (!p.dead && p.row === row && p.col === col) return p;
    return null;
  }

  function enemiesInLane(lane) {
    const out = [];
    for (const e of G.enemies) if (!e.dead && e.lane === lane) out.push(e);
    return out;
  }

  function resetHover() {
    G.hover = blankHover();
    if (canvas) canvas.style.cursor = 'default';
  }

  function clearRun() {
    G.plants = [];
    G.enemies = [];
    G.projectiles = [];
    G.suns = [];
    G.particles = [];
    G.rings = [];
    G.floaters = [];
    G.telegraphs = [];
    G.mowers = createMowers();
    G.boss = null;
    G.seedCooldowns = [0, 0, 0, 0, 0, 0];
    G.selectedSeed = -1;
    G.trowelMode = false;
    G.hearth = D.HEARTH_MAX;
    G.hearthPulse = 0;
    G.hurtFlash = 0;
    G.stats = { kills: 0, plantsPlanted: 0, sunCollected: 0 };
    G.victory = null;
    G.runSummary = null;
    G.announce = null;
    G.wave = 0;
    G.waveState = 'intermission';
    G.waveTimer = 0;
    G.waveQueue = [];
    G.waveTotal = 0;
    G.waveSpawnTimer = 0;
    G.waveInterval = 1.7;
    G.skySunTimer = D.SKY_SUN.first;
    G.hover = blankHover();
    G.titleNotice = { text: '', t: 0 };
    G.scorched = [];
    G.cardFreeze = [0, 0, 0, 0, 0, 0];
    G.frostTimer = 0;
    if (canvas) canvas.style.cursor = 'default';
  }

  function prepareTitle(sceneIndex) {
    let idx = sceneIndex == null ? Math.floor(Number(G.save.selectedScene) || 0) : Math.floor(Number(sceneIndex) || 0);
    idx = Math.max(0, Math.min(D.SCENES.length - 1, idx));
    if (!isSceneUnlocked(idx)) idx = highestUnlockedScene();
    clearRun();
    const scene = D.SCENES[idx];
    G.state = 'title';
    G.mode = 'boss';
    G.scene = idx;
    G.save.selectedScene = idx;
    G.sun = scene.startSun;
    G.elapsed = 0;
    // a living preview of the selected scene behind the menu
    G.mowers = createMowers();
    const demo = [
      ['sunbloom', 0, 0], ['thornspitter', 1, 2], ['barkwall', 2, 4],
      ['frostbud', 3, 2], ['twinspike', 4, 0], ['emberpod', 2, 7],
    ];
    for (const [type, row, col] of demo) {
      if (isCellBlocked(row, col)) continue;
      const p = createPlant(type, row, col);
      p.prodTimer = 999; p.cooldown = 999; p.fuse = 999;
      G.plants.push(p);
    }
    G.boss = createBoss();
    spawnEnemy('mossling', 1, { x: 782 });
    spawnEnemy('bulwark', 4, { x: 836 });
    for (const e of G.enemies) { e.biteTimer = 999; e.speed = 0; }
    G.hearth = 100;
    G.projectiles = [];
    G.suns = [];
    G.particles = [];
    G.rings = [];
    G.floaters = [];
  }

  function selectTitleScene(i) {
    if (G.state !== 'title') return false;
    i = Math.floor(Number(i));
    if (!D.SCENES[i]) return false;
    if (!isSceneUnlocked(i)) {
      const need = Math.max(0, i - 1);
      const prev = D.SCENES[need];
      const text = i === 1
        ? `Clear ${D.SCENES[0].name} to unlock ${D.SCENES[1].name}.`
        : `Clear ${prev.name} first — ${D.SCENES[i].name} is still locked.`;
      G.titleNotice = { text, t: 3.0 };
      A.sfx.deny();
      return false;
    }
    if (G.scene === i) return true;
    prepareTitle(i);
    saveGame();
    A.sfx.select();
    updateButtons();
    return true;
  }

  function cycleTitleScene(dir) {
    if (G.state !== 'title') return;
    const n = D.SCENES.length;
    let idx = G.scene;
    for (let step = 1; step <= n; step++) {
      idx = (idx + (dir >= 0 ? 1 : -1) + n) % n;
      if (isSceneUnlocked(idx)) {
        if (idx !== G.scene) selectTitleScene(idx);
        return;
      }
    }
  }

  function startSelectedScene() {
    if (G.state !== 'title' && G.state !== 'gameover' && G.state !== 'victory') return;
    startRun('boss', G.scene);
  }

  function startRun(mode, sceneIndex) {
    mode = mode === 'endless' ? 'endless' : 'boss';
    let idx = sceneIndex == null ? G.scene : Math.floor(Number(sceneIndex));
    idx = Math.max(0, Math.min(D.SCENES.length - 1, idx || 0));
    if (mode === 'boss' && !isSceneUnlocked(idx)) return false;
    if (mode === 'endless' && !G.save.endlessUnlocked) return false;
    clearRun();
    G.scene = idx;
    G.save.selectedScene = idx;
    G.mode = mode;
    G.state = 'playing';
    G.elapsed = 0;
    const scene = D.SCENES[idx];
    G.sun = mode === 'endless' ? D.ENDLESS.startSun : scene.startSun;
    G.skySunTimer = D.SKY_SUN.first;
    G.selectedSeed = -1;
    G.trowelMode = false;
    G.hearth = D.HEARTH_MAX;
    G.seedCooldowns = [0, 0, 0, 0, 0, 0];
    G.cardFreeze = [0, 0, 0, 0, 0, 0];
    G.frostTimer = scene.frost ? scene.frost.first : 0;
    G.scorched = [];
    if (mode === 'boss') {
      G.boss = createBoss();
      G.announce = {
        title: scene.bossName.toUpperCase(),
        sub: `Scene ${String(idx + 1).padStart(2, '0')} · ${scene.name} — hold five lanes.`,
        tone: 'gold', t: 0, max: 2.7, big: true,
      };
      A.sfx.roar();
    } else {
      G.boss = createBoss();
      G.boss.dead = true;
      G.boss.hp = 0;
      G.wave = 0;
      G.waveState = 'intermission';
      G.waveTimer = D.ENDLESS.firstDelay;
      G.announce = {
        title: 'ENDLESS SIEGE',
        sub: `${scene.name} · How long can the garden hold?`,
        tone: 'cyan', t: 0, max: 2.5, big: true,
      };
      A.sfx.wave();
    }
    saveGame();
    resetHover();
    updateButtons();
    if (canvas && canvas.focus) { try { canvas.focus({ preventScroll: true }); } catch (_err) { /* ignore */ } }
    return true;
  }

  function tryStartEndlessFromTitle() {
    if (!G.save.endlessUnlocked) {
      G.titleNotice = { text: 'Clear all four scenes to unlock Endless Siege.', t: 2.8 };
      A.sfx.deny();
      return false;
    }
    return startRun('endless', G.scene);
  }

  function retryRun() {
    if (G.state !== 'gameover') return;
    startRun(G.mode === 'endless' ? 'endless' : 'boss', G.scene);
  }

  function returnToTitle() {
    if (G.state === 'title') return;
    if (G.state === 'playing' || G.state === 'paused' || G.state === 'victory' || G.state === 'gameover') {
      saveGame();
    }
    prepareTitle(G.save.selectedScene);
    updateButtons();
  }

  function togglePause() {
    if (G.state === 'playing') {
      G.state = 'paused';
      G.hover = blankHover();
      A.sfx.click();
      updateButtons();
    } else if (G.state === 'paused') {
      G.state = 'playing';
      A.sfx.click();
      updateButtons();
    }
  }

  function toggleMute() {
    G.save.muted = !G.save.muted;
    ensureAudio();
    A.setMuted(!!G.save.muted);
    saveGame();
    updateButtons();
  }

  // -------------------------------------------------------------------------
  // FX helpers
  // -------------------------------------------------------------------------
  function addParticle(p) {
    if (G.particles.length > 520) G.particles.shift();
    G.particles.push(p);
  }
  function addRing(x, y, r0, r1, life, color, width = 3, flat = 1) {
    G.rings.push({ x, y, r0, r1, life, maxLife: life, color, width, flat });
  }
  function addFloater(text, x, y, color, size = 14, life = 0.9, font = 'ui', tracking = 0.3) {
    G.floaters.push({ text, x, y, color: color || D.PAL.gold, size, life, maxLife: life, font, tracking });
  }
  function burstLeaves(x, y, count, colors, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = rand(30, 130) * power;
      addParticle({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(18, 70) * power,
        life: rand(0.45, 0.95), maxLife: 1, size: rand(2.4, 4.6),
        color: pick(colors), kind: Math.random() < 0.55 ? 'leaf' : 'petal',
        rot: rand(0, TAU), spin: rand(-3, 3), gravity: rand(90, 190), drag: 0.8,
      });
    }
  }
  function burstGlow(x, y, count, rgb, color, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = rand(18, 120) * power;
      addParticle({
        x: x + rand(-8, 8), y: y + rand(-8, 8), vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(8, 48),
        life: rand(0.3, 0.75), maxLife: 0.75, size: rand(1.4, 3.4) * power,
        color, rgb, kind: 'glow', gravity: -8, drag: 1.2,
      });
    }
  }
  function burstSparks(x, y, count, color, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = rand(50, 190) * power;
      addParticle({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(0, 40),
        life: rand(0.2, 0.5), maxLife: 0.5, size: rand(1.6, 3.2), color, kind: 'spark', gravity: 120, drag: 1
      });
    }
  }
  function burstRocks(x, y, count, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = rand(-Math.PI, 0), s = rand(60, 220) * power;
      addParticle({
        x: x + rand(-14, 14), y: y + rand(-10, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(0.4, 0.85), maxLife: 0.85, size: rand(2.5, 5.5) * power,
        color: pick(['#5d5147', '#75675a', '#3e352e', '#8c7a67']), kind: 'rock',
        rot: rand(0, TAU), spin: rand(-6, 6), gravity: 620, drag: 0.3, seed: rand(0, 10),
      });
    }
  }
  function smokePuff(x, y, count, size = 8, power = 1) {
    for (let i = 0; i < count; i++) {
      addParticle({
        x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-26, 26), vy: rand(-42, -8) * power,
        life: rand(0.45, 1.0), maxLife: 1.0, size: rand(size * 0.6, size * 1.4), color: 'rgba(178, 190, 178, 0.28)', kind: 'smoke', gravity: -6, drag: 1.4
      });
    }
  }
  function plantFx(x, y, accent) {
    burstLeaves(x, y + 16, 8, ['#6fbf7c', '#4f9a62', accent || '#c9986a', '#a7d49a'], 0.7);
    addRing(x, y + 18, 8, 46, 0.4, accent || D.PAL.mint, 2.4, 0.42);
    burstGlow(x, y - 6, 4, '200, 255, 200', '#e8ffd8', 0.5);
  }
  function enemyHitFx(x, y, color, slow) {
    burstSparks(x, y, 3, color || '#ffe0a0', 0.7);
    if (slow) burstGlow(x, y, 4, '143, 233, 253', '#c9f5ff', 0.6);
  }
  function enemyDieFx(e) {
    const def = D.ENEMIES[e.type];
    const big = e.type === 'bulwark' || e.type === 'goliath';
    burstLeaves(e.x, e.y - 6, big ? 16 : 8, [def.accent, '#8be0b0', '#4f9a62', '#e8dcae'], big ? 1.25 : 0.8);
    burstGlow(e.x, e.y - 10, big ? 10 : 5, '210, 255, 200', '#dbffd0', big ? 1.2 : 0.7);
    smokePuff(e.x, e.y - 6, big ? 5 : 2, big ? 11 : 7, big ? 1.1 : 0.7);
    addRing(e.x, e.y + 8, 6, big ? 60 : 38, big ? 0.5 : 0.34, def.accent, 2.6, 0.5);
  }
  function bossHitFx(b, hitY) {
    const col = [1, 2, 3].includes(b.phase) ? ['255, 180, 84', '255, 138, 92', '255, 95, 128'][b.phase - 1] : '255, 180, 84';
    const yy = hitY == null ? 360 : hitY;
    burstGlow(b.x - 70, yy, 5, col, '#ffe2aa', 0.7);
    burstSparks(b.x - 64, yy, 3, '#ffd28a', 0.7);
  }
  function rockImpactFx(x, y) {
    burstRocks(x, y, 16, 1.2);
    smokePuff(x, y, 7, 13, 1.3);
    addRing(x, y + 10, 8, 86, 0.45, D.PAL.peach, 3.4, 0.46);
    burstLeaves(x, y, 5, ['#4f9a62', '#6fbf7c', '#d9a55f'], 1.1);
  }
  function stompImpactFx(x, y) {
    burstLeaves(x, y, 12, ['#4f9a62', '#6fbf7c', '#d9a55f', '#ffb38f'], 1.3);
    burstRocks(x, y, 6, 0.8);
    smokePuff(x, y, 5, 11, 1.0);
    addRing(x, y + 8, 8, 78, 0.45, D.PAL.rose, 3.4, 0.5);
    addRing(x, y + 8, 4, 44, 0.34, D.PAL.peach, 2.2, 0.5);
  }
  function emberExplosionFx(x, y, radiusX, radiusY) {
    burstGlow(x, y, 26, '255, 150, 80', '#ffd08a', 1.5);
    burstSparks(x, y, 24, '#ffd27a', 1.6);
    burstLeaves(x, y, 10, ['#ff9d7a', '#e7614e', '#ffd166', '#ff7a90'], 1.25);
    smokePuff(x, y, 9, 16, 1.4);
    addRing(x, y, 10, Math.max(radiusX, radiusY) * 1.1, 0.55, '#ffb454', 5, 0.75);
    addRing(x, y, 6, Math.max(radiusX, radiusY) * 0.72, 0.42, '#fff0b4', 3, 0.75);
    burstRocks(x, y, 5, 0.8);
  }
  function updateEffects(dt) {
    for (const p of G.particles) {
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      p.vy = (p.vy || 0) + (p.gravity || 0) * dt;
      const drag = p.drag || 0;
      if (drag) {
        p.vx = (p.vx || 0) * Math.max(0, 1 - drag * dt);
        p.vy = (p.vy || 0) * Math.max(0, 1 - drag * dt * 0.5);
      }
      p.life -= dt;
    }
    G.particles = G.particles.filter((p) => p.life > 0);
    for (const r of G.rings) r.life -= dt;
    G.rings = G.rings.filter((r) => r.life > 0);
    for (const f of G.floaters) {
      f.y -= (f.rise || 26) * dt;
      f.life -= dt;
    }
    G.floaters = G.floaters.filter((f) => f.life > 0);
  }

  // -------------------------------------------------------------------------
  // Sun tokens
  // -------------------------------------------------------------------------
  function spawnSunToken(x, y, targetY, kind) {
    G.suns.push({
      x, y, targetY: targetY == null ? y : targetY,
      kind: kind || 'sky',
      amount: D.SKY_SUN.amount,
      ttl: D.SKY_SUN.ttl,
      age: 0,
      phase: rand(0, TAU),
      collected: false,
    });
  }
  function spawnSkySun() {
    const x = rand(D.LAWN.x + 48, D.LAWN.right - 48);
    const targetY = rand(D.LAWN.y + 86, D.LAWN.bottom - 76);
    spawnSunToken(x, D.LAWN.y - 26, targetY, 'sky');
  }
  function collectSun(s) {
    if (!s || s.collected) return;
    s.collected = true;
    G.sun = Math.min(9999, G.sun + s.amount);
    G.stats.sunCollected += s.amount;
    A.sfx.sun();
    addFloater(`+${s.amount}`, s.x, s.y - 20, D.PAL.gold, 15, 0.85, 'display');
    addRing(s.x, s.y, 6, 34, 0.32, '#ffe08a', 2.2, 0.55);
    burstGlow(s.x, s.y, 5, '255, 220, 130', '#fff0b8', 0.6);
    G.suns = G.suns.filter((t) => t !== s);
  }
  function updateSky(dt) {
    G.skySunTimer -= dt;
    if (G.skySunTimer <= 0) {
      G.skySunTimer = D.SKY_SUN.interval * rand(0.84, 1.16);
      spawnSkySun();
    }
  }
  function updateSuns(dt) {
    for (let i = G.suns.length - 1; i >= 0; i--) {
      const s = G.suns[i];
      s.age += dt;
      if (s.y < s.targetY) s.y = Math.min(s.targetY, s.y + 130 * dt);
      else if (s.y > s.targetY) s.y = Math.max(s.targetY, s.y - 90 * dt);
      if (s.age >= s.ttl) {
        collectSun(s);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Damage, kills and plants
  // -------------------------------------------------------------------------
  function damagePlant(p, amount, source) {
    if (!p || p.dead) return;
    p.hp -= amount;
    p.flash = 0.16;
    if (p.type === 'emberpod' && p.hp <= 0) { p.dead = true; return; }
    if (p.hp <= 0) {
      p.dead = true;
      burstLeaves(p.x, p.y - 6, 12, ['#4f9a62', '#6fbf7c', '#d9a55f', '#b98a5e'], 0.9);
      addRing(p.x, p.y + 8, 6, 44, 0.36, D.PAL.barkLight, 2.4, 0.45);
      A.sfx.dig();
    } else {
      burstLeaves(p.x, p.y - 8, 3, ['#6fbf7c', '#4f9a62', '#e8dcae'], 0.55);
      A.sfx.hit();
    }
  }

  function damageEnemy(e, amount, opts = {}) {
    if (!e || e.dead) return;
    e.hp -= amount;
    e.flash = 0.12;
    if (opts.slow) {
      e.slowTimer = Math.max(e.slowTimer || 0, opts.slow);
    }
    if (e.hp <= 0) {
      killEnemy(e);
    } else {
      A.sfx.hit();
      enemyHitFx(e.x - e.r * 0.4, e.y - 8, opts.kind === 'frost' ? '#c9f5ff' : '#ffe0a0', !!opts.slow);
    }
  }

  function killEnemy(e) {
    if (!e || e.dead) return;
    e.dead = true;
    e.hp = 0;
    G.stats.kills += 1;
    const big = e.type === 'bulwark' || e.type === 'goliath';
    if (big) A.sfx.bigDie(); else A.sfx.enemyDie();
    enemyDieFx(e);
  }

  function hurtHearth(amount) {
    if (G.state !== 'playing' || G.hearth <= 0) return;
    G.hearth = Math.max(0, G.hearth - amount);
    G.hurtFlash = 0.42;
    G.hearthPulse = 0.6;
    A.sfx.bite();
    addFloater(`-${Math.round(amount)}`, D.HEARTH_X + 18, 330, D.PAL.rose, 16, 0.75, 'display');
    burstLeaves(D.HEARTH_X + 10, 400, 5, ['#ffb3a0', '#ff7a90', '#e8dcae'], 0.8);
    addRing(D.HEARTH_X, 380, 12, 62, 0.4, D.PAL.rose, 2.8, 0.8);
    if (G.hearth <= 0) endRun('hearth');
  }

  function activateMower(lane) {
    const m = G.mowers[lane];
    if (!m || !m.available || m.active) return;
    m.available = false;
    m.active = true;
    m.x = D.MOWER_X;
    A.sfx.mower();
    addFloater('BRAMBLE MOWER!', D.MOWER_X + 80, D.laneY(lane) - 42, D.PAL.gold, 12, 1.0, 'display');
    burstLeaves(D.MOWER_X, D.laneY(lane), 6, ['#6fbf7c', '#4f9a62', '#d9a55f'], 0.8);
    addRing(D.MOWER_X, D.laneY(lane) + 8, 6, 48, 0.34, D.PAL.gold, 2.4, 0.45);
  }

  function updateMowers(dt) {
    for (let lane = 0; lane < D.LAWN.rows; lane++) {
      const m = G.mowers[lane];
      if (!m || !m.active) continue;
      m.x += D.MOWER_SPEED * dt;
      // shred everything in the lane as the bramble drum passes
      for (const e of G.enemies) {
        if (e.dead || e.lane !== lane) continue;
        if (e.x - e.r <= m.x + 40 && e.x + e.r >= m.x - 30) {
          damageEnemy(e, 99999, { kind: 'mower' });
        }
      }
      if (Math.random() < 0.55) {
        addParticle({
          x: m.x - 16, y: D.laneY(lane) + rand(-16, 20), vx: rand(-70, -20), vy: rand(-30, 12),
          life: rand(0.18, 0.35), maxLife: 0.35, size: rand(1.6, 3), color: pick(['#ffd166', '#8be0b0', '#c9986a']),
          kind: Math.random() < 0.5 ? 'leaf' : 'spark', rot: rand(0, TAU), gravity: 120, drag: 0.8,
        });
      }
      if (m.x > D.LAWN.right + 150) {
        m.active = false;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Plants update
  // -------------------------------------------------------------------------
  function firePlant(p, def) {
    const kind = def.id === 'frostbud' ? 'frost' : def.id === 'twinspike' ? 'twin' : 'thorn';
    const y0 = p.y - 10;
    if (def.shots === 2) {
      G.projectiles.push({ x: p.x + 34, y: y0 - 6, lane: p.row, vx: def.projSpeed, kind, damage: def.damage, slow: 0, seed: rand(0, 10), dead: false });
      G.projectiles.push({ x: p.x + 34, y: y0 + 6, lane: p.row, vx: def.projSpeed, kind, damage: def.damage, slow: 0, seed: rand(0, 10), dead: false });
      p.altFire = p.altFire === 0.6 ? 0 : 0.6;
    } else {
      G.projectiles.push({ x: p.x + 36, y: y0, lane: p.row, vx: def.projSpeed, kind, damage: def.damage, slow: def.slow || 0, seed: rand(0, 10), dead: false });
    }
    if (kind === 'frost') A.sfx.frostShoot(); else A.sfx.shoot();
    for (let i = 0; i < 3; i++) {
      addParticle({
        x: p.x + 38, y: y0 + rand(-5, 5), vx: rand(40, 130), vy: rand(-35, 35),
        life: rand(0.12, 0.28), maxLife: 0.28, size: rand(1.4, 2.8),
        color: kind === 'frost' ? '#c9f5ff' : kind === 'twin' ? '#ffe08a' : '#c8f3c2', kind: 'spark', gravity: 0, drag: 1.2,
      });
    }
  }

  function explodeEmberpod(p) {
    const def = D.PLANTS.emberpod;
    const rx = def.radius * D.LAWN.cw;
    const ry = def.radius * D.LAWN.ch;
    A.sfx.explode();
    emberExplosionFx(p.x, p.y, rx, ry * 0.68);
    for (const e of G.enemies) {
      if (!e.dead && Math.abs(e.x - p.x) <= rx + e.r * 0.4 && Math.abs(e.y - p.y) <= ry + e.r * 0.4) {
        damageEnemy(e, def.damage, { kind: 'ember' });
      }
    }
    p.dead = true;
  }

  function updatePlants(dt) {
    for (const p of G.plants) {
      if (p.dead) continue;
      const def = D.PLANTS[p.type];
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
      if (p.fireAnim > 0) p.fireAnim = Math.max(0, p.fireAnim - dt);
      if (p.prodPulse > 0) p.prodPulse = Math.max(0, p.prodPulse - dt);
      if (def.kind === 'sun') {
        p.prodTimer -= dt;
        if (p.prodTimer <= 0) {
          p.prodTimer = def.interval;
          p.prodPulse = 0.5;
          spawnSunToken(p.x + rand(-24, 24), p.y - 10, p.y - 40 + rand(-12, 10), 'bloom');
          addRing(p.x, p.y - 10, 8, 46, 0.4, '#ffd88a', 2.2, 0.7);
        }
      } else if (def.kind === 'shooter') {
        p.cooldown -= dt;
        if (p.cooldown <= 0) {
          const ahead = G.enemies.some((e) => !e.dead && e.lane === p.row && e.x > p.x - 10);
          const bossAlive = G.mode === 'boss' && G.boss && !G.boss.dead;
          if (ahead || bossAlive) {
            firePlant(p, def);
            p.fireAnim = 0.18;
            p.cooldown = def.interval * rand(0.94, 1.07);
          } else {
            p.cooldown = 0;
          }
        }
      } else if (def.kind === 'bomb') {
        p.fuse -= dt;
        if (p.fuse <= 0) explodeEmberpod(p);
      }
    }
    G.plants = G.plants.filter((p) => !p.dead);
  }

  // -------------------------------------------------------------------------
  // Projectiles
  // -------------------------------------------------------------------------
  function updateProjectiles(dt) {
    for (const pr of G.projectiles) {
      if (pr.dead) continue;
      pr.x += pr.vx * dt;
      let hit = null;
      for (const e of G.enemies) {
        if (e.dead || e.lane !== pr.lane) continue;
        if (pr.x + 7 >= e.x - e.r && pr.x - 7 <= e.x + e.r) {
          if (!hit || e.x < hit.x) hit = e;
        }
      }
      if (hit) {
        pr.dead = true;
        damageEnemy(hit, pr.damage, { slow: pr.slow || 0, kind: pr.kind });
        addRing(pr.x, pr.y, 3, 16, 0.22, pr.kind === 'frost' ? '#c9f5ff' : '#ffe6ac', 1.8, 0.6);
        continue;
      }
      if (G.mode === 'boss' && G.boss && !G.boss.dead && pr.x > D.LAWN.right + 26) {
        pr.dead = true;
        damageBoss(pr.damage, pr.y);
        addRing(D.LAWN.right + 18, pr.y, 3, 20, 0.24, '#ffe6ac', 2, 0.6);
        continue;
      }
      if (pr.x > D.W + 30) pr.dead = true;
    }
    G.projectiles = G.projectiles.filter((p) => !p.dead);
  }

  function damageBoss(amount, hitY) {
    if (G.state !== 'playing' || G.mode !== 'boss' || !G.boss || G.boss.dead) return;
    const b = G.boss;
    b.hp = Math.max(0, b.hp - amount);
    b.flash = 0.1;
    A.sfx.bossHit();
    bossHitFx(b, hitY);
    if (b.hp <= 0) {
      defeatBoss();
      return;
    }
    const ratio = b.hp / b.maxHp;
    const thresholds = sceneDef().boss.phaseThresholds;
    const phase = ratio <= thresholds[1] ? 3 : ratio <= thresholds[0] ? 2 : 1;
    if (phase > b.phase) enterBossPhase(phase);
  }

  function enterBossPhase(phase) {
    const b = G.boss;
    if (!b) return;
    b.phase = phase;
    b.stompTimer = Math.min(b.stompTimer, 2.6);
    b.addTimer = Math.min(b.addTimer, 1.2);
    if (phase >= 2) b.boulderTimer = Math.min(b.boulderTimer, 5.6);
    const scene = sceneDef();
    if (scene.frost) G.frostTimer = Math.min(G.frostTimer, 2.0);
    G.announce = {
      title: scene.boss.phaseNames[phase - 1],
      sub: phase === 2 ? 'The crown tears free. Boulders fall and the roots strike.' : 'The crowned heart blazes. Survive the final rage.',
      tone: phase === 2 ? 'peach' : 'rose',
      t: 0, max: 2.5, big: true,
    };
    A.sfx.phase();
    A.sfx.roar();
    G.hurtFlash = 0.32;
    const colr = scene.boss.colors[phase] || scene.boss.colors[1];
    addRing(b.x, 380, 20, 180, 0.75, colr.hex, 4, 0.8);
    burstGlow(b.x - 30, 380, 20, colr.rgb, colr.soft, 1.2);
  }

  // -------------------------------------------------------------------------
  // Enemies
  // -------------------------------------------------------------------------
  function findBlockingPlant(e) {
    let best = null;
    for (const p of G.plants) {
      if (p.dead || p.row !== e.lane) continue;
      if (p.x + 32 >= e.x - e.r && p.x - 30 <= e.x + e.r) {
        if (!best || p.x > best.x) best = p;
      }
    }
    return best;
  }

  function updateEnemies(dt) {
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.attacking = false;
      const m = G.mowers[e.lane];
      if (m && m.available && !m.active && e.x - e.r <= D.MOWER_X + 28) {
        activateMower(e.lane);
      }
      const block = findBlockingPlant(e);
      if (block) {
        e.attacking = true;
        e.biteTimer -= dt;
        if (e.x < block.x + 32 + e.r) e.x = block.x + 32 + e.r;
        if (e.biteTimer <= 0) {
          e.biteTimer = e.biteInterval;
          damagePlant(block, e.bite, 'bite');
          A.sfx.bite();
          burstLeaves(block.x + 10, block.y - 4, 3, ['#6fbf7c', '#d9a55f', '#8be0b0'], 0.55);
          addRing(block.x + 12, block.y - 2, 3, 18, 0.2, '#ffb38f', 1.7, 0.6);
        }
        continue;
      }
      if (e.x - e.r <= D.HOUSE_LINE + 2 && !(m && m.active)) {
        e.attacking = true;
        if (e.x < D.HOUSE_LINE + e.r) e.x = D.HOUSE_LINE + e.r;
        e.biteTimer -= dt;
        if (e.biteTimer <= 0) {
          e.biteTimer = e.biteInterval;
          hurtHearth(e.bite);
          if (G.state !== 'playing') return;
        }
        continue;
      }
      if (e.biteTimer < 0.25) e.biteTimer = 0.25;
      const slowF = e.slowTimer > 0 ? 0.5 : 1;
      e.x -= e.speed * slowF * dt;
    }
  }

  // -------------------------------------------------------------------------
  // Hollow King attacks
  // -------------------------------------------------------------------------
  function scheduleStomp() {
    const b = G.boss;
    if (!b || b.dead) return;
    const lanesWithPlants = [...new Set(G.plants.filter((p) => !p.dead).map((p) => p.row))];
    let lane;
    if (lanesWithPlants.length && Math.random() < 0.72) lane = pick(lanesWithPlants);
    else lane = randInt(0, D.LAWN.rows - 1);
    G.telegraphs.push({ type: 'stomp', lane, timer: 1.5, max: 1.5, seed: rand(0, 10) });
    b.pose = 'stomp';
    b.poseTimer = 1.5;
    A.sfx.warn();
  }

  function scheduleBoulder() {
    const b = G.boss;
    if (!b || b.dead) return;
    const ph = sceneDef().boss.phases[b.phase];
    if (!ph || !ph.boulder) return;
    const count = ph.boulderCount || 1;
    const plantCells = G.plants.filter((p) => !p.dead).map((p) => ({ row: p.row, col: p.col }));
    const chosen = [];
    for (let i = 0; i < count; i++) {
      let cell = null;
      if (plantCells.length && Math.random() < 0.82) {
        for (let k = 0; k < 8 && !cell; k++) {
          const c = pick(plantCells);
          if (!chosen.some((q) => q.row === c.row && q.col === c.col)) cell = c;
        }
      }
      if (!cell) {
        for (let k = 0; k < 14 && !cell; k++) {
          const c = { row: randInt(0, D.LAWN.rows - 1), col: randInt(0, D.LAWN.cols - 1) };
          if (!chosen.some((q) => q.row === c.row && q.col === c.col)) cell = c;
        }
      }
      if (!cell) continue;
      chosen.push(cell);
      const c = D.cellCenter(cell.row, cell.col);
      G.telegraphs.push({ type: 'boulder', row: cell.row, col: cell.col, x: c.x, y: c.y, timer: 1.7, max: 1.7, seed: rand(0, 10) });
    }
    if (chosen.length) {
      b.pose = 'boulder';
      b.poseTimer = 1.7;
      A.sfx.rockFall();
    }
  }

  function addScorch(row, col, duration) {
    for (const sc of G.scorched) {
      if (sc.row === row && sc.col === col) { sc.timer = Math.max(sc.timer, duration); return; }
    }
    G.scorched.push({ row, col, timer: duration });
  }

  function updateTelegraphs(dt) {
    const scene = sceneDef();
    for (let i = G.telegraphs.length - 1; i >= 0; i--) {
      const tg = G.telegraphs[i];
      tg.timer -= dt;
      if (tg.timer > 0) continue;
      G.telegraphs.splice(i, 1);
      if (tg.type === 'stomp') {
        const lanePlants = G.plants.filter((p) => !p.dead && p.row === tg.lane).sort((a, b) => b.col - a.col);
        const target = lanePlants[0] || null;
        const ix = target ? target.x : D.LAWN.right - 48;
        const iy = D.laneY(tg.lane);
        stompImpactFx(ix, iy);
        A.sfx.stomp();
        burstGlow(ix, iy - 10, 8, '255, 170, 130', '#ffe0c0', 0.9);
        if (target) {
          damagePlant(target, scene.boss.stompDamage, 'stomp');
          addFloater('STOMPED', ix, iy - 46, D.PAL.rose, 15, 0.9, 'display');
        }
        G.hurtFlash = Math.max(G.hurtFlash, 0.14);
      } else if (tg.type === 'boulder') {
        const target = plantAt(tg.row, tg.col);
        rockImpactFx(tg.x, tg.y);
        A.sfx.rock();
        if (scene.scorch) {
          addScorch(tg.row, tg.col, scene.scorch.duration);
          addRing(tg.x, tg.y + 12, 16, 62, 0.5, '#ff9a55', 2.6, 0.55);
        }
        if (target && !target.dead) {
          damagePlant(target, scene.boss.boulderDamage, 'rock');
          addFloater('CRUSHED', tg.x, tg.y - 46, D.PAL.peach, 14, 0.9, 'display');
        }
        G.hurtFlash = Math.max(G.hurtFlash, 0.12);
      }
    }
  }

  function bossSpawnAdds() {
    const b = G.boss;
    if (!b || b.dead) return;
    const ph = sceneDef().boss.phases[b.phase];
    let count = ph.addCount || 1;
    if (ph.addExtraChance && Math.random() < ph.addExtraChance) count += 1;
    const sceneBoss = sceneDef().boss;
    if (sceneBoss.addCaps) {
      const alive = G.enemies.filter((e) => !e.dead).length;
      const cap = sceneBoss.addCaps[Math.max(0, Math.min(2, b.phase - 1))];
      count = Math.min(count, Math.max(0, cap - alive));
    }
    if (count <= 0) return;
    const scale = D.BOSS.addScale(b.phase);
    for (let i = 0; i < count; i++) {
      const type = weightedPick(ph.weights);
      if (!type) continue;
      const lane = randInt(0, D.LAWN.rows - 1);
      const x = D.LAWN.right + rand(32, 66) + i * 28;
      spawnEnemy(type, lane, { x, hpMul: scale.hp, speedMul: scale.speed, biteMul: scale.bite });
      addRing(x, D.laneY(lane), 6, 38, 0.34, '#ff9d7a', 2.2, 0.55);
      burstGlow(x, D.laneY(lane), 4, '255, 156, 110', '#ffd2a6', 0.6);
    }
  }

  function updateBoss(dt) {
    const b = G.boss;
    if (!b || b.dead) return;
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
    if (b.poseTimer > 0) {
      b.poseTimer -= dt;
      if (b.poseTimer <= 0) b.pose = null;
    }
    const ph = sceneDef().boss.phases[b.phase];
    b.stompTimer -= dt;
    if (b.stompTimer <= 0) {
      scheduleStomp();
      b.stompTimer = rand(ph.stomp[0], ph.stomp[1]);
    }
    if (b.phase >= 2) {
      b.boulderTimer -= dt;
      if (b.boulderTimer <= 0) {
        scheduleBoulder();
        b.boulderTimer = rand(ph.boulder[0], ph.boulder[1]);
      }
    }
    b.addTimer -= dt;
    if (b.addTimer <= 0) {
      bossSpawnAdds();
      b.addTimer = rand(ph.add[0], ph.add[1]);
    }
  }

  function defeatBoss() {
    if (G.state !== 'playing') return;
    const b = G.boss;
    if (!b) return;
    const scene = sceneDef();
    const idx = G.scene;
    const isFinal = idx >= D.SCENES.length - 1;
    b.hp = 0;
    b.dead = true;
    b.pose = null;
    b.poseTimer = 0;
    G.telegraphs = [];
    G.projectiles = [];
    for (const e of G.enemies) if (!e.dead) killEnemy(e);
    G.enemies = [];
    if (!Array.isArray(G.save.scenesCleared)) G.save.scenesCleared = [false, false, false, false];
    G.save.scenesCleared[idx] = true;
    G.save.bossWins = (G.save.bossWins || 0) + 1;
    if (isFinal) G.save.endlessUnlocked = true;
    if (!isFinal) G.save.selectedScene = idx + 1;
    saveGame();
    G.state = 'victory';
    const next = isFinal ? null : D.SCENES[idx + 1];
    G.victory = {
      kind: isFinal ? 'final' : 'scene',
      sceneIndex: idx,
      sceneName: scene.name,
      bossName: scene.bossName,
      nextSceneIndex: next ? idx + 1 : null,
      nextSceneName: next ? next.name : null,
      nextBossName: next ? next.bossName : null,
      time: G.elapsed, kills: G.stats.kills, plants: G.stats.plantsPlanted,
      sun: G.stats.sunCollected, bossWins: G.save.bossWins,
    };
    G.selectedSeed = -1;
    G.trowelMode = false;
    resetHover();
    G.announce = null;
    G.hurtFlash = 0;
    A.sfx.victory();
    const colr = scene.boss.colors[b.phase] || scene.boss.colors[1];
    G.rings.push({ x: b.x, y: 380, r0: 20, r1: 240, life: 0.9, maxLife: 0.9, color: colr.hex, width: 5, flat: 0.85 });
    G.rings.push({ x: b.x, y: 380, r0: 10, r1: 150, life: 0.7, maxLife: 0.7, color: D.PAL.mint, width: 3, flat: 0.85 });
    burstGlow(b.x - 30, 340, 26, colr.rgb, colr.soft, 1.5);
    burstLeaves(b.x - 20, 360, 22, ['#8be0b0', '#f7d488', '#4f9a62', '#ffd166'], 1.35);
    smokePuff(b.x, 380, 9, 16, 1.3);
    updateButtons();
  }

  function advanceFromVictory() {
    if (G.state !== 'victory' || !G.victory) return;
    if (G.victory.kind === 'scene') {
      startRun('boss', G.victory.nextSceneIndex);
    } else {
      continueEndlessFromVictory();
    }
  }

  function continueEndlessFromVictory() {
    if (G.state !== 'victory') return;
    if (G.victory && G.victory.kind === 'scene') { startRun('boss', G.victory.nextSceneIndex); return; }
    G.mode = 'endless';
    G.state = 'playing';
    for (const p of G.plants) {
      if (p.dead) continue;
      const def = D.PLANTS[p.type];
      p.hp = p.maxHp;
      p.flash = 0;
      p.fireAnim = 0;
      p.cooldown = 0.35;
      p.altFire = 0;
      p.prodPulse = 0.45;
      if (def.kind === 'sun') p.prodTimer = 2.0;
      if (def.kind === 'bomb') p.fuse = def.fuse;
    }
    G.enemies = [];
    G.projectiles = [];
    G.telegraphs = [];
    G.rings = [];
    G.floaters = [];
    G.particles = [];
    G.suns = [];
    G.hearth = Math.min(D.HEARTH_MAX, G.hearth + 25);
    G.hurtFlash = 0;
    G.hearthPulse = 0;
    G.sun = Math.min(9999, G.sun + 100);
    G.seedCooldowns = [0, 0, 0, 0, 0, 0];
    G.cardFreeze = [0, 0, 0, 0, 0, 0];
    G.scorched = [];
    G.frostTimer = sceneDef().frost ? sceneDef().frost.first : 0;
    G.selectedSeed = -1;
    G.trowelMode = false;
    G.skySunTimer = D.SKY_SUN.first;
    if (G.boss) { G.boss.dead = true; G.boss.hp = 0; G.boss.pose = null; G.boss.poseTimer = 0; }
    G.wave = 0;
    G.waveState = 'intermission';
    G.waveTimer = 7.0;
    G.waveQueue = [];
    G.waveTotal = 0;
    G.waveSpawnTimer = 0;
    G.waveInterval = D.ENDLESS.interval(1);
    G.elapsed = 0;
    G.victory = null;
    G.runSummary = null;
    const region = sceneDef();
    G.announce = { title: 'ENDLESS SIEGE', sub: `${region.bossName} is gone. The night is not.`, tone: 'cyan', t: 0, max: 2.7, big: true };
    resetHover();
    A.sfx.heal();
    A.sfx.phase();
    saveGame();
    updateButtons();
  }

  // -------------------------------------------------------------------------
  // Endless Siege
  // -------------------------------------------------------------------------
  function buildEndlessWave(n) {
    const queue = [];
    let left = D.ENDLESS.budget(n);
    const costs = D.ENDLESS.costs;
    if (n % 5 === 0 && left >= costs.goliath) {
      queue.push('goliath');
      left -= costs.goliath;
      if (n % 10 === 0 && left >= costs.goliath) {
        queue.push('goliath');
        left -= costs.goliath;
      }
    }
    const weights = D.ENDLESS.weights(n);
    let guard = 0;
    while (left >= 1 && guard < 100) {
      guard++;
      const allowed = new Set(Object.keys(weights).filter((t) => weights[t] > 0 && costs[t] <= left));
      if (!allowed.size) break;
      const type = weightedPick(weights, allowed);
      if (!type) break;
      queue.push(type);
      left -= costs[type];
    }
    return shuffle(queue);
  }

  function beginWave() {
    if (G.state !== 'playing' || G.mode !== 'endless') return;
    G.wave += 1;
    G.waveQueue = buildEndlessWave(G.wave);
    G.waveTotal = G.waveQueue.length;
    G.waveState = 'spawning';
    G.waveSpawnTimer = 0.55;
    G.waveInterval = D.ENDLESS.interval(G.wave);
    if (G.wave > G.save.bestWave) {
      G.save.bestWave = G.wave;
      saveGame();
    }
    const milestone = G.wave % 5 === 0;
    G.announce = {
      title: `WAVE ${String(G.wave).padStart(2, '0')}`,
      sub: milestone ? 'A Goliath leads the surge...' : 'The roots stir. Hold the line.',
      tone: milestone ? 'rose' : 'mint',
      t: 0, max: milestone ? 2.1 : 1.7, big: milestone,
    };
    A.sfx.wave();
  }

  function waveCleared() {
    G.waveState = 'intermission';
    G.waveTimer = D.ENDLESS.intermission;
    const bonus = 25 + Math.min(75, G.wave * 3);
    G.sun = Math.min(9999, G.sun + bonus);
    addFloater(`+${bonus} sun`, 640, 206, D.PAL.gold, 17, 1.35, 'display');
    addRing(640, 206, 10, 120, 0.5, D.PAL.gold, 2.6, 0.45);
    G.announce = {
      title: `WAVE ${String(G.wave).padStart(2, '0')} CLEARED`,
      sub: `+${bonus} sun · The next wave gathers...`,
      tone: 'gold', t: 0, max: 1.8, big: false,
    };
    A.sfx.heal();
    if (G.wave > G.save.bestWave) {
      G.save.bestWave = G.wave;
      saveGame();
    }
  }

  function updateEndless(dt) {
    if (G.waveState === 'intermission') {
      G.waveTimer -= dt;
      if (G.waveTimer <= 0) beginWave();
      return;
    }
    if (G.waveState === 'spawning') {
      G.waveSpawnTimer -= dt;
      if (G.waveQueue.length && G.waveSpawnTimer <= 0) {
        const type = G.waveQueue.shift();
        const lane = randInt(0, D.LAWN.rows - 1);
        const x = D.LAWN.right + rand(30, 64);
        const n = G.wave;
        spawnEnemy(type, lane, {
          x,
          hpMul: D.ENDLESS.hpMul(n),
          speedMul: D.ENDLESS.speedMul(n),
          biteMul: D.ENDLESS.biteMul(n),
        });
        G.waveSpawnTimer = G.waveInterval * rand(0.75, 1.18);
        addRing(x, D.laneY(lane), 6, 36, 0.3, '#ffb38f', 2, 0.55);
        burstGlow(x, D.laneY(lane), 3, '255, 160, 110', '#ffd0a0', 0.5);
      }
      if (!G.waveQueue.length && G.enemies.length === 0) waveCleared();
    }
  }

  function endRun(reason) {
    if (G.state !== 'playing') return;
    G.state = 'gameover';
    if (G.mode === 'endless') {
      G.save.bestWave = Math.max(G.save.bestWave, G.wave);
      saveGame();
    }
    G.runSummary = {
      mode: G.mode,
      reason: reason || 'hearth',
      scene: G.scene,
      sceneName: sceneDef().name,
      bossName: sceneDef().bossName,
      wave: G.wave,
      bestWave: G.save.bestWave,
      time: G.elapsed,
      kills: G.stats.kills,
      plants: G.stats.plantsPlanted,
      sun: G.stats.sunCollected,
      bossRemaining: G.mode === 'boss' && G.boss && !G.boss.dead ? Math.max(0, (G.boss.hp / G.boss.maxHp) * 100) : 0,
    };
    G.announce = null;
    G.selectedSeed = -1;
    G.trowelMode = false;
    resetHover();
    A.sfx.defeat();
    updateButtons();
  }

  // -------------------------------------------------------------------------
  // Scene modifiers: frost-locked seed cards
  // -------------------------------------------------------------------------
  function freezeRandomCard() {
    const scene = sceneDef();
    if (!scene.frost) return false;
    const ready = [];
    for (let i = 0; i < 6; i++) if (G.cardFreeze[i] <= 0 && G.seedCooldowns[i] <= 0) ready.push(i);
    if (!ready.length) return false;
    const i = pick(ready);
    G.cardFreeze[i] = scene.frost.duration;
    if (G.selectedSeed === i) G.selectedSeed = -1;
    A.sfx.frostShoot();
    A.sfx.warn();
    addFloater(`${D.PLANTS[D.SEED_ORDER[i]].name.toUpperCase()} FROZEN`, 640, 140, D.PAL.cyan, 15, 1.25, 'display');
    return true;
  }

  function updateFrost(dt) {
    const scene = sceneDef();
    if (!scene.frost) return;
    G.frostTimer -= dt;
    if (G.frostTimer <= 0) {
      if (freezeRandomCard()) {
        let ti = 1;
        if (G.mode === 'boss' && G.boss) ti = Math.max(0, Math.min(2, (G.boss.phase || 1) - 1));
        G.frostTimer = scene.frost.intervals[ti] * rand(0.86, 1.14);
      } else {
        G.frostTimer = 1.2;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Main update
  // -------------------------------------------------------------------------
  function update(dt) {
    G.time += dt;
    if (G.guideOpen) return;
    if (G.state === 'title') {
      if (G.titleNotice && G.titleNotice.t > 0) G.titleNotice.t = Math.max(0, G.titleNotice.t - dt);
      return;
    }
    if (G.state === 'paused') return;
    if (G.announce) {
      G.announce.t += dt;
      if (G.announce.t >= G.announce.max) G.announce = null;
    }
    if (G.state === 'victory' || G.state === 'gameover') {
      updateEffects(dt);
      if (G.hurtFlash > 0) G.hurtFlash = Math.max(0, G.hurtFlash - dt);
      if (G.hearthPulse > 0) G.hearthPulse = Math.max(0, G.hearthPulse - dt);
      return;
    }
    if (G.state !== 'playing') return;

    G.elapsed += dt;
    if (G.hurtFlash > 0) G.hurtFlash = Math.max(0, G.hurtFlash - dt);
    if (G.hearthPulse > 0) G.hearthPulse = Math.max(0, G.hearthPulse - dt);
    for (let i = 0; i < 6; i++) G.seedCooldowns[i] = Math.max(0, G.seedCooldowns[i] - dt);
    for (let i = 0; i < 6; i++) G.cardFreeze[i] = Math.max(0, G.cardFreeze[i] - dt);
    if (G.scorched.length) {
      for (const sc of G.scorched) sc.timer -= dt;
      G.scorched = G.scorched.filter((sc) => sc.timer > 0);
    }
    updateFrost(dt);

    updateSky(dt);
    updateSuns(dt);
    updatePlants(dt);
    updateProjectiles(dt);

    G.enemies = G.enemies.filter((e) => !e.dead);
    if (G.state === 'playing') updateEnemies(dt);
    G.enemies = G.enemies.filter((e) => !e.dead);
    if (G.state === 'playing') updateTelegraphs(dt);
    if (G.state === 'playing') {
      if (G.mode === 'endless') updateEndless(dt);
      else updateBoss(dt);
    }
    if (G.state === 'playing') updateMowers(dt);

    G.enemies = G.enemies.filter((e) => !e.dead);
    G.plants = G.plants.filter((p) => !p.dead);
    G.projectiles = G.projectiles.filter((p) => !p.dead);
    G.suns = G.suns.filter((s) => !s.collected);
    updateEffects(dt);
    if (G.state === 'playing' && G.hearth <= 0) endRun('hearth');
  }

  // -------------------------------------------------------------------------
  // DOM references and buttons
  // -------------------------------------------------------------------------
  const btnBoss = document.querySelector('[data-action="boss"]');
  const btnEndless = document.querySelector('[data-action="endless"]');
  const btnPause = document.querySelector('[data-action="pause"]');
  const btnMute = document.querySelector('[data-action="mute"]');
  const btnGuide = document.querySelector('[data-action="guide"]');
  const btnTitle = document.querySelector('[data-action="title"]');
  const guideDialog = document.getElementById('guideDialog');

  function updateButtons() {
    const st = G.state;
    const menu = st === 'title' || st === 'gameover';
    if (btnBoss) {
      btnBoss.disabled = !menu;
      const label = btnBoss.querySelector('.btn-label');
      if (label) label.textContent = `Start Scene ${String((G.scene || 0) + 1).padStart(2, '0')}`;
    }
    if (btnEndless) {
      const unlocked = !!G.save.endlessUnlocked;
      const canEndless = st === 'title' || st === 'gameover' || st === 'victory';
      btnEndless.disabled = !(canEndless && unlocked);
      const label = btnEndless.querySelector('.btn-label');
      if (label) label.textContent = unlocked ? 'Endless Siege' : 'Endless: Locked';
      btnEndless.title = unlocked ? 'Start a fresh Endless Siege' : 'Clear all four scenes to unlock Endless Siege';
    }
    if (btnPause) {
      btnPause.disabled = !(st === 'playing' || st === 'paused');
      btnPause.setAttribute('aria-pressed', String(st === 'paused'));
      const label = btnPause.querySelector('.btn-label');
      if (label) label.textContent = st === 'paused' ? 'Resume' : 'Pause';
    }
    if (btnMute) {
      btnMute.setAttribute('aria-pressed', String(!!G.save.muted));
      const label = btnMute.querySelector('.btn-label');
      if (label) label.textContent = G.save.muted ? 'Sound: Off' : 'Sound: On';
    }
    if (btnGuide) {
      btnGuide.setAttribute('aria-pressed', String(!!G.guideOpen));
    }
    if (btnTitle) btnTitle.disabled = st === 'title';
    if (btnBoss && document.activeElement === btnBoss && btnBoss.disabled) btnBoss.blur();
  }

  function openGuide() {
    if (!guideDialog || guideDialog.open) return;
    G.guideOpen = true;
    resetHover();
    if (typeof guideDialog.showModal === 'function') guideDialog.showModal();
    else guideDialog.setAttribute('open', '');
    updateButtons();
  }

  function closeGuide() {
    if (!guideDialog) return;
    G.guideOpen = false;
    if (guideDialog.open) {
      if (typeof guideDialog.close === 'function') guideDialog.close();
      else guideDialog.removeAttribute('open');
    }
    updateButtons();
  }

  function toggleGuide() {
    if (G.guideOpen) closeGuide();
    else openGuide();
  }

  // -------------------------------------------------------------------------
  // Pointer input
  // -------------------------------------------------------------------------
  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * D.W, y: ((e.clientY - r.top) / r.height) * D.H };
  }
  function inRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }
  function updateCursor() {
    const h = G.hover || blankHover();
    if (G.guideOpen) { canvas.style.cursor = 'default'; return; }
    let c = 'default';
    if (G.state === 'title') {
      if (h.uiTitle || h.uiScene >= 0) c = 'pointer';
    } else if (G.state === 'victory' || G.state === 'gameover') {
      if (h.uiButton) c = 'pointer';
    } else if (G.state === 'playing') {
      if (h.sun || h.uiSeed >= 0 || h.uiTrowel) c = 'pointer';
      else if (h.cell && (G.selectedSeed >= 0 || G.trowelMode)) c = 'crosshair';
    }
    canvas.style.cursor = c;
  }
  function updateHover(p) {
    const h = blankHover();
    h.x = p.x; h.y = p.y;
    if (G.state === 'title') {
      for (let i = 0; i < D.TITLE_SCENE_RECTS.length; i++) {
        if (inRect(p, D.TITLE_SCENE_RECTS[i])) { h.uiScene = i; break; }
      }
      if (h.uiScene < 0) {
        if (inRect(p, D.TITLE_RECTS.start)) h.uiTitle = 'start';
        else if (inRect(p, D.TITLE_RECTS.endless)) h.uiTitle = 'endless';
      }
    } else if (G.state === 'playing') {
      h.cell = D.cellAt(p.x, p.y);
      for (let i = G.suns.length - 1; i >= 0; i--) {
        const s = G.suns[i];
        if (Math.hypot(s.x - p.x, s.y - p.y) <= D.SUN_TOKEN_RADIUS) { h.sun = s; break; }
      }
      for (let i = 0; i < 6; i++) if (inRect(p, D.SEED_CARDS[i])) { h.uiSeed = i; break; }
      if (inRect(p, D.TROWEL_RECT)) h.uiTrowel = true;
    } else if (G.state === 'victory') {
      if (inRect(p, D.VICTORY_RECT)) h.uiButton = 'continue';
    } else if (G.state === 'gameover') {
      if (inRect(p, D.GAMEOVER_RECT)) h.uiButton = 'retry';
    }
    G.hover = h;
    updateCursor();
  }
  function onPointerMove(e) {
    if (G.guideOpen) return;
    updateHover(canvasPoint(e));
  }
  function onPointerLeave() {
    if (G.state === 'playing' || G.state === 'title' || G.state === 'victory' || G.state === 'gameover') {
      G.hover = blankHover();
      updateCursor();
    }
  }

  function selectSeed(i) {
    if (G.state !== 'playing') return;
    const def = D.PLANTS[D.SEED_ORDER[i]];
    if (!def) return;
    if (G.seedCooldowns[i] > 0 || G.cardFreeze[i] > 0 || G.sun < def.cost) {
      A.sfx.deny();
      return;
    }
    if (G.selectedSeed === i) {
      G.selectedSeed = -1;
      A.sfx.click();
      return;
    }
    G.selectedSeed = i;
    G.trowelMode = false;
    A.sfx.select();
  }

  function toggleTrowel() {
    if (G.state !== 'playing') return;
    G.trowelMode = !G.trowelMode;
    if (G.trowelMode) G.selectedSeed = -1;
    A.sfx.click();
  }

  function removePlant(p) {
    if (!p || p.dead) return;
    p.dead = true;
    G.plants = G.plants.filter((q) => q !== p);
    G.trowelMode = false;
    A.sfx.trowel();
    burstLeaves(p.x, p.y - 6, 10, ['#6fbf7c', '#4f9a62', '#d9a55f', '#c9986a'], 0.9);
    addRing(p.x, p.y + 8, 6, 42, 0.34, D.PAL.barkLight, 2.2, 0.5);
    smokePuff(p.x, p.y, 2, 7, 0.6);
  }

  function attemptPlant(row, col) {
    if (G.state !== 'playing' || G.selectedSeed < 0) return false;
    const i = G.selectedSeed;
    const def = D.PLANTS[D.SEED_ORDER[i]];
    if (!def) return false;
    if (G.seedCooldowns[i] > 0 || G.cardFreeze[i] > 0 || G.sun < def.cost || plantAt(row, col) || isCellBlocked(row, col)) {
      A.sfx.deny();
      return false;
    }
    const p = createPlant(def.id, row, col);
    G.plants.push(p);
    G.sun -= def.cost;
    G.seedCooldowns[i] = def.cooldown;
    G.stats.plantsPlanted += 1;
    G.selectedSeed = -1;
    G.trowelMode = false;
    A.sfx.plant();
    plantFx(p.x, p.y, def.accent);
    addFloater(`-${def.cost} sun`, p.x, p.y - 58, D.PAL.gold, 12, 0.8, 'mono');
    return true;
  }

  function onCanvasPointerDown(e) {
    ensureAudio();
    e.preventDefault();
    if (G.guideOpen) return;
    const p = canvasPoint(e);
    updateHover(p);
    if (G.state === 'title') {
      if (G.hover.uiScene >= 0) selectTitleScene(G.hover.uiScene);
      else if (G.hover.uiTitle === 'start') startSelectedScene();
      else if (G.hover.uiTitle === 'endless') tryStartEndlessFromTitle();
      return;
    }
    if (G.state === 'victory') {
      if (G.hover.uiButton === 'continue') { A.sfx.click(); advanceFromVictory(); }
      return;
    }
    if (G.state === 'gameover') {
      if (G.hover.uiButton === 'retry') { A.sfx.click(); retryRun(); }
      return;
    }
    if (G.state !== 'playing') return;
    if (G.hover.sun) {
      collectSun(G.hover.sun);
      updateHover(p);
      return;
    }
    if (G.hover.uiSeed >= 0) { selectSeed(G.hover.uiSeed); return; }
    if (G.hover.uiTrowel) { toggleTrowel(); return; }
    if (G.hover.cell) {
      const { row, col } = G.hover.cell;
      if (G.trowelMode) {
        const target = plantAt(row, col);
        if (target) removePlant(target); else A.sfx.deny();
      } else if (G.selectedSeed >= 0) {
        attemptPlant(row, col);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------
  const GAME_KEYS = new Set([
    'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
    'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6',
    'KeyX', 'KeyP', 'Escape', 'KeyM', 'KeyH', 'KeyT', 'Enter', 'Space',
    'KeyE', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight',
  ]);
  function digitFromCode(code) {
    let m = /^Digit([1-6])$/.exec(code) || /^Numpad([1-6])$/.exec(code);
    return m ? Number(m[1]) : 0;
  }
  function onKeyDown(e) {
    const code = e.code;
    if (GAME_KEYS.has(code)) e.preventDefault();
    ensureAudio();
    if (e.repeat) return;
    if (G.guideOpen) {
      if (code === 'KeyH' || code === 'Escape') closeGuide();
      return;
    }
    if (code === 'KeyM') { toggleMute(); return; }
    if (code === 'KeyH') { openGuide(); return; }
    if (code === 'KeyT') {
      if (G.state !== 'title') returnToTitle();
      return;
    }
    const digit = digitFromCode(code);
    const st = G.state;
    if (st === 'playing') {
      if (digit >= 1 && digit <= 6) selectSeed(digit - 1);
      else if (code === 'KeyX') toggleTrowel();
      else if (code === 'KeyP' || code === 'Escape') togglePause();
      return;
    }
    if (st === 'paused') {
      if (code === 'KeyP' || code === 'Escape') togglePause();
      return;
    }
    if (st === 'title') {
      if (code === 'Enter' || code === 'Space') startSelectedScene();
      else if (code === 'KeyE') tryStartEndlessFromTitle();
      else if (digit >= 1 && digit <= 4) selectTitleScene(digit - 1);
      else if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
        cycleTitleScene(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1);
      }
      return;
    }
    if (st === 'victory') {
      if (code === 'Enter' || code === 'Space') advanceFromVictory();
      return;
    }
    if (st === 'gameover') {
      if (code === 'Enter' || code === 'Space') retryRun();
      else if (code === 'KeyE') {
        if (G.save.endlessUnlocked) startRun('endless', G.scene);
        else A.sfx.deny();
      }
    }
  }

  // -------------------------------------------------------------------------
  // Bindings
  // -------------------------------------------------------------------------
  function bindControls() {
    window.addEventListener('keydown', onKeyDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerdown', onCanvasPointerDown, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => { if (G.state === 'playing') resetHover(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        resetHover();
        if (autoPauseOnHide && G.state === 'playing' && !G.guideOpen) togglePause();
      }
    });
    if (btnBoss) btnBoss.addEventListener('click', () => { ensureAudio(); startSelectedScene(); });
    if (btnEndless) btnEndless.addEventListener('click', () => {
      ensureAudio();
      if (G.save.endlessUnlocked) startRun('endless', G.scene);
      else { A.sfx.deny(); }
    });
    if (btnPause) btnPause.addEventListener('click', () => { ensureAudio(); togglePause(); });
    if (btnMute) btnMute.addEventListener('click', () => { ensureAudio(); toggleMute(); });
    if (btnGuide) btnGuide.addEventListener('click', () => { ensureAudio(); toggleGuide(); });
    if (btnTitle) btnTitle.addEventListener('click', () => { ensureAudio(); returnToTitle(); });
    if (guideDialog) {
      guideDialog.addEventListener('close', () => { G.guideOpen = false; updateButtons(); });
      guideDialog.addEventListener('cancel', (e) => { e.preventDefault(); closeGuide(); });
      guideDialog.addEventListener('click', (e) => { if (e.target === guideDialog) closeGuide(); });
      guideDialog.querySelectorAll('[data-close-guide]').forEach((el) => {
        el.addEventListener('click', (e) => { e.preventDefault(); closeGuide(); });
      });
    }
  }

  // -------------------------------------------------------------------------
  // Boot
  // -------------------------------------------------------------------------
  function init() {
    loadSave();
    ART.init();
    prepareTitle();
    bindControls();
    updateButtons();

    const STEP = 1 / 60;
    let last = performance.now();
    let acc = 0;
    function frame(now) {
      const elapsed = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      acc += elapsed;
      let steps = 0;
      while (acc >= STEP && steps < 6) {
        update(STEP);
        acc -= STEP;
        steps += 1;
      }
      if (acc > STEP * 2) acc = STEP;
      ART.render(ctx, G);
      window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  }

  // QA / automated smoke test handle (not advertised in the UI)
  window.__bramble = {
    state: () => G.state,
    snapshot: () => ({
      state: G.state, mode: G.mode, scene: G.scene + 1, sceneId: sceneDef().id, sceneName: sceneDef().name, bossName: sceneDef().bossName,
      sun: G.sun, hearth: G.hearth, elapsed: +G.elapsed.toFixed(2),
      wave: G.wave, waveState: G.waveState, waveTimer: +G.waveTimer.toFixed(2), waveQueue: G.waveQueue.length,
      scenesCleared: [...G.save.scenesCleared], selectedScene: (G.save.selectedScene || 0) + 1,
      cardFreeze: G.cardFreeze.map((v) => +v.toFixed(2)), frostTimer: +(G.frostTimer || 0).toFixed(2), titleNotice: G.titleNotice ? { text: G.titleNotice.text, t: +G.titleNotice.t.toFixed(2) } : null,
      scorched: G.scorched.map((sc) => ({ row: sc.row, col: sc.col, timer: +sc.timer.toFixed(2) })),
      waveTotal: G.waveTotal, selectedSeed: G.selectedSeed, trowelMode: G.trowelMode,
      seedCooldowns: G.seedCooldowns.map((v) => +v.toFixed(2)),
      plants: G.plants.map((p) => ({ type: p.type, row: p.row, col: p.col, hp: +p.hp.toFixed(0), maxHp: p.maxHp })),
      enemies: G.enemies.map((e) => ({ type: e.type, lane: e.lane, x: +e.x.toFixed(1), hp: +e.hp.toFixed(0), slow: +(e.slowTimer || 0).toFixed(2) })),
      projectiles: G.projectiles.length, suns: G.suns.length, sunTokens: G.suns.map((t) => ({ x: +t.x.toFixed(0), y: +t.y.toFixed(0), age: +t.age.toFixed(1) })), telegraphs: G.telegraphs.map((t) => ({ type: t.type, lane: t.lane, row: t.row, col: t.col, timer: +t.timer.toFixed(2) })),
      boss: G.boss ? { hp: +G.boss.hp.toFixed(0), maxHp: G.boss.maxHp, phase: G.boss.phase, dead: !!G.boss.dead } : null,
      mowers: G.mowers.map((m) => ({ available: m.available, active: m.active, x: +m.x.toFixed(1) })),
      endlessUnlocked: !!G.save.endlessUnlocked, bestWave: G.save.bestWave, bossWins: G.save.bossWins || 0,
      guideOpen: G.guideOpen, victory: G.victory, runSummary: G.runSummary, muted: !!G.save.muted,
      announce: G.announce ? { title: G.announce.title, t: +G.announce.t.toFixed(2), max: G.announce.max } : null,
    }),
    start: (mode, scene) => startRun(mode || 'boss', scene == null ? G.scene : scene),
    selectScene: (i) => selectTitleScene(i),
    cycleScene: (dir) => cycleTitleScene(dir),
    startSelected: () => startSelectedScene(),
    unlockEndless: () => { G.save.scenesCleared = [true, true, true, true]; G.save.endlessUnlocked = true; saveGame(); updateButtons(); },
    freezeCards: (n) => { G.cardFreeze = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 6; i++) G.cardFreeze[i] = i < (n == null ? 1 : n) ? 4.5 : 0; },
    triggerFrost: () => freezeRandomCard(),
    simulate: (sec) => { const steps = Math.min(60 * 180, Math.round((Number(sec) || 0) * 60)); for (let i = 0; i < steps; i++) { if (G.state !== 'playing') break; update(1 / 60); } return G.state; },
    setAutoPause: (v) => { autoPauseOnHide = v !== false; },
    scorchCell: (row, col, duration) => addScorch(row, col, duration == null ? 4.5 : duration),
    addSun: (n) => { G.sun = Math.min(9999, G.sun + (n || 0)); },
    placePlant: (type, row, col) => { if (!D.PLANTS[type]) return null; const p = createPlant(type, row, col); if (G.state === 'title') { /* preview not used */ } G.plants.push(p); return { x: p.x, y: p.y }; },
    spawnEnemy: (type, lane, x) => { if (!D.ENEMIES[type] || G.state !== 'playing') return null; const e = spawnEnemy(type, lane, { x: x == null ? D.LAWN.right + 40 : x }); return { lane: e.lane, x: e.x, hp: e.hp }; },
    scheduleAbility: (kind) => { if (G.state !== 'playing' || G.mode !== 'boss') return false; if (kind === 'stomp') { scheduleStomp(); return true; } if (kind === 'boulder') { scheduleBoulder(); return true; } return false; },
    damageBoss: (n) => damageBoss(n || 0, 360),
    setStats: (s) => { Object.assign(G.stats, s || {}); },
    setElapsed: (n) => { G.elapsed = Math.max(0, Number(n) || 0); },
    winBoss: () => { if (G.boss) { G.boss.hp = 1; damageBoss(1, 360); } },
    defeatBoss: () => { if (G.state === 'playing' && G.mode === 'boss') defeatBoss(); },
    continueEndless: () => continueEndlessFromVictory(),
    advanceVictory: () => advanceFromVictory(),
    startNextWave: () => { if (G.state === 'playing' && G.mode === 'endless') { G.waveQueue = []; G.enemies = []; waveCleared(); G.waveTimer = 0.05; } },
    clearWave: () => { if (G.state !== 'playing' || G.mode !== 'endless') return; G.waveQueue = []; for (const e of G.enemies) if (!e.dead) killEnemy(e); },
    damageHearth: (n) => hurtHearth(n == null ? 20 : n),
    endRun: (reason) => endRun(reason || 'debug'),
    togglePause: () => togglePause(),
    openGuide: () => openGuide(),
    closeGuide: () => closeGuide(),
    retry: () => retryRun(),
    title: () => returnToTitle(),
  };

  init();
})();
