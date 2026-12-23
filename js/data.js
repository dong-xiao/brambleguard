/* Brambleguard — shared data, layout and tuning. Original game, no external assets. */
(() => {
  'use strict';
  const BG = (window.BG = window.BG || {});

  const W = 1280;
  const H = 720;

  const PAL = {
    night: '#070d1c',
    deep: '#0b1428',
    panel: 'rgba(8, 16, 30, 0.92)',
    panelSolid: '#0a1322',
    line: 'rgba(126, 164, 170, 0.28)',
    lineStrong: 'rgba(158, 198, 193, 0.5)',
    text: '#f5ead6',
    muted: '#a9bcbf',
    dim: '#728b93',
    gold: '#f7d488',
    goldDeep: '#b98a3d',
    amber: '#ffb454',
    peach: '#ff9d7a',
    rose: '#ff7a90',
    coral: '#ff8a5c',
    mint: '#8be0b0',
    leaf: '#4fb579',
    leafDark: '#1c5a3f',
    cyan: '#8be9fd',
    ice: '#c9f5ff',
    violet: '#c4b5fd',
    bark: '#9a6c47',
    barkLight: '#c9986a',
    barkDark: '#543826',
    ink: '#08111f',
  };

  const FONT = {
    display: '"Baskerville", "Palatino Linotype", "Book Antiqua", Palatino, "Iowan Old Style", Georgia, serif',
    ui: '"Avenir Next", "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif',
    mono: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace',
  };

  // ----- Field geometry -----------------------------------------------------
  const LAWN = {
    x: 150,
    y: 116,
    cols: 9,
    rows: 5,
    cw: 92,
    ch: 100,
  };
  LAWN.right = LAWN.x + LAWN.cols * LAWN.cw; // 978
  LAWN.bottom = LAWN.y + LAWN.rows * LAWN.ch; // 616

  const MOWER_X = 128;
  const HOUSE_LINE = 102;
  const HEARTH_X = 70;
  const HEARTH_Y = 360;
  const BOSS_X = 1120;
  const BOSS_BASE_Y = 600;

  function cellCenter(row, col) {
    return {
      x: LAWN.x + col * LAWN.cw + LAWN.cw / 2,
      y: LAWN.y + row * LAWN.ch + LAWN.ch / 2,
    };
  }
  function laneY(row) {
    return LAWN.y + row * LAWN.ch + LAWN.ch / 2;
  }
  function cellAt(x, y) {
    if (x < LAWN.x || x >= LAWN.right || y < LAWN.y || y >= LAWN.bottom) return null;
    return {
      col: Math.floor((x - LAWN.x) / LAWN.cw),
      row: Math.floor((y - LAWN.y) / LAWN.ch),
    };
  }

  // ----- HUD / interaction rects -------------------------------------------
  const SUN_PANEL = { x: 18, y: 14, w: 120, h: 80 };
  const SEED_CARDS = [];
  for (let i = 0; i < 6; i++) {
    SEED_CARDS.push({ x: 150 + i * 100, y: 14, w: 94, h: 80 });
  }
  const BOSS_PANEL = { x: 760, y: 14, w: 502, h: 80 };
  const TROWEL_RECT = { x: 1082, y: 644, w: 170, h: 54 };
  const BOTTOM = { x: 0, y: 624, w: W, h: 96 };

  const TITLE_PANEL = { x: 292, y: 70, w: 696, h: 520 };
  const TITLE_RECTS = {
    boss: { x: 332, y: 242, w: 616, h: 64 },
    endless: { x: 332, y: 318, w: 616, h: 52 },
  };
  const VICTORY_RECT = { x: 388, y: 488, w: 504, h: 54 };
  const GAMEOVER_RECT = { x: 410, y: 386, w: 460, h: 52 };

  // ----- Wardens (plants) ---------------------------------------------------
  const PLANTS = {
    sunbloom: {
      id: 'sunbloom', name: 'Sunbloom', cost: 50, cooldown: 5, hp: 180, kind: 'sun',
      first: 5.0, interval: 7.6, yield: 25, accent: '#f7d488',
      desc: 'Gathers sun: drops +25 sun tokens every 7.6s (auto-collected after 8s).',
    },
    thornspitter: {
      id: 'thornspitter', name: 'Thornspitter', cost: 100, cooldown: 5, hp: 240, kind: 'shooter',
      damage: 22, interval: 1.35, projSpeed: 640, accent: '#8be0b0',
      desc: 'Fires thorns down its lane every 1.35s. 22 damage.',
    },
    barkwall: {
      id: 'barkwall', name: 'Barkwall', cost: 50, cooldown: 12, hp: 900, kind: 'wall',
      accent: '#c9986a',
      desc: 'A 900 HP root wall. Stops a lane in its tracks.',
    },
    frostbud: {
      id: 'frostbud', name: 'Frostbud', cost: 150, cooldown: 8, hp: 220, kind: 'shooter',
      damage: 16, interval: 1.55, projSpeed: 580, slow: 2.6, accent: '#8be9fd',
      desc: 'Frost shards: 16 damage and slows Rotlings by 50% for 2.6s.',
    },
    twinspike: {
      id: 'twinspike', name: 'Twinspike', cost: 175, cooldown: 9, hp: 240, kind: 'shooter',
      damage: 22, interval: 1.55, projSpeed: 660, shots: 2, accent: '#ffd166',
      desc: 'Two heads fire a paired volley every 1.55s. 44 damage.',
    },
    emberpod: {
      id: 'emberpod', name: 'Emberpod', cost: 125, cooldown: 18, hp: 120, kind: 'bomb',
      fuse: 0.95, damage: 1800, radius: 1.35, accent: '#ff8a5c',
      desc: 'Bursts after 0.95s: 1800 damage to Rotlings in a 3×3 area.',
    },
  };
  const SEED_ORDER = ['sunbloom', 'thornspitter', 'barkwall', 'frostbud', 'twinspike', 'emberpod'];

  // ----- Rotlings (enemies) -------------------------------------------------
  const ENEMIES = {
    mossling: {
      id: 'mossling', name: 'Mossling', hp: 220, speed: 21, bite: 16, biteInterval: 0.75, r: 22,
      score: 10, accent: '#8be0b0', desc: 'A plodding cap of moss and spite.',
    },
    skitter: {
      id: 'skitter', name: 'Skitter', hp: 140, speed: 52, bite: 11, biteInterval: 0.6, r: 18,
      score: 15, accent: '#c4b5fd', desc: 'Fast, fragile, and first to the wall.',
    },
    bulwark: {
      id: 'bulwark', name: 'Bulwark', hp: 720, speed: 16, bite: 34, biteInterval: 0.85, r: 29,
      score: 30, accent: '#d9a066', desc: 'Bark-armoured bruiser. Wear it down.',
    },
    goliath: {
      id: 'goliath', name: 'Goliath', hp: 1500, speed: 12, bite: 78, biteInterval: 1.1, r: 38,
      score: 60, accent: '#ff9d7a', desc: 'A walking stump that hits like a landslide.',
    },
  };

  // ----- The Hollow King ----------------------------------------------------
  const BOSS = {
    name: 'The Hollow King',
    maxHp: 3600,
    hitRadius: 40,
    stompDamage: 260,
    boulderDamage: 300,
    phaseThresholds: [0.66, 0.33],
    phaseNames: ['THE HOLLOW KING', 'THE ROOT AWAKENS', 'ROOT RAGE'],
    phaseTitles: ['Boss · Phase I', 'Boss · Phase II', 'Boss · Phase III'],
    phases: {
      1: { stomp: [10.5, 13.5], boulder: null, add: [3.9, 4.6], addCount: 1, boulderCount: 0, weights: { mossling: 0.75, skitter: 0.25 } },
      2: { stomp: [8.5, 11.0], boulder: [10.5, 13.5], add: [3.1, 3.8], addCount: 1, addExtraChance: 0.35, boulderCount: 1, weights: { mossling: 0.4, skitter: 0.32, bulwark: 0.28 } },
      3: { stomp: [6.5, 8.5], boulder: [8.0, 10.5], add: [2.4, 3.0], addCount: 2, addExtraChance: 0.5, boulderCount: 2, weights: { mossling: 0.22, skitter: 0.3, bulwark: 0.32, goliath: 0.16 } },
    },
    addScale: (phase) => ({ hp: 1 + 0.07 * (phase - 1), speed: 1 + 0.03 * (phase - 1), bite: 1 + 0.07 * (phase - 1) }),
  };

  // ----- Endless Siege ------------------------------------------------------
  const ENDLESS = {
    firstDelay: 9.5,
    intermission: 3.4,
    startSun: 300,
    hpMul: (n) => 1 + (n - 1) * 0.05,
    speedMul: (n) => 1 + Math.min(0.2, (n - 1) * 0.007),
    biteMul: (n) => 1 + (n - 1) * 0.02,
    budget: (n) => Math.min(28, 4 + n * 1.9),
    interval: (n) => Math.max(0.55, 1.7 - n * 0.055),
    costs: { mossling: 1, skitter: 1.5, bulwark: 3, goliath: 6 },
    weights: (n) => ({
      mossling: 4,
      skitter: n >= 2 ? 2.8 : 0,
      bulwark: n >= 3 ? 1.7 : 0,
      goliath: n >= 5 ? 0.55 : 0,
    }),
  };

  const START_SUN = { boss: 150, endless: 300 };
  const SKY_SUN = { first: 3.6, interval: 5.2, amount: 25, ttl: 8 };
  const SUN_TOKEN_RADIUS = 28;
  const HEARTH_MAX = 100;
  const MOWER_SPEED = 720;

  BG.data = {
    W, H, PAL, FONT, LAWN, MOWER_X, HOUSE_LINE, HEARTH_X, HEARTH_Y, BOSS_X, BOSS_BASE_Y, HEARTH_MAX, MOWER_SPEED,
    cellCenter, laneY, cellAt,
    SUN_PANEL, SEED_CARDS, BOSS_PANEL, TROWEL_RECT, BOTTOM,
    TITLE_PANEL, TITLE_RECTS, VICTORY_RECT, GAMEOVER_RECT,
    PLANTS, SEED_ORDER, ENEMIES, BOSS, ENDLESS, START_SUN, SKY_SUN, SUN_TOKEN_RADIUS,
  };
})();
