/* Brambleguard — all original procedural art drawn on Canvas 2D. */
(() => {
  'use strict';
  const BG = window.BG;
  const D = BG.data;
  const { W, H, PAL, FONT, LAWN } = D;
  const TAU = Math.PI * 2;

  let bgCanvases = [];
  let vignetteCanvas = null;
  let seedIcons = {};

  // -------------------------------------------------------------------------
  // Small drawing helpers
  // -------------------------------------------------------------------------
  function hexA(hex, a) {
    if (!hex || hex[0] !== '#') return hex;
    let h = hex.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }

  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function fillRR(ctx, x, y, w, h, r, fill) {
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function strokeRR(ctx, x, y, w, h, r, stroke, lw = 1) {
    rr(ctx, x, y, w, h, r);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  function circle(ctx, x, y, r, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function ellipse(ctx, x, y, rx, ry, rot, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function glow(ctx, x, y, radius, rgb, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.35})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }
  function leaf(ctx, x, y, len, wid, rot, fill, stroke = null, lw = 1.2, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha *= alpha;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid, len * 0.72, -wid * 0.85, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.85, len * 0.25, wid, 0, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(len * 0.08, 0);
    ctx.lineTo(len * 0.86, 0);
    ctx.strokeStyle = 'rgba(4, 18, 12, 0.28)';
    ctx.lineWidth = Math.max(0.7, len * 0.025);
    ctx.stroke();
    ctx.restore();
  }
  function text(ctx, str, x, y, size, color, opts = {}) {
    const { font = 'ui', weight = 600, align = 'left', baseline = 'alphabetic', tracking = 0, alpha = 1, stroke = null, lineWidth = 3, style = 'normal' } = opts;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = `${style} ${weight} ${size}px ${FONT[font] || FONT.ui}`;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`;
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color, opts = {}) {
    const words = String(str).split(' ');
    let line = '';
    let yy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      ctx.save();
      ctx.font = `${opts.style || 'normal'} ${opts.weight || 500} ${size}px ${FONT[opts.font] || FONT.ui}`;
      const w = ctx.measureText(test).width;
      ctx.restore();
      if (w > maxWidth && line) {
        text(ctx, line, x, yy, size, color, opts);
        line = words[i];
        yy += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) text(ctx, line, x, yy, size, color, opts);
    return yy;
  }
  function bar(ctx, x, y, w, h, ratio, c1, c2, bg = 'rgba(4, 12, 16, 0.76)') {
    const r = Math.max(0, Math.min(1, ratio));
    fillRR(ctx, x, y, w, h, h / 2, bg);
    if (r > 0) {
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      fillRR(ctx, x + 1, y + 1, Math.max(1, (w - 2) * r), h - 2, (h - 2) / 2, grad);
    }
    strokeRR(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h / 2, 'rgba(230, 244, 230, 0.24)', 1);
  }
  function drawShadow(ctx, x, y, rx, ry, alpha = 0.34) {
    ellipse(ctx, x, y, rx, ry, 0, `rgba(0, 5, 8, ${alpha})`);
  }
  function sunIcon(ctx, x, y, r, alpha = 1) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    glow(ctx, x, y, r * 2.6, '255, 206, 110', 0.35);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + 0.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25);
      ctx.lineTo(x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7);
      ctx.strokeStyle = 'rgba(255, 214, 122, 0.9)';
      ctx.lineWidth = Math.max(1.4, r * 0.16);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
    g.addColorStop(0, '#fff6c9');
    g.addColorStop(0.55, '#ffd272');
    g.addColorStop(1, '#e89a45');
    circle(ctx, x, y, r, g, 'rgba(122, 68, 22, 0.65)', Math.max(1, r * 0.08));
    ctx.restore();
  }
  function kbdChip(ctx, label, x, y, size, color, align = 'left') {
    ctx.save();
    ctx.font = `700 ${size}px ${FONT.mono}`;
    const w = Math.max(size * 1.6, ctx.measureText(label).width + size * 0.9);
    ctx.restore();
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    fillRR(ctx, x0, y - size * 0.96, w, size * 1.5, size * 0.3, 'rgba(5, 12, 18, 0.72)');
    strokeRR(ctx, x0 + 0.5, y - size * 0.96 + 0.5, w - 1, size * 1.5 - 1, size * 0.3, hexA(color, 0.55), 1);
    text(ctx, label, x0 + w / 2, y + size * 0.1, size, color, { font: 'mono', weight: 700, align: 'center' });
    return w;
  }

  // -------------------------------------------------------------------------
  // Static background
  // -------------------------------------------------------------------------
  function buildBaseBackground() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    // Night sky / garden haze
    let grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#07101e');
    grad.addColorStop(0.32, '#0b1b2c');
    grad.addColorStop(0.62, '#0c2227');
    grad.addColorStop(1, '#071417');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Stars
    let seed = 1337;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 170; i++) {
      const x = rnd() * W, y = 108 + rnd() * 230;
      const r = 0.5 + rnd() * 1.3;
      g.globalAlpha = 0.15 + rnd() * 0.5;
      circle(g, x, y, r, rnd() > 0.8 ? '#ffe6b0' : '#d7ebff');
    }
    g.globalAlpha = 1;

    // Moon behind the dark grove
    glow(g, 1122, 190, 235, '255, 218, 152', 0.17);
    const moon = g.createRadialGradient(1103, 168, 8, 1122, 190, 64);
    moon.addColorStop(0, '#fff8de');
    moon.addColorStop(0.55, '#f3e2b6');
    moon.addColorStop(1, '#cbb184');
    circle(g, 1122, 190, 62, moon);
    g.globalAlpha = 0.24;
    circle(g, 1100, 172, 12, '#a58d66');
    circle(g, 1142, 211, 17, '#a58d66');
    circle(g, 1112, 224, 7, '#a58d66');
    circle(g, 1150, 164, 6, '#a58d66');
    g.globalAlpha = 1;
    // halo ring
    circle(g, 1122, 190, 78, null, 'rgba(255, 231, 180, 0.12)', 2);

    // Distant silhouettes
    g.fillStyle = '#08151c';
    g.beginPath();
    g.moveTo(0, 390);
    g.bezierCurveTo(170, 315, 310, 370, 470, 338);
    g.bezierCurveTo(650, 300, 790, 360, 980, 322);
    g.bezierCurveTo(1100, 298, 1190, 318, 1280, 290);
    g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
    g.fillStyle = 'rgba(15, 38, 40, 0.72)';
    g.beginPath();
    g.moveTo(0, 420);
    g.bezierCurveTo(180, 368, 350, 420, 520, 390);
    g.bezierCurveTo(720, 355, 890, 392, 1050, 362);
    g.bezierCurveTo(1140, 344, 1210, 360, 1280, 340);
    g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();

    // ----- Left sanctuary alcove ------------------------------------------
    let lg = g.createLinearGradient(0, 108, 152, 624);
    lg.addColorStop(0, '#0c1e21');
    lg.addColorStop(0.55, '#0d2526');
    lg.addColorStop(1, '#071416');
    g.fillStyle = lg;
    g.fillRect(0, 108, 154, 516);

    // stone blocks
    g.strokeStyle = 'rgba(150, 196, 180, 0.1)';
    g.lineWidth = 1.5;
    for (let y = 120; y < 624; y += 34) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(150, y); g.stroke();
      const off = ((y - 120) / 34) % 2 === 0 ? 0 : 36;
      for (let x = off; x < 150; x += 72) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, Math.min(y + 34, 624)); g.stroke();
      }
    }
    // arched recess
    g.save();
    g.beginPath();
    g.moveTo(8, 610);
    g.lineTo(8, 310);
    g.bezierCurveTo(8, 200, 140, 200, 140, 310);
    g.lineTo(140, 610);
    g.closePath();
    g.fillStyle = 'rgba(6, 16, 20, 0.72)';
    g.fill();
    g.strokeStyle = 'rgba(170, 206, 182, 0.18)';
    g.lineWidth = 4;
    g.stroke();
    g.restore();

    // hanging vines in alcove
    for (let i = 0; i < 5; i++) {
      const x = 18 + i * 28 + (i % 2) * 6;
      const len = 80 + (i * 37) % 90;
      g.strokeStyle = 'rgba(70, 128, 94, 0.65)';
      g.lineWidth = 2.3;
      g.beginPath();
      g.moveTo(x, 110);
      g.bezierCurveTo(x - 12, 110 + len * 0.3, x + 12, 110 + len * 0.7, x - 4, 110 + len);
      g.stroke();
      for (let k = 0; k < 4; k++) {
        leaf(g, x + Math.sin(k * 1.7 + i) * 7, 126 + k * (len / 5.2), 13, 5, 0.5 + (k % 2) * 1.8, 'rgba(47, 105, 76, 0.75)');
      }
    }
    // moss on alcove base
    for (let i = 0; i < 8; i++) ellipse(g, 15 + i * 18, 606 + (i % 2) * 5, 24, 12, 0, 'rgba(42, 94, 65, 0.5)');

    // ----- Right dark grove -----------------------------------------------
    let rg = g.createLinearGradient(978, 108, 1280, 624);
    rg.addColorStop(0, 'rgba(7, 19, 22, 0.65)');
    rg.addColorStop(0.5, '#0a1b1e');
    rg.addColorStop(1, '#071316');
    g.fillStyle = rg;
    g.fillRect(978, 108, 302, 520);
    // distant twisted trees
    const treeSil = 'rgba(5, 16, 17, 0.9)';
    g.fillStyle = treeSil;
    g.beginPath();
    g.moveTo(1234, 624);
    g.bezierCurveTo(1248, 500, 1218, 420, 1252, 330);
    g.bezierCurveTo(1268, 280, 1250, 230, 1280, 170);
    g.lineTo(1280, 624); g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(986, 624);
    g.bezierCurveTo(1000, 530, 980, 460, 1008, 400);
    g.bezierCurveTo(1020, 360, 1010, 330, 1020, 300);
    g.lineTo(1040, 624); g.closePath(); g.fill();
    // roots curling onto ground
    for (const [cx, cy, sc] of [[1014, 606, 1.1], [1236, 606, 1.25]]) {
      g.strokeStyle = treeSil;
      g.lineCap = 'round';
      g.lineWidth = 14 * sc;
      g.beginPath();
      g.moveTo(cx, cy - 90);
      g.bezierCurveTo(cx - 28 * sc, cy - 35, cx + 26 * sc, cy - 24, cx + 72 * sc, cy - 8);
      g.stroke();
      g.lineWidth = 8 * sc;
      g.beginPath();
      g.moveTo(cx + 8 * sc, cy - 70);
      g.bezierCurveTo(cx + 40 * sc, cy - 44, cx + 58 * sc, cy - 38, cx + 96 * sc, cy - 22);
      g.stroke();
    }
    // dangling branches/lantern pods
    g.strokeStyle = 'rgba(5, 16, 17, 0.92)';
    for (let i = 0; i < 5; i++) {
      const x = 1030 + i * 48;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x, 108);
      g.bezierCurveTo(x + 14, 150, x - 16, 190, x + 4, 230 + (i % 3) * 22);
      g.stroke();
      glow(g, x + 4, 234 + (i % 3) * 22, 22, '255, 174, 88', 0.18);
      circle(g, x + 4, 234 + (i % 3) * 22, 4, 'rgba(255, 184, 96, 0.8)');
    }
    // rune marks on grove floor
    g.strokeStyle = 'rgba(245, 190, 110, 0.12)';
    g.lineWidth = 1.2;
    for (const [x, y, r] of [[1088, 566, 46], [1184, 584, 28]]) {
      circle(g, x, y, r, null, 'rgba(245, 190, 110, 0.12)', 1.4);
      circle(g, x, y, r * 0.72, null, 'rgba(245, 190, 110, 0.08)', 1);
    }

    // ----- Lawn bed --------------------------------------------------------
    const lx = LAWN.x, ly = LAWN.y, lw = LAWN.cols * LAWN.cw, lh = LAWN.rows * LAWN.ch;
    // shadow + stone rim
    g.save();
    g.shadowColor = 'rgba(0, 0, 0, 0.55)';
    g.shadowBlur = 28;
    g.shadowOffsetY = 10;
    fillRR(g, lx - 12, ly - 12, lw + 24, lh + 24, 20, '#1c3130');
    g.restore();
    fillRR(g, lx - 12, ly - 12, lw + 24, lh + 24, 20, '#223b39');
    strokeRR(g, lx - 11.5, ly - 11.5, lw + 23, lh + 23, 19, 'rgba(160, 200, 170, 0.24)', 2);
    fillRR(g, lx - 4, ly - 4, lw + 8, lh + 8, 15, '#142b2a');

    // lawn cells
    for (let r = 0; r < LAWN.rows; r++) {
      for (let c = 0; c < LAWN.cols; c++) {
        const x = lx + c * LAWN.cw;
        const y = ly + r * LAWN.ch;
        const even = (r + c) % 2 === 0;
        const cellGrad = g.createLinearGradient(x, y, x, y + LAWN.ch);
        if (even) {
          cellGrad.addColorStop(0, '#1d4f40');
          cellGrad.addColorStop(0.6, '#184535');
          cellGrad.addColorStop(1, '#133a2e');
        } else {
          cellGrad.addColorStop(0, '#173f35');
          cellGrad.addColorStop(0.6, '#14392f');
          cellGrad.addColorStop(1, '#0f2f28');
        }
        g.fillStyle = cellGrad;
        g.fillRect(x, y, LAWN.cw, LAWN.ch);
        // soft inner shading
        g.fillStyle = even ? 'rgba(166, 222, 164, 0.035)' : 'rgba(0, 0, 0, 0.06)';
        g.fillRect(x, y, LAWN.cw, 28);
        // grass strokes
        for (let k = 0; k < 6; k++) {
          const gx = x + 9 + rnd() * (LAWN.cw - 18);
          const gy = y + 12 + rnd() * (LAWN.ch - 20);
          g.strokeStyle = even ? 'rgba(117, 176, 124, 0.12)' : 'rgba(121, 184, 130, 0.09)';
          g.lineWidth = 1;
          g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + 2 + rnd() * 2, gy - 5 - rnd() * 4); g.stroke();
        }
      }
    }
    // grid lines
    g.strokeStyle = 'rgba(4, 20, 18, 0.42)';
    g.lineWidth = 1.4;
    for (let c = 1; c < LAWN.cols; c++) { g.beginPath(); g.moveTo(lx + c * LAWN.cw, ly); g.lineTo(lx + c * LAWN.cw, ly + lh); g.stroke(); }
    for (let r = 1; r < LAWN.rows; r++) { g.beginPath(); g.moveTo(lx, ly + r * LAWN.ch); g.lineTo(lx + lw, ly + r * LAWN.ch); g.stroke(); }
    strokeRR(g, lx, ly, lw, lh, 12, 'rgba(184, 218, 178, 0.16)', 1.5);

    // tiny border flowers and pebbles
    for (let i = 0; i < 28; i++) {
      const edge = i % 4;
      let px, py;
      if (edge === 0) { px = lx + 10 + rnd() * (lw - 20); py = ly - 13 + rnd() * 5; }
      else if (edge === 1) { px = lx + 10 + rnd() * (lw - 20); py = ly + lh + 8 + rnd() * 5; }
      else if (edge === 2) { px = lx - 11 + rnd() * 5; py = ly + 10 + rnd() * (lh - 20); }
      else { px = lx + lw + 6 + rnd() * 5; py = ly + 10 + rnd() * (lh - 20); }
      if (rnd() > 0.55) {
        circle(g, px, py, 1.3 + rnd(), 'rgba(255, 226, 156, 0.55)');
      } else {
        ellipse(g, px, py, 3.5 + rnd() * 3, 1.8 + rnd(), 0, 'rgba(6, 20, 18, 0.45)');
      }
    }
    // little leaves tucked at lawn corners
    for (const [x, y, a] of [[lx - 8, ly + 8, 0.4], [lx + lw + 8, ly + lh - 6, 2.6], [lx - 8, ly + lh - 8, -0.5], [lx + lw + 8, ly + 8, 3.6]]) {
      leaf(g, x, y, 35, 12, a, 'rgba(52, 112, 76, 0.9)', 'rgba(12, 40, 28, 0.6)', 1.3);
      leaf(g, x, y, 24, 9, a + 0.7, 'rgba(84, 148, 94, 0.8)');
    }

    // ----- Foreground corner foliage --------------------------------------
    const fg = 'rgba(5, 16, 17, 0.94)';
    for (let i = 0; i < 7; i++) {
      leaf(g, -10 + i * 20, 642 + (i % 3) * 9, 78 - i * 4, 24, -0.72 + i * 0.12, fg);
    }
    for (let i = 0; i < 7; i++) {
      leaf(g, 1288 - i * 20, 640 + (i % 3) * 8, 84 - i * 4, 25, Math.PI + 0.72 - i * 0.12, fg);
    }
    for (let i = 0; i < 4; i++) {
      leaf(g, 1000 + i * 14, 636, 62 - i * 5, 17, -1.25 + i * 0.15, 'rgba(8, 25, 22, 0.92)');
      leaf(g, 250 - i * 15, 632, 54 - i * 4, 15, Math.PI + 1.1 - i * 0.12, 'rgba(8, 25, 22, 0.92)');
    }
    // top runners / foliage peeking under the HUD
    for (let i = 0; i < 8; i++) {
      leaf(g, 130 + i * 21, 112, 46 - i * 3, 13, 0.5 + (i % 3) * 0.35, 'rgba(7, 22, 22, 0.9)');
      leaf(g, 1180 - i * 22, 112, 48 - i * 3, 13, Math.PI - 0.5 - (i % 3) * 0.35, 'rgba(7, 22, 22, 0.9)');
    }

    // soft ground light from the moon side
    glow(g, 860, 520, 480, '106, 188, 168', 0.07);
    return c;
  }

  // -------------------------------------------------------------------------
  // Per-scene grading and blocked ground tiles
  // -------------------------------------------------------------------------
  function paintBlockedTile(g, x, y, w, h, style) {
    const px = x + 4, py = y + 4, pw = w - 8, ph = h - 8;
    if (style === 'water') {
      const wg = g.createLinearGradient(px, py, px, py + ph);
      wg.addColorStop(0, '#195a75');
      wg.addColorStop(0.55, '#104660');
      wg.addColorStop(1, '#0b324a');
      fillRR(g, px, py, pw, ph, 13, wg);
      strokeRR(g, px + 0.5, py + 0.5, pw - 1, ph - 1, 13, 'rgba(143, 233, 253, 0.5)', 1.6);
      // ripples
      g.save();
      g.beginPath(); rr(g, px + 1, py + 1, pw - 2, ph - 2, 12); g.clip();
      g.strokeStyle = 'rgba(190, 246, 255, 0.36)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        for (let tx = 6; tx <= pw - 6; tx += 6) {
          const ty = py + 22 + k * 22 + Math.sin(tx * 0.17 + k * 1.4) * 3;
          if (tx === 6) g.moveTo(px + tx, ty); else g.lineTo(px + tx, ty);
        }
        g.stroke();
      }
      g.strokeStyle = 'rgba(170, 236, 255, 0.2)';
      g.beginPath();
      for (let tx = 10; tx <= pw - 8; tx += 8) {
        const ty = py + 14 + Math.sin(tx * 0.15 + 2) * 3;
        if (tx === 10) g.moveTo(px + tx, ty); else g.lineTo(px + tx, ty);
      }
      g.stroke();
      // lily pads
      ellipse(g, px + 26, py + 30, 16, 7, -0.15, '#2f7d58', 'rgba(9, 38, 26, 0.65)', 1.2);
      g.beginPath(); g.moveTo(px + 26, py + 30); g.lineTo(px + 39, py + 25); g.strokeStyle = 'rgba(9, 38, 26, 0.55)'; g.lineWidth = 1.4; g.stroke();
      ellipse(g, px + 58, py + 60, 12, 5.6, 0.25, '#3e8f63', 'rgba(9, 38, 26, 0.65)', 1.1);
      circle(g, px + 26, py + 27, 3, '#ffe6ab');
      circle(g, px + 60, py + 52, 2.2, '#ffd8a0');
      g.restore();
    } else if (style === 'ice') {
      const ig = g.createLinearGradient(px, py, px + pw, py + ph);
      ig.addColorStop(0, '#e9f8ff');
      ig.addColorStop(0.45, '#b8def0');
      ig.addColorStop(1, '#7fb4d2');
      fillRR(g, px, py, pw, ph, 13, ig);
      strokeRR(g, px + 0.5, py + 0.5, pw - 1, ph - 1, 13, 'rgba(255, 255, 255, 0.75)', 1.7);
      g.save();
      g.beginPath(); rr(g, px + 1, py + 1, pw - 2, ph - 2, 12); g.clip();
      g.fillStyle = 'rgba(255, 255, 255, 0.22)';
      g.beginPath(); g.moveTo(px + 6, py + 8); g.lineTo(px + 46, py + 8); g.lineTo(px + 20, py + 34); g.lineTo(px + 6, py + 34); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(50, 104, 132, 0.48)';
      g.lineWidth = 1.5; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(px + 16, py + 18); g.lineTo(px + 26, py + 28); g.lineTo(px + 22, py + 41); g.lineTo(px + 36, py + 52);
      g.moveTo(px + 26, py + 28); g.lineTo(px + 40, py + 22); g.lineTo(px + 52, py + 26);
      g.moveTo(px + 48, py + 48); g.lineTo(px + 57, py + 62); g.lineTo(px + 70, py + 66);
      g.stroke();
      // snowflake
      g.strokeStyle = 'rgba(255, 255, 255, 0.8)'; g.lineWidth = 1.3;
      const fx = px + 62, fy = py + 26;
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3 + 0.2;
        g.beginPath(); g.moveTo(fx - Math.cos(a) * 8, fy - Math.sin(a) * 8); g.lineTo(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8); g.stroke();
      }
      g.restore();
      glow(g, px + pw * 0.72, py + ph * 0.28, 22, '200, 244, 255', 0.3);
    } else if (style === 'ash') {
      const ag = g.createLinearGradient(px, py, px, py + ph);
      ag.addColorStop(0, '#2c2523');
      ag.addColorStop(0.5, '#191718');
      ag.addColorStop(1, '#2e1c16');
      fillRR(g, px, py, pw, ph, 13, ag);
      strokeRR(g, px + 0.5, py + 0.5, pw - 1, ph - 1, 13, 'rgba(255, 138, 80, 0.5)', 1.6);
      g.save();
      g.beginPath(); rr(g, px + 1, py + 1, pw - 2, ph - 2, 12); g.clip();
      g.fillStyle = 'rgba(7, 6, 7, 0.55)';
      ellipse(g, px + pw * 0.45, py + ph * 0.52, 25, 17, 0.2, 'rgba(7, 6, 7, 0.58)');
      g.strokeStyle = 'rgba(255, 144, 78, 0.86)';
      g.lineWidth = 1.8; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(px + 18, py + 32); g.lineTo(px + 30, py + 40); g.lineTo(px + 24, py + 52); g.lineTo(px + 36, py + 62);
      g.moveTo(px + 30, py + 40); g.lineTo(px + 48, py + 34); g.lineTo(px + 58, py + 42);
      g.moveTo(px + 48, py + 58); g.lineTo(px + 60, py + 64); g.lineTo(px + 70, py + 58);
      g.stroke();
      g.strokeStyle = 'rgba(255, 206, 140, 0.7)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(px + 30, py + 40); g.lineTo(px + 34, py + 46); g.moveTo(px + 48, py + 34); g.lineTo(px + 53, py + 37); g.stroke();
      glow(g, px + 30, py + 52, 24, '255, 134, 72', 0.32);
      for (const [ex, ey] of [[px + 52, py + 20], [px + 24, py + 66], [px + 65, py + 30]]) {
        glow(g, ex, ey, 9, '255, 170, 100', 0.5);
        circle(g, ex, ey, 1.5, 'rgba(255, 222, 160, 0.9)');
      }
      g.restore();
    }
  }

  function paintBlockedCells(g, scene) {
    if (!scene.blockedCells || !scene.blockedCells.length) return;
    const style = scene.theme.blockedStyle || scene.blockedStyle;
    for (const [r, c] of scene.blockedCells) {
      paintBlockedTile(g, LAWN.x + c * LAWN.cw, LAWN.y + r * LAWN.ch, LAWN.cw, LAWN.ch, style);
    }
  }

  function buildSceneBackground(scene) {
    const c = buildBaseBackground();
    const g = c.getContext('2d');
    const th = scene.theme;
    if (th.grade) {
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.globalAlpha = 0.56;
      g.fillStyle = th.grade;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
    if (th.washTop) {
      const gr = g.createLinearGradient(0, 108, 0, 624);
      gr.addColorStop(0, th.washTop);
      gr.addColorStop(0.55, 'rgba(0,0,0,0)');
      gr.addColorStop(1, th.washBottom || 'rgba(0,0,0,0)');
      g.save();
      g.fillStyle = gr;
      g.fillRect(0, 108, W, 520);
      g.restore();
    }
    if (th.blockedStyle === 'ice') {
      // static snow flecks over the dark edges
      for (let i = 0; i < 60; i++) {
        const x = (i * 173.3 + 41) % W;
        const y = 118 + ((i * 97.1) % 500);
        g.globalAlpha = 0.14 + ((i % 5) * 0.055);
        circle(g, x, y, 1 + (i % 3) * 0.5, '#f2fcff');
      }
      g.globalAlpha = 1;
    } else if (th.blockedStyle === 'ash') {
      for (let i = 0; i < 26; i++) {
        const x = 160 + ((i * 197.3) % 800);
        const y = 130 + ((i * 83.7) % 460);
        glow(g, x, y, 7 + (i % 3) * 2, '255, 142, 80', 0.24 + (i % 4) * 0.04);
      }
    } else if (th.blockedStyle === 'water') {
      for (let i = 0; i < 22; i++) {
        const x = 70 + ((i * 211.3) % 1180);
        const y = 120 + ((i * 79.1) % 480);
        glow(g, x, y, 6, '150, 236, 255', 0.16);
      }
    }
    paintBlockedCells(g, scene);
    return c;
  }

  function buildVignette() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const vg = g.createRadialGradient(W / 2, H * 0.52, 220, W / 2, H * 0.52, 820);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(0.72, 'rgba(2, 6, 12, 0.24)');
    vg.addColorStop(1, 'rgba(1, 4, 8, 0.62)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    return c;
  }

  function drawAmbient(ctx, time, theme) {
    const themeA = (theme && theme.fireflyA) || '255, 220, 140';
    const themeB = (theme && theme.fireflyB) || '150, 236, 170';
    // drifting fireflies / pollen
    for (let i = 0; i < 22; i++) {
      const bx = (i * 173.31 + 61) % W;
      const by = 140 + ((i * 91.7) % 470);
      const x = bx + Math.sin(time * (0.25 + (i % 5) * 0.045) + i * 1.7) * 46;
      const y = by + Math.cos(time * (0.32 + (i % 4) * 0.05) + i * 2.1) * 30;
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * (1.1 + (i % 3) * 0.3) + i));
      const warm = i % 4 === 0;
      glow(ctx, x, y, 10 + tw * 8, warm ? themeA : themeB, 0.2 + tw * 0.35);
      circle(ctx, x, y, 1.4 + tw * 1.2, warm ? 'rgba(255, 238, 184, 0.9)' : 'rgba(206, 255, 200, 0.85)');
    }
    // low mist band over the lawn edge
    const mist = ctx.createLinearGradient(0, 560, 0, 700);
    mist.addColorStop(0, 'rgba(150, 210, 190, 0)');
    mist.addColorStop(0.65, 'rgba(150, 210, 190, 0.045)');
    mist.addColorStop(1, 'rgba(150, 210, 190, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 560, W, 150);
    for (let i = 0; i < 3; i++) {
      const mx = ((time * (5 + i * 2) + i * 420) % (W + 360)) - 180;
      ellipse(ctx, mx, 606 + i * 14, 180, 22, 0, 'rgba(170, 220, 206, 0.028)');
    }
  }
  // -------------------------------------------------------------------------
  // Wardens (plants) — all drawn procedurally around (0, 0) cell centre
  // -------------------------------------------------------------------------
  function plantEyes(g, x1, x2, y, rad, color = '#1b2719', highlight = 'rgba(255,255,255,0.7)') {
    ellipse(g, x1, y, rad * 0.72, rad, 0, color);
    ellipse(g, x2, y, rad * 0.72, rad, 0, color);
    circle(g, x1 - rad * 0.22, y - rad * 0.35, rad * 0.28, highlight);
    circle(g, x2 - rad * 0.22, y - rad * 0.35, rad * 0.28, highlight);
  }

  function paintSunbloom(g, p, t) {
    const phase = p.phase || 0;
    const sway = Math.sin(t * 1.45 + phase) * 0.055;
    const bob = Math.sin(t * 1.8 + phase) * 1.5;
    const pulse = p.prodPulse || 0;
    drawShadow(g, 0, 35, 31, 9);
    glow(g, 0, -9 + bob, 52, '255, 202, 104', 0.14 + pulse * 0.3);
    leaf(g, -6, 29, 32, 12, 2.55, '#2f7d55', '#123f2f', 1.3);
    leaf(g, 6, 28, 29, 11, 0.46, '#3eb275', '#123f2f', 1.3);
    leaf(g, 2, 31, 22, 9, 1.15, '#2c7a55', '#123f2f', 1.2);
    g.save();
    g.translate(Math.sin(t * 1.2 + phase) * 2.2, bob);
    g.rotate(sway);
    // stem
    g.beginPath();
    g.moveTo(0, 31);
    g.bezierCurveTo(-4, 18, 1, 4, 0, -4);
    g.strokeStyle = '#3c8c60';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.stroke();
    g.strokeStyle = 'rgba(156, 223, 160, 0.35)';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-2.5, 28); g.quadraticCurveTo(-4, 14, -2, 2); g.stroke();
    // outer petals
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12 + 0.18 + Math.sin(t * 0.7 + phase) * 0.035;
      const r = 20;
      g.save();
      g.translate(Math.cos(a) * r, -10 + Math.sin(a) * r);
      g.rotate(a + Math.PI / 2);
      const grad = g.createLinearGradient(0, -11, 0, 11);
      grad.addColorStop(0, i % 2 ? '#ffd477' : '#f7c260');
      grad.addColorStop(1, '#e6a645');
      ellipse(g, 0, 0, 14, 7.2, 0, grad, 'rgba(150, 94, 34, 0.7)', 1.3);
      ellipse(g, 0, -2.2, 10, 2.2, 0, 'rgba(255, 248, 204, 0.36)');
      g.restore();
    }
    // inner petals
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + 0.38;
      const r = 12;
      g.save();
      g.translate(Math.cos(a) * r, -10 + Math.sin(a) * r);
      g.rotate(a + Math.PI / 2);
      ellipse(g, 0, 0, 8.5, 4.4, 0, '#ffe18a', 'rgba(170, 108, 40, 0.55)', 1);
      g.restore();
    }
    // face disc
    const disc = g.createRadialGradient(-4, -15, 2, 0, -10, 16);
    disc.addColorStop(0, '#d59246');
    disc.addColorStop(0.62, '#a8662d');
    disc.addColorStop(1, '#7c451f');
    circle(g, 0, -10, 15.5, disc, '#613616', 1.8);
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9 + 0.3;
      circle(g, Math.cos(a) * 9.8, -10 + Math.sin(a) * 9.8, 1.15, 'rgba(255, 224, 156, 0.4)');
    }
    const blink = Math.sin(t * 1.35 + phase * 1.3) > 0.965;
    if (blink) {
      g.strokeStyle = '#24140b'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-8.4, -11.5); g.lineTo(-3.6, -10.6); g.moveTo(3.6, -10.6); g.lineTo(8.4, -11.5); g.stroke();
    } else {
      plantEyes(g, -6, 6, -11.4, 3.1, '#24140b');
    }
    ellipse(g, -9.8, -6.3, 3.4, 1.9, 0, 'rgba(255, 130, 110, 0.28)');
    ellipse(g, 9.8, -6.3, 3.4, 1.9, 0, 'rgba(255, 130, 110, 0.28)');
    g.beginPath();
    g.arc(0, -7.4, 4.4, 0.25, Math.PI - 0.25);
    g.strokeStyle = '#3a2110'; g.lineWidth = 1.7; g.lineCap = 'round'; g.stroke();
    if (pulse > 0) {
      g.globalAlpha = Math.min(1, pulse * 2.4) * 0.8;
      sunIcon(g, Math.sin(t * 2.1 + phase) * 14, -52 - (0.3 - pulse) * 30, 7, 0.9);
    }
    g.restore();
  }

  function spitterHead(g, colors, fire = 0, icy = false) {
    const { body, light, dark, accent, eye = '#172a1c' } = colors;
    // leaf collar
    for (let i = 0; i < 7; i++) {
      const a = -2.55 + i * 0.86;
      g.save();
      g.translate(Math.cos(a) * 8, 5 + Math.sin(a) * 7);
      g.rotate(a);
      leaf(g, 0, 0, 25, 8.5, 0, i % 2 ? dark : '#2f7d55', '#123a2b', 1.2);
      g.restore();
    }
    // bud crown
    for (const [ang, len, colr] of [[-1.22, 17, accent], [-0.36, 20, accent], [0.15, 15, body]]) {
      g.save();
      g.translate(-1, -15);
      g.rotate(ang * 0.4 - 0.15);
      leaf(g, 0, 0, len, 6.5, ang, colr, 'rgba(80, 50, 18, 0.5)', 1.1);
      g.restore();
    }
    // head
    const hg = g.createRadialGradient(-7, -9, 2, 0, 0, 27);
    hg.addColorStop(0, light);
    hg.addColorStop(0.52, body);
    hg.addColorStop(1, dark);
    ellipse(g, 0, 0, 24, 22.5, -0.06, hg, 'rgba(10, 38, 26, 0.85)', 2);
    // scales/ridges
    g.strokeStyle = hexA(dark, 0.55);
    g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(-9 + i * 2, 4, 15 - i * 2.4, -1.9, -0.35);
      g.stroke();
    }
    // cheek dots
    circle(g, -12, 7, 1.8, hexA(light, 0.7));
    circle(g, -5, 11, 1.2, hexA(light, 0.55));
    // snout
    const sx = 8, sy = -3;
    g.save();
    g.translate(sx, sy);
    const sg = g.createLinearGradient(0, -11, 0, 11);
    sg.addColorStop(0, light);
    sg.addColorStop(0.45, body);
    sg.addColorStop(1, dark);
    g.beginPath();
    g.moveTo(0, -12);
    g.quadraticCurveTo(20, -12.5, 28, -6.5);
    g.quadraticCurveTo(34, -1, 28, 5.5);
    g.quadraticCurveTo(19, 11.5, 0, 11);
    g.closePath();
    g.fillStyle = sg;
    g.fill();
    g.strokeStyle = 'rgba(9, 36, 24, 0.85)';
    g.lineWidth = 2;
    g.stroke();
    // muzzle
    ellipse(g, 28.5, 0, 7.5, 9.4, 0, '#0c1a14', 'rgba(8, 28, 20, 0.92)', 2);
    glow(g, 29, 0, 13 + fire * 20, icy ? '143, 233, 253' : '255, 207, 120', 0.3 + fire * 2.2);
    if (fire > 0) {
      g.globalAlpha = Math.min(1, fire * 7);
      g.fillStyle = icy ? '#d9f9ff' : '#fff0b4';
      ellipse(g, 31 + fire * 15, 0, 5 + fire * 13, 3.2 + fire * 7, 0, icy ? 'rgba(190, 243, 255, 0.78)' : 'rgba(255, 228, 154, 0.8)');
      g.globalAlpha = 1;
    }
    g.strokeStyle = hexA(light, 0.65);
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(4, -7.5);
    g.quadraticCurveTo(14, -8, 21, -4.6);
    g.stroke();
    g.restore();
    // eyes
    const blink = Math.sin(performanceNow() * 0.0011 + (p0Phase || 0)) > 0.97;
    if (blink) {
      g.strokeStyle = eye; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-10.5, -4.5); g.lineTo(-3.5, -3.5); g.moveTo(2, -5.5); g.lineTo(9, -4.5); g.stroke();
    } else {
      ellipse(g, -7, -4.5, 4.2, 5.2, 0, eye);
      ellipse(g, 5.5, -5.4, 4.2, 5.2, 0, eye);
      circle(g, -8.3, -6.2, 1.35, 'rgba(255,255,255,0.78)');
      circle(g, 4.2, -7.1, 1.35, 'rgba(255,255,255,0.78)');
    }
    // brow
    g.strokeStyle = hexA(dark, 0.9); g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-12, -11.5); g.lineTo(-2.5, -9.4); g.moveTo(1, -10.4); g.lineTo(9.5, -12); g.stroke();
  }
  let p0Phase = 0;
  let _perfNow = 0;
  function performanceNow() { return _perfNow || (typeof performance !== 'undefined' ? performance.now() : Date.now()); }

  function paintThornspitter(g, p, t) {
    const phase = p.phase || 0;
    const fire = Math.min(1, (p.fireAnim || 0) / 0.18);
    const bob = Math.sin(t * 1.8 + phase) * 1.2;
    drawShadow(g, 0, 35, 30, 9);
    leaf(g, -6, 30, 30, 11, 2.58, '#2f7d55', '#123f2f', 1.3);
    leaf(g, 7, 29, 28, 10, 0.48, '#3b9e68', '#123f2f', 1.3);
    g.beginPath();
    g.moveTo(0, 31); g.bezierCurveTo(-5, 22, -2, 13, 0, 7);
    g.strokeStyle = '#3a8e5e'; g.lineWidth = 7; g.lineCap = 'round'; g.stroke();
    g.save();
    g.translate(-fire * 6 + Math.sin(t * 1.4 + phase) * 1.6, bob + 6 - fire * 1.5);
    g.rotate(-0.3 + Math.sin(t * 1.2 + phase) * 0.03 - fire * 0.05);
    p0Phase = phase;
    spitterHead(g, { body: '#55b673', light: '#a4e29b', dark: '#1d5a3e', accent: '#ffd166', eye: '#152a1b' }, fire, false);
    g.restore();
  }

  function paintBarkwall(g, p, t) {
    const ratio = p.maxHp ? p.hp / p.maxHp : 1;
    const phase = p.phase || 0;
    const breathe = Math.sin(t * 1.1 + phase) * 1.0;
    drawShadow(g, 0, 35, 35, 10);
    g.save();
    g.translate(0, breathe);
    // root feet
    for (const [x, rot] of [[-24, 0.15], [24, -0.15], [-13, 0.25], [14, -0.24]]) {
      leaf(g, x * 0.8, 26, 26, 10, Math.PI / 2 + rot, '#5e422d', 'rgba(22, 14, 9, 0.8)', 1.4);
    }
    // trunk body
    const tg = g.createLinearGradient(-28, -44, 27, 32);
    tg.addColorStop(0, '#b17f52');
    tg.addColorStop(0.48, '#8d603e');
    tg.addColorStop(1, '#5a3c29');
    g.beginPath();
    g.moveTo(-29, 27);
    g.bezierCurveTo(-37, 6, -30, -30, -18, -40);
    g.bezierCurveTo(-8, -48, 12, -47, 22, -39);
    g.bezierCurveTo(33, -27, 37, 6, 28, 27);
    g.quadraticCurveTo(0, 38, -29, 27);
    g.closePath();
    g.fillStyle = tg;
    g.fill();
    g.strokeStyle = 'rgba(32, 20, 12, 0.9)';
    g.lineWidth = 2.2;
    g.stroke();
    // bark grooves
    g.strokeStyle = 'rgba(56, 34, 20, 0.55)';
    g.lineWidth = 1.6;
    for (const [x1, x2, y1, y2, bend] of [[-21, -18, 18, -28, -8], [-10, -7, 21, -36, -5], [13, 16, 25, -32, 7], [23, 22, 16, -20, 5]]) {
      g.beginPath();
      g.moveTo(x1, y1);
      g.quadraticCurveTo(bend, (y1 + y2) / 2, x2, y2);
      g.stroke();
    }
    // moss cap
    for (const [x, y, rx, ry, col] of [[-22, -35, 15, 9, '#3f7d52'], [-4, -43, 16, 9, '#4c9461'], [14, -40, 15, 9, '#3e8456'], [25, -31, 11, 7, '#356f4a']]) {
      ellipse(g, x, y, rx, ry, -0.25, col, 'rgba(18, 50, 34, 0.55)', 1.3);
    }
    for (let i = 0; i < 5; i++) {
      leaf(g, -24 + i * 12, -43 - (i % 2) * 3, 13, 4.5, -1.5 + i * 0.35, 'rgba(120, 190, 124, 0.65)');
    }
    // small flower
    circle(g, -2, -48, 3.2, '#ffe3a1');
    for (let i = 0; i < 5; i++) circle(g, -2 + Math.cos(i * TAU / 5) * 4.4, -48 + Math.sin(i * TAU / 5) * 4.4, 2.2, '#f7c95e');
    circle(g, -2, -48, 2.1, '#c88333');
    // face
    const blink = Math.sin(t * 1.05 + phase) > 0.972;
    if (blink) {
      g.strokeStyle = '#22140b'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-16, -7); g.lineTo(-7, -5.4); g.moveTo(8, -5.4); g.lineTo(17, -7); g.stroke();
    } else {
      plantEyes(g, -11, 12, -6.5, 4.2, '#22140b', 'rgba(255, 239, 200, 0.72)');
      ellipse(g, -11, -13, 6, 2.2, -0.25, 'rgba(40, 25, 14, 0.65)');
      ellipse(g, 12, -13, 6, 2.2, 0.25, 'rgba(40, 25, 14, 0.65)');
    }
    ellipse(g, -21, 1, 4.5, 2.5, 0, 'rgba(214, 128, 92, 0.28)');
    ellipse(g, 22, 1, 4.5, 2.5, 0, 'rgba(214, 128, 92, 0.28)');
    // mouth
    g.beginPath();
    g.moveTo(-5, 7);
    g.quadraticCurveTo(0, 11, 6, 7);
    g.strokeStyle = '#2a180c'; g.lineWidth = 2.1; g.lineCap = 'round'; g.stroke();
    // damage cracks
    const cracks = ratio < 0.7 ? (ratio < 0.35 ? 4 : 2) : 0;
    g.strokeStyle = 'rgba(32, 20, 11, 0.9)';
    g.lineWidth = 1.8;
    for (let i = 0; i < cracks; i++) {
      const cx = -17 + i * 12, cy = -29 + (i % 2) * 38;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + 4, cy + 7);
      g.lineTo(cx - 2, cy + 12);
      g.lineTo(cx + 3, cy + 19);
      g.stroke();
    }
    g.restore();
  }

  function paintFrostbud(g, p, t) {
    const phase = p.phase || 0;
    const fire = Math.min(1, (p.fireAnim || 0) / 0.18);
    const bob = Math.sin(t * 1.6 + phase) * 1.4;
    drawShadow(g, 0, 35, 28, 8);
    glow(g, 0, -12 + bob, 45, '143, 233, 253', 0.14 + (p.coldGlow || 0) * 0.3);
    leaf(g, -6, 30, 29, 10, 2.55, '#2a6d78', '#0f3642', 1.3);
    leaf(g, 6, 29, 27, 9.5, 0.5, '#3a8c98', '#0f3642', 1.3);
    g.beginPath();
    g.moveTo(0, 31); g.quadraticCurveTo(-3, 16, 0, 6);
    g.strokeStyle = '#3f8b97'; g.lineWidth = 6.5; g.lineCap = 'round'; g.stroke();
    g.save();
    g.translate(Math.sin(t * 1.3 + phase) * 2, bob);
    g.rotate(Math.sin(t * 1.1 + phase) * 0.03 - fire * 0.03);
    // crystalline petals
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + 0.2;
      const len = i % 2 === 0 ? 27 : 22;
      g.save();
      g.rotate(a);
      g.translate(0, -10);
      const pg = g.createLinearGradient(0, -len, 0, 0);
      pg.addColorStop(0, i % 2 ? '#e6fbff' : '#a9ecfb');
      pg.addColorStop(1, '#5aa9c4');
      g.beginPath();
      g.moveTo(0, 4);
      g.lineTo(-6, -10);
      g.lineTo(0, -len);
      g.lineTo(6, -10);
      g.closePath();
      g.fillStyle = pg;
      g.fill();
      g.strokeStyle = 'rgba(20, 76, 96, 0.75)';
      g.lineWidth = 1.3;
      g.stroke();
      g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -len + 4);
      g.strokeStyle = 'rgba(255, 255, 255, 0.55)'; g.lineWidth = 1; g.stroke();
      g.restore();
    }
    // centre
    const cg = g.createRadialGradient(-4, -14, 2, 0, -10, 17);
    cg.addColorStop(0, '#f2fdff');
    cg.addColorStop(0.4, '#aeeaf8');
    cg.addColorStop(1, '#4d98b6');
    circle(g, 0, -10, 15, cg, '#235a72', 1.8);
    p0Phase = phase;
    const blink = Math.sin(t * 1.2 + phase) > 0.972;
    if (blink) {
      g.strokeStyle = '#123544'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-8, -11); g.lineTo(-3, -10); g.moveTo(3, -10); g.lineTo(8, -11); g.stroke();
    } else {
      plantEyes(g, -6, 6, -11, 3.1, '#123544', 'rgba(255,255,255,0.85)');
    }
    g.beginPath();
    g.arc(0, -7.4, 3.8, 0.25, Math.PI - 0.25);
    g.strokeStyle = '#1a4b5d'; g.lineWidth = 1.6; g.stroke();
    // snowflake sparkles
    for (let i = 0; i < 3; i++) {
      const sx = Math.sin(t * 0.9 + i * 2.1 + phase) * 26;
      const sy = -30 - ((t * 9 + i * 17) % 26);
      g.strokeStyle = `rgba(214, 250, 255, ${0.35 + 0.3 * Math.sin(t * 3 + i)})`;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(sx - 3, sy); g.lineTo(sx + 3, sy); g.moveTo(sx, sy - 3); g.lineTo(sx, sy + 3); g.stroke();
    }
    if (fire > 0) {
      glow(g, 46, -4, 22, '143, 233, 253', fire * 0.8);
    }
    g.restore();
  }

  function paintTwinspike(g, p, t) {
    const phase = p.phase || 0;
    p0Phase = phase;
    const fire = Math.min(1, (p.fireAnim || 0) / 0.18);
    const bob = Math.sin(t * 1.85 + phase) * 1.2;
    drawShadow(g, 0, 35, 32, 9);
    leaf(g, -6, 31, 31, 11, 2.56, '#2f7d55', '#123f2f', 1.3);
    leaf(g, 7, 30, 29, 10, 0.46, '#3da06a', '#123f2f', 1.3);
    g.beginPath();
    g.moveTo(0, 32); g.lineTo(-1, 13);
    g.strokeStyle = '#3a8e5e'; g.lineWidth = 8; g.lineCap = 'round'; g.stroke();
    g.beginPath();
    g.moveTo(-1, 17); g.quadraticCurveTo(-13, 9, -15, -2);
    g.strokeStyle = '#3a8e5e'; g.lineWidth = 6; g.lineCap = 'round'; g.stroke();
    g.beginPath();
    g.moveTo(-1, 18); g.quadraticCurveTo(12, 11, 14, 1);
    g.strokeStyle = '#4aa66f'; g.lineWidth = 6; g.lineCap = 'round'; g.stroke();
    const cols = { body: '#7bb85a', light: '#d7e985', dark: '#285635', accent: '#ffd05c', eye: '#1a2b16' };
    g.save();
    g.translate(-13, -3 + bob);
    g.rotate(-0.24);
    g.scale(0.7, 0.7);
    spitterHead(g, cols, fire * (p.altFire || 0), false);
    g.restore();
    g.save();
    g.translate(10, 5 + bob * 1.1);
    g.rotate(-0.16);
    g.scale(0.76, 0.76);
    spitterHead(g, cols, fire * (p.altFire === 0.6 ? 0.4 : 1), false);
    g.restore();
    g.restore();
  }

  function paintEmberpod(g, p, t) {
    const phase = p.phase || 0;
    const maxFuse = p.maxFuse || 0.95;
    const fuse = p.fuse == null ? 0.6 : p.fuse;
    const urgency = Math.max(0, 1 - fuse / maxFuse);
    const shake = Math.sin(t * (9 + urgency * 22) + phase) * (0.6 + urgency * 1.8);
    drawShadow(g, 0, 34, 29, 9);
    glow(g, 0, 4, 42 + urgency * 8, '255, 138, 92', 0.15 + urgency * 0.32);
    leaf(g, -8, 29, 28, 10, 2.58, '#2f7d55', '#123f2f', 1.3);
    leaf(g, 7, 28, 27, 10, 0.48, '#3b9e68', '#123f2f', 1.3);
    leaf(g, 30, 27, 22, 8, -0.2, '#2f7d55', '#123f2f', 1.2);
    g.save();
    g.translate(shake, Math.sin(t * 1.6 + phase) * 1);
    // stem
    g.beginPath(); g.moveTo(0, -22); g.quadraticCurveTo(-3, -30, 2, -38);
    g.strokeStyle = '#4a6a36'; g.lineWidth = 4; g.lineCap = 'round'; g.stroke();
    // flame
    const flick = 0.7 + 0.3 * Math.sin(t * 12 + phase);
    glow(g, 2 + Math.sin(t * 7) * 1.5, -46, 18 + urgency * 8, '255, 170, 80', 0.3 + urgency * 0.3);
    g.beginPath();
    g.moveTo(2, -36);
    g.bezierCurveTo(-7 * flick, -44, -1, -52 - urgency * 3, 3 + Math.sin(t * 9 + phase) * 2.5, -58 - flick * 5);
    g.bezierCurveTo(7, -50, 11 * flick, -43, 2, -36);
    g.closePath();
    const fg = g.createLinearGradient(0, -58, 0, -34);
    fg.addColorStop(0, '#fff2b0');
    fg.addColorStop(0.5, '#ffb454');
    fg.addColorStop(1, '#eb6c42');
    g.fillStyle = fg;
    g.fill();
    // pod body
    const pg = g.createRadialGradient(-9, 0, 3, 0, 8, 33);
    pg.addColorStop(0, '#ffb08a');
    pg.addColorStop(0.36, '#e7614e');
    pg.addColorStop(0.8, '#a52d36');
    pg.addColorStop(1, '#6d1f2d');
    g.beginPath();
    g.moveTo(0, -24);
    g.bezierCurveTo(20, -20, 30, 0, 26, 17);
    g.bezierCurveTo(21, 32, -20, 33, -26, 17);
    g.bezierCurveTo(-31, 0, -21, -21, 0, -24);
    g.closePath();
    g.fillStyle = pg;
    g.fill();
    g.strokeStyle = 'rgba(52, 14, 18, 0.85)';
    g.lineWidth = 2;
    g.stroke();
    // ridges
    g.strokeStyle = 'rgba(88, 22, 26, 0.5)';
    g.lineWidth = 1.7;
    for (const x of [-13, -4, 5, 14]) {
      g.beginPath();
      g.moveTo(x * 0.45, -21);
      g.quadraticCurveTo(x * 1.5, 6, x, 27);
      g.stroke();
    }
    // ember cracks
    g.strokeStyle = `rgba(255, 214, 126, ${0.35 + urgency * 0.5})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-18, 4); g.lineTo(-11, 8); g.lineTo(-15, 15); g.lineTo(-8, 19);
    g.moveTo(16, -4); g.lineTo(10, 2); g.lineTo(15, 9);
    g.stroke();
    // face
    const blink = Math.sin(t * 1.3 + phase) > 0.975;
    if (blink) {
      g.strokeStyle = '#2c1210'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-10, 3); g.lineTo(-4, 4); g.moveTo(4, 4); g.lineTo(10, 3); g.stroke();
    } else {
      plantEyes(g, -7, 7, 4, 3.3, '#2c1210', 'rgba(255, 243, 206, 0.82)');
      g.strokeStyle = '#3a1512'; g.lineWidth = 1.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-12, -2); g.lineTo(-3, 0); g.moveTo(3, 0); g.lineTo(12, -2); g.stroke();
    }
    g.beginPath();
    g.moveTo(-4, 14); g.quadraticCurveTo(0, 17, 4, 14);
    g.strokeStyle = '#3a1512'; g.lineWidth = 1.7; g.lineCap = 'round'; g.stroke();
    ellipse(g, -15, 10, 4, 2.1, 0, 'rgba(255, 160, 120, 0.3)');
    ellipse(g, 15, 10, 4, 2.1, 0, 'rgba(255, 160, 120, 0.3)');
    g.restore();
  }

  const PLANT_PAINTERS = {
    sunbloom: paintSunbloom,
    thornspitter: paintThornspitter,
    barkwall: paintBarkwall,
    frostbud: paintFrostbud,
    twinspike: paintTwinspike,
    emberpod: paintEmberpod,
  };

  function paintPlant(g, p, t) {
    _perfNow = t * 1000 + 9000;
    const fn = PLANT_PAINTERS[p.type];
    if (fn) fn(g, p, t);
  }

  function buildSeedIcons() {
    const out = {};
    for (const type of D.SEED_ORDER) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      g.save();
      g.translate(64, 90);
      g.scale(0.93, 0.93);
      paintPlant(g, { type, phase: 0.9, fireAnim: 0, prodPulse: 0, fuse: 0.6, maxFuse: 0.95, coldGlow: 0 }, 0.7);
      g.restore();
      out[type] = c;
    }
    return out;
  }

  function drawSeedIcon(ctx, type, x, y, size) {
    const icon = seedIcons[type];
    if (icon) ctx.drawImage(icon, x, y, size, size);
  }

  function drawPlant(ctx, p, t, opts = {}) {
    const alpha = opts.alpha == null ? 1 : opts.alpha;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(p.x, p.y);
    paintPlant(ctx, p, t);
    if (p.flash > 0) {
      ctx.globalAlpha = Math.min(0.55, p.flash * 5) * alpha;
      ellipse(ctx, 0, -10, 40, 44, 0, '#fff5d8');
    }
    ctx.restore();
    if (!opts.noBar && p.hp != null && p.maxHp && p.hp < p.maxHp) {
      const ratio = Math.max(0, p.hp / p.maxHp);
      bar(ctx, p.x - 23, p.y - 65, 46, 6, ratio, ratio < 0.35 ? '#ff7a90' : '#ffcf66', ratio < 0.35 ? '#ffb454' : '#8be0b0');
    }
  }

  // -------------------------------------------------------------------------
  // Rotlings (enemies) — facing left
  // -------------------------------------------------------------------------
  function paintMossling(g, e, t) {
    const phase = e.phase || 0;
    const walk = Math.sin(t * 6.4 + phase) * (e.attacking ? 0.5 : 1);
    const bob = Math.sin(t * 6.4 + phase * 1.2) * (e.attacking ? 0.6 : 1.6);
    drawShadow(g, 0, 31, 27, 8);
    g.save();
    g.translate(e.attacking ? -2 + Math.sin(t * 14 + phase) * 1.4 : 0, 1.5 + bob);
    // feet
    ellipse(g, -11 + walk * 4, 27, 8, 4.5, 0, '#33442a');
    ellipse(g, 10 - walk * 4, 27, 8, 4.5, 0, '#3a4d2e');
    // back arm
    ellipse(g, 21, 9 + walk * 2, 6, 8, 0.4, '#405c33');
    // body
    const bg = g.createLinearGradient(-16, -8, 17, 24);
    bg.addColorStop(0, '#6d874d');
    bg.addColorStop(0.55, '#4b6639');
    bg.addColorStop(1, '#2d4228');
    ellipse(g, 0, 10, 20, 18, 0, bg, 'rgba(15, 28, 16, 0.8)', 1.8);
    ellipse(g, 5, 15, 10, 9, 0, 'rgba(163, 192, 118, 0.22)');
    // little belly leaf
    leaf(g, 7, 22, 15, 5.5, 2.5, '#547c45');
    // cap
    const cg = g.createLinearGradient(-24, -28, 20, 8);
    cg.addColorStop(0, '#66b58e');
    cg.addColorStop(0.48, '#3c8a71');
    cg.addColorStop(1, '#215349');
    g.beginPath();
    g.moveTo(-29, 0);
    g.bezierCurveTo(-28, -24, -9, -35, 0, -33);
    g.bezierCurveTo(14, -34, 30, -19, 29, 0);
    g.bezierCurveTo(22, 7, 8, 5, 0, 6);
    g.bezierCurveTo(-10, 6, -22, 7, -29, 0);
    g.closePath();
    g.fillStyle = cg;
    g.fill();
    g.strokeStyle = 'rgba(9, 38, 34, 0.88)';
    g.lineWidth = 2;
    g.stroke();
    // gills under cap
    g.strokeStyle = 'rgba(14, 44, 41, 0.55)';
    g.lineWidth = 1.4;
    for (let i = -3; i <= 3; i++) {
      g.beginPath(); g.moveTo(i * 5, 5.5); g.lineTo(i * 3.2, -2); g.stroke();
    }
    // spots
    for (const [sx, sy, rx, ry, a] of [[-14, -16, 6, 4.4, -0.3], [3, -24, 7, 4.6, 0.1], [15, -12, 5, 3.7, 0.5], [-3, -11, 3, 2.2, 0]]) {
      ellipse(g, sx, sy, rx, ry, a, 'rgba(191, 241, 198, 0.78)');
      ellipse(g, sx - 1, sy - 1, rx * 0.45, ry * 0.45, a, 'rgba(240, 255, 235, 0.5)');
    }
    // tiny sprout
    g.strokeStyle = '#7fb36d'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(3, -33); g.quadraticCurveTo(8, -40, 12, -41); g.stroke();
    leaf(g, 11, -41, 12, 4.5, -0.8, '#8fce7d');
    leaf(g, 11, -41, 10, 4, -0.2, '#6bb263');
    // glowing eyes
    g.save();
    glow(g, -10, 8, 15, '255, 217, 130', 0.35);
    glow(g, 6, 8, 14, '255, 217, 130', 0.3);
    ellipse(g, -9, 8, 4.4, 5.2, 0, '#ffdd8a', 'rgba(40, 24, 8, 0.85)', 1.4);
    ellipse(g, 6.5, 8, 4.4, 5.2, 0, '#ffdd8a', 'rgba(40, 24, 8, 0.85)', 1.4);
    circle(g, -10, 8.7, 2, '#2a1b0c');
    circle(g, 5.5, 8.7, 2, '#2a1b0c');
    circle(g, -10.6, 7.5, 0.8, 'rgba(255,255,255,0.8)');
    g.restore();
    // mouth
    g.strokeStyle = '#26301b'; g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-7, 17); g.quadraticCurveTo(-1, 20 + (e.attacking ? 2 : 0), 5, 17);
    g.stroke();
    // front arm
    ellipse(g, -21, 15 + walk * 2, 6, 7.5, -0.4, '#4c6a39', 'rgba(16, 30, 18, 0.6)', 1.2);
    g.restore();
  }

  function paintSkitter(g, e, t) {
    const phase = e.phase || 0;
    const run = Math.sin(t * 15 + phase);
    const bob = Math.abs(Math.sin(t * 15 + phase)) * 2.6;
    g.save();
    g.translate(0, bob * 0.3);
    drawShadow(g, 0, 29, 23, 6.5);
    g.rotate(-0.08 + (e.attacking ? 0.05 : 0));
    // legs
    g.strokeStyle = '#3c2b55'; g.lineWidth = 3.2; g.lineCap = 'round';
    const legs = [[-5, 8, -17, 28], [4, 8, 13, 28], [11, 4, 24, 25], [-11, 4, -25, 24]];
    legs.forEach(([x1, y1, x2, y2], i) => {
      const k = i % 2 === 0 ? run : -run;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo((x1 + x2) / 2 + k * 4, (y1 + y2) / 2 - 4);
      g.lineTo(x2 + k * 7, y2);
      g.stroke();
    });
    // body
    const bg = g.createLinearGradient(-18, -24, 24, 16);
    bg.addColorStop(0, '#a78bfa');
    bg.addColorStop(0.45, '#7155c4');
    bg.addColorStop(1, '#3c2c74');
    ellipse(g, 1, -2, 23, 15, 0.08, bg, 'rgba(18, 12, 44, 0.9)', 2);
    ellipse(g, 4, -6, 14, 7, 0.1, 'rgba(218, 200, 255, 0.2)');
    // thorny back
    for (const [sx, sy, ang, len] of [[6, -15, -1.15, 13], [15, -11, -0.75, 12], [-3, -16, -1.45, 10]]) {
      g.save(); g.translate(sx, sy); g.rotate(ang);
      g.beginPath(); g.moveTo(-4, 0); g.lineTo(len, 1.5); g.lineTo(-2, 4); g.closePath();
      g.fillStyle = '#d8c8ff'; g.fill(); g.strokeStyle = 'rgba(50, 31, 94, 0.8)'; g.lineWidth = 1.2; g.stroke();
      g.restore();
    }
    // tail
    g.strokeStyle = '#5a3fa0'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(20, 1); g.quadraticCurveTo(34, -2 + run * 3, 31, -14); g.stroke();
    circle(g, 31, -15, 4, '#c4b5fd', 'rgba(44, 27, 88, 0.8)', 1.2);
    // head
    const hg = g.createRadialGradient(-24, -19, 1, -18, -9, 17);
    hg.addColorStop(0, '#e0d6ff');
    hg.addColorStop(0.45, '#9e85ea');
    hg.addColorStop(1, '#5a43a2');
    ellipse(g, -18, -9, 14, 11, -0.16, hg, 'rgba(22, 13, 48, 0.9)', 2);
    // antennae
    g.strokeStyle = '#c4b5fd'; g.lineWidth = 1.7;
    g.beginPath(); g.moveTo(-20, -19); g.quadraticCurveTo(-27, -30, -34, -28); g.stroke();
    g.beginPath(); g.moveTo(-13, -20); g.quadraticCurveTo(-14, -32, -22, -35); g.stroke();
    circle(g, -34, -28, 2.6, '#ffd166'); circle(g, -22, -35, 2.3, '#ffd166');
    // eyes
    glow(g, -24, -11, 11, '255, 196, 240', 0.3);
    ellipse(g, -24, -11, 3.5, 4.4, -0.15, '#ffdcfa', 'rgba(50, 24, 70, 0.9)', 1.2);
    ellipse(g, -15, -13, 3.1, 3.9, -0.15, '#ffdcfa', 'rgba(50, 24, 70, 0.9)', 1.2);
    circle(g, -24.5, -10.5, 1.6, '#3a1640'); circle(g, -15.5, -12.5, 1.4, '#3a1640');
    // fang
    g.fillStyle = '#f4f0ff';
    g.beginPath(); g.moveTo(-28, -3); g.lineTo(-26, 4); g.lineTo(-22, -2); g.closePath(); g.fill();
    g.restore();
  }

  function paintBulwark(g, e, t) {
    const phase = e.phase || 0;
    const walk = Math.sin(t * 4.2 + phase);
    const bob = Math.abs(Math.sin(t * 4.2 + phase)) * 1.4;
    drawShadow(g, 0, 32, 34, 10);
    g.save();
    g.translate(e.attacking ? -1.5 + Math.sin(t * 8) * 1 : 0, bob * 0.5);
    // feet
    for (const [x, ph] of [[-18, 0], [15, Math.PI]]) {
      const s = Math.sin(t * 4.2 + phase + ph);
      ellipse(g, x + s * 3, 29, 11, 6, 0, '#3d2f23', 'rgba(15, 10, 8, 0.7)', 1.2);
    }
    // body shell
    const bg = g.createLinearGradient(-22, -34, 28, 30);
    bg.addColorStop(0, '#b58a5d');
    bg.addColorStop(0.45, '#80603f');
    bg.addColorStop(1, '#433024');
    g.beginPath();
    g.moveTo(-28, 15);
    g.bezierCurveTo(-38, -8, -24, -34, 2, -34);
    g.bezierCurveTo(24, -35, 36, -13, 31, 12);
    g.bezierCurveTo(27, 29, -18, 31, -28, 15);
    g.closePath();
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = 'rgba(20, 13, 9, 0.9)';
    g.lineWidth = 2.4;
    g.stroke();
    // shell plates / ridges
    g.strokeStyle = 'rgba(48, 31, 19, 0.55)';
    g.lineWidth = 2;
    for (const [x, y1, y2] of [[6, -31, 24], [19, -25, 18], [-5, -33, 25]]) {
      g.beginPath(); g.moveTo(x, y1); g.quadraticCurveTo(x + 6, (y1 + y2) / 2, x - 1, y2); g.stroke();
    }
    // mossy back
    for (const [x, y, rx, ry, col] of [[8, -31, 15, 7, '#4f8c59'], [20, -22, 11, 7, '#3e7c50'], [-4, -32, 10, 6, '#63a06a'], [27, -10, 8, 6, '#356e48']]) {
      ellipse(g, x, y, rx, ry, -0.2, col, 'rgba(18, 43, 30, 0.45)', 1.1);
    }
    // tiny mushrooms
    for (const [x, y] of [[15, -34], [26, -26]]) {
      g.strokeStyle = '#d9cdb0'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x, y); g.stroke();
      ellipse(g, x, y, 4.6, 2.7, 0, '#e6d6b1', 'rgba(70, 50, 30, 0.6)', 1);
    }
    // front shield plate (left)
    const sg = g.createLinearGradient(-38, -22, -14, 24);
    sg.addColorStop(0, '#d7b180');
    sg.addColorStop(0.5, '#98714a');
    sg.addColorStop(1, '#5e422c');
    g.beginPath();
    g.moveTo(-21, -27);
    g.bezierCurveTo(-38, -23, -44, -4, -43, 9);
    g.bezierCurveTo(-40, 22, -27, 28, -16, 23);
    g.bezierCurveTo(-23, 8, -25, -10, -21, -27);
    g.closePath();
    g.fillStyle = sg;
    g.fill();
    g.strokeStyle = 'rgba(26, 16, 10, 0.9)';
    g.lineWidth = 2.2;
    g.stroke();
    g.strokeStyle = 'rgba(250, 222, 170, 0.35)';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-25, -21); g.quadraticCurveTo(-36, -13, -39, 1); g.stroke();
    // gold studs
    for (const [x, y] of [[-37, -7], [-32, -18], [-38, 8]]) circle(g, x, y, 2.1, '#ffd88d', 'rgba(80, 50, 18, 0.8)', 1);
    // face under shelf
    g.save();
    glow(g, -18, -4, 16, '255, 179, 88', 0.25);
    ellipse(g, -17, -5, 3.6, 4.2, 0, '#ffd07b', 'rgba(40, 22, 8, 0.9)', 1.3);
    ellipse(g, -6, -6, 3.4, 4.1, 0, '#ffd07b', 'rgba(40, 22, 8, 0.9)', 1.3);
    circle(g, -17.5, -4.6, 1.6, '#2a180a'); circle(g, -6.5, -5.6, 1.5, '#2a180a');
    g.restore();
    // heavy brow
    g.strokeStyle = '#4f3824'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-24, -11); g.lineTo(-4, -8); g.stroke();
    // tusks
    for (const [x, y, r] of [[-13, 8, -0.4], [-4, 9, 0.2]]) {
      g.save(); g.translate(x, y); g.rotate(r);
      g.beginPath(); g.moveTo(-3, 0); g.lineTo(0, 10); g.lineTo(4, -1); g.closePath();
      g.fillStyle = '#f3e3bf'; g.fill(); g.strokeStyle = 'rgba(70, 45, 25, 0.65)'; g.lineWidth = 1; g.stroke();
      g.restore();
    }
    // arm/leg on back
    ellipse(g, 26, 8, 8, 10, 0.25, '#624a33', 'rgba(20, 13, 9, 0.75)', 1.3);
    g.restore();
  }

  function paintGoliath(g, e, t) {
    const phase = e.phase || 0;
    const walk = Math.sin(t * 3.1 + phase);
    const bob = Math.abs(Math.sin(t * 3.1 + phase)) * 1.8;
    drawShadow(g, 0, 36, 46, 13);
    g.save();
    g.translate(e.attacking ? -3 + Math.sin(t * 6 + phase) * 2 : 0, bob * 0.4);
    // feet
    ellipse(g, -22 + walk * 4, 34, 15, 7, 0, '#3e2e22', 'rgba(12, 8, 6, 0.7)', 1.4);
    ellipse(g, 19 - walk * 4, 34, 15, 7, 0, '#4a3627', 'rgba(12, 8, 6, 0.7)', 1.4);
    // back arm
    g.strokeStyle = '#4e3b2a'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(26, -24); g.quadraticCurveTo(43, -8, 32, 12); g.stroke();
    g.strokeStyle = 'rgba(255, 180, 96, 0.2)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(29, -22); g.quadraticCurveTo(42, -8, 32, 10); g.stroke();
    // torso
    const bg = g.createLinearGradient(-30, -62, 34, 34);
    bg.addColorStop(0, '#7a5d44');
    bg.addColorStop(0.4, '#564232');
    bg.addColorStop(1, '#2e2520');
    g.beginPath();
    g.moveTo(-33, 22);
    g.bezierCurveTo(-49, -4, -42, -48, -21, -58);
    g.bezierCurveTo(-6, -68, 22, -64, 33, -44);
    g.bezierCurveTo(48, -18, 41, 12, 30, 27);
    g.bezierCurveTo(6, 39, -18, 36, -33, 22);
    g.closePath();
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = 'rgba(14, 10, 8, 0.92)';
    g.lineWidth = 2.6;
    g.stroke();
    // bark texture
    g.strokeStyle = 'rgba(30, 20, 14, 0.55)'; g.lineWidth = 2;
    for (const [x, y1, y2, b] of [[-20, 25, -35, 8], [-7, 30, -42, 5], [9, 32, -46, -5], [22, 25, -35, -7], [31, 12, -22, -4]]) {
      g.beginPath(); g.moveTo(x, y1); g.quadraticCurveTo(x + b, (y1 + y2) / 2, x + b * 0.2, y2); g.stroke();
    }
    // moss shoulders
    for (const [x, y, rx, ry, col] of [[-25, -53, 19, 10, '#4a8454'], [5, -61, 12, 8, '#5c9a63'], [30, -41, 13, 10, '#3d774b'], [-35, -28, 10, 12, '#356c44']]) {
      ellipse(g, x, y, rx, ry, -0.25, col, 'rgba(15, 38, 26, 0.5)', 1.3);
    }
    // ember cracks
    g.strokeStyle = 'rgba(255, 156, 88, 0.82)';
    g.lineWidth = 2.2;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(-2, -40); g.lineTo(6, -26); g.lineTo(-2, -14); g.lineTo(6, 0); g.lineTo(0, 12);
    g.moveTo(6, -26); g.lineTo(18, -22); g.lineTo(22, -12);
    g.stroke();
    glow(g, 5, -18, 26, '255, 146, 80', 0.2);
    // head
    g.save();
    g.translate(-8, -54);
    const hg = g.createLinearGradient(-18, -18, 18, 17);
    hg.addColorStop(0, '#8c6a4d');
    hg.addColorStop(0.55, '#5a4434');
    hg.addColorStop(1, '#33261e');
    ellipse(g, 0, 0, 20, 17, 0, hg, 'rgba(14, 10, 8, 0.9)', 2.2);
    // twig antlers
    g.strokeStyle = '#3f3025'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-9, -13); g.quadraticCurveTo(-20, -26, -15, -35); g.stroke();
    g.beginPath(); g.moveTo(9, -13); g.quadraticCurveTo(20, -25, 25, -29); g.stroke();
    g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-16, -24); g.lineTo(-26, -25); g.moveTo(-14, -30); g.lineTo(-8, -38); g.stroke();
    g.beginPath(); g.moveTo(18, -22); g.lineTo(15, -34); g.stroke();
    leaf(g, -15, -35, 10, 3.7, -1.1, '#6fa267');
    leaf(g, 25, -29, 10, 3.7, -0.5, '#6fa267');
    // brow & eyes
    glow(g, -8, 0, 15, '255, 156, 88', 0.35);
    glow(g, 7, 0, 15, '255, 156, 88', 0.35);
    ellipse(g, -8, -1, 4.2, 4.8, 0, '#ffc16e', 'rgba(44, 20, 8, 0.95)', 1.5);
    ellipse(g, 7, -1, 4.2, 4.8, 0, '#ffc16e', 'rgba(44, 20, 8, 0.95)', 1.5);
    circle(g, -8.5, -0.4, 1.9, '#2a1508'); circle(g, 6.5, -0.4, 1.9, '#2a1508');
    circle(g, -9.2, -1.5, 0.8, 'rgba(255,255,255,0.8)');
    g.strokeStyle = '#2d2119'; g.lineWidth = 3.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-15, -8); g.lineTo(-2, -5); g.moveTo(1, -5); g.lineTo(14, -8); g.stroke();
    // jaw
    g.beginPath();
    g.moveTo(-9, 9); g.quadraticCurveTo(0, 14 + (e.attacking ? 3 : 0), 9, 9);
    g.strokeStyle = '#241811'; g.lineWidth = 2.4; g.stroke();
    g.fillStyle = '#f0ddb8';
    g.beginPath(); g.moveTo(-5, 10); g.lineTo(-4, 15); g.lineTo(-1, 11); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(3, 11); g.lineTo(5, 15); g.lineTo(7, 10); g.closePath(); g.fill();
    g.restore();
    // front arm
    g.save();
    const armSwing = e.attacking ? Math.sin(t * 8 + phase) * 6 - 8 : walk * 3;
    g.translate(-27, -31);
    g.rotate(-0.3 + armSwing * 0.025);
    g.strokeStyle = '#5b4534'; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-20, 18, -13, 40); g.stroke();
    g.strokeStyle = 'rgba(26, 17, 11, 0.5)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-11, 22); g.quadraticCurveTo(-17, 30, -12, 39); g.stroke();
    // fist
    ellipse(g, -13, 43, 13, 11, 0.1, '#5f4836', 'rgba(17, 11, 8, 0.9)', 2);
    for (const [fx, fy] of [[-21, 43], [-15, 49], [-8, 47]]) ellipse(g, fx, fy, 4.5, 5.5, 0.3, '#6f5641', 'rgba(20, 14, 10, 0.5)', 1);
    g.restore();
    g.restore();
  }

  const ENEMY_PAINTERS = { mossling: paintMossling, skitter: paintSkitter, bulwark: paintBulwark, goliath: paintGoliath };
  const ENEMY_BAR_Y = { mossling: -48, skitter: -42, bulwark: -58, goliath: -87 };
  const ENEMY_BAR_W = { mossling: 40, skitter: 36, bulwark: 50, goliath: 66 };

  function drawEnemy(ctx, e, t) {
    const def = D.ENEMIES[e.type];
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.slowTimer > 0) {
      glow(ctx, 0, -2, 44, '143, 233, 253', 0.18);
      ctx.globalAlpha = 0.38;
      ellipse(ctx, 0, 4, 30, 34, 0, 'rgba(160, 238, 255, 0.45)');
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.scale(-1, 1); // artists drew facing left with +x to the right; flip? see note below
    ctx.restore();
    // NOTE: the painting functions above are authored facing LEFT directly (eyes near -x).
    const fn = ENEMY_PAINTERS[e.type] || paintMossling;
    fn(ctx, e, t);
    if (e.flash > 0) {
      ctx.globalAlpha = Math.min(0.55, e.flash * 6);
      ellipse(ctx, 0, -8, ENEMY_BAR_W[e.type] * 0.62, 34, 0, '#fff6e0');
      ctx.globalAlpha = 1;
    }
    if (e.slowTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const a = t * 1.7 + i * 2.1 + (e.phase || 0);
        const sx = Math.cos(a) * (18 + i * 6);
        const sy = -22 + Math.sin(a * 1.3 + i) * 16;
        ctx.strokeStyle = 'rgba(211, 247, 255, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx - 3, sy); ctx.lineTo(sx + 3, sy);
        ctx.moveTo(sx, sy - 3); ctx.lineTo(sx, sy + 3);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (e.hp < e.maxHp) {
      const y = e.y + ENEMY_BAR_Y[e.type];
      const w = ENEMY_BAR_W[e.type];
      bar(ctx, e.x - w / 2, y, w, 5, e.hp / e.maxHp, '#ff7a90', '#ffcf66');
    }
  }

  // -------------------------------------------------------------------------
  // The Hollow King
  // -------------------------------------------------------------------------
  const BOSS_PHASE_COLORS = {
    1: { rgb: '255, 180, 84', hex: '#ffb454', soft: '#ffd28a' },
    2: { rgb: '255, 138, 92', hex: '#ff8a5c', soft: '#ffb38f' },
    3: { rgb: '255, 95, 128', hex: '#ff5f80', soft: '#ffa1b4' },
  };

  function drawBoss(ctx, b, t, G) {
    const bx = b.x != null ? b.x : D.BOSS_X;
    const by = b.baseY != null ? b.baseY : D.BOSS_BASE_Y;
    const phase = b.phase || 1;
    const sceneColors = (D.SCENES[G.scene] || D.SCENES[0]).boss.colors;
    const col = sceneColors[phase] || sceneColors[1];
    const pose = b.pose && b.poseTimer > 0 ? b.pose : null;
    const breathe = Math.sin(t * 1.05) * 3.2;
    const emberPulse = 0.62 + 0.3 * Math.sin(t * 2.6) + (pose ? 0.2 : 0);

    ctx.save();
    ctx.translate(bx, by);

    // ground shadow and roots
    ellipse(ctx, 0, 10, 128, 28, 0, 'rgba(0, 5, 8, 0.55)');
    if (b.dead) {
      // fallen stump & hopeful sapling
      ctx.strokeStyle = '#2a241d'; ctx.lineCap = 'round';
      for (const [cx, cy, r] of [[-72, 2, 16], [68, 4, 18], [-40, 11, 12], [42, 12, 13]]) {
        ctx.lineWidth = r;
        ctx.beginPath(); ctx.moveTo(cx * 0.6, -32); ctx.quadraticCurveTo(cx, -8, cx * 1.9, 16); ctx.stroke();
      }
      const stump = ctx.createLinearGradient(-64, -138, 52, 10);
      stump.addColorStop(0, '#534537'); stump.addColorStop(0.55, '#3b3128'); stump.addColorStop(1, '#211c17');
      ctx.beginPath();
      ctx.moveTo(-62, 4);
      ctx.bezierCurveTo(-72, -50, -54, -96, -41, -120);
      ctx.lineTo(-24, -104); ctx.lineTo(-8, -132); ctx.lineTo(7, -103); ctx.lineTo(22, -124);
      ctx.lineTo(38, -99); ctx.bezierCurveTo(57, -65, 72, -26, 64, 4);
      ctx.closePath();
      ctx.fillStyle = stump; ctx.fill();
      ctx.strokeStyle = 'rgba(10, 8, 6, 0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
      // moss
      ellipse(ctx, -28, -108, 22, 9, -0.2, '#3f6f4c');
      ellipse(ctx, 26, -96, 19, 8, 0.2, '#4a8057');
      ellipse(ctx, 4, -36, 34, 10, 0, 'rgba(68, 122, 78, 0.65)');
      // embers in heartwood
      glow(ctx, 0, -58, 36, '255, 180, 84', 0.2 + 0.08 * Math.sin(t * 2));
      ctx.strokeStyle = 'rgba(255, 180, 84, 0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -72); ctx.lineTo(3, -55); ctx.lineTo(-5, -40); ctx.stroke();
      // sapling
      ctx.strokeStyle = '#73ad72'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -132); ctx.quadraticCurveTo(-4, -160, 5, -182); ctx.stroke();
      leaf(ctx, 4, -180, 26, 9, -1.35, '#8be0b0');
      leaf(ctx, 4, -180, 25, 9, -0.38, '#6cc587');
      leaf(ctx, -1, -150, 18, 6.5, -2.3, '#5da777');
      glow(ctx, 6, -188, 26, '170, 240, 190', 0.3);
      circle(ctx, 6, -188, 5.5, '#f7efc0');
      ctx.restore();
      return;
    }

    // root mass
    ctx.lineCap = 'round';
    for (const [x0, y0, cx1, cy1, x1, y1, w, c] of [
      [-70, -24, -140, 10, -164, -2, 22, '#251f19'], [70, -24, 132, 8, 156, -6, 22, '#251f19'],
      [-40, -8, -86, 18, -112, 28, 16, '#30271e'], [40, -8, 86, 16, 108, 26, 16, '#30271e'],
      [-94, 2, -124, 26, -140, 40, 12, '#2b231b'], [92, 2, 124, 24, 140, 38, 12, '#2b231b'],
    ]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx1, cy1, x1, y1); ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 122, 88, 0.16)'; ctx.lineWidth = Math.max(2, w * 0.22);
      ctx.beginPath(); ctx.moveTo(x0, y0 - w * 0.22); ctx.quadraticCurveTo(cx1, cy1 - w * 0.25, x1, y1 - w * 0.2); ctx.stroke();
    }

    // back arm
    const armColor = '#332c24';
    const armHi = 'rgba(166, 138, 102, 0.25)';
    if (pose === 'boulder') {
      ctx.strokeStyle = armColor; ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(72, -238 + breathe); ctx.quadraticCurveTo(132, -262, 112, -336); ctx.stroke();
      ctx.strokeStyle = armHi; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(76, -244 + breathe); ctx.quadraticCurveTo(124, -268, 108, -330); ctx.stroke();
    } else if (pose === 'stomp') {
      ctx.strokeStyle = armColor; ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(72, -236 + breathe); ctx.quadraticCurveTo(128, -202, 124, -140); ctx.stroke();
    } else {
      ctx.strokeStyle = armColor; ctx.lineWidth = 27;
      ctx.beginPath(); ctx.moveTo(72, -236 + breathe); ctx.quadraticCurveTo(132, -198, 140, -124); ctx.stroke();
      ctx.strokeStyle = armHi; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(78, -238 + breathe); ctx.quadraticCurveTo(128, -200, 136, -134); ctx.stroke();
    }

    // torso
    const torso = ctx.createLinearGradient(-92, -330, 88, 6);
    torso.addColorStop(0, '#4e432f');
    torso.addColorStop(0.42, '#393329');
    torso.addColorStop(0.8, '#28251f');
    torso.addColorStop(1, '#1c1b17');
    ctx.beginPath();
    ctx.moveTo(-88, 2);
    ctx.bezierCurveTo(-102, -64, -82, -148, -64, -206);
    ctx.bezierCurveTo(-104, -238, -102, -288, -50, -318);
    ctx.lineTo(50, -318);
    ctx.bezierCurveTo(102, -288, 104, -238, 64, -206);
    ctx.bezierCurveTo(82, -148, 102, -64, 88, 2);
    ctx.quadraticCurveTo(0, 22, -88, 2);
    ctx.closePath();
    ctx.fillStyle = torso;
    ctx.fill();
    ctx.strokeStyle = 'rgba(9, 8, 6, 0.92)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // bark grooves
    ctx.strokeStyle = 'rgba(16, 13, 10, 0.55)';
    ctx.lineWidth = 2.2;
    for (const [x, y1, y2, bend] of [[-71, -6, -190, 12], [-44, 6, -246, 9], [47, 4, -244, -10], [73, -8, -192, -13], [-24, -306, -282, 5], [26, -304, -284, -6]]) {
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.quadraticCurveTo(x + bend, (y1 + y2) / 2, x + bend * 0.3, y2);
      ctx.stroke();
    }
    // moss on shoulders
    for (const [x, y, rx, ry, rot, c] of [[-66, -278, 26, 13, -0.25, '#46734a'], [56, -270, 24, 12, 0.2, '#3e6a45'], [-45, -168, 16, 10, -0.2, '#3e6d47'], [40, -6, 32, 11, 0.08, '#3a6041']]) {
      ellipse(ctx, x, y, rx, ry, rot, c, 'rgba(12, 30, 20, 0.55)', 1.4);
    }
    // little white flowers on moss
    for (const [x, y] of [[-72, -284], [-55, -274], [61, -274], [48, -264]]) {
      circle(ctx, x, y, 2.4, '#f5e8b8');
      circle(ctx, x, y, 1.1, '#e9ad54');
    }

    // chest hollow
    const chest = ctx.createRadialGradient(0, -186, 6, 0, -186, 68);
    chest.addColorStop(0, `rgba(${col.rgb}, ${0.35 + 0.2 * Math.sin(t * 2.4)})`);
    chest.addColorStop(0.55, 'rgba(15, 14, 13, 0.85)');
    chest.addColorStop(1, 'rgba(8, 8, 8, 0.96)');
    ellipse(ctx, 0, -186, 47, 63, 0, chest, 'rgba(10, 9, 8, 0.9)', 3);
    // rib arcs
    ctx.strokeStyle = 'rgba(95, 80, 60, 0.7)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -186, 52 + i * 6, 24 + i * 13, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    // ember heart
    const heartR = 17 + 2.2 * Math.sin(t * 3.4);
    glow(ctx, 0, -186, 64, col.rgb, 0.24 + 0.15 * Math.sin(t * 2.8));
    circle(ctx, 0, -186, heartR + 7, `rgba(${col.rgb}, 0.15)`);
    const heart = ctx.createRadialGradient(-5, -193, 2, 0, -186, heartR);
    heart.addColorStop(0, '#fff4c8');
    heart.addColorStop(0.35, col.soft);
    heart.addColorStop(0.75, col.hex);
    heart.addColorStop(1, 'rgba(122, 34, 26, 0.9)');
    // heart shape
    ctx.beginPath();
    ctx.moveTo(0, -172);
    ctx.bezierCurveTo(-30, -192 + Math.sin(t * 2.4) * 2, -30, -214, -10, -205);
    ctx.bezierCurveTo(-4, -202, 0, -198, 0, -195);
    ctx.bezierCurveTo(0, -198, 4, -202, 10, -205);
    ctx.bezierCurveTo(30, -214, 30, -192 + Math.sin(t * 2.4) * 2, 0, -172);
    ctx.closePath();
    ctx.fillStyle = heart;
    ctx.fill();
    ctx.strokeStyle = `rgba(${col.rgb}, 0.7)`;
    ctx.lineWidth = 2;
    ctx.stroke();
    // root veins from chest
    ctx.strokeStyle = `rgba(${col.rgb}, ${0.3 + 0.16 * Math.sin(t * 2.2)})`;
    ctx.lineWidth = 2;
    for (const [x1, y1, x2, y2, x3, y3] of [[-30, -160, -52, -122, -44, -84], [28, -158, 48, -118, 62, -100], [-8, -246, -16, -274, -2, -298], [13, -246, 22, -272, 12, -296]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(x2, y2, x3, y3); ctx.stroke();
    }

    // ----- head ----------------------------------------------------------
    // crown antlers behind head
    ctx.save();
    ctx.translate(0, -350);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2f2a22';
    const branches = [
      [-28, -34, -62, -72, -76, -108, 15], [-48, -54, -82, -62, -108, -80, 9], [-58, -82, -78, -106, -92, -130, 6],
      [28, -34, 62, -72, 76, -108, 15], [48, -54, 82, -62, 108, -80, 9], [58, -82, 78, -106, 92, -130, 6],
      [-36, -40, -44, -78, -34, -112, 8], [36, -42, 40, -78, 30, -112, 8],
    ];
    for (const [x0, y0, cx, cy, x1, y1, w] of branches) {
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
      ctx.strokeStyle = 'rgba(160, 134, 96, 0.22)'; ctx.lineWidth = Math.max(1.5, w * 0.22);
      ctx.beginPath(); ctx.moveTo(x0, y0 - 2); ctx.quadraticCurveTo(cx, cy - 3, x1, y1 - 1); ctx.stroke();
      ctx.strokeStyle = '#2f2a22';
    }
    // hanging lanterns / seed pods on antlers
    for (const [lx, ly, lr] of [[-76, -108, 7], [76, -108, 7], [-92, -130, 5], [92, -130, 5], [-34, -112, 5], [30, -112, 5]]) {
      glow(ctx, lx, ly, lr * 4.5, col.rgb, 0.22 + 0.1 * Math.sin(t * 2 + lx));
      circle(ctx, lx, ly, lr, `rgba(${col.rgb}, 0.88)`, 'rgba(50, 30, 14, 0.7)', 1.3);
      circle(ctx, lx - lr * 0.25, ly - lr * 0.25, lr * 0.28, 'rgba(255, 246, 210, 0.7)');
    }
    for (const [lx, ly] of [[-62, -80], [64, -88], [-40, -58], [45, -64]]) {
      leaf(ctx, lx, ly, 16, 5.5, lx < 0 ? -1.9 : -0.9, '#5e8557', 'rgba(20, 34, 18, 0.6)', 1);
    }
    // head base
    const head = ctx.createLinearGradient(-56, -56, 50, 46);
    head.addColorStop(0, '#574936');
    head.addColorStop(0.45, '#3b342b');
    head.addColorStop(1, '#221f1a');
    ctx.beginPath();
    ctx.moveTo(-46, 10);
    ctx.bezierCurveTo(-64, -14, -60, -48, -34, -58);
    ctx.bezierCurveTo(-14, -67, 20, -67, 38, -55);
    ctx.bezierCurveTo(63, -42, 61, -9, 46, 12);
    ctx.bezierCurveTo(32, 31, 10, 39, 0, 40);
    ctx.bezierCurveTo(-14, 40, -35, 29, -46, 10);
    ctx.closePath();
    ctx.fillStyle = head;
    ctx.fill();
    ctx.strokeStyle = 'rgba(9, 8, 6, 0.94)';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    // forehead bark lines
    ctx.strokeStyle = 'rgba(18, 14, 10, 0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, -56); ctx.quadraticCurveTo(-3, -38, 1, -23); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(17, -50); ctx.quadraticCurveTo(28, -33, 25, -19); ctx.stroke();
    // moss crown on head
    ellipse(ctx, -34, -47, 20, 9, -0.25, '#3f6d47');
    ellipse(ctx, 28, -48, 18, 8, 0.2, '#395f41');
    // eye sockets
    for (const sx of [-23, 22]) {
      const eyeW = sx < 0 ? 16 : 16;
      const socket = ctx.createRadialGradient(sx, -14, 2, sx, -14, 25);
      socket.addColorStop(0, 'rgba(8, 7, 6, 0.1)');
      socket.addColorStop(0.6, 'rgba(7, 6, 5, 0.7)');
      socket.addColorStop(1, 'rgba(5, 5, 4, 0.95)');
      ellipse(ctx, sx, -14, eyeW * 1.35, 17, sx < 0 ? -0.16 : 0.16, socket);
    }
    // glowing eyes (angry inward slant)
    glow(ctx, -23, -13, 30 + (phase === 3 ? 9 : 0), col.rgb, 0.35 + 0.15 * Math.sin(t * 3));
    glow(ctx, 22, -13, 30 + (phase === 3 ? 9 : 0), col.rgb, 0.35 + 0.15 * Math.sin(t * 3));
    ctx.save();
    ctx.translate(-23, -13); ctx.rotate(0.16);
    ellipse(ctx, 0, 0, 13, 7.2, 0, `rgba(${col.rgb}, 0.96)`, 'rgba(40, 22, 10, 0.9)', 1.5);
    ellipse(ctx, 0, 0, 5.5, 3.6, 0, phase === 3 ? '#2a0c14' : '#40200c');
    circle(ctx, -3.4, -1.6, 1.6, 'rgba(255, 247, 214, 0.9)');
    ctx.restore();
    ctx.save();
    ctx.translate(22, -13); ctx.rotate(-0.16);
    ellipse(ctx, 0, 0, 13, 7.2, 0, `rgba(${col.rgb}, 0.96)`, 'rgba(40, 22, 10, 0.9)', 1.5);
    ellipse(ctx, 0, 0, 5.5, 3.6, 0, phase === 3 ? '#2a0c14' : '#40200c');
    circle(ctx, -3.4, -1.6, 1.6, 'rgba(255, 247, 214, 0.9)');
    ctx.restore();
    // heavy brows
    ctx.strokeStyle = '#17130f'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-45, -27); ctx.quadraticCurveTo(-24, -32, -7, -18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, -27); ctx.quadraticCurveTo(24, -32, 7, -18); ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 122, 88, 0.3)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-40, -30); ctx.quadraticCurveTo(-24, -35, -10, -23); ctx.stroke();
    // nose root / bridge
    ctx.strokeStyle = 'rgba(20, 15, 11, 0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(-4, 4, 0, 14); ctx.stroke();
    // mouth — jagged, ember-lit
    glow(ctx, 0, 25, 24, col.rgb, 0.16 + 0.08 * Math.sin(t * 2.9));
    ctx.beginPath();
    ctx.moveTo(-29, 19);
    ctx.lineTo(-18, 25); ctx.lineTo(-10, 21); ctx.lineTo(-2, 27); ctx.lineTo(7, 21); ctx.lineTo(16, 26); ctx.lineTo(29, 18);
    ctx.quadraticCurveTo(9, 34, 0, 32);
    ctx.quadraticCurveTo(-13, 34, -29, 19);
    ctx.closePath();
    ctx.fillStyle = '#0e0c0b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 11, 8, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = `rgba(${col.rgb}, 0.72)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-18, 25); ctx.lineTo(-15, 29); ctx.lineTo(-10, 25); ctx.stroke();
    // teeth
    ctx.fillStyle = '#d8c7a4';
    for (const [tx, ty] of [[-22, 22], [-13, 24], [12, 24], [21, 22]]) {
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 2, ty + 6); ctx.lineTo(tx + 4.4, ty); ctx.closePath(); ctx.fill();
    }
    // hanging moss beard & vines
    ctx.strokeStyle = 'rgba(62, 99, 66, 0.85)'; ctx.lineWidth = 2.2;
    for (const [vx, vy, vlen] of [[-27, 31, 28], [-11, 35, 38], [8, 35, 27], [23, 32, 35], [-40, 22, 26], [39, 21, 22]]) {
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.bezierCurveTo(vx - 6, vy + vlen * 0.35, vx + 5, vy + vlen * 0.65, vx - 2 + Math.sin(t * 1.3 + vx) * 2, vy + vlen);
      ctx.stroke();
      leaf(ctx, vx, vy + vlen * 0.55, 10, 3.8, vx < 0 ? 2.5 : 0.6, 'rgba(86, 132, 82, 0.8)');
    }
    // tiny twig-fingers / crown thorns at temples
    ctx.strokeStyle = '#2d2820'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-48, -22); ctx.quadraticCurveTo(-66, -28, -70, -42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(48, -22); ctx.quadraticCurveTo(66, -28, 70, -42); ctx.stroke();
    ctx.restore();

    // ----- front arm -----------------------------------------------------
    ctx.save();
    if (pose === 'stomp') {
      ctx.strokeStyle = armColor; ctx.lineWidth = 30;
      ctx.beginPath(); ctx.moveTo(-70, -236 + breathe); ctx.quadraticCurveTo(-142, -238, -146, -300); ctx.stroke();
      ctx.strokeStyle = armHi; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-76, -242 + breathe); ctx.quadraticCurveTo(-134, -246, -140, -294); ctx.stroke();
      // claw hand
      ctx.translate(-146, -304);
      ellipse(ctx, 0, 0, 20, 16, -0.1, '#3c3329', 'rgba(9, 8, 6, 0.9)', 2.2);
      ctx.strokeStyle = '#3c3329'; ctx.lineWidth = 8;
      for (const [fx, fy] of [[-18, -12], [-4, -21], [12, -17]]) {
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(fx * 0.6, fy * 0.6, fx, fy); ctx.stroke();
      }
      glow(ctx, 0, 6, 28, col.rgb, 0.3 + 0.15 * Math.sin(t * 4));
    } else if (pose === 'boulder') {
      ctx.strokeStyle = armColor; ctx.lineWidth = 30;
      ctx.beginPath(); ctx.moveTo(-70, -236 + breathe); ctx.quadraticCurveTo(-132, -262, -114, -336); ctx.stroke();
      ctx.strokeStyle = armHi; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-74, -242 + breathe); ctx.quadraticCurveTo(-126, -268, -110, -330); ctx.stroke();
      ctx.translate(-114, -342);
      ellipse(ctx, 0, 0, 18, 15, 0.1, '#3c3329', 'rgba(9, 8, 6, 0.9)', 2.2);
      ctx.strokeStyle = '#3c3329'; ctx.lineWidth = 8;
      for (const [fx, fy] of [[-9, -18], [0, -22], [9, -17]]) {
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(fx * 0.7, fy * 0.7, fx, fy); ctx.stroke();
      }
      glow(ctx, 0, -8, 34, col.rgb, 0.34 + 0.16 * Math.sin(t * 5));
      circle(ctx, 0, -10, 12 + 2 * Math.sin(t * 6), `rgba(${col.rgb}, 0.8)`);
      circle(ctx, -3, -13, 4, 'rgba(255, 244, 200, 0.6)');
    } else {
      ctx.strokeStyle = armColor; ctx.lineWidth = 30;
      ctx.beginPath(); ctx.moveTo(-70, -236 + breathe); ctx.quadraticCurveTo(-136, -196, -150, -122); ctx.stroke();
      ctx.strokeStyle = armHi; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-76, -240 + breathe); ctx.quadraticCurveTo(-130, -200, -144, -132); ctx.stroke();
      // hanging claw
      ctx.translate(-152, -110);
      ellipse(ctx, 0, 0, 20, 17, 0.15, '#3a3128', 'rgba(9, 8, 6, 0.9)', 2.2);
      ctx.strokeStyle = '#3a3128'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (const [fx, fy] of [[-8, 17], [2, 22], [12, 15]]) {
        ctx.beginPath(); ctx.moveTo(fx * 0.3, 9); ctx.quadraticCurveTo(fx * 0.8, fy * 0.75, fx, fy); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 180, 96, 0.24)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(-5, 8); ctx.stroke();
    }
    ctx.restore();

    // drifting embers
    for (let i = 0; i < 9; i++) {
      const life = ((t * (0.16 + i * 0.017) + i * 0.27) % 1);
      const ex = Math.sin(i * 2.3 + t * 0.7) * (32 + i * 4) + (i % 2 ? 1 : -1) * 12;
      const ey = -120 - life * 210 - (i % 4) * 14;
      const alpha = Math.sin(life * Math.PI) * (0.5 + 0.3 * Math.sin(t * 2 + i));
      glow(ctx, ex, ey, 11, col.rgb, Math.max(0, alpha) * 0.45);
      circle(ctx, ex, ey, 1.6 + (i % 3) * 0.6, `rgba(${col.rgb}, ${Math.max(0, alpha)})`);
    }

    // boss hit feedback: brief rim light instead of covering the whole body
    if (b.flash > 0) {
      ctx.globalAlpha = Math.min(0.35, b.flash * 3);
      ellipse(ctx, 0, -187, 51, 67, 0, null, '#fff4dd', 3);
      ellipse(ctx, 0, -350, 58, 54, 0, null, '#fff4dd', 2.5);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Hearthbloom, mowers, portal glow
  // -------------------------------------------------------------------------
  function drawHearthbloom(ctx, G, t) {
    const hx = D.HEARTH_X;
    const hy = 372;
    const ratio = Math.max(0, Math.min(1, (G.hearth == null ? 100 : G.hearth) / 100));
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.7);
    const hurt = G.hearthPulse || 0;
    // HP label/bar at top of the alcove
    text(ctx, 'HEARTHBLOOM', 16, 132, 8.5, ratio < 0.35 ? PAL.rose : PAL.muted, { font: 'mono', weight: 700, tracking: 1.4 });
    text(ctx, `${Math.ceil(ratio * 100)}%`, 134, 132, 8.5, ratio < 0.35 ? PAL.rose : PAL.gold, { font: 'mono', weight: 700, align: 'right' });
    bar(ctx, 16, 138, 118, 8, ratio, ratio < 0.35 ? '#ff7a90' : '#f7d488', ratio < 0.35 ? '#ffb454' : '#8be0b0');

    // aura
    glow(ctx, hx, hy, 132, ratio < 0.35 ? '255, 130, 140' : '255, 200, 110', (0.18 + 0.08 * pulse) * (0.55 + ratio * 0.45) + hurt * 0.4);
    // trunk & roots
    ctx.lineCap = 'round';
    const trunk = ctx.createLinearGradient(38, 0, 104, 0);
    trunk.addColorStop(0, '#3a5a45'); trunk.addColorStop(0.5, '#2c4738'); trunk.addColorStop(1, '#1b2f28');
    ctx.strokeStyle = trunk; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.moveTo(72, 594); ctx.bezierCurveTo(62, 530, 82, 490, 70, 434); ctx.stroke();
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(70, 470); ctx.quadraticCurveTo(44, 438, 44, 402); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(72, 478); ctx.quadraticCurveTo(102, 450, 102, 416); ctx.stroke();
    ctx.strokeStyle = 'rgba(161, 203, 158, 0.18)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(65, 585); ctx.bezierCurveTo(56, 530, 78, 492, 64, 438); ctx.stroke();
    // roots at base
    ctx.strokeStyle = '#223e32'; ctx.lineWidth = 13;
    for (const [cx, cy, x1, y1] of [[50, 590, 18, 610], [96, 590, 130, 612], [64, 594, 50, 618]]) {
      ctx.beginPath(); ctx.moveTo(72, 592); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    }
    // climbing leaves / vines
    for (let i = 0; i < 7; i++) {
      const yy = 578 - i * 25;
      const side = i % 2 === 0 ? -1 : 1;
      const xx = 72 + side * (13 + Math.sin(i * 1.9) * 6) + Math.sin(t * 1.1 + i) * 2;
      leaf(ctx, xx, yy, 24, 8.5, side < 0 ? 2.4 + Math.sin(t * 0.8 + i) * 0.12 : 0.7 - Math.sin(t * 0.8 + i) * 0.12, i % 3 === 0 ? '#6fbc86' : '#3f8f63', 'rgba(12, 45, 30, 0.65)', 1.2);
      if (i === 2 || i === 5) {
        glow(ctx, xx + side * 18, yy - 6, 18, '255, 196, 110', 0.25);
        circle(ctx, xx + side * 18, yy - 6, 4.2, '#ffd57c', 'rgba(110, 60, 20, 0.6)', 1);
      }
    }
    // blossom petals
    const petalCount = 11;
    for (let i = 0; i < petalCount; i++) {
      const a = i * TAU / petalCount + 0.12 + Math.sin(t * 0.9 + i) * 0.02;
      ctx.save();
      ctx.translate(hx + Math.cos(a) * 26, hy + Math.sin(a) * 24);
      ctx.rotate(a + Math.PI / 2);
      const droop = (1 - ratio) * 0.25;
      ctx.rotate(droop * (i % 2 ? 0.5 : 0.2));
      const pgr = ctx.createLinearGradient(0, -30, 0, 24);
      if (ratio > 0.35) { pgr.addColorStop(0, i % 2 ? '#ffedc6' : '#ffe0a4'); pgr.addColorStop(1, i % 2 ? '#e8a260' : '#f2b064'); }
      else { pgr.addColorStop(0, '#c9b8a5'); pgr.addColorStop(1, '#8f6d66'); }
      ellipse(ctx, 0, 0, 21, 10.5, 0, pgr, 'rgba(111, 62, 26, 0.6)', 1.5);
      ctx.strokeStyle = 'rgba(255, 249, 222, 0.32)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(3, 0, 0, 13); ctx.stroke();
      ctx.restore();
    }
    // inner petals
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + 0.35;
      ctx.save();
      ctx.translate(hx + Math.cos(a) * 15, hy + Math.sin(a) * 14);
      ctx.rotate(a + Math.PI / 2);
      ellipse(ctx, 0, 0, 13, 7, 0, ratio > 0.35 ? '#ffd98f' : '#a98e7e', 'rgba(120, 68, 26, 0.55)', 1.2);
      ctx.restore();
    }
    // face disc
    const disc = ctx.createRadialGradient(hx - 5, hy - 6, 2, hx, hy, 27);
    disc.addColorStop(0, ratio > 0.35 ? '#fff0bb' : '#d8c7a9');
    disc.addColorStop(0.6, ratio > 0.35 ? '#ffd27a' : '#b29570');
    disc.addColorStop(1, ratio > 0.35 ? '#c67e34' : '#6d5440');
    circle(ctx, hx, hy, 25, disc, 'rgba(94, 51, 20, 0.8)', 2);
    // serene face
    const blink = Math.sin(t * 0.9 + 1.2) > 0.965;
    if (blink || ratio < 0.2) {
      ctx.strokeStyle = '#5a3416'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - 12, hy - 3); ctx.quadraticCurveTo(hx - 8, hy + 1, hx - 4, hy - 3);
      ctx.moveTo(hx + 4, hy - 3); ctx.quadraticCurveTo(hx + 8, hy + 1, hx + 12, hy - 3); ctx.stroke();
    } else {
      ellipse(ctx, hx - 8, hy - 3, 3.3, 4.2, 0, '#51300f');
      ellipse(ctx, hx + 8, hy - 3, 3.3, 4.2, 0, '#51300f');
      circle(ctx, hx - 9, hy - 4.4, 1.1, 'rgba(255,255,255,0.75)');
      circle(ctx, hx + 7, hy - 4.4, 1.1, 'rgba(255,255,255,0.75)');
    }
    ctx.beginPath();
    if (ratio > 0.35) ctx.arc(hx, hy + 5, 6, 0.2, Math.PI - 0.2);
    else ctx.arc(hx, hy + 12, 6, Math.PI + 0.2, -0.2);
    ctx.strokeStyle = '#5a3416'; ctx.lineWidth = 2; ctx.stroke();
    ellipse(ctx, hx - 16, hy + 8, 5, 2.6, 0, 'rgba(255, 120, 100, 0.28)');
    ellipse(ctx, hx + 16, hy + 8, 5, 2.6, 0, 'rgba(255, 120, 100, 0.28)');
    // floating motes
    for (let i = 0; i < 7; i++) {
      const a = t * 0.45 + i * 1.73;
      const rad = 58 + Math.sin(t * 1.2 + i) * 12;
      const px = hx + Math.cos(a) * rad;
      const py = hy + Math.sin(a * 1.4) * 42;
      glow(ctx, px, py, 8, ratio > 0.35 ? '255, 226, 150' : '255, 150, 150', 0.3 + 0.25 * Math.sin(t * 2 + i));
      circle(ctx, px, py, 1.3, 'rgba(255, 245, 206, 0.85)');
    }
  }

  function drawMowers(ctx, G, t) {
    for (let r = 0; r < LAWN.rows; r++) {
      const m = G.mowers[r];
      const ly = D.laneY(r);
      if (!m) continue;
      if (m.active) {
        const x = m.x;
        // streak
        const grad = ctx.createLinearGradient(x - 70, 0, x + 20, 0);
        grad.addColorStop(0, 'rgba(255, 200, 120, 0)');
        grad.addColorStop(1, 'rgba(255, 200, 120, 0.28)');
        fillRR(ctx, x - 72, ly - 8, 86, 26, 13, grad);
        drawMowerSprite(ctx, x, ly, t * 4.5, true);
      } else if (m.available) {
        drawMowerSprite(ctx, D.MOWER_X, ly, t, false);
      } else {
        // spent socket
        ellipse(ctx, D.MOWER_X, ly + 24, 21, 6, 0, 'rgba(0, 5, 8, 0.35)');
        ctx.strokeStyle = 'rgba(130, 110, 82, 0.45)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(D.MOWER_X - 12, ly + 20); ctx.lineTo(D.MOWER_X - 3, ly + 9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(D.MOWER_X + 9, ly + 19); ctx.lineTo(D.MOWER_X + 3, ly + 12); ctx.stroke();
        leaf(ctx, D.MOWER_X - 4, ly + 11, 13, 4.5, -0.7, 'rgba(79, 128, 84, 0.6)');
      }
    }
  }

  function drawMowerSprite(ctx, x, y, t, active) {
    ctx.save();
    ctx.translate(x, y);
    drawShadow(ctx, 0, 26, 24, 7);
    // chassis
    fillRR(ctx, -25, -10, 42, 29, 9, '#2b3b37');
    strokeRR(ctx, -25, -10, 42, 29, 9, 'rgba(7, 16, 15, 0.9)', 2);
    fillRR(ctx, -22, -8, 36, 8, 4, 'rgba(120, 156, 136, 0.35)');
    // little flame/vent
    fillRR(ctx, 12, -17, 8, 12, 3, '#4a4033');
    glow(ctx, 17, -21, 12, '255, 190, 96', 0.35 + 0.15 * Math.sin(t * 3));
    circle(ctx, 17, -21, 3.3, '#ffd27a');
    // spinning thorn drum
    ctx.save();
    ctx.translate(-8, 6);
    ctx.rotate(t * (active ? 15 : 2.2));
    const rg = ctx.createRadialGradient(-4, -4, 2, 0, 0, 22);
    rg.addColorStop(0, '#c5a06e'); rg.addColorStop(0.5, '#8d6742'); rg.addColorStop(1, '#4e3826');
    circle(ctx, 0, 0, 19, rg, 'rgba(13, 10, 7, 0.9)', 2.2);
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(16, -4.2); ctx.lineTo(27, 0); ctx.lineTo(16, 4.2); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#e2bd85' : '#b58d5b';
      ctx.fill(); ctx.strokeStyle = 'rgba(20, 13, 8, 0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
    }
    circle(ctx, 0, 0, 6.5, '#f3cc85', 'rgba(70, 44, 20, 0.8)', 1.4);
    circle(ctx, 0, 0, 2.2, '#4b3521');
    ctx.restore();
    // handle / leaves
    ctx.strokeStyle = '#7d6849'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(25, -25); ctx.stroke();
    leaf(ctx, 19, -18, 14, 4.8, -0.8, '#5e9669');
    ctx.restore();
  }

  function drawPortal(ctx, G, t) {
    // breathing dark light where Rotlings emerge
    const pulse = 0.55 + 0.45 * Math.sin(t * 1.8);
    glow(ctx, 1010, 366, 80, '255, 150, 96', 0.06 + (G.enemies.length ? 0.08 : 0.02) * pulse);
    for (let i = 0; i < 5; i++) {
      const yy = 220 + i * 80 + Math.sin(t * 0.8 + i) * 6;
      glow(ctx, 1000 + (i % 2) * 10, yy, 18, '255, 168, 102', 0.1 + 0.05 * Math.sin(t * 1.6 + i));
    }
  }

  // -------------------------------------------------------------------------
  // Telegraphs, projectiles, sun tokens, particles
  // -------------------------------------------------------------------------
  function drawTelegraphs(ctx, G, t) {
    for (const tg of G.telegraphs || []) {
      const p = 1 - Math.max(0, tg.timer) / tg.max;
      const pulse = 0.5 + 0.5 * Math.sin(t * 11 + (tg.seed || 0));
      if (tg.type === 'stomp') {
        const y = D.laneY(tg.lane);
        const x = LAWN.x + 4;
        const w = LAWN.cols * LAWN.cw - 8;
        const h = LAWN.ch - 8;
        // lane tint
        const g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, `rgba(255, 110, 130, ${0.04 + 0.05 * pulse})`);
        g.addColorStop(0.65, `rgba(255, 126, 140, ${0.08 + 0.11 * pulse})`);
        g.addColorStop(1, `rgba(255, 162, 110, ${0.16 + 0.16 * pulse})`);
        fillRR(ctx, x, y - h / 2, w, h, 12, g);
        strokeRR(ctx, x + 1, y - h / 2 + 1, w - 2, h - 2, 11, `rgba(255, 142, 150, ${0.3 + 0.3 * pulse})`, 1.7);
        // creeping roots
        ctx.save();
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = `rgba(255, 160, 124, ${0.24 + 0.16 * pulse})`;
          ctx.lineWidth = 2.2 - k * 0.4;
          ctx.beginPath();
          for (let xx = 0; xx <= w; xx += 24) {
            const yy = y - h / 2 + 12 + k * (h - 24) / 2 + Math.sin(xx * 0.06 + t * 3 + k * 1.3 + (tg.seed || 0)) * 4;
            if (xx === 0) ctx.moveTo(x + xx, yy); else ctx.lineTo(x + xx, yy);
          }
          ctx.stroke();
        }
        ctx.restore();
        // warning emblem
        const ex = LAWN.x + LAWN.cols * LAWN.cw - 48;
        circle(ctx, ex, y, 23, 'rgba(8, 12, 16, 0.86)', `rgba(255, 142, 150, 0.9)`, 2.2);
        ctx.beginPath();
        ctx.arc(ex, y, 19, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p), false);
        ctx.strokeStyle = PAL.amber; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.stroke();
        text(ctx, '!', ex, y + 8, 25, PAL.peach, { font: 'display', weight: 800, align: 'center' });
        text(ctx, 'STOMP', ex, y - 32, 8, PAL.peach, { font: 'mono', weight: 700, align: 'center', tracking: 0.8 });
      } else if (tg.type === 'boulder') {
        const { x, y } = tg;
        // marked tile
        fillRR(ctx, x - 42, y - 46, 84, 92, 13, `rgba(255, 104, 124, ${0.1 + 0.09 * pulse})`);
        strokeRR(ctx, x - 41, y - 45, 82, 90, 12, `rgba(255, 178, 142, ${0.58 + 0.35 * pulse})`, 2.1);
        // ground rune
        ellipse(ctx, x, y + 22, 38, 15, 0, `rgba(255, 124, 142, ${0.1 + 0.1 * pulse})`);
        ctx.save();
        ctx.translate(x, y + 20);
        ctx.scale(1, 0.54);
        ctx.rotate(t * 0.8 + (tg.seed || 0));
        ctx.strokeStyle = `rgba(255, 164, 140, ${0.5 + 0.32 * pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 34 + 4 * pulse, 0, TAU); ctx.stroke();
        ctx.setLineDash([8, 9]);
        ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); ctx.stroke();
        }
        ctx.restore();
        const lblY = y < 200 ? y + 34 : y - 68;
        fillRR(ctx, x - 40, lblY, 80, 17, 8, 'rgba(8, 12, 16, 0.82)');
        strokeRR(ctx, x - 39.5, lblY + 0.5, 79, 16, 8, 'rgba(255, 170, 138, 0.6)', 1);
        text(ctx, 'BOULDER', x, lblY + 12, 8, PAL.peach, { font: 'mono', weight: 700, align: 'center', tracking: 0.8 });
        // falling rock
        if (tg.timer > 0.08) {
          const fall = tg.timer / tg.max;
          const ry = y - 38 - fall * 330;
          const alpha = Math.min(1, (1 - fall) * 8);
          glow(ctx, x, ry, 44, '255, 160, 110', 0.35 * alpha);
          // trail
          const trail = ctx.createLinearGradient(0, ry - 90, 0, ry);
          trail.addColorStop(0, 'rgba(255, 150, 110, 0)');
          trail.addColorStop(1, 'rgba(255, 160, 110, 0.34)');
          ctx.fillStyle = trail;
          ctx.beginPath(); ctx.moveTo(x - 12, ry); ctx.lineTo(x - 22, ry - 100); ctx.lineTo(x + 22, ry - 100); ctx.lineTo(x + 12, ry); ctx.closePath(); ctx.fill();
          ctx.save();
          ctx.globalAlpha *= alpha;
          ctx.translate(x, ry);
          ctx.rotate(t * 3.4 + (tg.seed || 0) * 10);
          const rg = ctx.createRadialGradient(-8, -8, 2, 0, 0, 26);
          rg.addColorStop(0, '#9a8371'); rg.addColorStop(0.55, '#5e5147'); rg.addColorStop(1, '#2e2924');
          ctx.beginPath();
          for (let i = 0; i < 9; i++) {
            const a = i * TAU / 9;
            const r = 21 + Math.sin(i * 2.7 + (tg.seed || 0)) * 5;
            const px = Math.cos(a) * r, py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = rg; ctx.fill();
          ctx.strokeStyle = 'rgba(10, 8, 6, 0.85)'; ctx.lineWidth = 2; ctx.stroke();
          const crackCols = (D.SCENES[G.scene] || D.SCENES[0]).boss.colors;
          const crackCol = crackCols[G.boss ? G.boss.phase : 1] || crackCols[1];
          ctx.strokeStyle = `rgba(${crackCol.rgb}, 0.82)`;
          ctx.lineWidth = 2; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(-2, 0); ctx.lineTo(-7, 7); ctx.lineTo(2, 12); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(9, -3); ctx.lineTo(4, 2); ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  function drawProjectile(ctx, p, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 18 + (p.seed || 0));
    if (p.kind === 'frost') {
      glow(ctx, p.x, p.y, 22, '143, 233, 253', 0.35);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(0.02 + Math.sin(t * 8 + (p.seed || 0)) * 0.15);
      const g = ctx.createLinearGradient(-16, 0, 16, 0);
      g.addColorStop(0, 'rgba(143, 233, 253, 0)');
      g.addColorStop(1, '#d9f8ff');
      ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-4, -3.4); ctx.lineTo(13, 0); ctx.lineTo(-4, 3.4); ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(7, 0); ctx.lineTo(-2, 6); ctx.lineTo(-7, 0); ctx.closePath();
      ctx.fillStyle = '#c8f6ff'; ctx.fill();
      ctx.strokeStyle = 'rgba(35, 120, 150, 0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
      for (let i = 0; i < 2; i++) {
        const sx = -24 - i * 9 - ((p.x + i * 7) % 12);
        ctx.strokeStyle = 'rgba(188, 246, 255, 0.45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx - 3, p.y % 2 ? 0 : 0); ctx.lineTo(sx + 3, 0); ctx.moveTo(sx, -3); ctx.lineTo(sx, 3); ctx.stroke();
      }
      ctx.restore();
    } else {
      const gold = p.kind === 'twin';
      glow(ctx, p.x, p.y, 18, gold ? '255, 207, 100' : '139, 224, 160', 0.35);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(t * 10 + (p.seed || 0)) * 0.14);
      const colA = gold ? '#ffe08a' : '#bff2c3';
      const colB = gold ? '#f0ad42' : '#55b579';
      ctx.strokeStyle = gold ? 'rgba(255, 207, 100, 0.3)' : 'rgba(139, 224, 176, 0.25)';
      ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-6, 0); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.quadraticCurveTo(-2, -5.5, 13, 0);
      ctx.quadraticCurveTo(-2, 5.5, -11, 0);
      ctx.closePath();
      const g = ctx.createLinearGradient(-12, 0, 13, 0);
      g.addColorStop(0, colB); g.addColorStop(0.7, colA); g.addColorStop(1, gold ? '#fff4c2' : '#e4ffdd');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(26, 60, 36, 0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
      leaf(ctx, -8, 0, 10, 3.4, -1.7, colB);
      leaf(ctx, -8, 0, 10, 3.4, 1.7, colB);
      ctx.restore();
    }
  }

  function drawProjectiles(ctx, G, t) {
    for (const p of G.projectiles || []) drawProjectile(ctx, p, t);
  }

  function drawSuns(ctx, G, t) {
    for (const s of G.suns || []) {
      const age = s.age || 0;
      const ttl = s.ttl || 8;
      let alpha = 1;
      if (ttl - age < 1.8) alpha = 0.55 + 0.4 * Math.sin(age * 18);
      if (age < 0.25) alpha *= age / 0.25;
      ctx.save();
      ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
      const bob = Math.sin(t * 2.6 + (s.phase || 0)) * 3;
      const hovered = G.hover && G.hover.sun === s;
      if (hovered) {
        circle(ctx, s.x, s.y + bob, 27, null, 'rgba(255, 239, 184, 0.55)', 2);
      }
      glow(ctx, s.x, s.y + bob, 42, '255, 206, 110', 0.28 + 0.08 * Math.sin(t * 3 + (s.phase || 0)));
      sunIcon(ctx, s.x, s.y + bob, 17 + Math.sin(t * 3 + (s.phase || 0)) * 1.2, 1);
      ctx.restore();
      text(ctx, `+${s.amount || 25}`, s.x, s.y + 38 + bob, 8.5, 'rgba(255, 226, 150, 0.82)', { font: 'mono', weight: 700, align: 'center' });
    }
  }

  function drawEffects(ctx, G, t) {
    for (const p of G.particles || []) {
      const life = Math.max(0, p.life);
      const a = Math.min(1, life / (p.maxLife || 0.5));
      ctx.save();
      ctx.globalAlpha = a;
      if (p.kind === 'leaf' || p.kind === 'petal') {
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot || 0) + (p.spin || 0) * (1 - a));
        leaf(ctx, -p.size, 0, p.size * 2, p.size * 0.75, 0, p.color || '#6fbf7c');
      } else if (p.kind === 'smoke') {
        ellipse(ctx, p.x, p.y, p.size * (1.6 - a * 0.6), p.size * (1.2 - a * 0.4), 0, p.color || 'rgba(190, 200, 186, 0.28)');
      } else if (p.kind === 'rock') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.beginPath();
        const s = p.size || 4;
        for (let i = 0; i < 6; i++) {
          const ang = i * TAU / 6 + (p.seed || 0);
          const rr = s * (0.7 + ((i * 37 + (p.seed || 0)) % 5) * 0.071);
          if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath();
        ctx.fillStyle = p.color || '#5d5147'; ctx.fill();
      } else if (p.kind === 'ember' || p.kind === 'glow') {
        glow(ctx, p.x, p.y, (p.size || 3) * 4, p.rgb || '255, 190, 100', a * 0.55);
        circle(ctx, p.x, p.y, (p.size || 3) * a, p.color || '#ffe4a4');
      } else if (p.kind === 'plus') {
        const s = p.size || 4;
        ctx.fillStyle = p.color || '#ffd88a';
        ctx.fillRect(p.x - s, p.y - s * 0.34, s * 2, s * 0.68);
        ctx.fillRect(p.x - s * 0.34, p.y - s, s * 0.68, s * 2);
      } else {
        ctx.fillStyle = p.color || '#ffe4a4';
        if (p.kind === 'spark') {
          const s = (p.size || 3) * (0.4 + a * 0.6);
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        } else {
          circle(ctx, p.x, p.y, (p.size || 3) * a, p.color || '#ffe4a4');
        }
      }
      ctx.restore();
    }
    for (const r of G.rings || []) {
      const k = Math.max(0, r.life / (r.maxLife || 0.5));
      const rad = (r.r0 || 4) + ((r.r1 || 40) - (r.r0 || 4)) * (1 - k * k);
      ctx.save();
      ctx.globalAlpha = k * 0.9;
      ctx.strokeStyle = r.color || PAL.gold;
      ctx.lineWidth = (r.width || 3) * (0.35 + k * 0.65);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * (r.flat || 1), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    for (const f of G.floaters || []) {
      const k = Math.max(0, f.life / (f.maxLife || 1));
      const a = Math.min(1, k * 2.2);
      text(ctx, f.text, f.x, f.y, f.size || 14, f.color || PAL.gold, {
        font: f.font || 'ui', weight: 800, align: 'center', alpha: a,
        stroke: 'rgba(4, 9, 12, 0.86)', lineWidth: 3.4, tracking: f.tracking || 0.3,
      });
    }
  }

  function findPlantAt(G, row, col) {
    for (const p of G.plants || []) if (p.row === row && p.col === col) return p;
    return null;
  }

  function drawHoverAndGhost(ctx, G, t) {
    if (G.state !== 'playing') return;
    if (!G.hover || !G.hover.cell) return;
    const { row, col } = G.hover.cell;
    const c = D.cellCenter(row, col);
    const existing = findPlantAt(G, row, col);
    if (G.trowelMode) {
      if (existing) {
        const hover = G.hover.uiTrowel ? 'rgba(255, 122, 144, 0.20)' : 'rgba(255, 190, 110, 0.14)';
        fillRR(ctx, c.x - LAWN.cw / 2 + 4, c.y - LAWN.ch / 2 + 4, LAWN.cw - 8, LAWN.ch - 8, 12, hover);
        strokeRR(ctx, c.x - LAWN.cw / 2 + 5, c.y - LAWN.ch / 2 + 5, LAWN.cw - 10, LAWN.ch - 10, 11, 'rgba(255, 160, 140, 0.8)', 2);
        // little X above
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 155, 150, 0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c.x + 30, c.y - 42); ctx.lineTo(c.x + 40, c.y - 32); ctx.moveTo(c.x + 40, c.y - 42); ctx.lineTo(c.x + 30, c.y - 32); ctx.stroke();
        ctx.restore();
      }
      return;
    }
    if (G.selectedSeed >= 0) {
      const def = D.PLANTS[D.SEED_ORDER[G.selectedSeed]];
      if (!def) return;
      const sceneNow = D.SCENES[G.scene] || D.SCENES[0];
      const frozenSeed = G.cardFreeze && G.cardFreeze[G.selectedSeed] > 0;
      const blockedHere = (sceneNow.blockedSet && sceneNow.blockedSet.has(row * LAWN.cols + col)) || (G.scorched || []).some((sc) => sc.timer > 0 && sc.row === row && sc.col === col);
      const canAfford = G.sun >= def.cost && G.seedCooldowns[G.selectedSeed] <= 0 && !frozenSeed;
      const valid = canAfford && !existing && !blockedHere;
      const bad = existing || blockedHere;
      const tint = bad ? 'rgba(255, 110, 130, 0.17)' : valid ? 'rgba(255, 231, 166, 0.14)' : 'rgba(255, 255, 255, 0.055)';
      fillRR(ctx, c.x - LAWN.cw / 2 + 5, c.y - LAWN.ch / 2 + 5, LAWN.cw - 10, LAWN.ch - 10, 12, tint);
      strokeRR(ctx, c.x - LAWN.cw / 2 + 5.5, c.y - LAWN.ch / 2 + 5.5, LAWN.cw - 11, LAWN.ch - 11, 12, bad ? 'rgba(255, 122, 144, 0.75)' : valid ? 'rgba(255, 226, 160, 0.7)' : 'rgba(255, 255, 255, 0.22)', 1.8);
      if (valid) {
        ctx.save();
        ctx.globalAlpha = 0.62;
        ctx.translate(c.x, c.y);
        paintPlant(ctx, { type: def.id, phase: 0.8, fireAnim: 0, prodPulse: 0, fuse: 0.65, maxFuse: def.fuse || 0.95, hp: 1, maxHp: 1 }, t);
        ctx.restore();
      } else if (bad) {
        ctx.save();
        ctx.strokeStyle = blockedHere ? 'rgba(180, 226, 255, 0.9)' : 'rgba(255, 140, 140, 0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c.x - 8, c.y - 32); ctx.lineTo(c.x + 8, c.y - 16); ctx.moveTo(c.x + 8, c.y - 32); ctx.lineTo(c.x - 8, c.y - 16); ctx.stroke();
        if (blockedHere) text(ctx, 'NO ROOTS', c.x, c.y + 40, 7.4, 'rgba(214, 242, 255, 0.9)', { font: 'mono', weight: 700, align: 'center', tracking: 1 });
        ctx.restore();
      }
    }
  }

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------
  function drawHUD(ctx, G, t) {
    // top band
    const band = ctx.createLinearGradient(0, 0, 0, 112);
    band.addColorStop(0, 'rgba(4, 10, 16, 0.96)');
    band.addColorStop(0.75, 'rgba(5, 13, 20, 0.9)');
    band.addColorStop(1, 'rgba(5, 13, 20, 0.72)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, W, 110);
    ctx.fillStyle = 'rgba(247, 212, 136, 0.18)';
    ctx.fillRect(0, 109, W, 1);
    // faint radial glow centred on seed tray
    glow(ctx, 450, 54, 420, '120, 196, 152', 0.05);

    // sun panel
    const sp = D.SUN_PANEL;
    fillRR(ctx, sp.x, sp.y, sp.w, sp.h, 14, 'rgba(20, 35, 34, 0.94)');
    strokeRR(ctx, sp.x + 0.5, sp.y + 0.5, sp.w - 1, sp.h - 1, 14, 'rgba(247, 212, 136, 0.42)', 1.4);
    glow(ctx, sp.x + 30, sp.y + 41, 38, '255, 206, 110', 0.2);
    sunIcon(ctx, sp.x + 29, sp.y + 40, 16, 1);
    text(ctx, String(G.sun == null ? 0 : G.sun), sp.x + sp.w - 12, sp.y + 49, 29, PAL.gold, { font: 'display', weight: 700, align: 'right', tracking: 0.5 });
    text(ctx, 'SUN', sp.x + sp.w - 12, sp.y + 67, 8.5, PAL.muted, { font: 'mono', weight: 700, align: 'right', tracking: 2 });

    // seed cards
    for (let i = 0; i < 6; i++) {
      const def = D.PLANTS[D.SEED_ORDER[i]];
      const r = D.SEED_CARDS[i];
      const cd = Math.max(0, G.seedCooldowns ? G.seedCooldowns[i] || 0 : 0);
      const frozen = Math.max(0, G.cardFreeze ? G.cardFreeze[i] || 0 : 0);
      const afford = G.sun >= def.cost;
      const selected = G.selectedSeed === i && frozen <= 0;
      const hovered = G.hover && G.hover.uiSeed === i;
      fillRR(ctx, r.x, r.y, r.w, r.h, 10, selected ? 'rgba(26, 40, 34, 0.98)' : 'rgba(13, 25, 27, 0.96)');
      // accent top
      fillRR(ctx, r.x + 9, r.y + 2, r.w - 18, 2.5, 2, hexA(def.accent, selected ? 0.95 : 0.5));
      ctx.save();
      ctx.globalAlpha = cd > 0 || frozen > 0 ? 0.32 : 1;
      drawSeedIcon(ctx, def.id, r.x + 19, r.y + 2, 56);
      ctx.restore();
      text(ctx, def.name.toUpperCase(), r.x + r.w / 2, r.y + 65.5, 8.1, selected ? PAL.gold : PAL.text, { font: 'ui', weight: 800, align: 'center', tracking: 0.4 });
      sunIcon(ctx, r.x + 29, r.y + 77, 3.6, afford && cd <= 0 && frozen <= 0 ? 0.95 : 0.45);
      text(ctx, String(def.cost), r.x + 56, r.y + 79.8, 8.9, afford || cd > 0 ? PAL.gold : '#ff9292', { font: 'mono', weight: 700, align: 'center' });
      if (!afford && cd <= 0 && frozen <= 0) {
        fillRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9, 'rgba(40, 8, 12, 0.28)');
      }
      if (cd > 0) {
        fillRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9, 'rgba(4, 10, 14, 0.62)');
        text(ctx, `${cd.toFixed(1)}s`, r.x + r.w / 2, r.y + 48, 14, PAL.gold, { font: 'display', weight: 700, align: 'center' });
        text(ctx, 'RECHARGE', r.x + r.w / 2, r.y + 62, 6.4, PAL.muted, { font: 'mono', weight: 700, align: 'center', tracking: 1 });
      }
      if (frozen > 0) {
        // frost-locked seed card
        const fg = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        fg.addColorStop(0, 'rgba(196, 244, 255, 0.82)');
        fg.addColorStop(0.5, 'rgba(106, 190, 232, 0.78)');
        fg.addColorStop(1, 'rgba(60, 112, 178, 0.86)');
        fillRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9, fg);
        strokeRR(ctx, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 9, 'rgba(238, 252, 255, 0.95)', 2);
        // icy corner shards
        ctx.save();
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = '#f2fcff'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        for (const [sx, sy, ang] of [[r.x + 12, r.y + 12, 0.3], [r.x + r.w - 12, r.y + r.h - 10, 2.2], [r.x + r.w - 14, r.y + 12, 1.2]]) {
          for (let k = 0; k < 3; k++) {
            const a = ang + k * Math.PI / 3;
            ctx.beginPath(); ctx.moveTo(sx - Math.cos(a) * 5, sy - Math.sin(a) * 5); ctx.lineTo(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5); ctx.stroke();
          }
        }
        ctx.restore();
        fillRR(ctx, r.x + 8, r.y + 30, r.w - 16, 36, 8, 'rgba(6, 25, 44, 0.78)');
        text(ctx, `${frozen.toFixed(1)}s`, r.x + r.w / 2, r.y + 48, 14, '#eafcff', { font: 'display', weight: 700, align: 'center' });
        text(ctx, 'FROZEN', r.x + r.w / 2, r.y + 62, 7, '#a9ecff', { font: 'mono', weight: 700, align: 'center', tracking: 1.3 });
      }
      // border
      if (selected) {
        glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 65, '255, 211, 130', 0.14);
        strokeRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9, '#ffe4a6', 2.2);
      } else {
        strokeRR(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 10, hovered ? 'rgba(255, 226, 160, 0.7)' : 'rgba(130, 168, 162, 0.28)', 1.2);
      }
      // hotkey badge
      fillRR(ctx, r.x + 5, r.y + 5, 13, 13, 3.5, 'rgba(4, 10, 14, 0.82)');
      strokeRR(ctx, r.x + 5.5, r.y + 5.5, 12, 12, 3, selected ? hexA(PAL.gold, 0.8) : 'rgba(150, 184, 176, 0.35)', 1);
      text(ctx, String(i + 1), r.x + 11.5, r.y + 14.6, 8, selected ? PAL.gold : PAL.muted, { font: 'mono', weight: 700, align: 'center' });
      // small hover wash
      if (hovered && !selected) {
        ctx.save(); ctx.globalAlpha = 0.06; fillRR(ctx, r.x, r.y, r.w, r.h, 10, '#fff1c0'); ctx.restore();
      }
    }

    // boss / endless panel
    const bp = D.BOSS_PANEL;
    fillRR(ctx, bp.x, bp.y, bp.w, bp.h, 14, 'rgba(12, 22, 28, 0.94)');
    strokeRR(ctx, bp.x + 0.5, bp.y + 0.5, bp.w - 1, bp.h - 1, 14, 'rgba(255, 168, 126, 0.32)', 1.4);
    if (G.mode === 'endless' && G.state !== 'title') {
      drawEndlessPanel(ctx, G, bp, t);
    } else {
      drawBossPanel(ctx, G, bp, t);
    }
  }

  function drawBossPanel(ctx, G, bp, t) {
    const scene = D.SCENES[G.scene] || D.SCENES[0];
    const b = G.boss;
    const phase = b ? (b.phase || 1) : 1;
    const col = scene.boss.colors[phase] || scene.boss.colors[1];
    const name = (scene.bossName || D.BOSS.name).toUpperCase();
    text(ctx, name, bp.x + 18, bp.y + 26, 16, PAL.gold, { font: 'display', weight: 700, tracking: 1.8 });
    const maxHp = b ? b.maxHp : scene.boss.maxHp;
    const hp = b ? Math.max(0, b.hp) : 0;
    const ratio = maxHp > 0 ? hp / maxHp : 0;
    const roman = ['I', 'II', 'III'][phase - 1] || 'I';
    text(ctx, b && b.dead ? 'THE CROWN IS BROKEN' : `SCENE ${String(scene.n).padStart(2, '0')} · PHASE ${roman}`, bp.x + bp.w - 18, bp.y + 25, 8.5, hexA(col.hex, 0.9), { font: 'mono', weight: 700, align: 'right', tracking: 1.1 });
    // bar
    const bx = bp.x + 18, by = bp.y + 36, bw = bp.w - 36, bh = 13;
    fillRR(ctx, bx, by, bw, bh, 6.5, 'rgba(4, 9, 12, 0.9)');
    if (ratio > 0) {
      const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, col.hex);
      grad.addColorStop(0.55, hexA(col.hex, 0.92));
      grad.addColorStop(1, col.soft || '#ffe2a8');
      // clip the fill to the bar
      ctx.save();
      rr(ctx, bx + 1, by + 1, bw - 2, bh - 2, 5.5);
      ctx.clip();
      ctx.fillStyle = grad;
      ctx.fillRect(bx + 1, by + 1, (bw - 2) * ratio, bh - 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(bx + 1, by + 1, (bw - 2) * ratio, 3);
      ctx.restore();
    }
    for (const th of scene.boss.phaseThresholds) {
      const tx = bx + bw * th;
      ctx.fillStyle = 'rgba(5, 9, 12, 0.82)';
      ctx.fillRect(tx - 1.3, by - 1, 2.6, bh + 2);
      ctx.fillStyle = 'rgba(255, 236, 190, 0.65)';
      ctx.fillRect(tx - 0.5, by, 1, 3);
    }
    strokeRR(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, 6.5, 'rgba(255, 228, 180, 0.34)', 1.1);
    glow(ctx, bx + 26, by + bh / 2, 26, col.rgb, 0.22);
    text(ctx, `Phase ${roman} · ${maxHp ? Math.ceil(ratio * 100) : 0}%`, bx, bp.y + 67, 8.5, PAL.muted, { font: 'mono', weight: 600, tracking: 0.8 });
    text(ctx, `${Math.ceil(hp).toLocaleString('en-US')} / ${maxHp.toLocaleString('en-US')}`, bp.x + bp.w - 18, bp.y + 67, 8.5, hexA(col.soft || PAL.gold, 0.95), { font: 'mono', weight: 600, align: 'right' });
  }

  function drawEndlessPanel(ctx, G, bp, t) {
    const wave = G.wave || 0;
    const best = (G.save && G.save.bestWave) || 0;
    text(ctx, 'ENDLESS SIEGE', bp.x + 18, bp.y + 26, 16, PAL.gold, { font: 'display', weight: 700, tracking: 1.8 });
    text(ctx, `BEST WAVE ${String(best).padStart(2, '0')}`, bp.x + bp.w - 18, bp.y + 25, 8.5, PAL.mint, { font: 'mono', weight: 700, align: 'right', tracking: 1 });
    text(ctx, wave > 0 ? `WAVE ${String(wave).padStart(2, '0')}` : 'THE DARK GATHERS', bp.x + 18, bp.y + 58, 16, PAL.text, { font: 'display', weight: 700, tracking: 1.4 });
    const remaining = (G.waveQueue ? G.waveQueue.length : 0) + (G.enemies ? G.enemies.length : 0);
    const total = Math.max(1, G.waveTotal || 1);
    let ratio = 0;
    if (G.waveState === 'spawning') ratio = Math.max(0, Math.min(1, 1 - remaining / total));
    const bx = bp.x + 218, by = bp.y + 36, bw = bp.w - 236, bh = 13;
    fillRR(ctx, bx, by, bw, bh, 6.5, 'rgba(4, 9, 12, 0.9)');
    if (ratio > 0) {
      const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, '#8be9fd'); grad.addColorStop(1, '#8be0b0');
      ctx.save(); rr(ctx, bx + 1, by + 1, bw - 2, bh - 2, 5.5); ctx.clip();
      ctx.fillStyle = grad; ctx.fillRect(bx + 1, by + 1, (bw - 2) * ratio, bh - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(bx + 1, by + 1, (bw - 2) * ratio, 3);
      ctx.restore();
    }
    strokeRR(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, 6.5, 'rgba(139, 233, 253, 0.35)', 1.1);
    let sub = '';
    if (G.waveState === 'intermission') sub = `Next wave in ${Math.max(0, G.waveTimer || 0).toFixed(1)}s`;
    else if (G.waveState === 'spawning') sub = `Rotlings remaining: ${remaining}`;
    else sub = 'Hold the line';
    text(ctx, sub, bx, bp.y + 67, 8.5, PAL.muted, { font: 'mono', weight: 600, tracking: 0.6 });
    text(ctx, G.state === 'playing' ? '∞' : (G.state === 'gameover' ? 'THE GARDEN FALLS' : 'ENDLESS'), bp.x + bp.w - 18, bp.y + 67, 8.5, PAL.mint, { font: 'mono', weight: 700, align: 'right' });
  }

  function drawTrowelIcon(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(-1, -2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1, -2); ctx.lineTo(5, -8); ctx.quadraticCurveTo(12, 2, 5, 9); ctx.quadraticCurveTo(-2, 13, -8, 6); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(17, 30, 26, 0.45)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-2, 2); ctx.lineTo(2, 6); ctx.stroke();
    ctx.restore();
  }

  function drawBottomBar(ctx, G, t) {
    const b = D.BOTTOM;
    const grad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    grad.addColorStop(0, 'rgba(5, 13, 18, 0.92)');
    grad.addColorStop(1, 'rgba(4, 10, 14, 0.97)');
    ctx.fillStyle = grad;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = 'rgba(247, 212, 136, 0.16)';
    ctx.fillRect(0, b.y, W, 1);
    // small leaf sprigs at bottom corners
    leaf(ctx, 8, 708, 42, 12, -0.42, 'rgba(38, 74, 55, 0.85)');
    leaf(ctx, 1268, 708, 42, 12, Math.PI + 0.42, 'rgba(38, 74, 55, 0.85)');

    let title = 'THE GARDEN IS YOURS';
    let desc = 'Select a Warden (1–6), then click a lawn tile to plant. Click sun tokens to gather them — they also settle on their own.';
    let accent = PAL.gold;
    if (G.state === 'playing' || G.state === 'paused') {
      if (G.trowelMode) {
        title = 'TROWEL ARMED';
        desc = 'Click a Warden on the lawn to dig it up. Press X or click the trowel again to cancel.';
        accent = PAL.peach;
      } else if (G.selectedSeed >= 0) {
        const def = D.PLANTS[D.SEED_ORDER[G.selectedSeed]];
        if (def) {
          title = `${def.name.toUpperCase()}  ·  ${def.cost} SUN`;
          desc = def.desc;
          accent = def.accent || PAL.gold;
        }
      }
    }
    text(ctx, title, 26, 652, 20, accent, { font: 'display', weight: 700, tracking: 1.3 });
    text(ctx, desc, 26, 674, 11.2, PAL.muted, { font: 'ui', weight: 500 });
    text(ctx, '1–6 SEEDS   ·   CLICK A TILE TO PLANT   ·   X TROWEL   ·   P PAUSE   ·   H FIELD GUIDE   ·   M SOUND', 26, 697, 8.2, PAL.dim, { font: 'mono', weight: 600, tracking: 0.5 });

    // trowel button
    const r = D.TROWEL_RECT;
    const armed = !!G.trowelMode;
    const hovered = G.hover && G.hover.uiTrowel;
    fillRR(ctx, r.x, r.y, r.w, r.h, 12, armed ? 'rgba(58, 37, 20, 0.94)' : hovered ? 'rgba(27, 43, 38, 0.96)' : 'rgba(13, 25, 27, 0.94)');
    strokeRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 11, armed ? PAL.amber : hovered ? 'rgba(255, 226, 160, 0.7)' : 'rgba(138, 174, 164, 0.4)', armed ? 2 : 1.4);
    if (armed) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 70, '255, 180, 100', 0.13);
    drawTrowelIcon(ctx, r.x + 29, r.y + r.h / 2, 1.05, armed ? PAL.amber : PAL.barkLight);
    text(ctx, 'TROWEL', r.x + 53, r.y + 26, 11, armed ? PAL.amber : PAL.text, { font: 'ui', weight: 800, tracking: 1.1 });
    text(ctx, armed ? 'ARMED — CLICK A WARDEN' : 'DIG UP A WARDEN', r.x + 53, r.y + 41, 6.7, armed ? PAL.gold : PAL.dim, { font: 'mono', weight: 600, tracking: 0.4 });
    kbdChip(ctx, 'X', r.x + r.w - 12, r.y + 24, 8, armed ? PAL.amber : PAL.muted, 'right');
  }

  function drawAnnouncement(ctx, G, t) {
    const a = G.announce;
    if (!a || a.t <= 0) return;
    const alpha = Math.max(0, Math.min(1, a.t / 0.25, (a.max - a.t) / 0.35));
    if (alpha <= 0) return;
    const colors = {
      gold: { c: PAL.gold, rgb: '255, 207, 130' },
      rose: { c: PAL.rose, rgb: '255, 122, 144' },
      mint: { c: PAL.mint, rgb: '139, 224, 176' },
      cyan: { c: PAL.cyan, rgb: '139, 233, 253' },
      peach: { c: PAL.peach, rgb: '255, 157, 122' },
    };
    const tone = colors[a.tone] || colors.gold;
    ctx.save();
    ctx.globalAlpha = alpha;
    const yc = 166;
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, 'rgba(4, 10, 14, 0)');
    grad.addColorStop(0.2, 'rgba(4, 10, 14, 0.84)');
    grad.addColorStop(0.8, 'rgba(4, 10, 14, 0.84)');
    grad.addColorStop(1, 'rgba(4, 10, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, yc - 44, W, a.sub ? 84 : 64);
    ctx.strokeStyle = hexA(tone.c, 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(300, yc - 44); ctx.lineTo(980, yc - 44); ctx.moveTo(300, yc + (a.sub ? 40 : 20)); ctx.lineTo(980, yc + (a.sub ? 40 : 20)); ctx.stroke();
    glow(ctx, 640, yc, 320, tone.rgb, 0.08);
    text(ctx, a.title, 640, yc - 4, a.big ? 38 : 30, tone.c, { font: 'display', weight: 700, align: 'center', tracking: 2.2, stroke: 'rgba(3, 8, 12, 0.88)', lineWidth: 5 });
    if (a.sub) text(ctx, a.sub, 640, yc + 23, 11.5, PAL.text, { font: 'ui', weight: 600, align: 'center', tracking: 0.4 });
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Overlays
  // -------------------------------------------------------------------------
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function drawOrnament(ctx, cx, y, halfW, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, y); ctx.lineTo(cx - 24, y);
    ctx.moveTo(cx + 24, y); ctx.lineTo(cx + halfW, y);
    ctx.stroke();
    leaf(ctx, cx - 8, y, 15, 4.4, -2.1, color);
    leaf(ctx, cx + 8, y, 15, 4.4, -1.0, color);
    circle(ctx, cx, y, 2.6, color);
    ctx.restore();
  }
  function drawLock(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, -3, 7, Math.PI, 0); ctx.stroke();
    fillRR(ctx, -10, -3, 20, 15, 4, color);
    circle(ctx, 0, 4, 2.1, 'rgba(8, 18, 20, 0.85)');
    ctx.restore();
  }
  function drawInfinity(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(-6 * s, 0, 7 * s, 5 * s, 0.5, 0, TAU);
    ctx.ellipse(6 * s, 0, 7 * s, 5 * s, -0.5, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  function drawCrown(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.55);
    ctx.lineTo(-s * 1.15, -s * 0.45);
    ctx.lineTo(-s * 0.45, 0);
    ctx.lineTo(0, -s * 0.95);
    ctx.lineTo(s * 0.45, 0);
    ctx.lineTo(s * 1.15, -s * 0.45);
    ctx.lineTo(s, s * 0.55);
    ctx.closePath();
    ctx.fill();
    circle(ctx, -s * 1.15, -s * 0.55, s * 0.18, color);
    circle(ctx, 0, -s * 1.05, s * 0.2, color);
    circle(ctx, s * 1.15, -s * 0.55, s * 0.18, color);
    ctx.restore();
  }

  function pad2(n) { return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0'); }

  function drawTitleStartButton(ctx, r, hover, scene, idx) {
    const accent = scene.accent || PAL.gold;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 178, 80, 0.38)';
    ctx.shadowBlur = hover ? 30 : 18;
    ctx.shadowOffsetY = 5;
    const grad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    grad.addColorStop(0, hover ? '#ffe8ae' : '#f9d58c');
    grad.addColorStop(0.52, '#f2c271');
    grad.addColorStop(1, '#dda451');
    fillRR(ctx, r.x, r.y, r.w, r.h, 15, grad);
    ctx.restore();
    strokeRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 14, 'rgba(255, 243, 208, 0.86)', 2);
    strokeRR(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 10, 'rgba(93, 54, 14, 0.28)', 1);
    drawCrown(ctx, r.x + 34, r.y + r.h / 2, 9.5, '#3b260c');
    glow(ctx, r.x + 34, r.y + r.h / 2, 30, '255, 244, 200', 0.25);
    text(ctx, `START SCENE ${pad2(idx + 1)} — ${scene.name.toUpperCase()}`, r.x + r.w / 2, r.y + r.h / 2 + 7, 18.2, '#261808', { font: 'display', weight: 700, align: 'center', tracking: 1.2 });
    fillRR(ctx, r.x + r.w - 92, r.y + r.h / 2 - 12, 78, 24, 7, 'rgba(39, 25, 9, 0.82)');
    text(ctx, 'ENTER', r.x + r.w - 53, r.y + r.h / 2 + 4, 8.2, PAL.gold, { font: 'mono', weight: 700, align: 'center', tracking: 0.6 });
    if (hover) fillRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 14, 'rgba(255, 255, 255, 0.08)');
  }

  function drawTitleEndlessButton(ctx, r, hover, unlocked, t) {
    const unlockedHover = unlocked && hover;
    ctx.save();
    if (unlocked) {
      ctx.shadowColor = 'rgba(123, 232, 198, 0.22)';
      ctx.shadowBlur = unlockedHover ? 24 : 12;
      ctx.shadowOffsetY = 4;
    }
    const grad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (unlocked) {
      grad.addColorStop(0, unlockedHover ? '#144847' : '#103a3d');
      grad.addColorStop(1, unlockedHover ? '#0d3334' : '#0b2a2f');
    } else {
      grad.addColorStop(0, 'rgba(16, 28, 34, 0.92)');
      grad.addColorStop(1, 'rgba(11, 20, 26, 0.92)');
    }
    fillRR(ctx, r.x, r.y, r.w, r.h, 13, grad);
    ctx.restore();
    strokeRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 12, unlocked ? 'rgba(139, 224, 176, 0.78)' : 'rgba(130, 162, 168, 0.28)', unlocked ? 1.7 : 1.2);
    if (unlocked) {
      drawInfinity(ctx, r.x + 36, r.y + r.h / 2, 1.02, PAL.mint);
      text(ctx, 'ENDLESS SIEGE', 640, r.y + r.h / 2 + 5, 17.5, PAL.mint, { font: 'display', weight: 700, align: 'center', tracking: 1.7 });
      kbdChip(ctx, 'E', r.x + r.w - 18, r.y + r.h / 2 + 3, 8.5, PAL.mint, 'right');
      if (unlockedHover) fillRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 12, 'rgba(255,255,255,0.035)');
    } else {
      drawLock(ctx, r.x + 34, r.y + r.h / 2 - 2, 1.0, 'rgba(180, 198, 194, 0.62)');
      text(ctx, 'ENDLESS SIEGE — LOCKED', 640, r.y + r.h / 2 + 5, 16.5, 'rgba(198, 213, 208, 0.7)', { font: 'display', weight: 700, align: 'center', tracking: 1.5 });
      text(ctx, 'CLEAR ALL FOUR SCENES', r.x + r.w - 18, r.y + r.h / 2 + 3, 7.4, 'rgba(188, 205, 200, 0.55)', { font: 'mono', weight: 700, align: 'right', tracking: 1 });
    }
  }

  function drawTitleSceneCard(ctx, r, scene, i, selected, hovered, unlocked, cleared) {
    const accent = scene.accent || PAL.gold;
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.78;
    if (selected) {
      ctx.shadowColor = hexA(accent, 0.42);
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 4;
    }
    const bg = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (selected) {
      bg.addColorStop(0, 'rgba(26, 48, 44, 0.98)');
      bg.addColorStop(1, 'rgba(11, 28, 31, 0.98)');
    } else {
      bg.addColorStop(0, 'rgba(14, 30, 34, 0.94)');
      bg.addColorStop(1, 'rgba(8, 19, 24, 0.95)');
    }
    fillRR(ctx, r.x, r.y, r.w, r.h, 12, bg);
    ctx.restore();
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.64;
    if (selected) {
      strokeRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 11, hexA(accent, 0.92), 2.2);
      fillRR(ctx, r.x + 12, r.y + 2, r.w - 24, 2.6, 2, hexA(accent, 0.95));
    } else {
      strokeRR(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 11, hovered && unlocked ? hexA(accent, 0.66) : 'rgba(108, 146, 144, 0.34)', hovered && unlocked ? 1.6 : 1.2);
      fillRR(ctx, r.x + 12, r.y + 2, r.w - 24, 2.3, 2, hexA(accent, unlocked ? 0.46 : 0.2));
    }
    if (hovered && !selected && unlocked) fillRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 11, 'rgba(255, 255, 255, 0.035)');
    text(ctx, `SCENE ${pad2(i + 1)}`, r.x + 12, r.y + 18.5, 7.2, hexA(accent, unlocked ? 0.95 : 0.55), { font: 'mono', weight: 700, tracking: 1.2 });
    // difficulty pips, top right
    for (let k = 0; k < 4; k++) {
      const px = r.x + r.w - 13 - (3 - k) * 8;
      circle(ctx, px, r.y + 15.5, 2.4, unlocked && k < scene.stars ? accent : 'rgba(130, 158, 156, 0.32)');
      if (unlocked && k < scene.stars) glow(ctx, px, r.y + 15.5, 8, '255, 230, 170', 0.2);
    }
    text(ctx, scene.name, r.x + 12, r.y + 39, 15, unlocked ? (selected ? PAL.gold : PAL.text) : 'rgba(190, 204, 200, 0.72)', { font: 'display', weight: 700, tracking: 0.2 });
    if (unlocked) {
      text(ctx, scene.bossName.toUpperCase(), r.x + 12, r.y + 54.5, 7, 'rgba(169, 192, 190, 0.86)', { font: 'mono', weight: 700, tracking: 0.5 });
      text(ctx, scene.difficulty.toUpperCase(), r.x + 12, r.y + 67.5, 6.5, hexA(accent, selected ? 0.95 : 0.72), { font: 'mono', weight: 700, tracking: 1 });
      if (cleared) {
        const cxp = r.x + r.w - 17, cyp = r.y + r.h - 16;
        circle(ctx, cxp, cyp, 8, 'rgba(15, 48, 42, 0.92)');
        strokeRR(ctx, cxp - 7.5, cyp - 7.5, 15, 15, 8, hexA(PAL.mint, 0.8), 1.2);
        ctx.save(); ctx.strokeStyle = PAL.mint; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(cxp - 3.5, cyp + 0.2); ctx.lineTo(cxp - 1, cyp + 2.6); ctx.lineTo(cxp + 4, cyp - 2.8); ctx.stroke(); ctx.restore();
      }
    } else {
      text(ctx, 'LOCKED', r.x + 12, r.y + 55.5, 7.2, 'rgba(190, 204, 200, 0.64)', { font: 'mono', weight: 700, tracking: 1.1 });
      text(ctx, `CLEAR SCENE ${pad2(i)}`, r.x + 12, r.y + 67.5, 6.3, 'rgba(170, 190, 186, 0.5)', { font: 'mono', weight: 700, tracking: 0.7 });
      drawLock(ctx, r.x + r.w - 22, r.y + r.h - 20, 0.8, 'rgba(184, 202, 198, 0.64)');
    }
    ctx.restore();
  }

  function drawTitleOverlay(ctx, G, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 8, 12, 0.68)';
    ctx.fillRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 760);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    const P = D.TITLE_PANEL;
    const scene = D.SCENES[G.scene] || D.SCENES[0];
    // panel image
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.68)';
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 16;
    const pg = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
    pg.addColorStop(0, 'rgba(12, 32, 31, 0.97)');
    pg.addColorStop(0.5, 'rgba(8, 22, 28, 0.97)');
    pg.addColorStop(1, 'rgba(6, 15, 22, 0.98)');
    fillRR(ctx, P.x, P.y, P.w, P.h, 24, pg);
    ctx.restore();
    glow(ctx, 640, P.y + 20, 320, '120, 208, 172', 0.08);
    strokeRR(ctx, P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 24, 'rgba(190, 205, 165, 0.38)', 1.6);
    strokeRR(ctx, P.x + 9.5, P.y + 9.5, P.w - 19, P.h - 19, 17, 'rgba(247, 212, 136, 0.13)', 1);
    // botanical corner sprigs
    for (const [cx, cy, sx, sy] of [[P.x + 8, P.y + 8, 1, 1], [P.x + P.w - 8, P.y + 8, -1, 1], [P.x + 8, P.y + P.h - 8, 1, -1], [P.x + P.w - 8, P.y + P.h - 8, -1, -1]]) {
      ctx.save();
      ctx.translate(cx, cy); ctx.scale(sx, sy);
      leaf(ctx, 8, 8, 38, 12, 0.55, 'rgba(76, 132, 84, 0.8)', 'rgba(11, 32, 22, 0.6)', 1.2);
      leaf(ctx, 10, 6, 28, 9, 1.15, 'rgba(100, 156, 94, 0.6)');
      leaf(ctx, 6, 10, 25, 8, -0.1, 'rgba(63, 112, 74, 0.8)');
      ctx.restore();
    }

    const cx = 640;
    const hoverTitle = G.hover && G.hover.uiTitle;
    const hoverScene = G.hover && G.hover.uiScene >= 0 ? G.hover.uiScene : -1;
    text(ctx, 'A MOONLIT LANE DEFENSE', cx, P.y + 28, 9.2, PAL.mint, { font: 'mono', weight: 700, align: 'center', tracking: 3.2 });
    // title with gradient & glow
    const tg = ctx.createLinearGradient(0, P.y + 42, 0, P.y + 102);
    tg.addColorStop(0, '#fff5d4');
    tg.addColorStop(0.5, '#f7d488');
    tg.addColorStop(1, '#d99f4a');
    ctx.save();
    ctx.shadowColor = 'rgba(255, 180, 90, 0.28)';
    ctx.shadowBlur = 24;
    text(ctx, 'BRAMBLEGUARD', cx, P.y + 86, 64, tg, { font: 'display', weight: 700, align: 'center', tracking: 2.2, stroke: 'rgba(26, 25, 12, 0.9)', lineWidth: 7 });
    ctx.restore();
    text(ctx, 'BRAMBLEGUARD', cx, P.y + 86, 64, tg, { font: 'display', weight: 700, align: 'center', tracking: 2.2 });
    text(ctx, 'Four Crowns  &  the Endless Siege', cx, P.y + 108, 13.5, PAL.muted, { font: 'display', weight: 400, align: 'center', tracking: 0.6, style: 'italic' });
    drawOrnament(ctx, cx, P.y + 122, 235, 'rgba(247, 212, 136, 0.42)', 0.9);

    // scene picker label
    text(ctx, 'CHOOSE A SCENE', cx, P.y + 139, 8.2, PAL.dim, { font: 'mono', weight: 700, align: 'center', tracking: 2.2 });
    // little arrows
    kbdChip(ctx, '←', cx - 82, P.y + 137, 7.2, PAL.dim, 'center');
    kbdChip(ctx, '→', cx + 82, P.y + 137, 7.2, PAL.dim, 'center');

    for (let i = 0; i < D.TITLE_SCENE_RECTS.length; i++) {
      const r = D.TITLE_SCENE_RECTS[i];
      const sc = D.SCENES[i];
      drawTitleSceneCard(ctx, r, sc, i, G.scene === i, hoverScene === i, isSceneUnlockedArt(G, i), !!(G.save.scenesCleared && G.save.scenesCleared[i]));
    }

    drawTitleStartButton(ctx, D.TITLE_RECTS.start, hoverTitle === 'start', scene, G.scene);
    const unlocked = !!(G.save && G.save.endlessUnlocked);
    drawTitleEndlessButton(ctx, D.TITLE_RECTS.endless, hoverTitle === 'endless', unlocked, t);

    // selected scene blurb
    text(ctx, `${scene.name} · ${scene.difficulty} — ${scene.blurb}`, cx, P.y + 366, 10.7, PAL.text, { font: 'ui', weight: 600, align: 'center' });
    text(ctx, scene.blockedNote || '', cx, P.y + 384, 9.6, hexA(scene.accent || PAL.gold, 0.88), { font: 'ui', weight: 500, align: 'center' });

    // footer note / notice
    const clearedCount = (G.save.scenesCleared || []).filter(Boolean).length;
    let footer = `SCENES CLEARED ${pad2(clearedCount)} / 04  ·  CROWNS FELLED ${G.save.bossWins || 0}×  ·  ENDLESS LOCKED`;
    let footerColor = 'rgba(160, 183, 180, 0.82)';
    if (G.save && G.save.endlessUnlocked) {
      footer = `ALL SCENES CLEARED  ·  CROWNS FELLED ${G.save.bossWins || 0}×  ·  BEST ENDLESS WAVE ${pad2(G.save.bestWave || 0)}`;
      footerColor = PAL.mint;
    }
    if (G.titleNotice && G.titleNotice.t > 0) {
      footer = G.titleNotice.text;
      footerColor = PAL.peach;
    }
    text(ctx, footer, cx, P.y + 438, 8.8, footerColor, { font: 'mono', weight: 700, align: 'center', tracking: 1.1 });
    text(ctx, '1–4 SELECT SCENE  ·  ←/→ BROWSE  ·  ENTER START  ·  E ENDLESS  ·  H GUIDE  ·  M SOUND', cx, P.y + 414, 8, PAL.dim, { font: 'mono', weight: 600, align: 'center', tracking: 0.35 });
    ctx.restore();
  }

  function isSceneUnlockedArt(G, i) {
    if (i <= 0) return true;
    if (G.save.endlessUnlocked) return true;
    return !!(G.save.scenesCleared && G.save.scenesCleared[i - 1]);
  }

  function drawPauseOverlay(ctx, G, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 8, 12, 0.66)';
    ctx.fillRect(0, 0, W, H);
    const P = { x: 424, y: 270, w: 432, h: 178 };
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
    const pg = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
    pg.addColorStop(0, 'rgba(12, 32, 31, 0.97)'); pg.addColorStop(1, 'rgba(7, 16, 23, 0.98)');
    fillRR(ctx, P.x, P.y, P.w, P.h, 20, pg);
    ctx.restore();
    strokeRR(ctx, P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 20, 'rgba(190, 205, 165, 0.35)', 1.5);
    drawOrnament(ctx, 640, P.y + 30, 130, 'rgba(247, 212, 136, 0.4)', 0.9);
    text(ctx, 'PAUSED', 640, P.y + 88, 38, PAL.gold, { font: 'display', weight: 700, align: 'center', tracking: 3.4, stroke: 'rgba(34, 23, 8, 0.8)', lineWidth: 4 });
    text(ctx, 'The garden waits. Nothing stirs.', 640, P.y + 116, 11.5, PAL.muted, { font: 'display', align: 'center', style: 'italic' });
    text(ctx, 'P / ESC — resume   ·   H — field guide   ·   T — title', 640, P.y + 148, 9, PAL.dim, { font: 'mono', weight: 600, align: 'center', tracking: 0.7 });
    ctx.restore();
  }

  function drawVictoryOverlay(ctx, G, t) {
    const v = G.victory || {};
    const scene = D.SCENES[v.sceneIndex == null ? G.scene : v.sceneIndex] || D.SCENES[G.scene] || D.SCENES[0];
    const isFinal = v.kind === 'final';
    const next = isFinal ? null : (D.SCENES[v.nextSceneIndex] || D.SCENES[(v.sceneIndex == null ? G.scene : v.sceneIndex) + 1] || null);
    ctx.save();
    ctx.fillStyle = 'rgba(3, 8, 12, 0.72)';
    ctx.fillRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(640, 360, 160, 640, 360, 760);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)'); vg.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    const P = { x: 340, y: 96, w: 600, h: 520 };
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 14;
    const pg = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
    pg.addColorStop(0, 'rgba(13, 35, 32, 0.98)');
    pg.addColorStop(0.55, 'rgba(8, 22, 26, 0.98)');
    pg.addColorStop(1, 'rgba(6, 15, 21, 0.99)');
    fillRR(ctx, P.x, P.y, P.w, P.h, 22, pg);
    ctx.restore();
    glow(ctx, 640, P.y + 80, 260, '139, 224, 176', 0.12);
    strokeRR(ctx, P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 22, 'rgba(139, 224, 176, 0.42)', 1.7);
    strokeRR(ctx, P.x + 9.5, P.y + 9.5, P.w - 19, P.h - 19, 15, 'rgba(247, 212, 136, 0.13)', 1);
    for (const [cx, cy, sx, sy] of [[P.x + 8, P.y + 8, 1, 1], [P.x + P.w - 8, P.y + 8, -1, 1], [P.x + 8, P.y + P.h - 8, 1, -1], [P.x + P.w - 8, P.y + P.h - 8, -1, -1]]) {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sx, sy);
      leaf(ctx, 8, 8, 32, 10, 0.55, 'rgba(76, 132, 84, 0.8)');
      leaf(ctx, 8, 8, 24, 8, -0.1, 'rgba(60, 108, 72, 0.8)');
      ctx.restore();
    }
    text(ctx, `${(v.bossName || scene.bossName).toUpperCase()} FALLS`, 640, P.y + 36, 10.2, hexA(v.kind === 'final' ? PAL.mint : (scene.accent || PAL.mint), 0.95), { font: 'mono', weight: 700, align: 'center', tracking: 3 });
    const tg = ctx.createLinearGradient(0, P.y + 52, 0, P.y + 100);
    tg.addColorStop(0, '#fff6d8'); tg.addColorStop(0.55, '#f7d488'); tg.addColorStop(1, '#dca650');
    text(ctx, isFinal ? 'THE GARDEN HOLDS' : 'SCENE CLEARED', 640, P.y + 88, 44, tg, { font: 'display', weight: 700, align: 'center', tracking: 1.8, stroke: 'rgba(24, 23, 12, 0.9)', lineWidth: 5.5 });
    text(ctx, isFinal ? 'The crown of roots is broken. The Hearthbloom still breathes.' : `${scene.name} is safe. The dark retreats — for now.`, 640, P.y + 114, 12.4, PAL.muted, { font: 'display', align: 'center', style: 'italic' });
    drawOrnament(ctx, 640, P.y + 132, 210, 'rgba(247, 212, 136, 0.42)', 0.9);
    const cards = [
      ['TIME', formatTime(v.time || 0)],
      ['ROTLINGS FELLED', String(v.kills || 0)],
      ['WARDENS PLANTED', String(v.plants || 0)],
      ['SUN GATHERED', String(v.sun || 0)],
    ];
    const cardW = 252, cardH = 60, gap = 12;
    const startX = 640 - cardW - gap / 2;
    for (let i = 0; i < 4; i++) {
      const x = startX + (i % 2) * (cardW + gap);
      const y = P.y + 148 + Math.floor(i / 2) * (cardH + 10);
      fillRR(ctx, x, y, cardW, cardH, 10, 'rgba(9, 22, 27, 0.82)');
      strokeRR(ctx, x + 0.5, y + 0.5, cardW - 1, cardH - 1, 10, 'rgba(154, 190, 172, 0.25)', 1.1);
      text(ctx, cards[i][0], x + 16, y + 22, 8, PAL.dim, { font: 'mono', weight: 700, tracking: 1.4 });
      text(ctx, cards[i][1], x + 16, y + 47, 23, PAL.gold, { font: 'display', weight: 700, tracking: 0.8 });
    }
    // unlocked / next-scene badge
    const badgeW = isFinal ? 326 : 360;
    const badgeY = P.y + 290;
    fillRR(ctx, 640 - badgeW / 2, badgeY, badgeW, 32, 16, 'rgba(15, 52, 48, 0.86)');
    strokeRR(ctx, 640 - badgeW / 2 + 0.5, badgeY + 0.5, badgeW - 1, 31, 15.5, 'rgba(139, 224, 176, 0.72)', 1.4);
    if (isFinal) {
      drawInfinity(ctx, 640 - badgeW / 2 + 28, badgeY + 16, 0.8, PAL.mint);
      text(ctx, 'ENDLESS SIEGE UNLOCKED', 640 + 10, badgeY + 20.5, 9.6, PAL.mint, { font: 'mono', weight: 700, align: 'center', tracking: 1.9 });
      text(ctx, 'The night is not finished with you.', 640, P.y + 346, 13, PAL.text, { font: 'display', align: 'center', style: 'italic' });
      text(ctx, 'Keep this garden. Endless waves begin the moment you continue.', 640, P.y + 366, 10.4, PAL.muted, { font: 'ui', weight: 500, align: 'center' });
    } else {
      drawCrown(ctx, 640 - badgeW / 2 + 28, badgeY + 14, 7.2, PAL.mint);
      text(ctx, `NEXT — SCENE ${pad2(next ? next.n : 0)} · ${(next ? next.name : '').toUpperCase()}`, 640 + 10, badgeY + 20.5, 9.4, PAL.mint, { font: 'mono', weight: 700, align: 'center', tracking: 1.5 });
      text(ctx, 'The crown moves on. Another garden calls.', 640, P.y + 346, 13, PAL.text, { font: 'display', align: 'center', style: 'italic' });
      text(ctx, next ? `${next.bossName} — ${next.difficulty}. ${next.blockedNote}` : '', 640, P.y + 366, 10.1, PAL.muted, { font: 'ui', weight: 500, align: 'center' });
    }
    // primary button
    const r = D.VICTORY_RECT;
    const hover = G.hover && G.hover.uiButton === 'continue';
    ctx.save();
    ctx.shadowColor = 'rgba(123, 232, 198, 0.28)'; ctx.shadowBlur = hover ? 28 : 16; ctx.shadowOffsetY = 4;
    const bgr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    bgr.addColorStop(0, hover ? '#1e5d55' : '#164a46'); bgr.addColorStop(1, '#0c2f31');
    fillRR(ctx, r.x, r.y, r.w, r.h, 13, bgr);
    ctx.restore();
    strokeRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 12, 'rgba(139, 224, 176, 0.86)', 1.8);
    glow(ctx, 640, r.y + r.h / 2, 240, '139, 224, 176', 0.07);
    const actionLabel = isFinal ? 'ENTER — CONTINUE TO ENDLESS SIEGE' : `ENTER — FACE ${(next ? next.bossName : 'THE NEXT CROWN').toUpperCase()}`;
    text(ctx, actionLabel, 640, r.y + 35, 16.5, '#f1fff5', { font: 'display', weight: 700, align: 'center', tracking: 1.3 });
    text(ctx, 'T — RETURN TO TITLE', 640, P.y + 470, 9, PAL.dim, { font: 'mono', weight: 600, align: 'center', tracking: 1.2 });
    ctx.restore();
  }

  function drawGameOverOverlay(ctx, G, t) {
    const s = G.runSummary || {};
    const endless = s.mode === 'endless' || G.mode === 'endless';
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 12, 0.74)';
    ctx.fillRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(640, 360, 140, 640, 360, 740);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)'); vg.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    const P = { x: 360, y: 130, w: 560, h: 392 };
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)'; ctx.shadowBlur = 48; ctx.shadowOffsetY = 14;
    const pg = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
    pg.addColorStop(0, 'rgba(35, 20, 23, 0.97)');
    pg.addColorStop(0.55, 'rgba(17, 16, 24, 0.98)');
    pg.addColorStop(1, 'rgba(8, 12, 19, 0.99)');
    fillRR(ctx, P.x, P.y, P.w, P.h, 22, pg);
    ctx.restore();
    strokeRR(ctx, P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 22, 'rgba(255, 122, 144, 0.42)', 1.7);
    strokeRR(ctx, P.x + 9.5, P.y + 9.5, P.w - 19, P.h - 19, 15, 'rgba(247, 212, 136, 0.1)', 1);
    // corner dead leaves
    for (const [cx, cy, sx, sy] of [[P.x + 8, P.y + 8, 1, 1], [P.x + P.w - 8, P.y + 8, -1, 1], [P.x + 8, P.y + P.h - 8, 1, -1], [P.x + P.w - 8, P.y + P.h - 8, -1, -1]]) {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sx, sy);
      leaf(ctx, 8, 8, 32, 10, 0.55, 'rgba(112, 84, 70, 0.8)');
      leaf(ctx, 8, 8, 23, 7.5, -0.1, 'rgba(82, 66, 66, 0.8)');
      ctx.restore();
    }
    const goScene = D.SCENES[s.scene == null ? G.scene : s.scene] || D.SCENES[G.scene] || D.SCENES[0];
    const goName = s.bossName || goScene.bossName || 'THE HOLLOW KING';
    text(ctx, endless ? 'ENDLESS SIEGE' : `${goName.toUpperCase()} ENDURES`, 640, P.y + 34, 10, PAL.rose, { font: 'mono', weight: 700, align: 'center', tracking: 3 });
    const tg = ctx.createLinearGradient(0, P.y + 48, 0, P.y + 92);
    tg.addColorStop(0, '#ffe3d6'); tg.addColorStop(0.5, '#ffa4ac'); tg.addColorStop(1, '#dc6b77');
    text(ctx, 'THE GARDEN FALLS', 640, P.y + 82, 43, tg, { font: 'display', weight: 700, align: 'center', tracking: 2, stroke: 'rgba(30, 12, 14, 0.92)', lineWidth: 5 });
    text(ctx, endless ? 'The endless dark takes another garden. It will remember your name.' : 'The Hearthbloom dims. Its roots remember the light.', 640, P.y + 110, 12.2, PAL.muted, { font: 'display', align: 'center', style: 'italic' });
    drawOrnament(ctx, 640, P.y + 128, 200, 'rgba(255, 170, 160, 0.34)', 0.9);
    let cards;
    if (endless) {
      cards = [
        ['WAVE REACHED', String(s.wave || 0).padStart(2, '0')],
        ['BEST WAVE', String(s.bestWave == null ? (G.save ? G.save.bestWave : 0) : s.bestWave).padStart(2, '0')],
        ['TIME', formatTime(s.time || 0)],
      ];
    } else {
      cards = [
        ['CROWN REMAINING', `${Math.max(0, Math.round(s.bossRemaining == null ? (G.boss ? (G.boss.hp / G.boss.maxHp) * 100 : 0) : s.bossRemaining))}%`],
        ['TIME', formatTime(s.time || 0)],
        ['ROTLINGS FELLED', String(s.kills || 0)],
      ];
    }
    const cw = 157, gap = 8;
    const totalW = cw * 3 + gap * 2;
    const startX = 640 - totalW / 2;
    for (let i = 0; i < 3; i++) {
      const x = startX + i * (cw + gap);
      const y = P.y + 142;
      fillRR(ctx, x, y, cw, 62, 10, 'rgba(10, 14, 22, 0.74)');
      strokeRR(ctx, x + 0.5, y + 0.5, cw - 1, 61, 10, 'rgba(195, 163, 160, 0.22)', 1.1);
      text(ctx, cards[i][0], x + cw / 2, y + 22, 7.4, PAL.dim, { font: 'mono', weight: 700, align: 'center', tracking: 1 });
      text(ctx, cards[i][1], x + cw / 2, y + 48, 22, PAL.gold, { font: 'display', weight: 700, align: 'center', tracking: 0.5 });
    }
    text(ctx, endless ? 'The Hearthbloom will bloom again at dawn.' : 'Regrow. Reposition. Return stronger.', 640, P.y + 238, 12.4, PAL.text, { font: 'display', align: 'center', style: 'italic' });
    // button
    const r = D.GAMEOVER_RECT;
    const hover = G.hover && G.hover.uiButton === 'retry';
    ctx.save();
    ctx.shadowColor = 'rgba(255, 153, 125, 0.24)'; ctx.shadowBlur = hover ? 26 : 14; ctx.shadowOffsetY = 4;
    const bgr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    bgr.addColorStop(0, hover ? '#6c2f33' : '#55272c'); bgr.addColorStop(1, '#2b1720');
    fillRR(ctx, r.x, r.y, r.w, r.h, 13, bgr);
    ctx.restore();
    strokeRR(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 12, 'rgba(255, 157, 144, 0.8)', 1.7);
    text(ctx, 'ENTER — TRY AGAIN', 640, r.y + 34, 18, '#ffe6d2', { font: 'display', weight: 700, align: 'center', tracking: 1.7 });
    let hint = 'T — RETURN TO TITLE';
    if (!endless && G.save && G.save.endlessUnlocked) hint = 'E — ENDLESS SIEGE   ·   T — RETURN TO TITLE';
    text(ctx, hint, 640, P.y + 344, 9, PAL.dim, { font: 'mono', weight: 600, align: 'center', tracking: 1.1 });
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Scorched landing tiles (Cinder Hollow boulders)
  // -------------------------------------------------------------------------
  function drawScorched(ctx, G, t) {
    if (!G.scorched || !G.scorched.length) return;
    for (const sc of G.scorched) {
      if (sc.timer <= 0) continue;
      const c = D.cellCenter(sc.row, sc.col);
      const pulse = 0.5 + 0.5 * Math.sin(t * 7 + sc.row * 1.7 + sc.col);
      const edge = Math.min(1, sc.timer / 0.5);
      ctx.save();
      fillRR(ctx, c.x - 41, c.y - 46, 82, 92, 13, `rgba(12, 8, 6, ${0.48 + 0.14 * edge})`);
      strokeRR(ctx, c.x - 40.5, c.y - 45.5, 81, 91, 13, `rgba(255, 138, 78, ${0.45 + 0.28 * pulse})`, 1.8);
      glow(ctx, c.x, c.y + 10, 44, '255, 122, 62', 0.16 + 0.12 * pulse);
      // dark cracked earth
      ellipse(ctx, c.x, c.y + 12, 30, 17, 0.15, 'rgba(8, 6, 6, 0.55)');
      ctx.strokeStyle = `rgba(255, 152, 86, ${0.5 + 0.36 * pulse})`;
      ctx.lineWidth = 1.7; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x - 27, c.y + 2); ctx.lineTo(c.x - 14, c.y + 10); ctx.lineTo(c.x - 19, c.y + 22); ctx.lineTo(c.x - 5, c.y + 30);
      ctx.moveTo(c.x - 14, c.y + 10); ctx.lineTo(c.x + 2, c.y + 4); ctx.lineTo(c.x + 14, c.y + 11);
      ctx.moveTo(c.x + 6, c.y + 26); ctx.lineTo(c.x + 19, c.y + 32); ctx.lineTo(c.x + 29, c.y + 24);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 214, 154, ${0.4 + 0.3 * pulse})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(c.x - 14, c.y + 10); ctx.lineTo(c.x - 10, c.y + 15); ctx.moveTo(c.x + 2, c.y + 4); ctx.lineTo(c.x + 7, c.y + 7); ctx.stroke();
      for (const [dx, dy] of [[-22, 22], [18, 6], [2, 34]]) {
        glow(ctx, c.x + dx, c.y + dy, 8, '255, 168, 96', 0.3 + 0.25 * pulse);
        circle(ctx, c.x + dx, c.y + dy, 1.3, 'rgba(255, 230, 180, 0.9)');
      }
      text(ctx, 'SCORCHED', c.x, c.y + 42, 6.2, `rgba(255, 196, 140, ${0.6 + 0.3 * pulse})`, { font: 'mono', weight: 700, align: 'center', tracking: 1 });
      ctx.restore();
    }
  }

  // -------------------------------------------------------------------------
  // Master render
  // -------------------------------------------------------------------------
  function render(ctx, G) {
    const t = G.time || 0;
    const scene = D.SCENES[G.scene] || D.SCENES[0];
    ctx.clearRect(0, 0, W, H);
    const bg = bgCanvases[G.scene];
    if (bg) ctx.drawImage(bg, 0, 0);
    drawAmbient(ctx, t, scene.theme);
    drawScorched(ctx, G, t);
    drawPortal(ctx, G, t);
    if (G.boss) drawBoss(ctx, G.boss, t, G);
    drawHearthbloom(ctx, G, t);
    drawMowers(ctx, G, t);
    drawHoverAndGhost(ctx, G, t);
    for (const p of G.plants || []) drawPlant(ctx, p, t);
    const enemies = G.enemies ? G.enemies.slice().sort((a, b) => (a.y || 0) - (b.y || 0)) : [];
    for (const e of enemies) drawEnemy(ctx, e, t);
    drawTelegraphs(ctx, G, t);
    drawProjectiles(ctx, G, t);
    drawSuns(ctx, G, t);
    drawEffects(ctx, G, t);
    if (vignetteCanvas) ctx.drawImage(vignetteCanvas, 0, 0);
    if (G.hurtFlash > 0 && G.state === 'playing') {
      ctx.save();
      ctx.fillStyle = `rgba(255, 78, 100, ${Math.min(0.22, G.hurtFlash * 0.55)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    drawHUD(ctx, G, t);
    drawBottomBar(ctx, G, t);
    drawAnnouncement(ctx, G, t);
    if (G.state === 'title') drawTitleOverlay(ctx, G, t);
    else if (G.state === 'paused') drawPauseOverlay(ctx, G, t);
    else if (G.state === 'victory') drawVictoryOverlay(ctx, G, t);
    else if (G.state === 'gameover') drawGameOverOverlay(ctx, G, t);
    // small axis marks for debugging? none — this is the final frame.
  }

  function init() {
    bgCanvases = D.SCENES.map((scene) => buildSceneBackground(scene));
    vignetteCanvas = buildVignette();
    seedIcons = buildSeedIcons();
  }

  BG.art = { init, render, formatTime };
})();
