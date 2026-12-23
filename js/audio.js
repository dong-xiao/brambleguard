/* Brambleguard — fully synthesised audio (no files, no network). */
(() => {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let ambienceStarted = false;
  let padOsc = [];

  function ensure() {
    if (!AC) return;
    try {
      if (!ctx) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.62;
        master.connect(ctx.destination);
        const len = Math.floor(ctx.sampleRate * 1.5);
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        startAmbience();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (_err) {
      ctx = null;
      master = null;
    }
  }

  function setMuted(value) {
    muted = !!value;
    if (master && ctx) {
      try { master.gain.setTargetAtTime(muted ? 0 : 0.62, ctx.currentTime, 0.04); } catch (_err) { master.gain.value = muted ? 0 : 0.62; }
    }
  }

  function tone(opts) {
    if (!ctx || !master || muted) return;
    const { freq = 440, end = freq, dur = 0.1, type = 'triangle', vol = 0.1, delay = 0, attack = 0.008 } = opts;
    try {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t);
      if (end !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    } catch (_err) { /* audio is decorative */ }
  }

  function noise(opts) {
    if (!ctx || !master || muted || !noiseBuffer) return;
    const { dur = 0.2, vol = 0.12, freq = 900, q = 0.7, delay = 0, type = 'lowpass' } = opts;
    try {
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(Math.max(40, freq), t);
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0002, vol), t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
      src.stop(t + dur + 0.03);
    } catch (_err) { /* audio is decorative */ }
  }

  function startAmbience() {
    if (!ctx || ambienceStarted) return;
    ambienceStarted = true;
    try {
      const bus = ctx.createGain();
      bus.gain.value = 0.024;
      bus.connect(master);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 360;
      filter.Q.value = 0.4;
      filter.connect(bus);
      const freqs = [55, 82.41, 110.2, 164.81];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        g.gain.value = i === 0 ? 0.55 : i === 3 ? 0.16 : 0.28;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        padOsc.push(osc);
      });
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
      setInterval(() => {
        if (!ctx || muted || ctx.state !== 'running') return;
        const note = notes[Math.floor(Math.random() * notes.length)];
        tone({ freq: note, dur: 1.3, type: 'triangle', vol: 0.018, delay: 0, attack: 0.06 });
        if (Math.random() < 0.45) tone({ freq: note * 1.5, dur: 0.9, type: 'sine', vol: 0.012, delay: 0.42, attack: 0.05 });
      }, 2400);
    } catch (_err) { /* ambience is optional */ }
  }

  const lastAt = Object.create(null);
  function throttled(name, ms) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (lastAt[name] || 0) < ms) return true;
    lastAt[name] = now;
    return false;
  }

  const sfx = {
    click() { tone({ freq: 520, end: 640, dur: 0.055, type: 'triangle', vol: 0.07 }); },
    warn() { tone({ freq: 220, end: 170, dur: 0.28, type: 'triangle', vol: 0.055 }); noise({ dur: 0.22, vol: 0.035, freq: 300 }); },
    hover() { tone({ freq: 740, dur: 0.03, type: 'sine', vol: 0.022 }); },
    deny() { tone({ freq: 180, end: 130, dur: 0.12, type: 'square', vol: 0.055 }); },
    select() { tone({ freq: 520, end: 760, dur: 0.07, type: 'sine', vol: 0.07 }); },
    plant() {
      tone({ freq: 150, end: 78, dur: 0.14, type: 'sine', vol: 0.16 });
      noise({ dur: 0.06, vol: 0.06, freq: 600 });
      tone({ freq: 660, end: 880, dur: 0.11, type: 'triangle', vol: 0.045, delay: 0.045 });
    },
    trowel() {
      noise({ dur: 0.12, vol: 0.08, freq: 1300 });
      tone({ freq: 260, end: 170, dur: 0.1, type: 'triangle', vol: 0.07 });
    },
    sun() {
      if (throttled('sun', 40)) return;
      tone({ freq: 880, dur: 0.11, type: 'triangle', vol: 0.065 });
      tone({ freq: 1174.66, dur: 0.13, type: 'sine', vol: 0.05, delay: 0.07 });
    },
    shoot() {
      if (throttled('shoot', 50)) return;
      tone({ freq: 640, end: 430, dur: 0.065, type: 'triangle', vol: 0.042 });
      noise({ dur: 0.03, vol: 0.025, freq: 1900 });
    },
    frostShoot() {
      if (throttled('frost', 55)) return;
      tone({ freq: 980, end: 720, dur: 0.1, type: 'sine', vol: 0.05 });
      noise({ dur: 0.04, vol: 0.022, freq: 3000, type: 'highpass' });
    },
    hit() {
      if (throttled('hit', 35)) return;
      noise({ dur: 0.045, vol: 0.05, freq: 1700 });
    },
    bite() {
      if (throttled('bite', 70)) return;
      noise({ dur: 0.07, vol: 0.065, freq: 420 });
      tone({ freq: 130, end: 95, dur: 0.06, type: 'sawtooth', vol: 0.045 });
    },
    enemyDie() {
      if (throttled('die', 55)) return;
      noise({ dur: 0.14, vol: 0.075, freq: 700 });
      tone({ freq: 190, end: 70, dur: 0.16, type: 'triangle', vol: 0.075 });
    },
    bigDie() {
      noise({ dur: 0.32, vol: 0.14, freq: 420 });
      tone({ freq: 110, end: 36, dur: 0.4, type: 'sine', vol: 0.16 });
    },
    explode() {
      noise({ dur: 0.42, vol: 0.2, freq: 520 });
      tone({ freq: 120, end: 36, dur: 0.5, type: 'sine', vol: 0.2 });
      tone({ freq: 70, end: 40, dur: 0.35, type: 'triangle', vol: 0.12, delay: 0.03 });
    },
    bossHit() {
      if (throttled('bossHit', 65)) return;
      tone({ freq: 240, end: 180, dur: 0.06, type: 'triangle', vol: 0.035 });
      noise({ dur: 0.04, vol: 0.035, freq: 900 });
    },
    stomp() {
      tone({ freq: 82, end: 28, dur: 0.55, type: 'sine', vol: 0.24 });
      noise({ dur: 0.32, vol: 0.16, freq: 300 });
      tone({ freq: 160, end: 55, dur: 0.22, type: 'sawtooth', vol: 0.055, delay: 0.02 });
    },
    rockFall() {
      tone({ freq: 520, end: 140, dur: 0.28, type: 'sine', vol: 0.05 });
    },
    rock() {
      noise({ dur: 0.34, vol: 0.16, freq: 480 });
      tone({ freq: 96, end: 38, dur: 0.4, type: 'sine', vol: 0.18 });
    },
    roar() {
      tone({ freq: 110, end: 42, dur: 0.9, type: 'sawtooth', vol: 0.1 });
      tone({ freq: 68, end: 32, dur: 0.95, type: 'sine', vol: 0.14, delay: 0.03 });
      noise({ dur: 0.7, vol: 0.07, freq: 260 });
    },
    phase() {
      tone({ freq: 196, end: 294, dur: 0.28, type: 'triangle', vol: 0.09 });
      tone({ freq: 147, end: 220, dur: 0.34, type: 'sine', vol: 0.085, delay: 0.08 });
    },
    dig() { noise({ dur: 0.09, vol: 0.055, freq: 800 }); },
    mower() {
      tone({ freq: 85, end: 240, dur: 0.55, type: 'sawtooth', vol: 0.09 });
      noise({ dur: 0.5, vol: 0.1, freq: 800 });
    },
    wave() {
      tone({ freq: 146.83, dur: 0.34, type: 'triangle', vol: 0.11 });
      tone({ freq: 174.61, dur: 0.38, type: 'triangle', vol: 0.08, delay: 0.16 });
      noise({ dur: 0.3, vol: 0.035, freq: 320 });
    },
    victory() {
      [392.0, 493.88, 587.33, 739.99, 987.77, 1174.66].forEach((f, i) => tone({ freq: f, dur: 0.34, type: 'triangle', vol: 0.1, delay: i * 0.14 }));
      [261.63, 329.63, 392.0, 493.88, 659.25].forEach((f, i) => tone({ freq: f, dur: 0.5, type: 'sine', vol: 0.06, delay: 0.7 + i * 0.16 }));
    },
    defeat() {
      [392.0, 329.63, 261.63, 196.0, 146.83].forEach((f, i) => tone({ freq: f, end: f * 0.82, dur: 0.34, type: 'sine', vol: 0.115, delay: i * 0.19 }));
      noise({ dur: 0.75, vol: 0.045, freq: 220, delay: 0.1 });
    },
    heal() {
      [523.25, 659.25, 783.99].forEach((f, i) => tone({ freq: f, dur: 0.22, type: 'sine', vol: 0.065, delay: i * 0.12 }));
    },
    unlock() {
      [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.09, delay: i * 0.13 }));
    },
  };

  BG.audio = {
    ensure,
    setMuted,
    isMuted: () => muted,
    sfx,
  };
})();
