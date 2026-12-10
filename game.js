(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const TAU = Math.PI * 2;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sign = (v) => v < 0 ? -1 : 1;
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  const STAGE = { x: 220, y: 584, w: 840, h: 40, oneWay: false };
  let PLATFORMS = [
    { x: 305, y: 452, w: 205, h: 15, oneWay: true },
    { x: 770, y: 452, w: 205, h: 15, oneWay: true },
    { x: 540, y: 330, w: 200, h: 15, oneWay: true }
  ];
  const BLAST = { left: -250, right: W + 250, top: -360, bottom: H + 250 };
  const MATCH_SECONDS = 180;

  const PHYS = {
    run: 440,
    air: 365,
    groundAccel: 3900,
    airAccel: 2550,
    friction: 3300,
    gravity: 2100,
    maxFall: 1420,
    fastFall: 1260,
    jump: 825,
    airJump: 720,
    coyote: 0.105,
    jumpBuffer: 0.13
  };

  const COLORS = {
    white: '#f3f7ff',
    cyan: '#48e5ff',
    cyanDeep: '#1c7dff',
    orange: '#ff8a4c',
    orangeDeep: '#ff3d6e',
    violet: '#9b8cff',
    danger: '#ff5c7c',
    gold: '#ffd35c',
    ink: '#080b18'
  };

  // Per-map palettes used by drawStage / buildBackground.
  const MAP_THEMES = {
    arc: {
      sky: ['#040611', '#0a0d22', '#11132d', '#070813'],
      nebula: 'rgba(60, 116, 255, 0.13)',
      ridge: 'rgba(20, 24, 51, 0.62)',
      ridgeLow: 'rgba(10, 13, 30, 0.85)',
      horizon: ['rgba(67, 225, 255, 0)', 'rgba(67, 225, 255, 0.035)', 'rgba(255, 107, 74, 0.02)'],
      deck: ['#16213d', '#222e50', '#2d3455', '#292b4b', '#241e38'],
      edge: [COLORS.cyan, '#65b8ff', COLORS.violet, '#ff9e79', COLORS.orange],
      under: 'rgba(62, 147, 255, 0.11)',
      beam: ['rgba(255, 111, 83, 0.08)', 'rgba(73, 199, 255, 0.11)'],
      crystal: ['rgba(255, 129, 95, 0.24)', 'rgba(90, 218, 255, 0.26)'],
      ember: null
    },
    forge: {
      sky: ['#0a0407', '#1c0a0e', '#2b100c', '#100608'],
      nebula: 'rgba(255, 96, 48, 0.12)',
      ridge: 'rgba(46, 20, 22, 0.72)',
      ridgeLow: 'rgba(22, 10, 12, 0.9)',
      horizon: ['rgba(255, 120, 42, 0)', 'rgba(255, 120, 42, 0.05)', 'rgba(255, 176, 68, 0.05)'],
      deck: ['#2a1710', '#3d2013', '#4b2716', '#40200f', '#2a130b'],
      edge: [COLORS.orange, '#ff7a3d', COLORS.gold, '#ffcf6b', '#ff5c3d'],
      under: 'rgba(255, 120, 42, 0.16)',
      beam: ['rgba(255, 150, 60, 0.14)', 'rgba(255, 92, 60, 0.1)'],
      crystal: ['rgba(255, 160, 70, 0.3)', 'rgba(255, 92, 60, 0.24)'],
      ember: 'rgba(255, 176, 84, 0.5)'
    },
    bloom: {
      sky: ['#030c16', '#081727', '#0f2338', '#061220'],
      nebula: 'rgba(140, 108, 255, 0.12)',
      ridge: 'rgba(16, 30, 52, 0.66)',
      ridgeLow: 'rgba(8, 16, 30, 0.88)',
      horizon: ['rgba(120, 200, 255, 0)', 'rgba(150, 130, 255, 0.04)', 'rgba(90, 220, 255, 0.03)'],
      deck: ['#17233a', '#22304f', '#2b3a58', '#262c4c', '#1f1c38'],
      edge: [COLORS.violet, '#8fd4ff', COLORS.cyan, '#b9a4ff', COLORS.violet],
      under: 'rgba(150, 120, 255, 0.12)',
      beam: ['rgba(160, 140, 255, 0.11)', 'rgba(90, 220, 255, 0.1)'],
      crystal: ['rgba(170, 150, 255, 0.26)', 'rgba(90, 220, 255, 0.24)'],
      ember: null
    },
    volt: {
      sky: ['#04040f', '#080a20', '#0d0b2b', '#060514'],
      nebula: 'rgba(64, 220, 255, 0.1)',
      ridge: 'rgba(14, 18, 44, 0.72)',
      ridgeLow: 'rgba(6, 8, 22, 0.9)',
      horizon: ['rgba(64, 220, 255, 0)', 'rgba(64, 220, 255, 0.045)', 'rgba(255, 74, 190, 0.03)'],
      deck: ['#141a33', '#1b2342', '#232c52', '#1e2547', '#151431'],
      edge: ['#4de8ff', '#66f0ff', '#ff4abe', '#b26bff', '#4de8ff'],
      under: 'rgba(77, 232, 255, 0.13)',
      beam: ['rgba(77, 232, 255, 0.13)', 'rgba(255, 74, 190, 0.11)'],
      crystal: ['rgba(77, 232, 255, 0.28)', 'rgba(255, 74, 190, 0.24)'],
      ember: null,
      circuit: true
    },
    tide: {
      sky: ['#02080d', '#07202a', '#0c3440', '#04141c'],
      nebula: 'rgba(46, 210, 190, 0.1)',
      ridge: 'rgba(12, 38, 46, 0.72)',
      ridgeLow: 'rgba(5, 18, 24, 0.9)',
      horizon: ['rgba(70, 230, 200, 0)', 'rgba(70, 230, 200, 0.05)', 'rgba(120, 240, 220, 0.04)'],
      deck: ['#12303a', '#17414e', '#1d525f', '#184750', '#0f2e36'],
      edge: ['#57f2c8', '#7cf7dd', '#48d5ff', '#8ef2e6', '#57f2c8'],
      under: 'rgba(87, 242, 200, 0.14)',
      beam: ['rgba(87, 242, 200, 0.12)', 'rgba(72, 213, 255, 0.11)'],
      crystal: ['rgba(87, 242, 200, 0.3)', 'rgba(72, 213, 255, 0.24)'],
      ember: null,
      sea: ['rgba(24, 120, 130, 0.05)', 'rgba(52, 200, 190, 0.18)', 'rgba(120, 245, 225, 0.32)']
    }
  };

  const MAPS = [
    {
      key: 'orbit',
      name: 'ORBITAL CROSSING',
      sub: 'SECTOR 09',
      blurb: 'The classic three-platform arena.',
      accent: COLORS.cyan,
      theme: 'arc',
      stage: { x: 220, y: 584, w: 840, h: 40 },
      platforms: [
        { x: 305, y: 452, w: 205, h: 15, oneWay: true },
        { x: 770, y: 452, w: 205, h: 15, oneWay: true },
        { x: 540, y: 330, w: 200, h: 15, oneWay: true }
      ]
    },
    {
      key: 'foundry',
      name: 'MAGMA FOUNDRY',
      sub: 'DECK 12',
      blurb: 'Drifting lift. Magma vents erupt on a cycle.',
      accent: COLORS.orange,
      theme: 'forge',
      stage: { x: 260, y: 578, w: 760, h: 40 },
      platforms: [
        { x: 298, y: 494, w: 150, h: 15, oneWay: true },
        { x: 832, y: 494, w: 150, h: 15, oneWay: true },
        { x: 520, y: 380, w: 190, h: 15, oneWay: true, motion: { range: 105, speed: 0.5 } }
      ],
      hazard: {
        idle: 3.6,
        warn: 1.15,
        erupt: 0.8,
        damage: 9,
        base: 300,
        scale: 2.6,
        angle: 80,
        w: 44,
        height: 158,
        at: [0.3, 0.7]
      }
    },
    {
      key: 'garden',
      name: 'SKY GARDEN',
      sub: 'CANOPY 3',
      blurb: 'Short main island. The void feels very close.',
      accent: COLORS.violet,
      theme: 'bloom',
      stage: { x: 340, y: 584, w: 600, h: 40 },
      platforms: [
        { x: 258, y: 468, w: 140, h: 15, oneWay: true },
        { x: 882, y: 468, w: 140, h: 15, oneWay: true },
        { x: 535, y: 350, w: 210, h: 15, oneWay: true }
      ]
    },
    {
      key: 'volt',
      name: 'VOLT SPIRE',
      sub: 'RELAY 7',
      blurb: 'Twin elevators ride the spire. Fight vertical.',
      accent: '#4de8ff',
      theme: 'volt',
      stage: { x: 340, y: 584, w: 600, h: 40 },
      platforms: [
        { x: 375, y: 470, w: 125, h: 15, oneWay: true, motion: { axis: 'y', range: 95, speed: 0.55, phase: 0 } },
        { x: 780, y: 470, w: 125, h: 15, oneWay: true, motion: { axis: 'y', range: 95, speed: 0.55, phase: Math.PI } },
        { x: 528, y: 322, w: 224, h: 15, oneWay: true }
      ]
    },
    {
      key: 'bastion',
      name: 'SUNKEN BASTION',
      sub: 'TIDELOCK',
      blurb: 'The drowned keep rises and sinks with the tide. Time the water.',
      accent: '#57f2c8',
      theme: 'tide',
      stage: { x: 300, y: 596, w: 680, h: 40 },
      stageMotion: { range: 46, speed: 0.32 },
      platforms: [
        { x: 228, y: 462, w: 130, h: 15, oneWay: true },
        { x: 922, y: 462, w: 130, h: 15, oneWay: true },
        { x: 555, y: 344, w: 170, h: 15, oneWay: true, motion: { axis: 'x', range: 55, speed: 0.4 } }
      ]
    }
  ];
  const MAP_OPTIONS = [...MAPS.map((m) => m.key), 'random'];
  let mapSel = 'orbit';
  let currentMap = MAPS[0];
  let vents = [];

  function applyMap(def) {
    currentMap = def;
    STAGE.x = def.stage.x;
    STAGE.y = def.stage.y;
    STAGE.w = def.stage.w;
    STAGE.h = def.stage.h;
    STAGE.oneWay = false;
    STAGE.baseY = def.stage.y;
    PLATFORMS = def.platforms.map((p) => ({ ...p, baseX: p.x, baseY: p.y }));
    const hz = def.hazard;
    vents = hz
      ? hz.at.map((frac, i) => ({
          x: def.stage.x + def.stage.w * frac,
          t: hz.idle * (i === 0 ? 0.15 : 0.62),
          state: 'idle',
          glow: 0
        }))
      : [];
    buildBackground();
  }

  function resolveMap() {
    if (mapSel === 'random') return MAPS[Math.floor(Math.random() * MAPS.length)];
    return MAPS.find((m) => m.key === mapSel) || MAPS[0];
  }

  const ATTACKS = {
    light: {
      ground: { startup: 0.055, active: 0.085, total: 0.27, damage: 5, base: 205, scale: 2.35, angle: 14, cooldown: 0.12 },
      air: { startup: 0.06, active: 0.12, total: 0.36, damage: 6, base: 225, scale: 2.65, angle: 24, cooldown: 0.16 }
    },
    heavy: {
      ground: { startup: 0.21, active: 0.1, total: 0.57, damage: 14, base: 525, scale: 4.35, angle: 36, cooldown: 0.43 },
      air: { startup: 0.15, active: 0.11, total: 0.46, damage: 12, base: 330, scale: 3.45, angle: -73, cooldown: 0.36 }
    },
    special: {
      ground: { startup: 0.16, active: 0.02, total: 0.55, damage: 9, base: 255, scale: 2.6, angle: 12, cooldown: 0.68, projectile: { w: 28, h: 30, speed: 790, life: 1.4 } },
      air: { startup: 0.06, active: 0.14, total: 0.46, damage: 8, base: 245, scale: 2.75, angle: 48, cooldown: 0.72, recovery: true }
    }
  };

  const KEYS = {
    1: { left: 'KeyA', right: 'KeyD', down: 'KeyS', jump: 'KeyW', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
    2: { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', jump: 'ArrowUp', light: 'Comma', heavy: 'Period', special: 'Slash' }
  };

  const CHARACTERS = {
    nova: {
      key: 'nova',
      name: 'NOVA',
      role: 'FAST · LIGHT',
      title: 'STATIC STRIKER',
      blurb: 'Blinding speed and quick jabs. Her strike doubles as a shield — it reflects incoming shots.',
      meta: { spd: 5, pow: 3, rng: 2 },
      body: 'nova',
      stats: { w: 46, h: 80, spawnX: 470, runSpeed: 455, airSpeed: 382, jumpPower: 835, airJump: 720, weight: 0.94, power: 0.95 },
      colors: { primary: COLORS.cyan, deep: COLORS.cyanDeep, glow: 'rgba(72, 229, 255, 0.65)', dark: '#0b214a' },
      altColors: { primary: '#5cf2b0', deep: '#14b98a', glow: 'rgba(92, 242, 176, 0.65)', dark: '#083327' },
      moves: {
        heavy: {
          ground: { damage: 12, base: 415, scale: 3.8 }
        }
      }
    },
    kai: {
      key: 'kai',
      name: 'KAI',
      role: 'HEAVY · POWER',
      title: 'SOLAR BRUISER',
      blurb: 'Slow but brutal. Every hit sends opponents flying — if he can catch them.',
      meta: { spd: 3, pow: 5, rng: 1 },
      body: 'kai',
      stats: { w: 50, h: 84, spawnX: 810, runSpeed: 408, airSpeed: 346, jumpPower: 800, airJump: 720, weight: 1.08, power: 1.055 },
      colors: { primary: COLORS.orange, deep: COLORS.orangeDeep, glow: 'rgba(255, 113, 74, 0.65)', dark: '#451225' },
      altColors: { primary: '#ff6fae', deep: '#d84fd0', glow: 'rgba(255, 111, 174, 0.65)', dark: '#3a0f38' },
      moves: {
        special: {
          ground: { damage: 12, base: 300, scale: 3.0, angle: 14, cooldown: 0.8, projectile: { w: 34, h: 34, speed: 470, life: 2.4 } }
        }
      }
    },
    vesper: {
      key: 'vesper',
      name: 'VESPER',
      role: 'RANGED · STORM',
      title: 'VOID CHANNELER',
      blurb: 'Fires light-bolts with her strike and hurls slow void orbs. Deadly at range, fragile up close.',
      meta: { spd: 2, pow: 3, rng: 5 },
      body: 'vesper',
      stats: { w: 46, h: 80, spawnX: 470, runSpeed: 396, airSpeed: 332, jumpPower: 795, airJump: 710, weight: 1.0, power: 0.98 },
      colors: { primary: COLORS.violet, deep: '#6c5cff', glow: 'rgba(155, 140, 255, 0.65)', dark: '#1a1440' },
      altColors: { primary: '#3fe0c8', deep: '#17a8c8', glow: 'rgba(63, 224, 200, 0.65)', dark: '#062b33' },
      moves: {
        light: {
          ground: { startup: 0.1, active: 0.02, total: 0.36, damage: 4, base: 170, scale: 2.1, angle: 16, cooldown: 0.19, projectile: { w: 15, h: 15, speed: 980, life: 0.85 } }
        },
        heavy: {
          ground: { damage: 12, base: 440, scale: 3.9, cooldown: 0.47 }
        },
        special: {
          ground: { startup: 0.26, total: 0.66, damage: 11, base: 300, scale: 3.0, angle: 14, cooldown: 0.8, projectile: { w: 34, h: 34, speed: 470, life: 2.4 } }
        }
      }
    },
    talon: {
      key: 'talon',
      name: 'TALON',
      role: 'AERIAL · RUSH',
      title: 'SKY DUELIST',
      blurb: 'Leaps higher than anyone. Light and fast, with a diving strike and a lunging dash special.',
      meta: { spd: 4, pow: 2, rng: 2 },
      body: 'talon',
      stats: { w: 46, h: 78, spawnX: 810, runSpeed: 470, airSpeed: 402, jumpPower: 905, airJump: 800, weight: 0.92, power: 0.92 },
      colors: { primary: COLORS.gold, deep: '#ff9c3c', glow: 'rgba(255, 211, 92, 0.65)', dark: '#3a2606' },
      altColors: { primary: '#ff5c7c', deep: '#c22f5e', glow: 'rgba(255, 92, 124, 0.65)', dark: '#3a0a18' },
      moves: {
        light: {
          ground: { startup: 0.05, active: 0.08, total: 0.24, damage: 4, base: 195, scale: 2.3, angle: 16, cooldown: 0.1 },
          air: { startup: 0.055, active: 0.11, total: 0.32, damage: 5, base: 215, scale: 2.5, angle: 26, cooldown: 0.14 }
        },
        heavy: {
          ground: { damage: 12, base: 440, scale: 3.9, cooldown: 0.46 },
          air: { startup: 0.17, active: 0.13, total: 0.52, damage: 12, base: 400, scale: 4.0, angle: -80, cooldown: 0.4 }
        },
        special: {
          ground: { startup: 0.13, active: 0.16, total: 0.5, damage: 9, base: 265, scale: 2.6, angle: 20, cooldown: 0.62, projectile: null, lunge: true }
        }
      }
    },
    zeph: {
      key: 'zeph',
      name: 'ZEPH',
      role: 'TRICKSTER · RIFT',
      title: 'RIFT DANCER',
      blurb: 'Walks between planes. Rift-dashes through foes, crescents cut both sides, and he can step through the void to recover — with two air jumps.',
      meta: { spd: 5, pow: 2, rng: 3 },
      body: 'zeph',
      stats: { w: 44, h: 80, spawnX: 470, runSpeed: 462, airSpeed: 412, jumpPower: 855, airJump: 740, weight: 0.88, power: 0.92, maxAirJumps: 2 },
      colors: { primary: '#8f7bff', deep: '#4b2fb8', glow: 'rgba(143, 123, 255, 0.7)', dark: '#150b3d' },
      altColors: { primary: '#4de6c2', deep: '#0e968b', glow: 'rgba(77, 230, 194, 0.7)', dark: '#033230' },
      moves: {
        light: {
          ground: { startup: 0.045, active: 0.07, total: 0.22, damage: 4, base: 185, scale: 2.2, angle: 14, cooldown: 0.09 },
          air: { startup: 0.05, active: 0.09, total: 0.3, damage: 5, base: 205, scale: 2.4, angle: 22, cooldown: 0.12 }
        },
        heavy: {
          ground: { startup: 0.2, active: 0.11, total: 0.55, damage: 11, base: 380, scale: 3.5, angle: 30, cooldown: 0.5, both: true },
          air: { startup: 0.15, active: 0.12, total: 0.48, damage: 11, base: 355, scale: 3.7, angle: -70, cooldown: 0.38 }
        },
        special: {
          ground: { startup: 0.07, active: 0.12, total: 0.44, damage: 7, base: 245, scale: 2.55, angle: 28, cooldown: 0.75, projectile: null, rift: true },
          air: { startup: 0.05, active: 0.02, total: 0.4, damage: 0, base: 0, scale: 0, angle: 0, cooldown: 0.5, riftStep: true, recovery: true }
        }
      }
    }
  };

  const CHAR_ORDER = ['nova', 'kai', 'vesper', 'talon', 'zeph'];
  let charSel = { 1: 'nova', 2: 'kai' };

  // Game mode: '2p' local versus, '1p' player vs CPU.
  const MODE_ORDER = ['2p', '1p'];
  let gameMode = '2p';
  let modeCursor = '2p';
  let menuStage = 'mode'; // 'mode' | 'select'

  function characterMoves(key) {
    const base = ATTACKS;
    const over = CHARACTERS[key].moves || {};
    const out = {};
    for (const kind of ['light', 'heavy', 'special']) {
      for (const state of ['ground', 'air']) {
        const merged = { ...base[kind][state], ...(over[kind] && over[kind][state]) };
        // Overrides set a key to null to strip it from the base move
        for (const k of Object.keys(merged)) {
          if (merged[k] === null) delete merged[k];
        }
        out[kind] = out[kind] || {};
        out[kind][state] = merged;
      }
    }
    return out;
  }

  const game = {
    phase: 'menu',
    time: 0,
    countdown: 3,
    matchTime: MATCH_SECONDS,
    hitstop: 0,
    slowmo: 0,
    shake: 0,
    flash: 0,
    winner: null,
    suddenDeath: false,
    resultReason: 'LAST FIGHTER STANDING',
    resultDelay: 0,
    lastCount: 3
  };

  let players = [];
  let projectiles = [];
  let particles = [];
  let rings = [];
  let popups = [];
  let afterimages = [];
  let announce = null;
  let bgCanvas = null;
  const held = new Set();
  // Double-tap a side key to dodge — no new bindings needed.
  const DOUBLE_TAP = {
    KeyA: { player: 1, token: 'dodge1L' },
    KeyD: { player: 1, token: 'dodge1R' },
    ArrowLeft: { player: 2, token: 'dodge2L' },
    ArrowRight: { player: 2, token: 'dodge2R' }
  };
  const lastTap = { 1: null, 2: null };
  const pressed = new Set();

  const dom = {
    mode: document.getElementById('modeScreen'),
    modeGrid: document.getElementById('modeGrid'),
    menu: document.getElementById('menuScreen'),
    pause: document.getElementById('pauseScreen'),
    result: document.getElementById('resultScreen'),
    resultTitle: document.getElementById('resultTitle'),
    resultReason: document.getElementById('resultReason'),
    resultStats: document.getElementById('resultStats'),
    startBtn: document.getElementById('startBtn'),
    resumeBtn: document.getElementById('resumeBtn'),
    restartBtn: document.getElementById('restartBtn'),
    quitBtn: document.getElementById('quitBtn'),
    rematchBtn: document.getElementById('rematchBtn'),
    menuBtn: document.getElementById('menuBtn'),
    soundBtn: document.getElementById('soundBtn'),
    fullBtn: document.getElementById('fullBtn'),
    arena: document.getElementById('arena')
  };

  const sound = {
    ctx: null,
    master: null,
    enabled: true,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.34;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, duration, type = 'sine', volume = 0.14, slide = null, delay = 0) {
      if (!this.enabled) return;
      const ac = this.ensure();
      if (!ac) return;
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + duration);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    },
    noise(duration, volume = 0.1, freq = 1200, q = 0.8, type = 'bandpass', delay = 0) {
      if (!this.enabled) return;
      const ac = this.ensure();
      if (!ac) return;
      const t0 = ac.currentTime + delay;
      const length = Math.max(1, Math.floor(ac.sampleRate * duration));
      const buffer = ac.createBuffer(1, length, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
      }
      const src = ac.createBufferSource();
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();
      src.buffer = buffer;
      filter.type = type;
      filter.frequency.setValueAtTime(freq, t0);
      filter.Q.value = q;
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t0);
    },
    play(name, data = {}) {
      if (!this.enabled) return;
      switch (name) {
        case 'jump':
          this.tone(360, 0.16, 'triangle', 0.11, 720);
          break;
        case 'airjump':
          this.tone(540, 0.16, 'triangle', 0.1, 1040);
          this.noise(0.1, 0.035, 2200, 0.7, 'highpass');
          break;
        case 'land':
          this.noise(0.12, 0.075, 480, 0.6, 'lowpass');
          this.tone(100, 0.11, 'sine', 0.06, 60);
          break;
        case 'dodge':
          this.noise(0.14, 0.05, 2600, 1.4, 'highpass');
          this.tone(320, 0.12, 'triangle', 0.05, 640);
          break;
        case 'rift':
          this.tone(880, 0.22, 'sine', 0.07, 260);
          this.tone(1320, 0.16, 'triangle', 0.04, 440, 0.02);
          break;
        case 'swingLight':
          this.noise(0.11, 0.05, 2200, 1.1, 'bandpass');
          break;
        case 'swingHeavy':
          this.noise(0.25, 0.075, 900, 0.9, 'bandpass');
          this.tone(130, 0.16, 'sawtooth', 0.03, 80);
          break;
        case 'special':
          this.tone(240, 0.34, 'sawtooth', 0.055, 800);
          this.noise(0.2, 0.045, 1500, 0.8, 'bandpass');
          break;
        case 'bolt':
          this.tone(980, 0.09, 'square', 0.045, 520);
          this.noise(0.07, 0.03, 2600, 1.2, 'highpass');
          break;
        case 'reflect':
          this.tone(620, 0.12, 'square', 0.06, 1450);
          this.noise(0.1, 0.05, 3000, 1.0, 'highpass');
          break;
        case 'hit':
          this.noise(0.13 + data.dmg * 0.006, 0.15, 700, 0.7, 'bandpass');
          this.tone(data.dmg > 10 ? 92 : 150, 0.18, 'sine', 0.12, 55);
          break;
        case 'ko':
          this.tone(190, 0.7, 'sawtooth', 0.16, 34);
          this.noise(0.6, 0.18, 320, 0.5, 'lowpass');
          break;
        case 'count':
          this.tone(470, 0.1, 'square', 0.06);
          break;
        case 'fight':
          this.tone(523.25, 0.24, 'square', 0.06);
          this.tone(659.25, 0.3, 'square', 0.055, null, 0.04);
          this.tone(783.99, 0.34, 'square', 0.055, null, 0.08);
          this.noise(0.3, 0.06, 1800, 0.6, 'highpass');
          break;
        case 'game':
          this.tone(392, 0.5, 'triangle', 0.08);
          this.tone(523.25, 0.6, 'triangle', 0.075, null, 0.14);
          this.tone(659.25, 0.8, 'triangle', 0.07, null, 0.28);
          break;
        case 'time':
          this.tone(660, 0.2, 'square', 0.06);
          this.tone(440, 0.3, 'square', 0.05, null, 0.18);
          break;
        case 'respawn':
          this.tone(300, 0.3, 'sine', 0.07, 900);
          this.tone(600, 0.4, 'triangle', 0.05, 1200, 0.1);
          break;
        default:
          break;
      }
    }
  };

  function roundRectPath(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  function makeFighter(id) {
    const c = CHARACTERS[charSel[id]];
    const mirror = charSel[1] === charSel[2];
    const colors = (id === 2 && mirror) ? c.altColors : c.colors;
    const s = c.stats;
    return {
      id,
      key: c.key,
      name: c.name,
      title: c.title,
      body: c.body,
      tag: id === 1 ? 'P1' : (gameMode === '1p' ? 'CPU' : 'P2'),
      spawnX: s.spawnX,
      w: s.w,
      h: s.h,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: id === 1 ? 1 : -1,
      grounded: false,
      groundSurface: null,
      airJumps: s.maxAirJumps || 1,
      maxAirJumps: s.maxAirJumps || 1,
      airSpecialUsed: false,
      dodgeTimer: 0,
      dodgeCd: 0,
      airDodgeUsed: false,
      coyote: 0,
      jumpBuffer: 0,
      dropTimer: 0,
      dropHold: 0,
      hazardCd: 0,
      attack: null,
      cooldown: 0,
      hitstun: 0,
      hitFlash: 0,
      invuln: 0,
      dead: false,
      respawnTimer: 0,
      damage: 0,
      stocks: 3,
      lastHitBy: null,
      trailTick: 0,
      animTime: rand(0, 3),
      runDust: 0,
      stats: { hits: 0, dealt: 0, kos: 0, reflects: 0 },
      runSpeed: s.runSpeed,
      airSpeed: s.airSpeed,
      jumpPower: s.jumpPower,
      airJumpPower: s.airJump,
      weight: s.weight,
      power: s.power,
      colors,
      moves: characterMoves(c.key),
      keys: KEYS[id],
      ai: (id === 2 && gameMode === '1p') ? makeAIBrain() : null
    };
  }

  // Spawn x for a fighter: each player takes their own side of the stage,
  // so the fighters always start on opposite sides regardless of character picks.
  function spawnPosX(p) {
    const frac = p.id === 1 ? 0.26 : 0.74;
    return clamp(STAGE.x + STAGE.w * frac, STAGE.x + p.w, STAGE.x + STAGE.w - p.w);
  }

  function placeAtSpawn(p, high = false) {
    const sx = spawnPosX(p);
    p.x = sx - p.w / 2;
    p.y = high ? 76 : STAGE.y - p.h;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.id === 1 ? 1 : -1;
    p.grounded = !high;
    p.groundSurface = high ? null : STAGE;
    p.airJumps = p.maxAirJumps || 1;
    p.airSpecialUsed = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
    p.dropTimer = 0;
    p.dropHold = 0;
    p.attack = null;
    p.cooldown = 0;
    p.hitstun = 0;
    p.hitFlash = 0;
    p.dead = false;
    p.respawnTimer = 0;
  }

  function resetMatch() {
    players = [makeFighter(1), makeFighter(2)];
    for (const p of players) placeAtSpawn(p);
    projectiles = [];
    particles = [];
    rings = [];
    popups = [];
    afterimages = [];
    announce = null;
    game.countdown = 3;
    game.matchTime = MATCH_SECONDS;
    game.hitstop = 0;
    game.slowmo = 0;
    game.shake = 0;
    game.flash = 0;
    game.winner = null;
    game.suddenDeath = false;
    game.resultReason = 'LAST FIGHTER STANDING';
    game.resultDelay = 0;
    game.lastCount = 3;
  }

  function startMatch() {
    if (game.phase !== 'menu' && game.phase !== 'result' && game.phase !== 'paused' && game.phase !== 'gameover') return;
    if (game.phase === 'menu' && menuStage !== 'select') return;
    applyMap(resolveMap());
    resetMatch();
    game.phase = 'countdown';
    dom.mode.hidden = true;
    dom.menu.hidden = true;
    dom.pause.hidden = true;
    dom.result.hidden = true;
    held.clear();
    pressed.clear();
    canvas.focus({ preventScroll: true });
    sound.play('count');
  }

  function goMenu() {
    resetMatch();
    game.phase = 'menu';
    showModeSelect();
  }

  function setSel(playerId, key) {
    if (!CHARACTERS[key] || charSel[playerId] === key) return;
    charSel[playerId] = key;
    sound.tone(playerId === 1 ? 620 : 780, 0.07, 'square', 0.05);
    refreshCharSelect();
  }

  function moveSel(playerId, dir) {
    const idx = CHAR_ORDER.indexOf(charSel[playerId]);
    setSel(playerId, CHAR_ORDER[(idx + dir + CHAR_ORDER.length) % CHAR_ORDER.length]);
  }

  function setMap(key) {
    if (!MAP_OPTIONS.includes(key) || mapSel === key) return;
    mapSel = key;
    sound.tone(key === 'random' ? 520 : 440, 0.09, 'triangle', 0.06, key === 'random' ? 900 : null);
    refreshMapSelect();
  }

  function moveMap(dir) {
    const idx = MAP_OPTIONS.indexOf(mapSel);
    setMap(MAP_OPTIONS[(idx + dir + MAP_OPTIONS.length) % MAP_OPTIONS.length]);
  }

  // ---- Game mode select ----------------------------------------------------
  function refreshModeSelect() {
    if (!dom.modeGrid) return;
    for (const card of dom.modeGrid.children) {
      const on = card.dataset.mode === modeCursor;
      card.classList.toggle('is-selected', on);
      card.setAttribute('aria-selected', String(on));
    }
  }

  function setModeCursor(mode) {
    if (!MODE_ORDER.includes(mode) || modeCursor === mode) return;
    modeCursor = mode;
    sound.tone(mode === '2p' ? 620 : 780, 0.07, 'square', 0.05);
    refreshModeSelect();
  }

  function showModeSelect() {
    menuStage = 'mode';
    dom.mode.hidden = false;
    dom.menu.hidden = true;
    dom.pause.hidden = true;
    dom.result.hidden = true;
    modeCursor = gameMode;
    held.clear();
    pressed.clear();
    refreshModeSelect();
  }

  function applyModeUI() {
    const cpu = gameMode === '1p';
    const p2Hint = document.getElementById('p2PickHint');
    if (p2Hint) p2Hint.innerHTML = cpu ? 'CPU <kbd>←</kbd><kbd>→</kbd> PICK' : 'P2 <kbd>←</kbd><kbd>→</kbd> PICK';
    const p2Result = document.getElementById('p2ResultHint');
    if (p2Result) p2Result.innerHTML = cpu ? 'CPU <kbd>←</kbd><kbd>→</kbd>' : 'P2 <kbd>←</kbd><kbd>→</kbd>';
    const deckKeys = document.querySelector('.deck-card--kai .deck-keys');
    if (deckKeys) {
      deckKeys.classList.toggle('is-cpu', cpu);
      deckKeys.innerHTML = cpu
        ? '<span class="deck-cpu">CPU FIGHTER · SAME RULES AS YOU</span>'
        : p2DeckKeysHtml;
    }
    refreshCharSelect();
  }

  function chooseMode(mode) {
    if (!MODE_ORDER.includes(mode)) return;
    gameMode = mode;
    menuStage = 'select';
    dom.mode.hidden = true;
    dom.menu.hidden = false;
    sound.play('count');
    applyModeUI();
    refreshMapSelect();
    canvas.focus({ preventScroll: true });
  }

  function mapPreviewHtml(def) {
    const pct = (v, total) => (v / total) * 100;
    const bar = (b, cls) =>
      `<i class="${cls}" style="left:${pct(b.x, W)}%;top:${pct(b.y, H)}%;width:${pct(b.w, W)}%"></i>`;
    let html = bar(def.stage, 'bar-stage');
    for (const p of def.platforms) html += bar(p, 'bar-plat');
    return html;
  }

  function buildMapSelect() {
    const grid = document.getElementById('mapGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const def of MAPS) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'map-tile';
      tile.dataset.map = def.key;
      tile.innerHTML = `
        <span class="map-preview" style="--accent:${def.accent}">${mapPreviewHtml(def)}</span>
        <span class="map-name">${def.name}</span>`;
      tile.addEventListener('pointerdown', () => setMap(def.key));
      grid.appendChild(tile);
    }
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'map-tile map-tile--random';
    tile.dataset.map = 'random';
    tile.innerHTML = `
      <span class="map-preview"><span class="map-random">?</span></span>
      <span class="map-name">RANDOM</span>`;
    tile.addEventListener('pointerdown', () => setMap('random'));
    grid.appendChild(tile);
    refreshMapSelect();
  }

  function refreshMapSelect() {
    const grid = document.getElementById('mapGrid');
    if (!grid) return;
    for (const tile of grid.children) {
      tile.classList.toggle('is-selected', tile.dataset.map === mapSel);
    }
  }

  function buildCharSelect() {
    const grid = document.getElementById('charGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const key of CHAR_ORDER) {
      const c = CHARACTERS[key];
      const card = document.createElement('article');
      card.className = 'char-card';
      card.dataset.char = key;
      card.innerHTML = `
        <div class="char-cursor char-cursor--p1">P1</div>
        <div class="char-cursor char-cursor--p2">P2</div>
        <div class="char-avatar" style="--accent:${c.colors.primary};--accent-deep:${c.colors.deep}">${c.name[0]}</div>
        <div class="char-name" style="color:${c.colors.primary}">${c.name}</div>
        <div class="char-role">${c.role}</div>
        <p class="char-blurb">${c.blurb}</p>
        <div class="char-meta">
          <span>SPD <b>${'●'.repeat(c.meta.spd)}${'·'.repeat(5 - c.meta.spd)}</b></span>
          <span>POW <b>${'●'.repeat(c.meta.pow)}${'·'.repeat(5 - c.meta.pow)}</b></span>
          <span>RNG <b>${'●'.repeat(c.meta.rng)}${'·'.repeat(5 - c.meta.rng)}</b></span>
        </div>`;
      card.addEventListener('pointerdown', (e) => setSel(e.shiftKey ? 2 : 1, key));
      grid.appendChild(card);
    }
    refreshCharSelect();
  }

  function refreshCharSelect() {
    const grid = document.getElementById('charGrid');
    if (grid) {
      for (const card of grid.children) {
        const key = card.dataset.char;
        card.classList.toggle('is-p1', charSel[1] === key);
        card.classList.toggle('is-p2', charSel[2] === key);
        const cpuCursor = card.querySelector('.char-cursor--p2');
        if (cpuCursor) cpuCursor.textContent = gameMode === '1p' ? 'CPU' : 'P2';
      }
    }
    for (const [selector, player] of [['.deck-card--nova', 1], ['.deck-card--kai', 2]]) {
      const el = document.querySelector(selector);
      if (!el) continue;
      const c = CHARACTERS[charSel[player]];
      const label = el.querySelector('.deck-label');
      const who = player === 2 && gameMode === '1p' ? 'CPU' : 'PLAYER ' + player;
      if (label) label.innerHTML = `<span class="dot"></span> ${who} · ${c.name}`;
      const dot = el.querySelector('.dot');
      if (dot) {
        dot.style.background = c.colors.primary;
        dot.style.boxShadow = `0 0 8px ${c.colors.primary}`;
      }
      el.style.borderColor = c.colors.primary + '55';
    }
  }

  function pauseGame() {
    if (game.phase !== 'playing') return;
    game.phase = 'paused';
    dom.pause.hidden = false;
    held.clear();
    pressed.clear();
  }

  function resumeGame() {
    if (game.phase !== 'paused') return;
    game.phase = 'playing';
    dom.pause.hidden = true;
    held.clear();
    pressed.clear();
    canvas.focus({ preventScroll: true });
  }

  function endMatch(winner, reason) {
    if (game.phase !== 'playing') return;
    game.phase = 'gameover';
    game.winner = winner;
    game.resultReason = reason;
    game.resultDelay = 1.7;
    game.slowmo = Math.max(game.slowmo, 1.05);
    game.shake = Math.max(game.shake, 16);
    announce = {
      text: 'GAME!',
      color: winner ? winner.colors.primary : COLORS.white,
      life: 1.5,
      maxLife: 1.5,
      size: 116,
      sub: reason
    };
    sound.play('game');
  }

  function endByTime() {
    if (game.phase !== 'playing') return;
    const [a, b] = players;
    // More stocks is a decisive result — decide immediately.
    if (a.stocks !== b.stocks) {
      const winner = a.stocks > b.stocks ? a : b;
      sound.play('time');
      endMatch(winner, 'TIME UP · STOCK WIN');
      return;
    }
    // Stocks tied: sudden death settles it — both at 200%, one stock each.
    startSuddenDeath();
  }

  function startSuddenDeath() {
    game.suddenDeath = true;
    game.matchTime = 0;
    sound.play('time');
    for (const p of players) {
      placeAtSpawn(p);
      p.damage = 200;
      p.stocks = 1;
      // Brief spawn grace so nobody eats a free hit at 200% before they can move.
      p.invuln = 0.9;
      p.dodgeTimer = 0;
      p.dodgeCd = 0;
      p.airDodgeUsed = false;
      spawnRing(spawnPosX(p), STAGE.y - p.h / 2, p.colors.primary, 12, 8, 0.55, 4);
    }
    game.shake = Math.max(game.shake, 14);
    game.flash = Math.max(game.flash, 0.2);
    announce = {
      text: 'SUDDEN DEATH!',
      color: COLORS.gold,
      life: 2.1,
      maxLife: 2.1,
      size: 96,
      sub: 'BOTH AT 200% · FIRST KO LOSES'
    };
  }

  function showResult() {
    const winner = game.winner;
    game.phase = 'result';
    dom.result.hidden = false;
    dom.resultTitle.textContent = winner ? `${winner.name} WINS` : 'DRAW';
    dom.resultReason.textContent = game.resultReason;
    dom.resultTitle.parentElement.style.setProperty('--winner', winner ? winner.colors.primary : COLORS.violet);
    dom.resultStats.innerHTML = '';
    for (const p of players) {
      const card = document.createElement('div');
      card.className = 'stat-card';
      card.style.borderColor = p.colors.primary + '55';
      card.innerHTML = `<div class="stat-name" style="color:${p.colors.primary}">${p.tag} · ${p.name}${winner === p ? ' · WINNER' : ''}</div>
        <div class="stat-line">HITS <b>${p.stats.hits}</b> &nbsp; DAMAGE <b>${Math.round(p.stats.dealt)}%</b> &nbsp; KOs <b>${p.stats.kos}</b></div>`;
      dom.resultStats.appendChild(card);
    }
    canvas.focus({ preventScroll: true });
  }

  const GAME_KEYS = new Set([
    'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH',
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    'Comma', 'Period', 'Slash', 'Escape', 'KeyP', 'KeyM', 'KeyR', 'Enter', 'Space'
  ]);

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    sound.ensure();
    held.add(e.code);
    if (e.repeat) return;
    pressed.add(e.code);

    // Double-tap detection for dodging (side keys only, during play)
    const tap = DOUBLE_TAP[e.code];
    if (tap && game.phase === 'playing' && !(tap.player === 2 && gameMode === '1p')) {
      const now = performance.now();
      const prev = lastTap[tap.player];
      if (prev && prev.code === e.code && now - prev.t < 270) {
        pressed.add(tap.token);
        lastTap[tap.player] = null;
      } else {
        lastTap[tap.player] = { code: e.code, t: now };
      }
    }

    if (e.code === 'KeyM') {
      toggleSound();
      return;
    }
    if (game.phase === 'menu' && menuStage === 'mode') {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') setModeCursor('2p');
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') setModeCursor('1p');
      else if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'KeyS' || e.code === 'ArrowDown') {
        setModeCursor(modeCursor === '2p' ? '1p' : '2p');
      } else if (e.code === 'Enter' || e.code === 'Space') {
        chooseMode(modeCursor);
      }
      return;
    }
    if (game.phase === 'menu' && menuStage === 'select' && e.code === 'Escape') {
      showModeSelect();
      return;
    }
    if (game.phase === 'menu' || game.phase === 'result') {
      if (e.code === 'Enter' || e.code === 'Space') {
        startMatch();
      } else if (game.phase === 'menu' || game.phase === 'result') {
        if (e.code === 'KeyA') moveSel(1, -1);
        else if (e.code === 'KeyD') moveSel(1, 1);
        else if (e.code === 'ArrowLeft') moveSel(2, -1);
        else if (e.code === 'ArrowRight') moveSel(2, 1);
        // Shared map cursor (only shown on the menu screen)
        else if (e.code === 'KeyW' || e.code === 'ArrowUp') moveMap(-1);
        else if (e.code === 'KeyS' || e.code === 'ArrowDown') moveMap(1);
      }
      return;
    }
    if (game.phase === 'playing' || game.phase === 'paused') {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (game.phase === 'paused') resumeGame();
        else pauseGame();
        return;
      }
      if (game.phase === 'paused' && e.code === 'KeyR') startMatch();
    }
  });

  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
  });

  window.addEventListener('blur', () => {
    held.clear();
    if (game.phase === 'playing') pauseGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.phase === 'playing') pauseGame();
  });

  function toggleSound() {
    sound.enabled = !sound.enabled;
    if (sound.enabled) {
      sound.ensure();
      sound.play('count');
    }
    dom.soundBtn.textContent = sound.enabled ? 'SOUND: ON' : 'SOUND: OFF';
    dom.soundBtn.setAttribute('aria-pressed', String(sound.enabled));
  }

  dom.startBtn.addEventListener('click', () => {
    sound.ensure();
    startMatch();
  });
  dom.rematchBtn.addEventListener('click', () => startMatch());
  dom.resumeBtn.addEventListener('click', resumeGame);
  dom.restartBtn.addEventListener('click', () => startMatch());
  dom.quitBtn.addEventListener('click', goMenu);
  dom.menuBtn.addEventListener('click', goMenu);
  dom.soundBtn.addEventListener('click', toggleSound);
  dom.fullBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      const request = dom.arena.requestFullscreen || dom.arena.webkitRequestFullscreen;
      if (request) request.call(dom.arena);
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  });

  // Game-mode cards: click picks and enters character select.
  const p2DeckKeysEl = document.querySelector('.deck-card--kai .deck-keys');
  const p2DeckKeysHtml = p2DeckKeysEl ? p2DeckKeysEl.innerHTML : '';
  if (dom.modeGrid) {
    for (const card of dom.modeGrid.children) {
      card.addEventListener('pointerdown', () => {
        sound.ensure();
        setModeCursor(card.dataset.mode);
        chooseMode(card.dataset.mode);
      });
    }
  }
  refreshModeSelect();
  document.addEventListener('fullscreenchange', () => {
    dom.fullBtn.textContent = document.fullscreenElement ? 'EXIT FULL' : 'FULLSCREEN';
  });
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));

  function approach(value, target, delta) {
    if (value < target) return Math.min(value + delta, target);
    return Math.max(value - delta, target);
  }

  function getIntent(p) {
    return {
      left: held.has(p.keys.left),
      right: held.has(p.keys.right),
      down: held.has(p.keys.down),
      jump: pressed.has(p.keys.jump),
      light: pressed.has(p.keys.light),
      heavy: pressed.has(p.keys.heavy),
      special: pressed.has(p.keys.special)
    };
  }

  // ---- AI controller (1 PLAYER mode) ---------------------------------------
  // The CPU never writes to fighter state directly. It only produces the exact
  // same intent object a keyboard player produces, so every movement, attack,
  // cooldown, hitstun, and dodge rule applies identically to it.
  const AI_TUNE = {
    reactionMin: 0.1,   // decision cadence: slower than frame-perfect humans
    reactionMax: 0.26,
    attackRange: 104,
    approachRange: 230,
    dodgeChance: 0.5,
    retreatDamage: 120
  };

  function makeAIBrain() {
    return {
      t: rand(0.05, 0.2),
      move: 0,
      jumpHold: 0,
      dodgeCd: 0,
      reflectCd: 0,
      reflectReaction: rand(0.16, 0.28), // human-ish "see it, then swing" delay
      reflectSkill: rand(0.5, 0.85),     // how often it commits to a parry at all
      dropT: 0,
      swingCd: 0,
      held: new Set(),
      action: 'idle',
      aggression: rand(0.55, 0.78), // personality: how often it swings
      nerve: rand(0.35, 0.6)        // personality: how often it backs off
    };
  }

  function aiIsDown(p, code) {
    return p.ai ? p.ai.held.has(code) : held.has(code);
  }

  // A light strike doubles as a mirror: anything hostile that lands in its box
  // during startup+active gets swatted back. Can we pull that off right now?
  // `pr` is an enemy projectile already heading our way.
  function aiCanReflect(p, pr) {
    const moves = p.moves && p.moves.light;
    if (!moves) return false;
    const spec = p.grounded ? moves.ground : moves.air;
    // VESPER's light *is* a bolt, so she has no melee mirror to swing.
    if (!spec || spec.projectile) return false;
    const meCx = p.x + p.w / 2;
    const px = pr.x + pr.w / 2;
    // It has to be coming at us, and our body has to already point at it: a
    // melee strike only reaches forward, so a back-turned swing whiffs.
    if (Math.sign(pr.vx) !== Math.sign(meCx - px)) return false;
    if (Math.sign(px - meCx) !== p.facing) return false;
    const front = p.facing > 0;
    const box = p.grounded
      ? { x: front ? p.x + p.w - 5 : p.x - 51, y: p.y + 16, w: 56, h: 36 }
      : { x: front ? p.x + p.w - 14 : p.x - 42, y: p.y + 10, w: 56, h: 46 };
    // The strike stays reflective for startup+active (plus the small buffer the
    // combat code allows). If the shot would cross the box inside that window,
    // swinging now is a free reflect rather than a guess.
    const window = spec.startup + spec.active + 0.05;
    for (const t of [0, window * 0.5, window]) {
      if (rectsOverlap({ x: pr.x + pr.vx * t, y: pr.y, w: pr.w, h: pr.h }, box)) return true;
    }
    return false;
  }

  // Track when the CPU first notices each hostile shot, and whether this
  // personality is even going to attempt a parry on it. Reflection is gated on
  // that timestamp so the CPU can't parry a bolt fired from point-blank — a
  // human needs time to see the shot and decide.
  function aiTrackShots(p) {
    const b = p.ai;
    const meCx = p.x + p.w / 2;
    const meCy = p.y + p.h / 2;
    for (const pr of projectiles) {
      if (pr.ownerId === p.id) continue;
      const px = pr.x + pr.w / 2;
      const py = pr.y + pr.h / 2;
      const headingAtMe = Math.sign(pr.vx) === Math.sign(meCx - px);
      const near = Math.abs(px - meCx) < 460 && Math.abs(py - meCy) < 110;
      if (!headingAtMe || !near) continue;
      // A reflected shot changes owner, so it gets re-spotted and re-rolled.
      if (pr._aiSeenOwner !== pr.ownerId) {
        pr._aiSeenOwner = pr.ownerId;
        pr._aiSeenAt = game.time;
        pr._aiReflectPlan = Math.random() < b.reflectSkill;
      }
    }
  }

  function aiThink(p, dt) {
    const b = p.ai;
    const intent = { left: false, right: false, down: false, jump: false, light: false, heavy: false, special: false };
    b.t -= dt;
    b.jumpHold = Math.max(0, b.jumpHold - dt);
    b.dodgeCd = Math.max(0, b.dodgeCd - dt);
    b.reflectCd = Math.max(0, b.reflectCd - dt);
    b.dropT = Math.max(0, b.dropT - dt);
    b.swingCd = Math.max(0, b.swingCd - dt);

    if (p.dead) {
      b.move = 0;
      b.held.clear();
      return intent;
    }

    const foe = players[p.id === 1 ? 1 : 0];
    const stageCx = STAGE.x + STAGE.w / 2;
    if (!foe || foe.dead) {
      // Foe is respawning: drift back toward center and wait.
      const toCenter = stageCx - (p.x + p.w / 2);
      b.move = Math.abs(toCenter) > 40 ? Math.sign(toCenter) : 0;
      if (b.move < 0) intent.left = true;
      else if (b.move > 0) intent.right = true;
      b.held.clear();
      return intent;
    }

    const meCx = p.x + p.w / 2;
    const meBottom = p.y + p.h;
    const foeCx = foe.x + foe.w / 2;
    const foeBottom = foe.y + foe.h;
    // Is the foe out over the void (or below the deck) rather than standing on
    // it? Following them down is how the CPU used to throw away stocks.
    const foeOffstage = foeBottom > STAGE.y + 36 ||
      foeCx < STAGE.x - 26 || foeCx > STAGE.x + STAGE.w + 26;
    const dx = foeCx - meCx;
    const dy = foeBottom - meBottom;
    const dist = Math.abs(dx);
    const dir = Math.sign(dx) || p.facing;
    const offstage = !p.grounded &&
      (meBottom > STAGE.y + 26 || meCx < STAGE.x - 20 || meCx > STAGE.x + STAGE.w + 20);

    // Recovery is time-critical: falling 0.2s while a decision tick is pending
    // is the difference between making it back and dying. So it runs every
    // frame instead of waiting for the next reaction tick.
    if (offstage) {
      b.action = 'recover';
      b.t = Math.min(b.t, 0.1);
      aiRecover(p, intent, stageCx, meCx);
      if (b.move < 0) intent.left = true;
      else if (b.move > 0) intent.right = true;
      if (b.jumpHold > 0) b.held.add(p.keys.jump);
      else b.held.clear();
      return intent;
    }
    const foeThreat = !!foe.attack && dist < 150 && Math.sign(meCx - foeCx) === foe.facing;
    const meCy = p.y + p.h / 2;
    // A shot already flying at us counts as a threat too.
    const incoming = projectiles.some((pr) => {
      if (pr.ownerId === p.id) return false;
      const px = pr.x + pr.w / 2;
      const py = pr.y + pr.h / 2;
      const headingAtMe = Math.sign(pr.vx) === Math.sign(meCx - px);
      return headingAtMe && Math.abs(px - meCx) < 190 && Math.abs(py - meCy) < 58;
    });

    // Reflection: a light strike swats an enemy shot straight back. The CPU has
    // to *see* the shot first — aiTrackShots stamps when it was noticed, and the
    // parry can't begin until a human-ish reaction time has passed. A bolt fired
    // from point-blank arrives before that, so it has to dodge instead of
    // pulling off a frame-perfect parry.
    aiTrackShots(p);
    let guarding = false;
    if (!p.attack && p.cooldown <= 0 && p.hitstun <= 0 && p.dodgeTimer <= 0 && b.reflectCd <= 0) {
      for (const pr of projectiles) {
        if (pr.ownerId === p.id || !pr._aiReflectPlan) continue;
        if (game.time - (pr._aiSeenAt || 0) < b.reflectReaction) continue;
        if (!aiCanReflect(p, pr)) continue;
        b.reflectCd = rand(0.28, 0.46);
        b.action = 'reflect';
        b.t = Math.max(b.t, 0.14);
        b.move = 0;
        intent.light = true;
        guarding = true;
        break;
      }
    }

    // Defensive reaction runs every frame (like a human reaction), but is gated
    // by the same dodge cooldown and can't cancel an attack already in flight.
    if (!guarding && (foeThreat || incoming) && !p.attack && p.dodgeCd <= 0 && b.dodgeCd <= 0 &&
      Math.random() < 1 - Math.exp(-dt * 6)) {
      pressed.add('dodge' + p.id + (dx > 0 ? 'L' : 'R'));
      b.dodgeCd = 0.62;
      b.action = 'dodge';
      b.move = 0;
      b.t = Math.max(b.t, 0.12);
    }

    if (b.t <= 0) {
      b.t = rand(AI_TUNE.reactionMin, AI_TUNE.reactionMax);
      aiDecide(p, foe, intent, { dx, dy, dist, dir, stageCx, foeThreat, incoming, meCx, foeOffstage });
    }

    // Face the foe. Facing only changes while a direction is held, so a fighter
    // standing in range with its back turned would swing into empty air forever.
    // Runs every frame (a human turns instantly too), but never fights a
    // deliberate retreat or a spacing step.
    if (!guarding && !p.attack && b.action !== 'retreat' && b.action !== 'space' &&
      Math.abs(dx) > 8 && Math.sign(dx) !== p.facing) {
      const turn = Math.sign(dx);
      // Turning means holding a direction, so at the very lip of the deck that
      // would walk us off. Step back inside first, then turn from safety.
      const atLeftEdge = p.grounded && p.groundSurface === STAGE && p.x < STAGE.x + 8;
      const atRightEdge = p.grounded && p.groundSurface === STAGE && p.x + p.w > STAGE.x + STAGE.w - 8;
      b.move = ((turn < 0 && atLeftEdge) || (turn > 0 && atRightEdge)) ? -turn : turn;
    }

    // Environmental hazards: get out of an erupting/warning vent column, and
    // don't start a new swing while doing it.
    const vent = aiVentThreat(p);
    if (vent) {
      aiAvoidVent(p, vent);
      intent.light = false;
      intent.heavy = false;
      intent.special = false;
      intent.jump = false;
    } else if (aiVentBlocks(p, b.move)) {
      // Foe is standing in the column: hold at the edge and poke, don't charge.
      b.move = 0;
    }

    if (b.move < 0) intent.left = true;
    else if (b.move > 0) intent.right = true;

    if (b.dropT > 0) intent.down = true;

    // Holding jump mirrors a human holding the jump key (full jump height).
    if (b.jumpHold > 0) b.held.add(p.keys.jump);
    else b.held.clear();

    // Never stroll off the main deck by accident.
    if (p.grounded && p.groundSurface === STAGE) {
      if ((p.x < STAGE.x + 6 && intent.left) || (p.x + p.w > STAGE.x + STAGE.w - 6 && intent.right)) {
        b.move = 0;
        intent.left = false;
        intent.right = false;
      }
    }

    // Never launch off the deck after a foe who is already out over the void —
    // ledge-guard from solid ground instead of diving after them.
    if (foeOffstage && p.grounded && p.groundSurface === STAGE) {
      intent.jump = false;
      b.jumpHold = 0;
    }
    return intent;
  }

  // Offstage recovery: the same drift / air-jump / special tools a human has.
  // Runs every frame, but only mirrors inputs — no physics shortcuts.
  function aiRecover(p, intent, stageCx, meCx) {
    const b = p.ai;
    const bottom = p.y + p.h;
    const toStage = stageCx - meCx;
    const dirStage = Math.sign(toStage) || 0;
    const canAct = p.cooldown <= 0.1 && p.dodgeTimer <= 0 && !p.attack;
    const stepRecovery = !!(p.moves.special.air && p.moves.special.air.riftStep);
    const aboveLip = bottom < STAGE.y - 4;
    b.move = Math.abs(toStage) > 12 ? dirStage : 0;

    // Air jumps are the only real lift most fighters get. Time them so the
    // apex lands near the ledge instead of peaking far out over the void —
    // but never gamble past the safety height waiting for a perfect window.
    const edgeX = meCx < stageCx ? STAGE.x : STAGE.x + STAGE.w;
    const dxEdge = Math.abs(edgeX - meCx);
    const jumpWindow = dxEdge < 175 || bottom > STAGE.y + 90;
    if (canAct && p.airJumps > 0 && p.vy > 0 && jumpWindow) {
      intent.jump = true;
      b.jumpHold = 0.34;
    } else if (canAct && stepRecovery && !p.airSpecialUsed && p.vy > 0 && !aboveLip) {
      // ZEPH-style rift step teleports up: worth it only while under the lip.
      intent.special = true;
    }

    // Above the lip and still far out: an air dodge adds a burst of speed and a
    // little lift (and dodges any gimp attempt on the way back).
    if (aboveLip && !p.airDodgeUsed && p.dodgeCd <= 0 && Math.abs(toStage) > 130 && canAct) {
      pressed.add('dodge' + p.id + (dirStage > 0 ? 'R' : 'L'));
    }
  }

  // A live magma vent is a rectangle of pain over the deck. Treat both the
  // warning glow and the eruption as "leave now" — the warn window is the only
  // time there is to walk out.
  function aiVentThreat(p) {
    const hz = currentMap.hazard;
    if (!hz || !vents.length) return null;
    const cx = p.x + p.w / 2;
    const top = p.y;
    const bottom = p.y + p.h;
    for (const vent of vents) {
      if (vent.state === 'idle') continue;
      if (bottom <= STAGE.y - hz.height || top >= STAGE.y) continue; // clear of the column
      if (Math.abs(cx - vent.x) > hz.w / 2 + p.w / 2 + 18) continue;
      return vent;
    }
    return null;
  }

  function aiAvoidVent(p, vent) {
    const b = p.ai;
    const cx = p.x + p.w / 2;
    const surface = p.groundSurface || STAGE;
    const leftRoom = p.x - surface.x;
    const rightRoom = (surface.x + surface.w) - (p.x + p.w);
    let dirOut = cx <= vent.x ? -1 : 1;
    // Never flee off the edge: take the other side if this one runs out of deck.
    const room = dirOut < 0 ? leftRoom : rightRoom;
    const otherRoom = dirOut < 0 ? rightRoom : leftRoom;
    if (room < 44) dirOut = otherRoom >= 44 ? -dirOut : (Math.abs(vent.x - cx) < 1 ? -1 : Math.sign(cx - vent.x));
    b.action = 'hazard';
    b.move = dirOut;
    b.t = Math.min(b.t, 0.1);
  }

  // True when moving in `moveDir` would walk into a live vent column. Chasing a
  // foe who is standing on a vent must not turn into a suicide charge.
  function aiVentBlocks(p, moveDir) {
    const hz = currentMap.hazard;
    if (!hz || !vents.length || !moveDir) return false;
    const cx = p.x + p.w / 2;
    const bottom = p.y + p.h;
    if (bottom <= STAGE.y - hz.height || p.y >= STAGE.y) return false;
    for (const vent of vents) {
      if (vent.state === 'idle') continue;
      const gap = Math.abs(cx - vent.x) - (hz.w / 2 + p.w / 2);
      if (gap > 48) continue;
      if (Math.sign(vent.x - cx) === moveDir) return true;
    }
    return false;
  }

  function aiDecide(p, foe, intent, c) {
    const b = p.ai;
    const { dx, dy, dist, dir, stageCx, foeThreat, incoming, meCx, foeOffstage } = c;
    const grounded = p.grounded;
    const canSwing = p.cooldown <= 0.1 && b.swingCd <= 0;

    // 0. Foe is out over the void → guard the ledge, never follow them down.
    //    A grounded CPU holds a safe distance inside the deck and pokes with a
    //    projectile if it has one; an airborne one drifts back over solid ground.
    if (foeOffstage) {
      b.action = 'ledge-guard';
      if (grounded && p.groundSurface === STAGE) {
        const guardX = dir > 0 ? STAGE.x + STAGE.w - 74 : STAGE.x + 74;
        const toGuard = guardX - (p.x + p.w / 2);
        b.move = Math.abs(toGuard) > 14 ? Math.sign(toGuard) : 0;
        const sp = p.moves.special && p.moves.special.ground;
        if (canSwing && sp && sp.projectile && Math.random() < 0.35) {
          intent.special = true;
          b.swingCd = rand(0.3, 0.6);
        }
      } else if (!grounded) {
        const toCenter = stageCx - meCx;
        b.move = Math.abs(toCenter) > 20 ? Math.sign(toCenter) : 0;
      } else {
        b.move = 0;
      }
      return;
    }

    // 1. Foe perched above → chase up to the platform.
    if (grounded && dy < -70 && dist < 240 && Math.random() < 0.55) {
      b.action = 'chase-high';
      b.move = dist > 60 ? dir : 0;
      intent.jump = true;
      b.jumpHold = 0.32;
      return;
    }

    // 2. Foe below the platform we stand on → drop through.
    if (grounded && p.groundSurface && p.groundSurface.oneWay && dy > 60 && dist < 200 && Math.random() < 0.5) {
      b.action = 'drop';
      b.move = 0;
      b.dropT = 0.24;
      return;
    }

    // 3. High damage on our own bar → reset spacing now and then.
    if (p.damage > AI_TUNE.retreatDamage && dist < 170 && Math.random() < b.nerve * 0.5) {
      b.action = 'retreat';
      b.move = -dir;
      if (grounded && Math.random() < 0.3) { intent.jump = true; b.jumpHold = 0.26; }
      return;
    }

    // 4. Close range: swing, mixing strike / smash / special. Only swing when
    //    the foe is in the same plane — a standing poke can't reach a foe two
    //    body-heights above, and bodies that are inside each other have no
    //    readable side to swing at, so open a gap first.
    if (dist <= AI_TUNE.attackRange && Math.abs(dy) < 84) {
      if (dist < 24) {
        // Back out to a swingable gap — unless the ledge is right behind us,
        // in which case stand and trade instead of moonwalking into the void.
        const backRoom = dir > 0 ? (p.x - STAGE.x) : (STAGE.x + STAGE.w - (p.x + p.w));
        if (backRoom > 26) {
          b.action = 'space';
          b.move = -dir;
          b.t = Math.min(b.t, 0.1);
          return;
        }
      }
      b.action = 'attack';
      b.move = dist < 44 ? 0 : dir;
      if (canSwing && Math.random() < b.aggression + 0.1) {
        const roll = Math.random();
        if (!grounded) {
          if (roll < 0.62) intent.light = true;
          else if (roll < 0.86) intent.heavy = true;
          else intent.special = true;
        } else if (roll < 0.48) {
          intent.light = true;
        } else if (roll < 0.78) {
          intent.heavy = true;
        } else {
          intent.special = true;
        }
        b.swingCd = rand(0.14, 0.42);
      } else if (Math.random() < 0.14) {
        b.move = -dir; // step back to reset spacing
      }
      return;
    }

    // 5. Mid range: zone with projectiles / lunges, otherwise close in.
    if (dist <= AI_TUNE.approachRange) {
      if (canSwing && dist > 120 && Math.random() < 0.42) {
        b.action = 'zone';
        intent.special = true;
        b.swingCd = rand(0.2, 0.5);
        b.move = dist > 170 ? dir : 0;
      } else {
        b.action = 'approach';
        b.move = dir;
        if (grounded && Math.random() < 0.16) { intent.jump = true; b.jumpHold = 0.28; }
      }
      return;
    }

    // 6. Long range: run in, occasionally hop to close the gap.
    b.action = 'approach';
    b.move = dir;
    if (grounded && Math.random() < 0.12) { intent.jump = true; b.jumpHold = 0.32; }
  }


  function land(p, surface, wasGrounded) {
    p.y = surface.y - p.h;
    p.vy = 0;
    p.grounded = true;
    p.groundSurface = surface;
    p.airJumps = p.maxAirJumps || 1;
    p.airSpecialUsed = false;
    p.airDodgeUsed = false;
    p.coyote = PHYS.coyote;
    if (!wasGrounded) {
      sound.play('land');
      for (let i = 0; i < 6; i++) {
        spawnParticle({
          x: p.x + p.w / 2 + rand(-14, 14),
          y: p.y + p.h - 2,
          vx: rand(-90, 90),
          vy: rand(-70, -15),
          life: rand(0.18, 0.34),
          size: rand(1.5, 3.5),
          color: 'rgba(200, 218, 255, 0.58)',
          gravity: 240,
          drag: 0.92
        });
      }
    }
  }

  function startDodge(p, dir) {
    const air = !p.grounded;
    if (air && p.airDodgeUsed) return;
    p.dodgeTimer = air ? 0.3 : 0.32;
    p.dodgeCd = air ? 0.78 : 0.6;
    p.invuln = Math.max(p.invuln, air ? 0.19 : 0.23);
    p.vx = dir * (air ? 540 : 760);
    if (air) {
      p.vy = Math.min(p.vy, -40);
      p.airDodgeUsed = true;
    }
    sound.play('dodge');
    spawnRing(p.x + p.w / 2, p.y + p.h / 2, p.colors.primary, 7, 4, 0.24, 2.5);
    for (let i = 0; i < 6; i++) {
      spawnParticle({
        x: p.x + p.w / 2 + rand(-8, 8),
        y: p.y + p.h / 2 + rand(-16, 16),
        vx: -dir * rand(70, 190),
        vy: rand(-60, 60),
        life: rand(0.14, 0.28),
        size: rand(1, 2.4),
        color: p.colors.primary,
        gravity: 0,
        drag: 0.88
      });
    }
  }

  function dropThrough(p) {
    p.dropTimer = 0.24;
    p.y += 5;
    p.grounded = false;
    p.groundSurface = null;
    p.jumpBuffer = 0;
    p.dropHold = 0;
    for (let i = 0; i < 4; i++) {
      spawnParticle({
        x: p.x + p.w / 2 + rand(-10, 10), y: p.y + p.h,
        vx: rand(-35, 35), vy: rand(-30, 10),
        life: rand(0.18, 0.3), size: rand(1, 2.4),
        color: 'rgba(190, 210, 255, 0.4)', gravity: 100, drag: 0.9
      });
    }
  }

  function updateFighter(p, dt) {
    p.animTime += dt;
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.dropTimer = Math.max(0, p.dropTimer - dt);
    p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
    p.dodgeCd = Math.max(0, p.dodgeCd - dt);

    if (p.dead) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0 && p.stocks > 0) respawnFighter(p);
      return;
    }

    const active = game.phase === 'playing';
    const intent = p.ai ? aiThink(p, dt) : getIntent(p);
    const wasGrounded = p.grounded;
    const groundSurface = p.groundSurface;
    const canInput = active && p.hitstun <= 0;

    if (canInput && !p.attack) {
      if (intent.left && !intent.right) p.facing = -1;
      else if (intent.right && !intent.left) p.facing = 1;

      if (intent.jump) p.jumpBuffer = PHYS.jumpBuffer;
    } else if (intent.jump && canInput) {
      p.jumpBuffer = PHYS.jumpBuffer;
    }

    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (wasGrounded) p.coyote = PHYS.coyote;
    p.coyote = Math.max(0, p.coyote - dt);

    if (canInput && !p.attack && p.jumpBuffer > 0) {
      if (wasGrounded && intent.down && groundSurface && groundSurface.oneWay) {
        dropThrough(p);
      } else if (wasGrounded || p.coyote > 0) {
        p.vy = -p.jumpPower;
        p.grounded = false;
        p.groundSurface = null;
        p.coyote = 0;
        p.jumpBuffer = 0;
        p.airSpecialUsed = false;
        sound.play('jump');
        for (let i = 0; i < 7; i++) {
          spawnParticle({
            x: p.x + p.w / 2 + rand(-12, 12), y: p.y + p.h,
            vx: rand(-120, 120), vy: rand(-20, 80),
            life: rand(0.16, 0.35), size: rand(1.5, 3),
            color: p.colors.glow, gravity: 200, drag: 0.9
          });
        }
      } else if (p.airJumps > 0) {
        p.airJumps -= 1;
        p.vy = -p.airJumpPower;
        p.jumpBuffer = 0;
        p.airSpecialUsed = false;
        sound.play('airjump');
        spawnRing(p.x + p.w / 2, p.y + p.h, p.colors.primary, 6, 2.5, 0.26, 2);
      }
    }

    // Holding the drop key while standing on a one-way platform drops through
    if (canInput && !p.attack && p.dodgeTimer <= 0 && intent.down && p.grounded && p.groundSurface && p.groundSurface.oneWay) {
      p.dropHold += dt;
      if (p.dropHold >= 0.13) dropThrough(p);
    } else {
      p.dropHold = 0;
    }

    // Double-tap dodge takes precedence over attack input on the same frame
    if (active && p.hitstun <= 0 && !p.attack && p.dodgeTimer <= 0 && p.dodgeCd <= 0) {
      const dodgeL = pressed.has('dodge' + p.id + 'L');
      const dodgeR = pressed.has('dodge' + p.id + 'R');
      if (dodgeL || dodgeR) startDodge(p, dodgeR ? 1 : -1);
    }

    if (active && p.hitstun <= 0 && p.dodgeTimer <= 0) {
      if (intent.light) startAttack(p, 'light');
      else if (intent.heavy) startAttack(p, 'heavy');
      else if (intent.special) startAttack(p, 'special');
    }

    const move = canInput ? (intent.right ? 1 : 0) - (intent.left ? 1 : 0) : 0;
    const riftSpec = p.attack && p.attack.spec.rift ? p.attack.spec : null;
    const riftSweep = !!riftSpec && p.attack.t < riftSpec.startup + riftSpec.active;
    // The strike rides the dash; once the hitbox is spent he plants instead of
    // sliding on. Without this a rift dash carried the full stage length.
    const riftBraking = !!riftSpec && !riftSweep;
    if (wasGrounded) {
      if (p.hitstun > 0) {
        p.vx = approach(p.vx, 0, PHYS.friction * 0.35 * dt);
      } else if (riftSweep) {
        // Rift dash carries its own momentum through the sweep.
      } else if (riftBraking) {
        p.vx = approach(p.vx, 0, 8000 * dt);
      } else if (p.dodgeTimer > 0) {
        p.vx = approach(p.vx, 0, PHYS.friction * 0.55 * dt);
      } else if (p.attack) {
        p.vx = approach(p.vx, 0, PHYS.friction * 0.85 * dt);
      } else {
        const target = move * p.runSpeed;
        p.vx = approach(p.vx, target, (move ? PHYS.groundAccel : PHYS.friction) * dt);
      }
    } else if (riftSweep) {
      // Keep dash momentum in the air too.
    } else if (riftBraking) {
      p.vx = approach(p.vx, 0, 6500 * dt);
    } else if (canInput && (!p.attack || p.hitstun <= 0)) {
      const target = move * p.airSpeed;
      p.vx = approach(p.vx, target, PHYS.airAccel * dt);
    }

    if (p.grounded && Math.abs(p.vx) > 260 && move !== 0) {
      p.runDust -= dt;
      if (p.runDust <= 0) {
        p.runDust = 0.09;
        spawnParticle({
          x: p.x + p.w / 2 - p.facing * 9,
          y: p.y + p.h - 1,
          vx: -p.facing * rand(20, 80) + p.vx * 0.08,
          vy: rand(-55, -15),
          life: rand(0.18, 0.32), size: rand(1, 2.5),
          color: 'rgba(178, 198, 245, 0.34)', gravity: 180, drag: 0.94
        });
      }
    }

    if (!wasGrounded && canInput && intent.down && p.vy > 60) {
      p.vy = Math.min(p.vy + 2600 * dt, PHYS.fastFall);
    }

    p.vy += PHYS.gravity * dt;
    if (p.vy < -240 && !aiIsDown(p, p.keys.jump)) p.vy += PHYS.gravity * 0.72 * dt;
    p.vy = clamp(p.vy, -1900, PHYS.maxFall);
    if (p.vx > 1900) p.vx = 1900;
    if (p.vx < -1900) p.vx = -1900;

    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.grounded = false;

    collideStage(p, prevX, prevY, wasGrounded);
    if (!p.grounded) {
      for (const platform of PLATFORMS) {
        if (p.dropTimer > 0) break;
        const prevBottom = prevY + p.h;
        const bottom = p.y + p.h;
        const overlapsX = p.x + p.w > platform.x && p.x < platform.x + platform.w;
        // Tolerance for downward-moving surfaces the rider was just standing on
        const settle = (wasGrounded && p.groundSurface === platform) ? Math.max(0, platform._dy || 0) : 0;
        if (overlapsX && p.vy >= 0 && prevBottom <= platform.y + 2 && bottom >= platform.y - settle) {
          land(p, platform, wasGrounded);
          break;
        }
      }
    }

    p.hitstun = Math.max(0, p.hitstun - dt);
    updateAttack(p, dt);

    if (Math.abs(p.vx) > 330 && (!p.grounded || (p.attack && p.attack.spec.rift) || p.dodgeTimer > 0) || p.hitstun > 0) {
      p.trailTick -= dt;
      if (p.trailTick <= 0) {
        p.trailTick = 0.032;
        afterimages.push({
          x: p.x + p.w / 2,
          y: p.y + p.h,
          w: p.w,
          h: p.h,
          facing: p.facing,
          color: p.colors.primary,
          life: 0.2,
          maxLife: 0.2
        });
        if (afterimages.length > 70) afterimages.shift();
      }
    }
  }

  function collideStage(p, prevX, prevY, wasGrounded) {
    const stage = STAGE;
    if (p.y + p.h > stage.y + 2 && p.y < stage.y + stage.h - 2) {
      if (p.vx > 0 && prevX + p.w <= stage.x + 1 && p.x + p.w > stage.x) {
        p.x = stage.x - p.w;
        p.vx = 0;
      } else if (p.vx < 0 && prevX >= stage.x + stage.w - 1 && p.x < stage.x + stage.w) {
        p.x = stage.x + stage.w;
        p.vx = 0;
      }
    }

    const overlapsX = p.x + p.w > stage.x && p.x < stage.x + stage.w;
    const prevBottom = prevY + p.h;
    const bottom = p.y + p.h;
    if (overlapsX && p.vy >= 0 && prevBottom <= stage.y + 2 && bottom >= stage.y - Math.max(0, stage._dy || 0)) {
      land(p, stage, wasGrounded);
      return;
    }
    if (overlapsX && p.vy < 0 && prevY >= stage.y + stage.h - 2 && p.y < stage.y + stage.h) {
      p.y = stage.y + stage.h;
      p.vy = 0;
    }
  }

  function startAttack(p, kind) {
    if (p.attack || p.cooldown > 0 || p.hitstun > 0 || p.dead) return;
    const air = !p.grounded;
    if (kind === 'special' && air && p.airSpecialUsed) return;
    const spec = p.moves[kind][air ? 'air' : 'ground'];
    p.attack = { kind, air, spec, t: 0, hit: new Set(), spawned: false };
    p.cooldown = spec.cooldown;
    if (kind === 'special' && air) p.airSpecialUsed = true;
    sound.play(kind === 'light' ? 'swingLight' : kind === 'heavy' ? 'swingHeavy' : 'special');
  }

  function updateAttack(p, dt) {
    const a = p.attack;
    if (!a) return;
    a.t += dt;
    const spec = a.spec;

    if (!a.spawned && a.t >= spec.startup) {
      a.spawned = true;
      if (spec.projectile) {
        spawnProjectile(p);
      } else if (spec.lunge) {
        p.vx = p.facing * 880;
        p.vy = Math.min(p.vy, -90);
        spawnRing(p.x + p.w / 2, p.y + p.h / 2, p.colors.primary, 10, 5, 0.3, 3);
        for (let i = 0; i < 9; i++) {
          spawnParticle({
            x: p.x + p.w / 2, y: p.y + p.h / 2,
            vx: -p.facing * rand(60, 260), vy: rand(-140, 140),
            life: rand(0.16, 0.34), size: rand(1.2, 3),
            color: p.colors.primary, gravity: 60, drag: 0.9
          });
        }
      } else if (spec.riftStep) {
        // Rift Step: teleport up-and-back through the void (recovery tool).
        const ox = p.x + p.w / 2;
        const oy = p.y + p.h / 2;
        p.x = clamp(p.x - p.facing * 135, BLAST.left + 50, BLAST.right - 50 - p.w);
        p.y = Math.max(BLAST.top + 60, p.y - 168);
        p.vx = -p.facing * 70;
        p.vy = -150;
        p.invuln = Math.max(p.invuln, 0.12);
        spawnRing(ox, oy, p.colors.primary, 7, 4, 0.32, 3);
        spawnRing(p.x + p.w / 2, p.y + p.h / 2, p.colors.primary, 4, 5, 0.3, 2.5);
        for (let i = 0; i < 14; i++) {
          spawnParticle({
            x: ox + rand(-10, 10), y: oy + rand(-10, 10),
            vx: rand(-160, 160), vy: rand(-140, 140),
            life: rand(0.2, 0.42), size: rand(1, 2.8),
            color: p.colors.primary, gravity: 0, drag: 0.9, flicker: true
          });
        }
        sound.play('rift');
      } else if (spec.rift) {
        // Rift Dash: phase forward at high speed, invulnerable during the sweep.
        p.vx = p.facing * 1250;
        p.vy = Math.min(p.vy, 0);
        p.invuln = Math.max(p.invuln, 0.16);
        spawnRing(p.x + p.w / 2, p.y + p.h / 2, p.colors.primary, 8, 6, 0.34, 3.5);
        sound.play('rift');
      } else if (a.kind === 'special' && a.air) {
        p.vy = Math.min(p.vy, -735);
        p.vx = p.vx * 0.2 + p.facing * 155;
        spawnRing(p.x + p.w / 2, p.y + p.h / 2, p.colors.primary, 9, 5.5, 0.42, 4);
        for (let i = 0; i < 12; i++) {
          spawnParticle({
            x: p.x + p.w / 2, y: p.y + p.h / 2,
            vx: rand(-220, 220), vy: rand(-170, 160),
            life: rand(0.22, 0.48), size: rand(1.5, 3.5),
            color: p.colors.primary, gravity: 120, drag: 0.9
          });
        }
      } else if (spec.both) {
        // Crescent activation: ring + sparks flying out on BOTH sides.
        const cx = p.x + p.w / 2;
        const cy = p.y + p.h / 2;
        spawnRing(cx, cy, p.colors.primary, 10, 7.5, 0.32, 3);
        for (const side of [-1, 1]) {
          for (let i = 0; i < 5; i++) {
            spawnParticle({
              x: cx + side * (p.w / 2 + 8),
              y: cy + rand(-24, 24),
              vx: side * rand(90, 260),
              vy: rand(-120, 120),
              life: rand(0.14, 0.3),
              size: rand(1, 2.6),
              color: p.colors.primary,
              gravity: 20,
              drag: 0.86
            });
          }
        }
      } else {
        const hb = getAttackHitbox(p, true);
        if (hb) {
          for (let i = 0; i < 5; i++) {
            spawnParticle({
              x: hb.x + hb.w * (0.25 + Math.random() * 0.75),
              y: hb.y + Math.random() * hb.h,
              vx: p.facing * rand(60, 240),
              vy: rand(-100, 100),
              life: rand(0.12, 0.26),
              size: rand(1, 2.6),
              color: p.colors.primary,
              gravity: 20,
              drag: 0.86
            });
          }
        }
      }
    }

    if (a.t >= spec.total) p.attack = null;
  }

  function getAttackHitbox(p, includeInactive = false) {
    const a = p.attack;
    if (!a) return null;
    const spec = a.spec;
    if (!includeInactive && (a.t < spec.startup || a.t > spec.startup + spec.active)) return null;
    if (spec.projectile) return null;
    if (a.kind === 'special' && a.air) {
      return { x: p.x - 38, y: p.y - 8, w: p.w + 76, h: p.h + 16 };
    }
    const front = p.facing > 0;
    if (spec.rift) {
      // Sweeping phase-dash: hitbox rides the fighter's whole body.
      return { x: p.x - 12, y: p.y + 6, w: p.w + 24, h: p.h - 8 };
    }
    if (spec.lunge) {
      return { x: front ? p.x + p.w - 10 : p.x - 58, y: p.y + 8, w: 66, h: p.h - 16 };
    }
    if (spec.both) {
      // Crescent slash arcs around the fighter on both sides.
      return { x: p.x - 64, y: p.y + 3, w: p.w + 128, h: 60 };
    }
    if (a.kind === 'light' && !a.air) {
      return { x: front ? p.x + p.w - 5 : p.x - 51, y: p.y + 16, w: 56, h: 36 };
    }
    if (a.kind === 'light' && a.air) {
      return { x: front ? p.x + p.w - 14 : p.x - 42, y: p.y + 10, w: 56, h: 46 };
    }
    if (a.kind === 'heavy' && !a.air) {
      return { x: front ? p.x + p.w - 4 : p.x - 72, y: p.y + 3, w: 76, h: 60 };
    }
    return {
      x: p.x + p.w / 2 + (front ? 8 : -58),
      y: p.y + p.h - 18,
      w: 58,
      h: 50
    };
  }

  function spawnProjectile(p) {
    const spec = p.attack.spec;
    const cfg = spec.projectile;
    const dir = p.facing;
    projectiles.push({
      x: dir > 0 ? p.x + p.w + 6 : p.x - cfg.w - 6,
      y: p.y + p.h / 2 - cfg.h / 2,
      w: cfg.w,
      h: cfg.h,
      vx: dir * cfg.speed,
      vy: 0,
      life: cfg.life,
      ownerId: p.id,
      color: p.colors.primary,
      deep: p.colors.deep,
      spec,
      hitPulse: 0,
      small: cfg.w < 22
    });
    sound.play(cfg.w < 22 ? 'bolt' : 'special');
  }

  function updateProjectiles(dt) {
    for (const proj of projectiles) {
      proj.x += proj.vx * dt;
      proj.life -= dt;
      proj.hitPulse += dt;
      if (Math.random() < 0.55) {
        spawnParticle({
          x: proj.x + proj.w / 2 + rand(-5, 5),
          y: proj.y + proj.h / 2 + rand(-5, 5),
          vx: -proj.vx * 0.12 + rand(-20, 20),
          vy: rand(-35, 35),
          life: rand(0.12, 0.26),
          size: rand(1, 3),
          color: proj.color,
          gravity: 0,
          drag: 0.9
        });
      }
      if (proj.x < BLAST.left - 100 || proj.x > BLAST.right + 100 || proj.life <= 0) proj.dead = true;
    }
    projectiles = projectiles.filter((proj) => !proj.dead);
  }

  function resolveCombat() {
    const hits = [];
    for (const p of players) {
      if (p.dead || !p.attack) continue;
      const hb = getAttackHitbox(p);
      if (!hb) continue;
      const opponent = players[p.id === 1 ? 1 : 0];
      if (opponent.dead || opponent.invuln > 0) continue;
      if (!p.attack.hit.has(opponent.id) && rectsOverlap(hb, opponent)) {
        p.attack.hit.add(opponent.id);
        hits.push({
          attacker: p,
          defender: opponent,
          spec: p.attack.spec,
          dir: p.attack.spec.both
            ? (sign(opponent.x + opponent.w / 2 - (p.x + p.w / 2)) || p.facing)
            : p.facing,
          source: 'melee',
          x: opponent.x + opponent.w / 2,
          y: opponent.y + opponent.h / 2
        });
      }
    }

    // Light melee attacks reflect enemy projectiles.
    // Reflect window: windup + strike + a small buffer, but NOT the long
    // recovery tail — so timing takes real commitment without being frame-tight.
    for (const p of players) {
      if (p.dead || !p.attack || p.attack.kind !== 'light') continue;
      const a = p.attack;
      if (a.t > a.spec.startup + a.spec.active + 0.05) continue;
      const hb = getAttackHitbox(p, true);
      if (!hb) continue;
      for (const proj of projectiles) {
        if (proj.dead || proj.ownerId === p.id) continue;
        if (p.attack.reflected && p.attack.reflected.has(proj)) continue;
        if (!rectsOverlap(hb, proj)) continue;
        if (!p.attack.reflected) p.attack.reflected = new Set();
        p.attack.reflected.add(proj);
        p.stats.reflects += 1;
        proj.vx = -proj.vx * 1.15;
        proj.ownerId = p.id;
        proj.color = p.colors.primary;
        proj.deep = p.colors.deep;
        proj.hitPulse = 0;
        proj.life = Math.max(proj.life, 1.1);
        proj.spec = { ...proj.spec, damage: proj.spec.damage + 1 };
        spawnRing(proj.x + proj.w / 2, proj.y + proj.h / 2, p.colors.primary, 6, 4.5, 0.26, 2.5);
        for (let i = 0; i < 8; i++) {
          spawnParticle({
            x: proj.x + proj.w / 2, y: proj.y + proj.h / 2,
            vx: p.facing * rand(60, 220) + rand(-40, 40), vy: rand(-130, 130),
            life: rand(0.14, 0.3), size: rand(1, 2.4),
            color: Math.random() < 0.4 ? '#ffffff' : p.colors.primary,
            gravity: 40, drag: 0.9
          });
        }
        popups.push({
          x: proj.x + proj.w / 2,
          y: proj.y - 4,
          vy: -80,
          life: 0.5,
          maxLife: 0.5,
          text: 'REFLECT!',
          color: COLORS.gold,
          size: 15
        });
        sound.play('reflect');
      }
    }

    for (const proj of projectiles) {
      if (proj.dead) continue;
      const owner = players[proj.ownerId - 1];
      if (!owner || owner.dead) continue;
      const opponent = players[proj.ownerId === 1 ? 1 : 0];
      if (opponent.dead || opponent.invuln > 0) continue;
      if (rectsOverlap(proj, opponent)) {
        proj.dead = true;
        hits.push({
          attacker: owner,
          defender: opponent,
          spec: proj.spec,
          dir: sign(proj.vx),
          source: 'projectile',
          x: proj.x + proj.w / 2,
          y: proj.y + proj.h / 2
        });
      }
    }
    projectiles = projectiles.filter((proj) => !proj.dead);

    for (const hit of hits) applyHit(hit);
  }

  function applyHit(hit) {
    const { attacker, defender, spec, dir, source } = hit;
    if (defender.dead || defender.invuln > 0) return;

    const damage = Math.max(1, Math.round(spec.damage * attacker.power));
    defender.damage = Math.min(999, defender.damage + damage);
    const power = (spec.base + defender.damage * spec.scale) / defender.weight;
    const radians = spec.angle * Math.PI / 180;
    defender.vx = Math.cos(radians) * power * dir;
    defender.vy = -Math.sin(radians) * power;
    defender.hitstun = clamp(0.12 + power * 0.00058, 0.12, 0.95);
    defender.hitFlash = 0.15;
    defender.attack = null;
    defender.grounded = false;
    defender.groundSurface = null;
    defender.jumpBuffer = 0;
    defender.coyote = 0;
    defender.lastHitBy = attacker;

    attacker.stats.hits += 1;
    attacker.stats.dealt += damage;

    const hx = hit.x || defender.x + defender.w / 2;
    const hy = hit.y || defender.y + defender.h / 2;
    spawnHitEffects(hx, hy, attacker.colors.primary, damage, dir, source);
    popups.push({
      x: defender.x + defender.w / 2 + rand(-8, 8),
      y: defender.y - 8,
      vy: -68,
      life: 0.64,
      maxLife: 0.64,
      text: `+${damage}`,
      color: attacker.colors.primary,
      size: damage >= 12 ? 25 : 19
    });

    game.hitstop = Math.max(game.hitstop, 0.035 + damage * 0.0042);
    game.shake = Math.max(game.shake, 3 + damage * 0.55);
    game.flash = Math.max(game.flash, Math.min(0.18, 0.025 + damage * 0.005));
    sound.play('hit', { dmg: damage });
  }

  function spawnHitEffects(x, y, color, damage, dir, source) {
    spawnRing(x, y, color, 7, 6 + damage * 0.15, 0.28, 3);
    const count = Math.min(24, 8 + Math.round(damage));
    for (let i = 0; i < count; i++) {
      const angle = rand(0, TAU);
      const speed = rand(80, 190 + damage * 10);
      spawnParticle({
        x: x + rand(-6, 6),
        y: y + rand(-6, 6),
        vx: Math.cos(angle) * speed + dir * 55,
        vy: Math.sin(angle) * speed,
        life: rand(0.18, 0.48),
        size: rand(1.2, 3.6),
        color: Math.random() < 0.32 ? '#ffffff' : color,
        gravity: 340,
        drag: 0.9,
        streak: source === 'projectile' ? 0.025 : 0.018
      });
    }
  }

  function spawnParticle(options) {
    particles.push({
      x: options.x,
      y: options.y,
      vx: options.vx || 0,
      vy: options.vy || 0,
      life: options.life || 0.3,
      maxLife: options.life || 0.3,
      size: options.size || 2,
      color: options.color || '#fff',
      gravity: options.gravity || 0,
      drag: options.drag ?? 1,
      streak: options.streak || 0,
      shape: options.shape || 'circle'
    });
    if (particles.length > 360) particles.shift();
  }

  function spawnRing(x, y, color, radius, growth, life, width) {
    rings.push({ x, y, r: radius, growth, life, maxLife: life, color, width });
  }

  function updateEffects(dt) {
    for (const p of players) {
      if (p.dead) continue;
      if (p.damage >= 100 && Math.random() < dt * 12) {
        spawnParticle({
          x: p.x + rand(0, p.w),
          y: p.y + rand(8, p.h - 6),
          vx: rand(-25, 25),
          vy: rand(-80, -25),
          life: rand(0.25, 0.55),
          size: rand(1, 2.8),
          color: p.colors.primary,
          gravity: -40,
          drag: 0.94
        });
      }
    }

    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += particle.gravity * dt;
      particle.vx *= Math.pow(particle.drag, dt * 60);
      particle.vy *= Math.pow(particle.drag, dt * 60);
      particle.life -= dt;
    }
    particles = particles.filter((particle) => particle.life > 0);

    for (const ring of rings) {
      ring.r += ring.growth * dt;
      ring.life -= dt;
    }
    rings = rings.filter((ring) => ring.life > 0);

    for (const popup of popups) {
      popup.y += popup.vy * dt;
      popup.vy *= Math.pow(0.94, dt * 60);
      popup.life -= dt;
    }
    popups = popups.filter((popup) => popup.life > 0);

    for (const ghost of afterimages) ghost.life -= dt;
    afterimages = afterimages.filter((ghost) => ghost.life > 0);
  }

  function respawnFighter(p) {
    placeAtSpawn(p, true);
    p.damage = 0;
    p.invuln = 2.25;
    p.dead = false;
    p.respawnTimer = 0;
    p.dodgeTimer = 0;
    p.dodgeCd = 0;
    p.airDodgeUsed = false;
    sound.play('respawn');
    const sx = spawnPosX(p);
    spawnRing(sx, 120, p.colors.primary, 12, 6, 0.55, 4);
    for (let i = 0; i < 22; i++) {
      spawnParticle({
        x: sx + rand(-22, 22),
        y: 120 + rand(-22, 22),
        vx: rand(-150, 150),
        vy: rand(-190, 50),
        life: rand(0.3, 0.6),
        size: rand(1.2, 3.6),
        color: Math.random() < 0.3 ? '#fff' : p.colors.primary,
        gravity: 80,
        drag: 0.92
      });
    }
  }

  function checkKO() {
    const eliminated = [];
    for (const p of players) {
      if (p.dead) continue;
      const out = p.x < BLAST.left || p.x + p.w > BLAST.right || p.y > BLAST.bottom || p.y + p.h < BLAST.top;
      if (!out) continue;

      p.stocks = Math.max(0, p.stocks - 1);
      p.dead = true;
      p.respawnTimer = 1.25;
      p.attack = null;
      p.hitstun = 0;
      p.vx = 0;
      p.vy = 0;
      p.invuln = 0;
      p.damage = 0;
      const opponent = players[p.id === 1 ? 1 : 0];
      if (opponent) opponent.stats.kos += 1;
      if (p.stocks <= 0) eliminated.push(p);

      const ex = clamp(p.x + p.w / 2, 40, W - 40);
      const ey = clamp(p.y + p.h / 2, 70, H - 70);
      spawnRing(ex, ey, p.colors.primary, 10, 18, 0.6, 6);
      spawnRing(ex, ey, '#ffffff', 4, 9, 0.38, 3);
      for (let i = 0; i < 38; i++) {
        const angle = rand(0, TAU);
        const speed = rand(100, 520);
        spawnParticle({
          x: ex,
          y: ey,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: rand(0.3, 0.95),
          size: rand(1.5, 5.5),
          color: Math.random() < 0.42 ? '#ffffff' : p.colors.primary,
          gravity: 260,
          drag: 0.95,
          streak: 0.035
        });
      }
      game.shake = Math.max(game.shake, 17);
      game.slowmo = Math.max(game.slowmo, 0.48);
      game.flash = Math.max(game.flash, 0.16);
      sound.play('ko');
      if (p.stocks > 0) {
        announce = {
          text: 'KO!',
          color: p.colors.primary,
          life: 0.9,
          maxLife: 0.9,
          size: 104,
          sub: `${p.name} LOST A STOCK`
        };
      }
    }

    if (eliminated.length === 2) {
      endMatch(null, 'DOUBLE KNOCKOUT');
    } else if (eliminated.length === 1) {
      endMatch(players[eliminated[0].id === 1 ? 1 : 0], game.suddenDeath ? 'SUDDEN DEATH' : 'STOCK OUT');
    }
  }

  // Per-map simulation: moving platforms, ambient embers, and magma vents.
  function updateMapSim(dt) {
    const prevStageY = STAGE.y;
    const stageMotion = currentMap.stageMotion;
    if (stageMotion) STAGE.y = STAGE.baseY + Math.sin(game.time * stageMotion.speed) * stageMotion.range;
    STAGE._dy = STAGE.y - prevStageY;
    if (STAGE._dy) {
      for (const p of players) {
        if (!p.dead && p.grounded && p.groundSurface === STAGE) p.y += STAGE._dy;
      }
    }

    for (const plat of PLATFORMS) {
      const prevX = plat.x, prevY = plat.y;
      if (!plat.motion) continue;
      const m = plat.motion;
      if (m.axis === 'y') plat.y = plat.baseY + Math.sin(game.time * m.speed + (m.phase || 0)) * m.range;
      else plat.x = plat.baseX + Math.sin(game.time * m.speed + (m.phase || 0)) * m.range;
      plat._dx = plat.x - prevX;
      plat._dy = plat.y - prevY;
      // Riders move with the surface (prevents jitter and sliding off).
      if (plat._dx || plat._dy) {
        for (const p of players) {
          if (!p.dead && p.grounded && p.groundSurface === plat) {
            p.x += plat._dx;
            p.y += plat._dy;
          }
        }
      }
    }

    const th = MAP_THEMES[currentMap.theme] || MAP_THEMES.arc;
    if (th.ember && (game.phase === 'playing' || game.phase === 'countdown') && Math.random() < dt * 24) {
      spawnParticle({
        x: rand(STAGE.x - 60, STAGE.x + STAGE.w + 60),
        y: rand(STAGE.y + 30, H - 4),
        vx: rand(-14, 14),
        vy: rand(-95, -40),
        life: rand(0.7, 1.5),
        size: rand(0.8, 2.1),
        color: th.ember,
        gravity: -26,
        drag: 0.985,
        flicker: true
      });
    }

    for (const p of players) p.hazardCd = Math.max(0, (p.hazardCd || 0) - dt);

    if (game.phase !== 'playing') return; // vents wait for FIGHT
    if (!currentMap.hazard) return;
    const hz = currentMap.hazard;
    const cycle = hz.idle + hz.warn + hz.erupt;

    for (const vent of vents) {
      const prevState = vent.state;
      vent.t += dt;
      if (vent.t >= cycle) vent.t -= cycle;
      vent.state = vent.t < hz.idle ? 'idle' : vent.t < hz.idle + hz.warn ? 'warn' : 'erupt';

      if (vent.state === 'warn' && prevState === 'idle') {
        sound.tone(150, 0.4, 'sawtooth', 0.05, 70);
        popups.push({
          x: vent.x,
          y: STAGE.y - 26,
          vy: -26,
          life: 0.9,
          maxLife: 0.9,
          text: '!',
          color: COLORS.orange,
          size: 22
        });
      }
      if (vent.state === 'erupt' && prevState === 'warn') {
        sound.tone(75, 0.55, 'sawtooth', 0.1);
        game.shake = Math.max(game.shake, 6);
        for (let i = 0; i < 16; i++) {
          spawnParticle({
            x: vent.x + rand(-hz.w / 2, hz.w / 2),
            y: STAGE.y - rand(0, 30),
            vx: rand(-150, 150),
            vy: rand(-460, -180),
            life: rand(0.25, 0.6),
            size: rand(1.5, 3.6),
            color: Math.random() < 0.35 ? '#ffd35c' : '#ff7a3d',
            gravity: 420,
            drag: 0.94,
            flicker: true
          });
        }
      }

      if (vent.state !== 'idle') {
        vent.glow = Math.min(1, vent.glow + dt * (vent.state === 'erupt' ? 7 : 4));
        if (vent.state === 'erupt' && Math.random() < dt * 60) {
          spawnParticle({
            x: vent.x + rand(-hz.w / 2, hz.w / 2),
            y: STAGE.y - rand(0, hz.height),
            vx: rand(-30, 30),
            vy: rand(-330, -140),
            life: rand(0.2, 0.5),
            size: rand(1, 2.8),
            color: Math.random() < 0.3 ? '#ffe08a' : '#ff8a4c',
            gravity: 260,
            drag: 0.93,
            flicker: true
          });
        }
      } else {
        vent.glow = Math.max(0, vent.glow - dt * 2.2);
      }

      if (vent.state !== 'erupt') continue;
      const column = {
        x: vent.x - hz.w / 2,
        y: STAGE.y - hz.height,
        w: hz.w,
        h: hz.height
      };
      for (const p of players) {
        if (p.dead || p.invuln > 0 || p.hazardCd > 0) continue;
        if (!rectsOverlap(column, p)) continue;
        p.hazardCd = 0.55;
        applyHazardHit(p, hz, sign(p.x + p.w / 2 - vent.x) || (p.id === 1 ? -1 : 1));
      }
    }
  }

  // Magma vent damage: mostly-vertical launch. No attacker, so no stats credit.
  function applyHazardHit(p, hz, dir) {
    if (p.dead || p.invuln > 0) return;
    const damage = hz.damage;
    p.damage = Math.min(999, p.damage + damage);
    const power = (hz.base + p.damage * hz.scale) / p.weight;
    const radians = hz.angle * Math.PI / 180;
    p.vx = Math.cos(radians) * power * dir;
    p.vy = -Math.sin(radians) * power;
    p.hitstun = clamp(0.12 + power * 0.00058, 0.12, 0.95);
    p.hitFlash = 0.15;
    p.attack = null;
    p.grounded = false;
    p.groundSurface = null;
    p.jumpBuffer = 0;
    p.coyote = 0;

    spawnHitEffects(p.x + p.w / 2, p.y + p.h / 2, '#ff8a4c', damage, dir, 'melee');
    popups.push({
      x: p.x + p.w / 2 + rand(-8, 8),
      y: p.y - 8,
      vy: -68,
      life: 0.64,
      maxLife: 0.64,
      text: `+${damage}`,
      color: COLORS.orange,
      size: 19
    });
    game.hitstop = Math.max(game.hitstop, 0.035 + damage * 0.0042);
    game.shake = Math.max(game.shake, 3 + damage * 0.55);
    game.flash = Math.max(game.flash, Math.min(0.18, 0.025 + damage * 0.005));
    sound.play('hit', { dmg: damage });
  }

  function update(dt) {
    game.time += dt;
    game.shake = Math.max(0, game.shake - dt * 52);
    game.flash = Math.max(0, game.flash - dt * 1.8);
    if (announce) {
      announce.life -= dt;
      if (announce.life <= 0) announce = null;
    }

    if (game.phase === 'countdown') {
      const before = Math.ceil(game.countdown);
      game.countdown -= dt;
      const after = Math.ceil(game.countdown);
      if (after !== before && after > 0) {
        game.lastCount = after;
        sound.play('count');
      }
      updateEffects(dt * 0.7);
      updateMapSim(dt);
      if (game.countdown <= 0) {
        game.countdown = 0;
        game.phase = 'playing';
        announce = { text: 'FIGHT!', color: COLORS.white, life: 0.75, maxLife: 0.75, size: 112, sub: '' };
        sound.play('fight');
      }
    } else if (game.phase === 'playing') {
      if (game.hitstop > 0) {
        game.hitstop -= dt;
        updateEffects(dt * 0.3);
        // Keep `pressed` intact so inputs tapped during hitstop buffer
        // and fire the moment play resumes, instead of being eaten.
        return;
      }
      if (game.slowmo > 0) game.slowmo -= dt;
      const simDt = dt * (game.slowmo > 0 ? 0.28 : 1);
      for (const p of players) updateFighter(p, simDt);
      updateMapSim(simDt);
      updateProjectiles(simDt);
      updateEffects(simDt);
      resolveCombat();
      if (game.phase === 'playing') {
        checkKO();
        if (game.phase === 'playing') {
          if (!game.suddenDeath) {
            game.matchTime -= dt;
            if (game.matchTime <= 0) {
              game.matchTime = 0;
              endByTime();
            }
          }
        }
      }
    } else if (game.phase === 'gameover') {
      if (game.slowmo > 0) game.slowmo -= dt;
      updateEffects(dt * 0.4);
      game.resultDelay -= dt;
      if (game.resultDelay <= 0) showResult();
    } else if (game.phase === 'paused' || game.phase === 'menu' || game.phase === 'result') {
      updateEffects(dt * 0.3);
    }

    pressed.clear();
  }

  function buildBackground() {
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = W;
    bgCanvas.height = H;
    const b = bgCanvas.getContext('2d');

    const th = MAP_THEMES[currentMap.theme] || MAP_THEMES.arc;

    const sky = b.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(0.36, th.sky[1]);
    sky.addColorStop(0.7, th.sky[2]);
    sky.addColorStop(1, th.sky[3]);
    b.fillStyle = sky;
    b.fillRect(0, 0, W, H);

    const nebula = b.createRadialGradient(320, 250, 20, 320, 250, 540);
    nebula.addColorStop(0, th.nebula);
    nebula.addColorStop(0.45, 'rgba(93, 57, 190, 0.06)');
    nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
    b.fillStyle = nebula;
    b.fillRect(0, 0, W, H);

    const warm = b.createRadialGradient(1010, 360, 20, 1010, 360, 500);
    warm.addColorStop(0, 'rgba(255, 92, 64, 0.09)');
    warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
    b.fillStyle = warm;
    b.fillRect(0, 0, W, H);

    for (let i = 0; i < 150; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H * 0.82;
      const r = Math.random() < 0.91 ? rand(0.4, 1.25) : rand(1.4, 2.1);
      b.globalAlpha = rand(0.18, 0.82);
      b.fillStyle = th.ember
        ? (Math.random() < 0.5 ? '#ffb069' : '#7d8aa8')
        : (Math.random() < 0.12 ? '#ffc58b' : '#d8e7ff');
      b.beginPath();
      b.arc(x, y, r, 0, TAU);
      b.fill();
    }
    b.globalAlpha = 1;

    b.save();
    b.translate(1062, 145);
    b.rotate(-0.23);
    b.strokeStyle = 'rgba(164, 205, 255, 0.14)';
    b.lineWidth = 1.4;
    b.beginPath();
    b.ellipse(0, 0, 156, 31, 0, 0, TAU);
    b.stroke();
    b.strokeStyle = 'rgba(255, 178, 120, 0.1)';
    b.beginPath();
    b.ellipse(0, 0, 138, 20, 0, 0, TAU);
    b.stroke();
    const planet = b.createRadialGradient(-28, -35, 6, 10, 12, 84);
    planet.addColorStop(0, 'rgba(175, 219, 255, 0.42)');
    planet.addColorStop(0.38, 'rgba(99, 128, 211, 0.24)');
    planet.addColorStop(0.72, 'rgba(63, 57, 124, 0.2)');
    planet.addColorStop(1, 'rgba(13, 15, 38, 0.1)');
    b.fillStyle = planet;
    b.beginPath();
    b.arc(0, 0, 72, 0, TAU);
    b.fill();
    b.strokeStyle = 'rgba(152, 194, 255, 0.14)';
    b.lineWidth = 1;
    b.beginPath();
    b.arc(0, 0, 72, 0, TAU);
    b.stroke();
    b.restore();

    b.fillStyle = th.ridge;
    b.beginPath();
    b.moveTo(0, 590);
    b.lineTo(0, 506);
    b.lineTo(86, 450);
    b.lineTo(162, 510);
    b.lineTo(248, 432);
    b.lineTo(344, 528);
    b.lineTo(452, 460);
    b.lineTo(552, 542);
    b.lineTo(690, 470);
    b.lineTo(786, 530);
    b.lineTo(884, 448);
    b.lineTo(1018, 544);
    b.lineTo(1140, 476);
    b.lineTo(1280, 540);
    b.lineTo(1280, 590);
    b.closePath();
    b.fill();

    b.fillStyle = th.ridgeLow;
    b.beginPath();
    b.moveTo(0, 640);
    b.lineTo(0, 566);
    b.lineTo(122, 600);
    b.lineTo(224, 532);
    b.lineTo(338, 618);
    b.lineTo(456, 552);
    b.lineTo(566, 610);
    b.lineTo(684, 546);
    b.lineTo(798, 612);
    b.lineTo(944, 540);
    b.lineTo(1064, 614);
    b.lineTo(1172, 560);
    b.lineTo(1280, 610);
    b.lineTo(1280, 640);
    b.closePath();
    b.fill();

    const horizon = b.createLinearGradient(0, 520, 0, 650);
    horizon.addColorStop(0, th.horizon[0]);
    horizon.addColorStop(0.55, th.horizon[1]);
    horizon.addColorStop(1, th.horizon[2]);
    b.fillStyle = horizon;
    b.fillRect(0, 510, W, 150);

    // Foundry: glowing lava sea across the bottom of the void.
    if (th.ember) {
      const sea = b.createLinearGradient(0, 600, 0, H);
      sea.addColorStop(0, 'rgba(255, 92, 34, 0.05)');
      sea.addColorStop(0.55, 'rgba(255, 118, 40, 0.16)');
      sea.addColorStop(1, 'rgba(255, 176, 92, 0.3)');
      b.fillStyle = sea;
      b.fillRect(0, 600, W, H - 600);
      const glowCore = b.createRadialGradient(W / 2, H + 60, 30, W / 2, H + 60, 420);
      glowCore.addColorStop(0, 'rgba(255, 150, 60, 0.3)');
      glowCore.addColorStop(1, 'rgba(255, 100, 40, 0)');
      b.fillStyle = glowCore;
      b.fillRect(0, 560, W, H - 560);
      for (let i = 0; i < 46; i++) {
        const x = Math.random() * W;
        const y = rand(610, H - 6);
        b.globalAlpha = rand(0.14, 0.5);
        b.fillStyle = '#ffbf72';
        b.beginPath();
        b.arc(x, y, rand(0.5, 1.6), 0, TAU);
        b.fill();
      }
      b.globalAlpha = 1;
    }

    // Volt Spire: faint circuitry grid with neon nodes.
    if (th.circuit) {
      b.strokeStyle = 'rgba(77, 232, 255, 0.055)';
      b.lineWidth = 1;
      for (let x = 40; x < W; x += 80) {
        b.beginPath();
        b.moveTo(x, 0);
        b.lineTo(x, H);
        b.stroke();
      }
      for (let y = 50; y < H; y += 92) {
        b.beginPath();
        b.moveTo(0, y);
        b.lineTo(W, y);
        b.stroke();
      }
      for (let i = 0; i < 30; i++) {
        const x = 40 + Math.floor(Math.random() * 15) * 80;
        const y = 50 + Math.floor(Math.random() * 7) * 92;
        b.globalAlpha = rand(0.16, 0.5);
        b.fillStyle = Math.random() < 0.35 ? 'rgba(255, 74, 190, 0.8)' : 'rgba(77, 232, 255, 0.8)';
        b.beginPath();
        b.arc(x, y, rand(1, 2.4), 0, TAU);
        b.fill();
      }
      b.globalAlpha = 1;
    }

    // Sunken Bastion: still sea under the drowned keep.
    if (th.sea) {
      const sea = b.createLinearGradient(0, 620, 0, H);
      sea.addColorStop(0, th.sea[0]);
      sea.addColorStop(0.55, th.sea[1]);
      sea.addColorStop(1, th.sea[2]);
      b.fillStyle = sea;
      b.fillRect(0, 620, W, H - 620);
      for (let i = 0; i < 34; i++) {
        const x = Math.random() * W;
        const y = rand(630, H - 8);
        b.globalAlpha = rand(0.1, 0.42);
        b.fillStyle = '#9df5e4';
        b.beginPath();
        b.arc(x, y, rand(0.5, 1.7), 0, TAU);
        b.fill();
      }
      b.globalAlpha = 1;
    }

    const vignette = b.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 790);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.12)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
    b.fillStyle = vignette;
    b.fillRect(0, 0, W, H);
  }

  function drawBackground() {
    ctx.drawImage(bgCanvas, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 34; i++) {
      const x = ((i * 181 + game.time * (6 + (i % 5) * 2)) % (W + 120)) - 60;
      const y = 120 + ((i * 97 + Math.sin(game.time * 0.22 + i) * 26) % 490);
      const alpha = 0.05 + (i % 4) * 0.02;
      ctx.fillStyle = i % 3 === 0 ? `rgba(255, 152, 92, ${alpha})` : `rgba(104, 220, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, i % 6 === 0 ? 2 : 1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    const topFade = ctx.createLinearGradient(0, 0, 0, 110);
    topFade.addColorStop(0, 'rgba(3, 5, 14, 0.5)');
    topFade.addColorStop(1, 'rgba(3, 5, 14, 0)');
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, W, 110);
  }

  function drawStage() {
    const s = STAGE;
    const th = MAP_THEMES[currentMap.theme] || MAP_THEMES.arc;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const underGlow = ctx.createRadialGradient(W / 2, s.y + 40, 10, W / 2, s.y + 40, 540);
    underGlow.addColorStop(0, th.under);
    underGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = underGlow;
    ctx.fillRect(W / 2 - 550, s.y - 40, 1100, 260);

    for (let i = 0; i < 9; i++) {
      const x = s.x + 60 + i * 96;
      const width = 24 + (i % 3) * 12;
      const length = 42 + ((i * 37) % 62);
      const beam = ctx.createLinearGradient(x, s.y + 30, x, s.y + 30 + length);
      beam.addColorStop(0, th.beam[i % 2]);
      beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - width / 2, s.y + 28);
      ctx.lineTo(x + width / 2, s.y + 28);
      ctx.lineTo(x + width * 0.12, s.y + 30 + length);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(79, 191, 255, 0.26)';
    ctx.shadowBlur = 28;

    ctx.fillStyle = '#080b18';
    ctx.beginPath();
    ctx.moveTo(s.x - 17, s.y - 1);
    ctx.lineTo(s.x + s.w + 17, s.y - 1);
    ctx.lineTo(s.x + s.w + 4, s.y + 14);
    ctx.lineTo(s.x + s.w - 26, s.y + 34);
    ctx.lineTo(s.x + 26, s.y + 34);
    ctx.lineTo(s.x - 4, s.y + 14);
    ctx.closePath();
    ctx.fill();

    const face = ctx.createLinearGradient(0, s.y + 12, 0, s.y + 36);
    face.addColorStop(0, '#171d37');
    face.addColorStop(0.5, '#0d1125');
    face.addColorStop(1, '#070a16');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.moveTo(s.x - 4, s.y + 12);
    ctx.lineTo(s.x + s.w + 4, s.y + 12);
    ctx.lineTo(s.x + s.w - 26, s.y + 34);
    ctx.lineTo(s.x + 26, s.y + 34);
    ctx.closePath();
    ctx.fill();

    const deck = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y);
    deck.addColorStop(0, th.deck[0]);
    deck.addColorStop(0.25, th.deck[1]);
    deck.addColorStop(0.5, th.deck[2]);
    deck.addColorStop(0.75, th.deck[3]);
    deck.addColorStop(1, th.deck[4]);
    ctx.fillStyle = deck;
    ctx.beginPath();
    ctx.moveTo(s.x - 17, s.y - 1);
    ctx.lineTo(s.x + s.w + 17, s.y - 1);
    ctx.lineTo(s.x + s.w + 4, s.y + 12);
    ctx.lineTo(s.x - 4, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const edge = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
    edge.addColorStop(0, th.edge[0]);
    edge.addColorStop(0.26, th.edge[1]);
    edge.addColorStop(0.5, th.edge[2]);
    edge.addColorStop(0.76, th.edge[3]);
    edge.addColorStop(1, th.edge[4]);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = edge;
    ctx.shadowBlur = 17;
    ctx.fillStyle = edge;
    ctx.fillRect(s.x - 13, s.y - 2, s.w + 26, 3);
    ctx.globalAlpha = 0.28;
    ctx.fillRect(s.x - 8, s.y + 2, s.w + 16, 1);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(188, 208, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.x + 14, s.y + 7);
    ctx.lineTo(s.x + s.w - 14, s.y + 7);
    ctx.moveTo(s.x + 36, s.y + 23);
    ctx.lineTo(s.x + s.w - 36, s.y + 23);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const x = s.x + 80 + i * 98;
      const c = i < 4 ? COLORS.cyan : COLORS.orange;
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = c;
      ctx.fillRect(x, s.y + 27, 18, 2);
      ctx.globalAlpha = 0.16;
      ctx.fillRect(x - 4, s.y + 30, 26, 4);
    }
    ctx.restore();

    for (let i = 0; i < 7; i++) {
      const x = s.x + 80 + i * 112;
      const depth = 30 + ((i * 41) % 48);
      ctx.save();
      const crystal = ctx.createLinearGradient(0, s.y + 34, 0, s.y + 34 + depth);
      crystal.addColorStop(0, th.crystal[i % 2]);
      crystal.addColorStop(1, 'rgba(10, 14, 35, 0.02)');
      ctx.fillStyle = crystal;
      ctx.beginPath();
      ctx.moveTo(x - 9, s.y + 34);
      ctx.lineTo(x + 9, s.y + 34);
      ctx.lineTo(x + 2, s.y + 34 + depth);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Sunken Bastion: living sea that shimmers under the keep.
    if (th.sea) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.7 + Math.sin(game.time * 1.5) * 0.3;
      const sea = ctx.createLinearGradient(0, s.y + 44, 0, H);
      sea.addColorStop(0, th.sea[0]);
      sea.addColorStop(0.55, th.sea[1]);
      sea.addColorStop(1, th.sea[2]);
      ctx.globalAlpha = 0.5 + pulse * 0.3;
      ctx.fillStyle = sea;
      ctx.fillRect(0, s.y + 44, W, H - s.y - 44);
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = 'rgba(157, 245, 228, 0.55)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const wy = s.y + 66 + i * 40;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 26) {
          const yo = Math.sin(x * 0.024 + game.time * (1.1 + i * 0.35) + i * 2) * (4 + i * 1.5);
          if (x === 0) ctx.moveTo(x, wy + yo);
          else ctx.lineTo(x, wy + yo);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Magma Foundry: molten sea under the deck + erupting vents.
    if (currentMap.key === 'foundry') {
      const pulse = 0.75 + Math.sin(game.time * 2.6) * 0.25;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sea = ctx.createLinearGradient(0, s.y + 40, 0, H);
      sea.addColorStop(0, `rgba(255, 96, 36, ${0.1 + pulse * 0.07})`);
      sea.addColorStop(0.5, `rgba(255, 140, 52, ${0.16 + pulse * 0.1})`);
      sea.addColorStop(1, `rgba(255, 84, 30, ${0.05 + pulse * 0.04})`);
      ctx.fillStyle = sea;
      ctx.fillRect(0, s.y + 40, W, H - s.y - 40);
      const seaLine = ctx.createLinearGradient(0, H - 26, 0, H);
      seaLine.addColorStop(0, 'rgba(255, 170, 70, 0)');
      seaLine.addColorStop(1, `rgba(255, 190, 96, ${0.28 + pulse * 0.14})`);
      ctx.fillStyle = seaLine;
      ctx.fillRect(0, H - 26, W, 26);
      ctx.restore();

      const hz = currentMap.hazard;
      for (const vent of vents) {
        const g = vent.glow;
        ctx.save();
        // Cracks on the deck surface.
        ctx.strokeStyle = `rgba(255, ${Math.round(120 + g * 90)}, 60, ${0.25 + g * 0.75})`;
        ctx.lineWidth = 1.6 + g * 1.6;
        ctx.shadowColor = 'rgba(255, 140, 60, 0.9)';
        ctx.shadowBlur = 8 + g * 18;
        ctx.beginPath();
        ctx.moveTo(vent.x - 16, s.y + 4);
        ctx.lineTo(vent.x - 5, s.y + 8);
        ctx.lineTo(vent.x + 3, s.y + 5);
        ctx.lineTo(vent.x + 14, s.y + 9);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(vent.x - 9, s.y + 10);
        ctx.lineTo(vent.x + 7, s.y + 13);
        ctx.stroke();

        // Erupting flame column.
        if (vent.state === 'erupt') {
          const flick = 0.82 + Math.sin(game.time * 31) * 0.1 + Math.random() * 0.08;
          const hgt = hz.height * flick;
          const column = ctx.createLinearGradient(0, s.y - hgt, 0, s.y);
          column.addColorStop(0, 'rgba(255, 84, 30, 0)');
          column.addColorStop(0.4, 'rgba(255, 128, 44, 0.4)');
          column.addColorStop(0.8, 'rgba(255, 190, 80, 0.66)');
          column.addColorStop(1, 'rgba(255, 236, 170, 0.92)');
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = column;
          ctx.beginPath();
          ctx.moveTo(vent.x - hz.w / 2 + 5, s.y);
          ctx.quadraticCurveTo(vent.x - hz.w / 2 - 2, s.y - hgt * 0.55, vent.x + Math.sin(game.time * 17) * 7, s.y - hgt);
          ctx.quadraticCurveTo(vent.x + hz.w / 2 + 2, s.y - hgt * 0.55, vent.x + hz.w / 2 - 5, s.y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    for (const platform of PLATFORMS) drawPlatform(platform);
  }

  function drawPlatform(platform) {
    const index = PLATFORMS.indexOf(platform);
    const color = index === 0 ? COLORS.cyan : index === 1 ? COLORS.orange : COLORS.violet;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 19;
    roundRectPath(ctx, platform.x, platform.y - 1, platform.w, 17, 7);
    ctx.fillStyle = '#0b0f20';
    ctx.fill();
    ctx.restore();

    const body = ctx.createLinearGradient(0, platform.y - 1, 0, platform.y + 16);
    body.addColorStop(0, '#2a3353');
    body.addColorStop(0.3, '#161d37');
    body.addColorStop(1, '#090d1c');
    roundRectPath(ctx, platform.x, platform.y - 1, platform.w, 17, 7);
    ctx.fillStyle = body;
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(platform.x + 10, platform.y);
    ctx.lineTo(platform.x + platform.w - 10, platform.y);
    ctx.stroke();
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.moveTo(platform.x + 16, platform.y + 4);
    ctx.lineTo(platform.x + platform.w - 16, platform.y + 4);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 3; i++) {
      const x = platform.x + 32 + i * ((platform.w - 64) / 2);
      ctx.fillStyle = 'rgba(206, 220, 255, 0.18)';
      ctx.fillRect(x, platform.y + 10, 18, 1);
    }
  }

  function drawAfterimages() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ghost of afterimages) {
      const alpha = ghost.life / ghost.maxLife;
      ctx.globalAlpha = alpha * 0.24;
      ctx.fillStyle = ghost.color;
      roundRectPath(ctx, ghost.x - ghost.w / 2, ghost.y - ghost.h + 5, ghost.w, ghost.h - 5, 16);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawProjectiles() {
    for (const proj of projectiles) {
      const cx = proj.x + proj.w / 2;
      const cy = proj.y + proj.h / 2;
      const pulse = 1 + Math.sin(proj.hitPulse * 24) * 0.08;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.18, proj.color);
      glow.addColorStop(0.48, proj.deep);
      glow.addColorStop(1, 'rgba(30, 60, 200, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 6 * pulse, 9 * pulse, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = proj.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - proj.vx * 0.038, cy);
      ctx.lineTo(cx - proj.vx * 0.105, cy);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEffects() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.globalAlpha = particle.flicker ? alpha * (0.55 + Math.random() * 0.45) : alpha;
      ctx.fillStyle = particle.color;
      if (particle.streak > 0) {
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = particle.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - particle.vx * particle.streak, particle.y - particle.vy * particle.streak);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
        ctx.fill();
      }
    }
    for (const ring of rings) {
      const alpha = clamp(ring.life / ring.maxLife, 0, 1);
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width * alpha;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function surfaceBelow(p) {
    let surface = null;
    for (const s of [STAGE, ...PLATFORMS]) {
      const overlapX = p.x + p.w > s.x + 3 && p.x < s.x + s.w - 3;
      if (overlapX && p.y + p.h <= s.y + 7 && (!surface || s.y < surface.y)) surface = s;
    }
    return surface;
  }

  function drawLimb(x1, y1, x2, y2, x3, y3, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  // Per-body builds so each silhouette differs at a glance.
  const BUILDS = {
    nova:   { torsoW: 23, torsoH: 31, torsoR: 8,  limb: 1.0,  handR: 4.6, headR: 12,   footW: 10 },
    kai:    { torsoW: 31, torsoH: 33, torsoR: 10, limb: 1.35, handR: 5.8, headR: 12.8, footW: 13 },
    vesper: { torsoW: 20, torsoH: 32, torsoR: 7,  limb: 0.8,  handR: 4.0, headR: 11.2, footW: 8.5 },
    talon:  { torsoW: 22, torsoH: 29, torsoR: 7,  limb: 0.85, handR: 4.2, headR: 11.6, footW: 9 },
    zeph:   { torsoW: 22, torsoH: 31, torsoR: 8,  limb: 0.95, handR: 4.4, headR: 11.8, footW: 9.5 }
  };

  function drawWing(x0, y0, spread, color, alpha, flap) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 - spread * 0.5, y0 - 10 - flap, x0 - spread, y0 - 3 - flap * 0.6);
    ctx.quadraticCurveTo(x0 - spread * 0.6, y0 + 2 - flap * 0.3, x0 - spread * 0.9, y0 + 7 - flap * 0.5);
    ctx.quadraticCurveTo(x0 - spread * 0.45, y0 + 4, x0 - spread * 0.42, y0 + 11 - flap * 0.35);
    ctx.quadraticCurveTo(x0 - spread * 0.18, y0 + 6, x0, y0 + 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFighterShadow(p) {
    const surface = surfaceBelow(p);
    if (!surface) return;
    const distance = Math.max(0, surface.y - (p.y + p.h));
    const alpha = clamp(1 - distance / 450, 0, 0.42);
    if (alpha <= 0.01) return;
    const width = p.w * (1.1 - clamp(distance / 900, 0, 0.45));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, surface.y + 3, width * 0.62, 5 + width * 0.05, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function attackPose(p) {
    if (!p.attack) return { wind: 0, strike: 0, active: false };
    const a = p.attack;
    const spec = a.spec;
    const wind = a.t < spec.startup ? easeOutCubic(a.t / spec.startup) : 1;
    const activeStart = spec.startup;
    const activeEnd = spec.startup + spec.active;
    let strike = 0;
    if (a.t >= activeStart && a.t <= activeEnd) strike = 1;
    else if (a.t > activeEnd) strike = clamp(1 - (a.t - activeEnd) / Math.max(0.001, spec.total - activeEnd), 0, 1);
    return { wind, strike, active: a.t >= activeStart && a.t <= activeEnd + 0.06 };
  }

  function drawFighter(p) {
    if (p.dead) return;
    drawFighterShadow(p);

    if (p.damage >= 100) {
      const heat = clamp((p.damage - 100) / 120, 0, 1);
      const aura = ctx.createRadialGradient(p.x + p.w / 2, p.y + p.h / 2, 8, p.x + p.w / 2, p.y + p.h / 2, p.w * 1.6);
      aura.addColorStop(0, p.colors.glow);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.08 + heat * 0.15 + Math.sin(game.time * 5) * 0.025;
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(p.x + p.w / 2, p.y + p.h / 2, p.w * 1.7, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    const flash = p.hitFlash > 0;
    const primary = flash ? '#ffffff' : p.colors.primary;
    const deep = flash ? '#ffffff' : p.colors.deep;
    const dark = flash ? '#ffffff' : p.colors.dark;
    const outline = 'rgba(3, 6, 16, 0.86)';
    const scale = p.h / 69;
    const B = BUILDS[p.body] || BUILDS.nova;
    const shX = B.torsoW / 2 - 3;
    const hipX = B.torsoW / 2 - 8;
    const t = p.animTime;
    const speed = Math.abs(p.vx);
    const air = !p.grounded;
    const running = p.grounded && speed > 45 && !p.attack;
    const cycle = Math.sin(t * 17) * clamp(speed / 360, 0, 1);
    const bob = p.grounded && !running ? Math.sin(t * 3.1 + p.id) * 1.3 : 0;
    const pose = attackPose(p);
    const a = p.attack;
    const blink = p.invuln > 0 && Math.sin(game.time * 42) > 0.1 ? 0.27 : 1;

    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(p.x + p.w / 2, p.y + p.h);
    ctx.scale(p.facing * scale, scale);

    if (p.hitstun > 0) {
      ctx.translate(0, -27);
      ctx.rotate(clamp(-p.vx / 1800, -0.24, 0.24) + Math.sin(t * 45) * 0.035);
      ctx.translate(0, 27);
    } else if (a && !a.air) {
      ctx.translate(0, -23);
      ctx.rotate((a.kind === 'heavy' ? -0.05 + pose.strike * 0.15 : pose.strike * 0.07));
      ctx.translate(0, 23);
    }

    ctx.translate(0, bob);

    const scarfWave = Math.sin(t * 7 + p.id) * 3;
    // Back ornaments — each fighter carries a different silhouette piece.
    if (p.body === 'vesper') {
      // Cape: long translucent drape billowing behind her.
      const wave = Math.sin(t * 5 + 1) * 3 + speed * 0.022;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = p.colors.dark;
      ctx.beginPath();
      ctx.moveTo(-2, -46);
      ctx.quadraticCurveTo(-15 - speed * 0.02, -32 + wave, -13 - speed * 0.03, -3);
      ctx.quadraticCurveTo(-7, -12 + wave * 0.4, -2, -18);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = p.colors.primary;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    } else if (p.body === 'talon') {
      // Wings: layered feathers that flap in the air and flare with speed.
      const flap = Math.sin(t * (air ? 10 : 3.6)) * 3.5 + speed * 0.012;
      drawWing(-5, -44, 12 + speed * 0.02, p.colors.deep, 0.45, flap);
      drawWing(-3, -43, 17 + speed * 0.025, p.colors.primary, 0.8, flap);
    } else if (p.body === 'zeph') {
      // Rift ribbon: dashed energy trail stitched to his back.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.colors.primary;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -t * 34;
      ctx.beginPath();
      ctx.moveTo(-8, -40);
      ctx.bezierCurveTo(-20, -44 + scarfWave, -30 - speed * 0.02, -33 - scarfWave, -38 - speed * 0.03, -39 + scarfWave);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (p.body === 'nova') {
      // NOVA's energy scarf.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.colors.primary;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -48);
      ctx.bezierCurveTo(-20, -52 + scarfWave, -28 - speed * 0.018, -45 - scarfWave, -40 - speed * 0.026, -49 + scarfWave * 0.7);
      ctx.stroke();
      ctx.globalAlpha = 0.13;
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.restore();
    }
    // KAI carries no ribbon — his sheer bulk is the silhouette.

    let frontFoot = { x: 7 + cycle * 13, y: -Math.max(0, cycle) * 5 };
    let backFoot = { x: -7 - cycle * 13, y: -Math.max(0, -cycle) * 5 };
    let frontKnee = { x: (frontFoot.x + 2) / 2 + 3, y: -14 + Math.abs(cycle) * 2 };
    let backKnee = { x: (backFoot.x - 2) / 2 - 2, y: -14 + Math.abs(cycle) * 2 };

    if (air) {
      frontFoot = { x: 10, y: -12 - Math.sin(t * 4) * 2 };
      backFoot = { x: -9, y: -7 - Math.cos(t * 4) * 2 };
      frontKnee = { x: 10, y: -19 };
      backKnee = { x: -9, y: -17 };
    }
    if (a && a.air && a.kind === 'light') {
      frontFoot = { x: 23 + pose.strike * 12, y: -22 + pose.strike * 4 };
      frontKnee = { x: 13, y: -22 };
      backFoot = { x: -7, y: -9 };
    }
    if (a && a.air && a.kind === 'heavy') {
      frontFoot = { x: 8, y: -8 };
      backFoot = { x: -10, y: -4 };
      frontKnee = { x: 8, y: -17 };
      backKnee = { x: -8, y: -16 };
    }
    if (p.hitstun > 0) {
      frontFoot = { x: 13, y: -4 };
      backFoot = { x: -11, y: -5 };
      frontKnee = { x: 11, y: -15 };
      backKnee = { x: -8, y: -16 };
    }

    drawLimb(-hipX, -24, backKnee.x, backKnee.y, backFoot.x, backFoot.y, 8.5 * B.limb, outline);
    drawLimb(-hipX, -24, backKnee.x, backKnee.y, backFoot.x, backFoot.y, 5.6 * B.limb, dark);
    ctx.fillStyle = deep;
    roundRectPath(ctx, backFoot.x - B.footW / 2, backFoot.y - 4, B.footW - 1, 6, 2.5);
    ctx.fill();

    drawLimb(hipX, -24, frontKnee.x, frontKnee.y, frontFoot.x, frontFoot.y, 9 * B.limb, outline);
    drawLimb(hipX, -24, frontKnee.x, frontKnee.y, frontFoot.x, frontFoot.y, 6.2 * B.limb, primary);
    ctx.fillStyle = deep;
    roundRectPath(ctx, frontFoot.x - B.footW / 2, frontFoot.y - 4, B.footW, 6, 2.5);
    ctx.fill();

    let frontHand = { x: 11, y: -27 };
    let frontElbow = { x: 13, y: -37 };
    let backHand = { x: -11, y: -28 };
    let backElbow = { x: -13, y: -38 };

    if (running) {
      frontHand = { x: 12 - cycle * 9, y: -31 + cycle * 5 };
      frontElbow = { x: 13 - cycle * 6, y: -39 };
      backHand = { x: -11 + cycle * 9, y: -31 - cycle * 5 };
      backElbow = { x: -13 + cycle * 6, y: -39 };
    } else if (p.grounded) {
      const idle = Math.sin(t * 3.1 + p.id) * 0.7;
      frontHand.y += idle;
      backHand.y -= idle;
    }

    if (a) {
      const extend = pose.strike;
      const wind = pose.wind;
      if (!a.air && a.kind === 'light') {
        frontHand = { x: lerp(5, 36, extend) - wind * 9, y: lerp(-33, -36, extend) };
        frontElbow = { x: lerp(13, 24, extend), y: -39 };
        backHand = { x: -12 - wind * 5, y: -34 };
        backElbow = { x: -14, y: -40 };
      } else if (!a.air && a.kind === 'heavy') {
        frontHand = { x: lerp(-8, 40, extend) - wind * 8, y: lerp(-42, -32, extend) };
        frontElbow = { x: lerp(2, 26, extend), y: lerp(-45, -39, extend) };
        backHand = { x: lerp(-8, -19, extend), y: -31 };
        backElbow = { x: -15, y: -38 };
      } else if (!a.air && a.kind === 'special') {
        frontHand = { x: lerp(8, 25, extend), y: -37 };
        frontElbow = { x: 18, y: -41 };
        backHand = { x: lerp(-8, 22, extend), y: -35 };
        backElbow = { x: -2, y: -41 };
      } else if (a.air && a.kind === 'light') {
        frontHand = { x: -12, y: -38 };
        frontElbow = { x: -11, y: -44 };
        backHand = { x: 12, y: -34 };
        backElbow = { x: 13, y: -42 };
      } else if (a.air && a.kind === 'heavy') {
        frontHand = { x: 17, y: -9 + extend * 8 };
        frontElbow = { x: 15, y: -24 };
        backHand = { x: -13, y: -14 + extend * 8 };
        backElbow = { x: -14, y: -27 };
      } else if (a.air && a.kind === 'special') {
        frontHand = { x: 11, y: -72 };
        frontElbow = { x: 13, y: -56 };
        backHand = { x: -12, y: -69 };
        backElbow = { x: -14, y: -55 };
      }
    }

    drawLimb(-shX, -46, backElbow.x, backElbow.y, backHand.x, backHand.y, 7.5 * B.limb, outline);
    drawLimb(-shX, -46, backElbow.x, backElbow.y, backHand.x, backHand.y, 4.8 * B.limb, dark);

    const torso = ctx.createLinearGradient(-B.torsoW / 2, -17 - B.torsoH, B.torsoW / 2 - 2, -18);
    torso.addColorStop(0, dark);
    torso.addColorStop(0.42, primary);
    torso.addColorStop(1, deep);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4.3;
    roundRectPath(ctx, -B.torsoW / 2, -17 - B.torsoH, B.torsoW, B.torsoH, B.torsoR);
    ctx.stroke();
    ctx.fillStyle = torso;
    roundRectPath(ctx, -B.torsoW / 2, -17 - B.torsoH, B.torsoW, B.torsoH, B.torsoR);
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, -B.torsoW / 2 + 3, -17 - B.torsoH + 3, 4, B.torsoH - 11, 2);
    ctx.fill();
    ctx.restore();

    if (p.body === 'kai') {
      // Heavy pauldrons + a gold-buckled belt — the roster's brute.
      const px = B.torsoW / 2;
      ctx.fillStyle = deep;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      roundRectPath(ctx, -px - 5, -48, 10, 11, 3.5);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, px - 5, -48, 10, 11, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = dark;
      roundRectPath(ctx, -px + 1, -24, B.torsoW - 2, 5.5, 2);
      ctx.fill();
      ctx.fillStyle = COLORS.gold;
      roundRectPath(ctx, -3.5, -25.5, 7, 7.5, 1.5);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (p.body === 'vesper') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.colors.primary;
      ctx.globalAlpha = 0.55;
      roundRectPath(ctx, -9, -46, 6, 18, 3);
      roundRectPath(ctx, 3, -46, 6, 18, 3);
      ctx.fill();
      ctx.restore();
    } else if (p.body === 'zeph') {
      // Shoulder rift: a floating shard that idles off the collar.
      const bob = Math.sin(t * 2.6) * 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = p.colors.primary;
      ctx.beginPath();
      ctx.moveTo(-14, -46 + bob);
      ctx.lineTo(-10, -40 + bob);
      ctx.lineTo(-16, -37 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(234, 248, 255, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-2, -47);
      ctx.lineTo(2, -34);
      ctx.stroke();
    }

    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#eefcff';
    if (p.body === 'nova') {
      ctx.beginPath();
      ctx.moveTo(5, -43);
      ctx.lineTo(1, -36);
      ctx.lineTo(5, -36);
      ctx.lineTo(2, -29);
      ctx.lineTo(10, -38);
      ctx.lineTo(6, -38);
      ctx.closePath();
      ctx.fill();
    } else if (p.body === 'zeph') {
      // Three-dot rift crest.
      ctx.beginPath();
      ctx.arc(4, -39, 1.8, 0, TAU);
      ctx.arc(8, -36, 1.4, 0, TAU);
      ctx.arc(3, -34, 1.1, 0, TAU);
      ctx.fill();
    } else if (p.body === 'kai') {
      ctx.beginPath();
      ctx.moveTo(4, -43);
      ctx.quadraticCurveTo(12, -38, 7, -29);
      ctx.quadraticCurveTo(3, -36, 4, -43);
      ctx.fill();
    } else if (p.body === 'vesper') {
      ctx.beginPath();
      ctx.moveTo(6, -42);
      ctx.lineTo(11, -35);
      ctx.lineTo(6, -28);
      ctx.lineTo(1, -35);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(2, -42);
      ctx.lineTo(11, -36);
      ctx.lineTo(2, -33);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    drawLimb(shX, -46, frontElbow.x, frontElbow.y, frontHand.x, frontHand.y, 8.3 * B.limb, outline);
    drawLimb(shX, -46, frontElbow.x, frontElbow.y, frontHand.x, frontHand.y, 5.5 * B.limb, primary);
    ctx.fillStyle = deep;
    ctx.beginPath();
    ctx.arc(frontHand.x, frontHand.y, B.handR, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const headX = 2;
    const headY = -61;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4.2;
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(headX, headY, B.headR, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(headX + 2.5, headY + 0.5, B.headR * 0.68, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#e8fbff';
    ctx.shadowColor = p.colors.primary;
    ctx.shadowBlur = 8;
    if (p.body === 'kai') {
      // Heavy brow ridge with square amber eyes — no glowing visor.
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = outline;
      roundRectPath(ctx, headX - 7, headY - 8.5, 16.5, 5.5, 2.2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      roundRectPath(ctx, headX - 2.5, headY - 1.5, 3.2, 3.6, 1);
      ctx.fill();
      roundRectPath(ctx, headX + 4.5, headY - 1.5, 3.2, 3.6, 1);
      ctx.fill();
    } else if (p.body === 'talon') {
      // Aviator goggles: strap across the brow + twin lenses.
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(headX - B.headR + 1.5, headY - 4.5);
      ctx.lineTo(headX + B.headR - 1.5, headY - 4.5);
      ctx.stroke();
      for (const lx of [headX + 0.5, headX + 7.5]) {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(lx, headY - 1, 4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#bfeaff';
        ctx.shadowColor = p.colors.primary;
        ctx.shadowBlur = 6;
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.arc(lx + 0.6, headY - 1, 2.1, 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowBlur = 0;
      }
    } else if (p.body === 'vesper') {
      // Twin narrow slits glowing under the hat's shadow.
      for (const ex of [headX - 0.5, headX + 6]) {
        ctx.beginPath();
        ctx.ellipse(ex, headY - 0.5, 1.5, 2.9, 0, 0, TAU);
        ctx.fill();
      }
    } else if (p.body === 'zeph') {
      // A single vertical rift-slit.
      ctx.beginPath();
      ctx.ellipse(headX + 5.5, headY - 1, 1.5, 3.7, 0.08, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(headX + 5.5, headY - 1, 5.4, 2.1, -0.12, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    if (p.body === 'nova') {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(headX - 4, headY - 11);
      ctx.lineTo(headX - 9, headY - 23);
      ctx.stroke();
      ctx.fillStyle = p.colors.primary;
      ctx.beginPath();
      ctx.arc(headX - 9, headY - 24, 2.7, 0, TAU);
      ctx.fill();
    } else if (p.body === 'kai') {
      ctx.fillStyle = deep;
      ctx.beginPath();
      ctx.moveTo(headX - 7, headY - 10);
      ctx.lineTo(headX - 11, headY - 21);
      ctx.lineTo(headX - 2, headY - 14);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(headX + 5, headY - 9);
      ctx.lineTo(headX + 9, headY - 19);
      ctx.lineTo(headX + 11, headY - 8);
      ctx.closePath();
      ctx.fill();
    } else if (p.body === 'vesper') {
      // Witch hat: wide brim with a bent cone — unmistakable silhouette.
      ctx.fillStyle = dark;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(headX - 7.5, headY - 9);
      ctx.quadraticCurveTo(headX - 3, headY - 19, headX + 2.5, headY - 24);
      ctx.quadraticCurveTo(headX + 8, headY - 29.5, headX + 12.5, headY - 25.5);
      ctx.quadraticCurveTo(headX + 8.5, headY - 23, headX + 8.5, headY - 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(headX + 0.5, headY - 9, 15.5, 4, -0.05, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.colors.primary;
      ctx.beginPath();
      ctx.ellipse(headX + 0.5, headY - 10.5, 12.5, 2.4, -0.05, 0, Math.PI);
      ctx.fill();
    } else if (p.body === 'zeph') {
      // Rift horns: two floating shards orbiting the head.
      const orbit = t * 3.1;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.colors.primary;
      for (const side of [-1, 1]) {
        const sx = headX + side * (13 + Math.sin(orbit + side) * 1.6);
        const sy = headY - 9 + Math.cos(orbit * 0.8 + side * 2) * 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 7);
        ctx.lineTo(sx + side * 3.4, sy + 2);
        ctx.lineTo(sx - side * 1.2, sy + 4.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(headX + 2.5, headY - 12);
      ctx.lineTo(headX + 2.5, headY + 2);
      ctx.strokeStyle = p.colors.primary;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = deep;
      roundRectPath(ctx, headX - 12, headY - 8, 24, 4, 2);
      ctx.fill();
      const flutter = Math.sin(t * 12) * 2;
      ctx.beginPath();
      ctx.moveTo(headX - 12, headY - 6);
      ctx.quadraticCurveTo(headX - 18, headY - 2 + flutter, headX - 24, headY - 9 + flutter);
      ctx.quadraticCurveTo(headX - 16, headY - 4 + flutter * 0.4, headX - 12, headY - 4);
      ctx.closePath();
      ctx.fill();
    }

    if (a && pose.active) {
      drawAttackVfx(p, pose);
    }

    ctx.restore();
  }

  function drawAttackVfx(p, pose) {
    const a = p.attack;
    if (!a) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = p.colors.primary;
    ctx.fillStyle = p.colors.primary;
    ctx.lineCap = 'round';
    if (!a.air && a.kind === 'light') {
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 3.2;
      ctx.shadowColor = p.colors.primary;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(20, -36, 22 + pose.strike * 7, -0.9, 0.85);
      ctx.stroke();
    } else if (!a.air && a.kind === 'heavy' && a.spec.both) {
      // Rift Crescent: a full ring sweeps 360 degrees around the body so the
      // both-side hitbox reads at a glance.
      const p2 = clamp((a.t - a.spec.startup) / (a.spec.active + 0.12), 0, 1);
      const r = 26 + p2 * 32;
      const spin = a.t * 16;
      ctx.shadowColor = p.colors.primary;
      ctx.shadowBlur = 20;
      // Charging ring during windup
      if (a.t < a.spec.startup) {
        ctx.globalAlpha = 0.3 + pose.wind * 0.25;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.arc(4, -38, 24, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Expanding full ring
      ctx.globalAlpha = 0.28 + p2 * 0.3;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(4, -38, r, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.5 + p2 * 0.35;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(4, -38, r, 0, TAU);
      ctx.stroke();
      // Bright sweep segment rotating around the ring
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(4, -38, r, spin, spin + 2.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, -38, r, spin + Math.PI, spin + Math.PI + 2.1);
      ctx.stroke();
    } else if (!a.air && a.kind === 'heavy') {
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 5;
      ctx.shadowColor = p.colors.primary;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(19, -35, 38 + pose.strike * 7, -1.15, 0.8);
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 13;
      ctx.stroke();
    } else if (a.air && a.kind === 'light') {
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(13, -22, 24, -0.6, 1.3);
      ctx.stroke();
    } else if (a.air && a.kind === 'heavy') {
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 4;
      ctx.shadowColor = p.colors.primary;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(16, -20);
      ctx.lineTo(18, 7);
      ctx.stroke();
    } else if (a.kind === 'special') {
      const ox = a.air ? 0 : 28;
      const oy = a.air ? -55 : -37;
      ctx.globalAlpha = 0.8;
      const orb = ctx.createRadialGradient(ox, oy, 1, ox, oy, 16);
      orb.addColorStop(0, '#ffffff');
      orb.addColorStop(0.25, p.colors.primary);
      orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(ox, oy, 17, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPopups() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const popup of popups) {
      const alpha = clamp(popup.life / popup.maxLife, 0, 1);
      ctx.globalAlpha = Math.min(1, alpha * 2.2);
      ctx.font = `900 ${popup.size}px "Arial Black", "Avenir Next", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4, 7, 16, 0.88)';
      ctx.strokeText(popup.text, popup.x, popup.y);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.restore();
  }

  function damageColor(damage) {
    if (damage < 55) return '#f1f6ff';
    if (damage < 95) return '#ffe47a';
    if (damage < 135) return '#ffb15d';
    if (damage < 180) return '#ff7a63';
    return '#ff5574';
  }

  function drawStockPips(p, x, y, alignLeft) {
    const visible = Math.max(0, p.stocks);
    for (let i = 0; i < 3; i++) {
      const px = alignLeft ? x + i * 15 : x - i * 15;
      ctx.save();
      ctx.translate(px, y);
      ctx.rotate(Math.PI / 4);
      const alive = i < visible;
      ctx.fillStyle = alive ? p.colors.primary : 'rgba(195, 209, 242, 0.12)';
      ctx.strokeStyle = alive ? 'rgba(255,255,255,0.48)' : 'rgba(195,209,242,0.14)';
      ctx.lineWidth = 1;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.strokeRect(-3, -3, 6, 6);
      ctx.restore();
    }
  }

  function drawHudPanel(p, side) {
    const isLeft = side === 'left';
    const w = 352;
    const h = 98;
    const x = isLeft ? 24 : W - 24 - w;
    const y = 22;
    const accent = p.colors.primary;

    ctx.save();
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w - 17, y);
      ctx.lineTo(x + w, y + 17);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
    } else {
      ctx.moveTo(x + 17, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + 17);
    }
    ctx.closePath();
    const panel = ctx.createLinearGradient(x, y, x, y + h);
    panel.addColorStop(0, 'rgba(14, 19, 40, 0.88)');
    panel.addColorStop(1, 'rgba(6, 9, 22, 0.7)');
    ctx.fillStyle = panel;
    ctx.fill();
    ctx.strokeStyle = p.dead ? 'rgba(175, 190, 224, 0.16)' : accent + '66';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.globalAlpha = p.dead ? 0.25 : 0.95;
    ctx.fillRect(isLeft ? x : x + w - 3, y + 18, 3, h - 36);

    ctx.globalAlpha = p.dead ? 0.38 : 1;
    ctx.textAlign = isLeft ? 'left' : 'right';
    const nameX = isLeft ? x + 18 : x + w - 18;
    ctx.font = '700 9px "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(`${p.tag} · ${p.title}`, nameX, y + 22);
    ctx.font = '900 25px "Arial Black", "Avenir Next", sans-serif';
    ctx.fillStyle = '#f2f6ff';
    ctx.fillText(p.name, nameX, y + 50);
    drawStockPips(p, isLeft ? nameX + 4 : nameX - 4, y + 67, isLeft);

    const percentX = isLeft ? x + w - 22 : x + 22;
    ctx.textAlign = isLeft ? 'right' : 'left';
    ctx.font = '900 42px "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = p.dead ? '#777f98' : damageColor(p.damage);
    ctx.shadowColor = p.dead ? 'transparent' : damageColor(p.damage) + '66';
    ctx.shadowBlur = p.damage >= 95 ? 16 : 0;
    ctx.fillText(String(p.damage), percentX, y + 54);
    const numberWidth = ctx.measureText(String(p.damage)).width;
    ctx.shadowBlur = 0;
    ctx.font = '700 16px "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = '#aab7d7';
    ctx.fillText('%', isLeft ? percentX : percentX + numberWidth + 3, y + 92);
    ctx.textAlign = isLeft ? 'right' : 'left';
    ctx.globalAlpha = 0.46;
    ctx.font = '600 7px "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(p.dead ? 'RESPAWNING' : 'DAMAGE', percentX, y + 92);

    const barX = isLeft ? x + 18 : x + 20;
    const barW = w - 38;
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#b4c4e8';
    ctx.fillRect(barX, y + h - 6, barW, 2);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = damageColor(p.damage);
    const fill = clamp(p.damage / 180, 0, 1) * barW;
    if (isLeft) ctx.fillRect(barX, y + h - 6, fill, 2);
    else ctx.fillRect(barX + barW - fill, y + h - 6, fill, 2);
    ctx.restore();
  }

  function drawHud() {
    drawHudPanel(players[0], 'left');
    drawHudPanel(players[1], 'right');

    const x = W / 2 - 79;
    const y = 20;
    ctx.save();
    roundRectPath(ctx, x, y, 158, 70, 13);
    ctx.fillStyle = 'rgba(7, 10, 23, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(188, 205, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '700 8px "SFMono-Regular", Menlo, monospace';
    if (game.suddenDeath) {
      ctx.fillStyle = '#ff718a';
      ctx.fillText('SUDDEN DEATH', W / 2, y + 17);
      ctx.font = '900 31px "SFMono-Regular", Menlo, monospace';
      ctx.fillStyle = Math.sin(game.time * 10) > 0 ? '#ff718a' : '#ffd0d8';
      ctx.shadowColor = 'rgba(255, 70, 105, 0.6)';
      ctx.shadowBlur = 14;
      ctx.fillText('200%', W / 2, y + 48);
      ctx.shadowBlur = 0;
      ctx.font = '600 6px "SFMono-Regular", Menlo, monospace';
      ctx.fillStyle = '#546184';
      ctx.fillText('FIRST KO LOSES', W / 2, y + 62);
    } else {
      ctx.fillStyle = '#7180a4';
      ctx.fillText('TIME REMAINING', W / 2, y + 17);
      const seconds = Math.max(0, Math.ceil(game.matchTime));
      const timeText = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      const urgent = seconds <= 30 && game.phase === 'playing';
      ctx.font = '900 31px "SFMono-Regular", Menlo, monospace';
      ctx.fillStyle = urgent ? (Math.sin(game.time * 10) > 0 ? '#ff718a' : '#ffd0d8') : '#f2f6ff';
      if (urgent) {
        ctx.shadowColor = 'rgba(255, 70, 105, 0.6)';
        ctx.shadowBlur = 14;
      }
      ctx.fillText(timeText, W / 2, y + 48);
      ctx.shadowBlur = 0;
      ctx.font = '600 6px "SFMono-Regular", Menlo, monospace';
      ctx.fillStyle = '#546184';
      ctx.fillText('FIRST TO 3 STOCKS', W / 2, y + 62);
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 7px "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = 'rgba(113, 130, 173, 0.42)';
    ctx.fillText(`${currentMap.name} · ${currentMap.sub}`, W / 2, 117);
    ctx.restore();
  }

  function drawAnnouncements() {
    if (game.phase === 'countdown' && game.countdown > 0) {
      const n = Math.max(1, Math.ceil(game.countdown));
      const fraction = clamp(game.countdown % 1, 0, 1);
      const scale = 1 + (1 - fraction) * 0.14;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.translate(W / 2, 312);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 112px "Arial Black", "Avenir Next", sans-serif';
      ctx.lineWidth = 18;
      ctx.strokeStyle = 'rgba(5, 8, 20, 0.72)';
      ctx.strokeText(String(n), 0, 0);
      ctx.fillStyle = '#f5f8ff';
      ctx.shadowColor = COLORS.cyan;
      ctx.shadowBlur = 36;
      ctx.fillText(String(n), 0, 0);
      ctx.shadowBlur = 0;
      ctx.font = '700 9px "SFMono-Regular", Menlo, monospace';
      ctx.fillStyle = '#7f8db1';
      ctx.fillText('READY', 0, 75);
      ctx.restore();
    }

    if (!announce) return;
    const fadeIn = clamp((announce.maxLife - announce.life) * 8, 0, 1);
    const fadeOut = clamp(announce.life * 4, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    const pop = 1 + (1 - clamp((announce.maxLife - announce.life) * 6, 0, 1)) * 0.18;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2, 292);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${announce.size}px "Arial Black", "Avenir Next", sans-serif`;
    ctx.lineWidth = 17;
    ctx.strokeStyle = 'rgba(4, 7, 17, 0.82)';
    ctx.strokeText(announce.text, 0, 0);
    ctx.fillStyle = announce.color;
    ctx.shadowColor = announce.color;
    ctx.shadowBlur = 32;
    ctx.fillText(announce.text, 0, 0);
    ctx.shadowBlur = 0;
    if (announce.sub) {
      ctx.font = '700 10px "SFMono-Regular", Menlo, monospace';
      ctx.fillStyle = 'rgba(216, 227, 255, 0.74)';
      ctx.fillText(announce.sub, 0, announce.size * 0.58 + 15);
    }
    ctx.restore();
  }

  function drawFlash() {
    if (game.flash <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = game.flash;
    ctx.fillStyle = '#d9f6ff';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    const shakeX = game.shake > 0 ? rand(-game.shake, game.shake) : 0;
    const shakeY = game.shake > 0 ? rand(-game.shake, game.shake) : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawStage();
    drawAfterimages();
    const sorted = [...players].sort((a, b) => (a.y + a.h) - (b.y + b.h));
    for (const p of sorted) drawFighter(p);
    drawProjectiles();
    drawEffects();
    drawPopups();
    ctx.restore();

    drawHud();
    drawAnnouncements();
    drawFlash();
  }

  let lastTime = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;

  function frame(now) {
    const realDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += realDt;
    let safety = 0;
    while (accumulator >= STEP && safety < 4) {
      update(STEP);
      accumulator -= STEP;
      safety += 1;
    }
    if (safety === 4) accumulator = 0;
    render();
    requestAnimationFrame(frame);
  }

  window.RiftRumble = {
    start: startMatch,
    restart: () => { goMenu(); chooseMode(gameMode); startMatch(); },
    menu: () => { goMenu(); chooseMode(gameMode); },
    modeScreen: goMenu,
    pause: pauseGame,
    resume: resumeGame,
    step: (frames = 1) => { for (let i = 0; i < frames; i++) update(STEP); },
    renderNow: render,
    setFighter: (id, props) => { Object.assign(players[id - 1], props); },
    setMatch: (props) => { Object.assign(game, props); },
    fighter: (id) => players[id - 1],
    moveSpec: (key, kind, state) => characterMoves(key)[kind][state],
    select: (id, key) => { setSel(id, key); },
    getState: () => ({
      phase: game.phase,
      suddenDeath: game.suddenDeath,
      resultReason: game.resultReason,
      mode: gameMode,
      menuStage,
      modeCursor,
      ai: players.map((p) => (p.ai ? p.ai.action : null)),
      chars: { p1: charSel[1], p2: charSel[2] },
      map: mapSel,
      mapName: currentMap.name,
      time: game.time,
      countdown: game.countdown,
      matchTime: game.matchTime,
      hitstop: game.hitstop,
      slowmo: game.slowmo,
      held: [...held],
      pressed: [...pressed],
      fighters: players.map((p) => ({
        id: p.id,
        name: p.name,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        damage: p.damage,
        stocks: p.stocks,
        grounded: p.grounded,
        facing: p.facing,
        attack: p.attack ? p.attack.kind : null,
        hitstun: p.hitstun,
        invuln: p.invuln,
        reflects: p.stats ? p.stats.reflects : 0,
        dead: p.dead
      })),
      projectiles: projectiles.map((pr) => ({ x: pr.x, y: pr.y, w: pr.w, h: pr.h, vx: pr.vx, ownerId: pr.ownerId })),
      popups: popups.map((pu) => ({ text: pu.text, color: pu.color, x: pu.x, y: pu.y, size: pu.size })),
      platforms: PLATFORMS.map((pl) => ({ x: pl.x, y: pl.y, w: pl.w, h: pl.h })),
      stage: { x: STAGE.x, y: Math.round(STAGE.y), w: STAGE.w, h: STAGE.h },
      vents: vents.map((v) => ({ x: Math.round(v.x), state: v.state, glow: +v.glow.toFixed(2) }))
    })
  };

  resetMatch();
  buildCharSelect();
  buildMapSelect();
  buildBackground();
  render();
  requestAnimationFrame(frame);
})();
