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

  const TITLE_PANEL = { x: 252, y: 84, w: 776, h: 486 };
  const TITLE_SCENE_RECTS = [0, 1, 2, 3].map((i) => ({
    x: 277 + i * 184,
    y: 230,
    w: 174,
    h: 76,
  }));
  const TITLE_RECTS = {
    start: { x: 326, y: 318, w: 628, h: 54 },
    endless: { x: 326, y: 382, w: 628, h: 46 },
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

  // ----- Campaign scenes ----------------------------------------------------
  const baseColors = {
    1: { rgb: '255, 180, 84', hex: '#ffb454', soft: '#ffd28a' },
    2: { rgb: '255, 138, 92', hex: '#ff8a5c', soft: '#ffb38f' },
    3: { rgb: '255, 95, 128', hex: '#ff5f80', soft: '#ffa1b4' },
  };
  const phase = (stomp, boulder, add, addCount, addExtraChance, boulderCount, weights) => ({
    stomp, boulder, add, addCount, addExtraChance, boulderCount, weights,
  });
  const makeBoss = (maxHp, stompDamage, boulderDamage, phaseNames, colors, phases, prep, addCaps) => ({
    maxHp, stompDamage, boulderDamage, phaseThresholds: [0.66, 0.33], phaseNames, colors, phases, prep,
    addCaps: addCaps || [6, 8, 10], addScale: BOSS.addScale, hitRadius: 40,
  });
  const baseFireflies = ['255, 220, 140', '150, 236, 170'];
  const bareBlocked = [];
  const SCENES = [
    {
      id: 'verge', n: 1, name: 'Moonlit Verge', subtitle: 'Where the old roots dream',
      blurb: 'A patient moon and a gentle first stand. Learn the King’s tells.',
      bossName: 'The Hollow King', difficulty: 'Gentle', stars: 1, accent: '#f7d488',
      startSun: 150, scale: 1,
      modifier: null, frost: null, scorch: null,
      blockedCells: bareBlocked, blockedStyle: null,
      blockedNote: 'Clear lawn. No hazards — only the King’s tells.',
      boss: makeBoss(3600, 260, 300, ['THE HOLLOW KING', 'THE ROOT AWAKENS', 'ROOT RAGE'], baseColors, {
        1: phase([10.5, 13.5], null, [3.9, 4.6], 1, 0, 0, { mossling: 0.75, skitter: 0.25 }),
        2: phase([8.5, 11.0], [10.5, 13.5], [3.4, 4.2], 1, 0.3, 1, { mossling: 0.42, skitter: 0.34, bulwark: 0.24 }),
        3: phase([6.5, 8.5], [8.0, 10.5], [5.6, 6.4], 2, 0.1, 2, { mossling: 0.34, skitter: 0.34, bulwark: 0.24, goliath: 0.08 }),
      }, { add: 11, stomp: 16 }, [6, 8, 10]),
      theme: {
        grade: null, gradeAlpha: 0, washTop: null, washBottom: null,
        fireflyA: baseFireflies[0], fireflyB: baseFireflies[1], blockedStyle: null,
      },
    },
    {
      id: 'orchard', n: 2, name: 'Drowned Orchard', subtitle: 'The tide remembers every footstep',
      blurb: 'A drowned orchard beneath a rising tide, where the past will not stay buried.',
      bossName: 'The Drowned Crown', difficulty: 'Normal', stars: 2, accent: '#6be5ff',
      startSun: 175, scale: 1.08,
      modifier: 'water', frost: null, scorch: null,
      blockedCells: [[0, 4], [1, 5], [2, 3], [2, 6], [3, 4], [4, 5]], blockedStyle: 'water',
      blockedNote: 'Flooded tiles cannot be planted.',
      boss: makeBoss(4200, 280, 320, ['THE DROWNED CROWN', 'THE TIDE RISES', 'DEEPWATER RAGE'], {
        1: { rgb: '107, 229, 255', hex: '#6be5ff', soft: '#c8f6ff' },
        2: { rgb: '96, 165, 250', hex: '#60a5fa', soft: '#bfdbfe' },
        3: { rgb: '196, 181, 253', hex: '#c4b5fd', soft: '#ede9fe' },
      }, {
        1: phase([9.5, 12.5], null, [3.4, 4.2], 1, 0, 0, { mossling: 0.6, skitter: 0.28, bulwark: 0.12 }),
        2: phase([8.0, 10.5], [9.5, 12.5], [3.8, 4.6], 1, 0.3, 1, { mossling: 0.3, skitter: 0.32, bulwark: 0.38 }),
        3: phase([6.2, 8.2], [7.5, 9.8], [5.4, 6.2], 2, 0.1, 2, { mossling: 0.28, skitter: 0.32, bulwark: 0.32, goliath: 0.08 }),
      }, { add: 9.5, stomp: 14.5 }, [6, 8, 10]),
      theme: {
        grade: '#2f9cb5', gradeAlpha: 0.38,
        washTop: 'rgba(28, 112, 144, 0.16)', washBottom: 'rgba(8, 40, 76, 0.26)',
        fireflyA: '190, 246, 255', fireflyB: '120, 224, 226', blockedStyle: 'water',
      },
    },
    {
      id: 'cinder', n: 3, name: 'Cinder Hollow', subtitle: 'Every ember recalls a crown',
      blurb: 'An ashen hollow where every ember still remembers a crown.',
      bossName: 'The Cinder Tyrant', difficulty: 'Hard', stars: 3, accent: '#ff7a45',
      startSun: 200, scale: 1.16,
      modifier: 'scorch', frost: null, scorch: { duration: 4.5 },
      blockedCells: [[1, 7], [3, 0]], blockedStyle: 'ash',
      blockedNote: 'Magma vents refuse roots; boulders scorch their landing tile for 4.5s.',
      boss: makeBoss(4800, 300, 340, ['THE CINDER TYRANT', 'THE PYRE WAKES', 'ASHFALL RAGE'], {
        1: { rgb: '255, 180, 84', hex: '#ffb454', soft: '#ffd28a' },
        2: { rgb: '255, 122, 69', hex: '#ff7a45', soft: '#ffc2a8' },
        3: { rgb: '255, 77, 109', hex: '#ff4d6d', soft: '#ffb3bf' },
      }, {
        1: phase([9.2, 12.2], null, [3.1, 3.8], 1, 0, 0, { mossling: 0.52, skitter: 0.3, bulwark: 0.18 }),
        2: phase([7.8, 10.2], [9.2, 12.2], [3.6, 4.4], 1, 0.3, 1, { mossling: 0.28, skitter: 0.32, bulwark: 0.32, goliath: 0.08 }),
        3: phase([6.0, 8.0], [7.2, 9.6], [5.2, 6.0], 2, 0.1, 2, { mossling: 0.3, skitter: 0.34, bulwark: 0.3, goliath: 0.06 }),
      }, { add: 9, stomp: 13.5 }, [7, 9, 11]),
      theme: {
        grade: '#b95a20', gradeAlpha: 0.42,
        washTop: 'rgba(120, 44, 14, 0.18)', washBottom: 'rgba(48, 18, 10, 0.24)',
        fireflyA: '255, 196, 120', fireflyB: '255, 128, 96', blockedStyle: 'ash',
      },
    },
    {
      id: 'frost', n: 4, name: 'Frostbound Spire', subtitle: 'Silence, kept beneath the snow',
      blurb: 'A frozen spire where silence is kept beneath the snow.',
      bossName: 'The Frostbound Crown', difficulty: 'Brutal', stars: 4, accent: '#a5d8ff',
      startSun: 225, scale: 1.25,
      modifier: 'frost', frost: { first: 6.5, intervals: [9.5, 7.8, 6.2], endless: 7.8, duration: 4.5 }, scorch: null,
      blockedCells: [[0, 3], [1, 4], [2, 2], [3, 5], [4, 3], [2, 6]], blockedStyle: 'ice',
      blockedNote: 'Frozen tiles refuse roots; frost locks a ready seed card for 4.5s.',
      boss: makeBoss(5400, 320, 360, ['THE FROSTBOUND CROWN', 'THE WHITE SILENCE', 'PERMAFROST'], {
        1: { rgb: '126, 232, 255', hex: '#7ee8ff', soft: '#d8fbff' },
        2: { rgb: '165, 180, 252', hex: '#a5b4fc', soft: '#e0e7ff' },
        3: { rgb: '232, 121, 249', hex: '#e879f9', soft: '#f5d0fe' },
      }, {
        1: phase([8.6, 11.4], null, [2.9, 3.6], 1, 0, 0, { mossling: 0.44, skitter: 0.32, bulwark: 0.24 }),
        2: phase([7.4, 9.8], [8.5, 11.4], [3.6, 4.4], 1, 0.3, 1, { mossling: 0.26, skitter: 0.28, bulwark: 0.36, goliath: 0.1 }),
        3: phase([5.6, 7.6], [6.8, 9.2], [5.0, 5.8], 2, 0.1, 2, { mossling: 0.26, skitter: 0.32, bulwark: 0.32, goliath: 0.1 }),
      }, { add: 8.5, stomp: 13.0 }, [7, 9, 11]),
      theme: {
        grade: '#6d86ff', gradeAlpha: 0.42,
        washTop: 'rgba(74, 110, 190, 0.16)', washBottom: 'rgba(150, 200, 255, 0.12)',
        fireflyA: '225, 244, 255', fireflyB: '180, 220, 255', blockedStyle: 'ice',
      },
    },
  ];
  for (const sc of SCENES) {
    sc.blockedSet = new Set(sc.blockedCells.map(([r, c]) => r * LAWN.cols + c));
  }

  const START_SUN = { boss: 150, endless: 300 };
  const SKY_SUN = { first: 3.6, interval: 5.2, amount: 25, ttl: 8 };
  const SUN_TOKEN_RADIUS = 28;
  const HEARTH_MAX = 100;
  const MOWER_SPEED = 720;

  BG.data = {
    W, H, PAL, FONT, LAWN, MOWER_X, HOUSE_LINE, HEARTH_X, HEARTH_Y, BOSS_X, BOSS_BASE_Y, HEARTH_MAX, MOWER_SPEED,
    cellCenter, laneY, cellAt,
    SUN_PANEL, SEED_CARDS, BOSS_PANEL, TROWEL_RECT, BOTTOM,
    TITLE_PANEL, TITLE_RECTS, TITLE_SCENE_RECTS, VICTORY_RECT, GAMEOVER_RECT,
    PLANTS, SEED_ORDER, ENEMIES, BOSS, ENDLESS, START_SUN, SKY_SUN, SUN_TOKEN_RADIUS, SCENES,
  };
})();
