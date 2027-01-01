import gsap from 'gsap';
import { clamp, lerp, mountCanvas, pointerPos, mixRgb } from './util.js';

export function mountDive(root, exp, ctx) {
  root.innerHTML = `
    <div class="dive-wrap">
      <canvas class="demo-canvas" aria-label="A descent through the sea. Scroll or drag up to dive."></canvas>
      <div class="dive-hud">
        <div class="dive-readout"><span id="dive-num">0</span><em>m</em></div>
        <div class="dive-zone" id="dive-zone">Sunlit water</div>
        <div class="dive-gauge" aria-hidden="true">
          <span class="dive-gauge-line"></span>
          <span class="dive-gauge-fill" id="dive-fill"></span>
          <span class="dive-gauge-dot" id="dive-dot"></span>
          <i style="top:0%">0</i>
          <i style="top:33.33%">40</i>
          <i style="top:66.66%">80</i>
          <i style="top:100%">120</i>
        </div>
      </div>
      <div class="demo-hint">Scroll or drag up to dive · Drag down to rise</div>
    </div>
  `;
  const wrap = root.querySelector('.dive-wrap');
  const canvas = root.querySelector('canvas');
  const c = canvas.getContext('2d');
  const numEl = root.querySelector('#dive-num');
  const zoneEl = root.querySelector('#dive-zone');
  const fillEl = root.querySelector('#dive-fill');
  const dotEl = root.querySelector('#dive-dot');
  let W = 1;
  let H = 1;
  let dpr = 1;
  let raf = 0;
  let lastT = performance.now();
  let depth = 0;
  let targetDepth = 0;
  let elapsed = 0;
  let drag = null;
  let lastNum = -1;
  let lastZone = '';
  const MAX_DEPTH = 120;

  const particles = [];
  for (let i = 0; i < 90; i++) {
    particles.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 2.2,
      par: 0.35 + Math.random() * 0.9,
      drift: (Math.random() - 0.5) * 0.04,
      glow: Math.random() > 0.52,
      ph: Math.random() * Math.PI * 2,
    });
  }
  const jellies = [
    { x: 0.2, d: 38, s: 22, hue: 0, par: 0.55, ph: 0.4 },
    { x: 0.78, d: 56, s: 16, hue: 1, par: 0.7, ph: 2.1 },
    { x: 0.42, d: 74, s: 27, hue: 2, par: 0.45, ph: 4.2 },
    { x: 0.84, d: 96, s: 19, hue: 0, par: 0.35, ph: 5.3 },
    { x: 0.15, d: 108, s: 14, hue: 1, par: 0.3, ph: 1.1 },
  ];
  const fish = [
    { x: 0.62, d: 18, y: 0.4, n: 7, dir: -1, par: 0.65, speed: 0.013 },
    { x: 0.2, d: 50, y: 0.62, n: 5, dir: 1, par: 0.5, speed: 0.018 },
    { x: 0.7, d: 84, y: 0.58, n: 4, dir: -1, par: 0.35, speed: 0.01 },
  ];

  function resize() {
    const rect = root.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  resize();

  const topA = [252, 198, 120];
  const midA = [62, 170, 180];
  const botA = [12, 72, 110];
  const topB = [12, 82, 108];
  const midB = [7, 36, 76];
  const botB = [3, 13, 31];

  function rgbStr(arr, a = 1) {
    return `rgba(${Math.round(arr[0])}, ${Math.round(arr[1])}, ${Math.round(arr[2])}, ${a})`;
  }

  function ridge(x, layer, time) {
    if (layer === 0) return Math.sin(x * 0.008 + time * 0.2) * 14 + Math.sin(x * 0.021 + 1) * 6;
    if (layer === 1) return Math.sin(x * 0.011 + 2.2 + time * 0.12) * 23 + Math.cos(x * 0.03) * 8;
    if (layer === 2) return Math.sin(x * 0.006 + 4 + time * 0.08) * 36 + Math.sin(x * 0.018) * 12;
    return Math.sin(x * 0.01 + 1.3) * 28 + Math.sin(x * 0.04 + time * 0.05) * 5;
  }

  function drawJelly(j, t) {
    const alpha = clamp(1 - Math.abs(depth - j.d) / 34, 0, 1) * 0.95;
    if (alpha <= 0.01) return;
    // as we go down, jellyfish drift up past us at their own parallax speed
    const scroll = (j.d - depth) * j.par;
    const x = W * j.x + Math.sin(t * 0.18 + j.ph) * 14;
    const y = H * 0.48 + scroll * H * 0.014 + Math.cos(t * 0.22 + j.ph) * 10;
    const s = j.s * clamp(W / 520, 0.82, 1.15);
    const cols = [
      ['#a7e4d5', 'rgba(130, 210, 205, 0.9)', 'rgba(95, 170, 200, 0.22)'],
      ['#f1b9d2', 'rgba(235, 150, 190, 0.9)', 'rgba(160, 110, 200, 0.2)'],
      ['#f0cf92', 'rgba(235, 190, 120, 0.9)', 'rgba(200, 120, 80, 0.18)'],
    ][j.hue];

    // halo
    const halo = c.createRadialGradient(x, y, 0, x, y, s * 4.2);
    halo.addColorStop(0, cols[2]);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = halo;
    c.globalAlpha = alpha * 0.9;
    c.beginPath();
    c.arc(x, y, s * 4.2, 0, Math.PI * 2);
    c.fill();

    // tentacles
    c.globalAlpha = alpha * 0.55;
    c.strokeStyle = cols[1];
    c.lineWidth = 1.4;
    for (let k = 0; k < 6; k++) {
      const tx = x - s * 0.7 + (k / 5) * s * 1.4;
      c.beginPath();
      for (let q = 0; q <= 12; q++) {
        const u = q / 12;
        const px = tx + Math.sin(u * 5 + t * 1.1 + k * 1.7 + j.ph) * s * 0.22 * u;
        const py = y + s * 0.28 + u * s * (1.7 + (k % 2) * 0.45);
        if (q === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
    }

    // bell
    c.globalAlpha = alpha;
    const bell = c.createLinearGradient(x, y - s, x, y + s * 0.5);
    bell.addColorStop(0, cols[0]);
    bell.addColorStop(0.7, cols[1]);
    bell.addColorStop(1, 'rgba(255,255,255,0.1)');
    c.fillStyle = bell;
    c.beginPath();
    c.moveTo(x - s, y + s * 0.14);
    c.bezierCurveTo(x - s * 1.08, y - s * 1.08, x + s * 1.08, y - s * 1.08, x + s, y + s * 0.14);
    for (let k = 0; k <= 6; k++) {
      const bx = x + s - (k / 6) * s * 2;
      const by = y + s * 0.14 + Math.sin(k * 1.8 + t * 2 + j.ph) * s * 0.09;
      c.lineTo(bx, by);
    }
    c.closePath();
    c.fill();
    c.globalAlpha = alpha * 0.38;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(x - s * 0.25, y - s * 0.42, s * 0.42, s * 0.2, -0.35, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  }

  function drawFish(t) {
    fish.forEach((school) => {
      const alpha = clamp(1 - Math.abs(depth - school.d) / 26, 0, 1) * 0.42;
      if (alpha < 0.01) return;
      const baseX = mod2(school.x * W + school.dir * ((elapsed * school.speed * W) % (W * 1.7)) + W * 0.35, W * 1.4) - W * 0.2;
      const baseY = H * school.y + (school.d - depth) * school.par * H * 0.01 + Math.sin(t * 0.3 + school.d) * 18;
      c.save();
      c.globalAlpha = alpha;
      c.fillStyle = '#bfe8e2';
      for (let k = 0; k < school.n; k++) {
        const fx = baseX + (k - school.n / 2) * 20 + Math.sin(k * 2.3) * 13;
        const fy = baseY + Math.sin(k * 1.7 + t * 0.8) * 9 + (k % 2) * 7;
        const s = 4.2 + (k % 3) * 1.3;
        c.save();
        c.translate(fx, fy);
        c.scale(school.dir, 1);
        c.beginPath();
        c.ellipse(0, 0, s, s * 0.42, 0, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(-s * 0.85, 0);
        c.lineTo(-s * 1.65, -s * 0.55);
        c.lineTo(-s * 1.65, s * 0.55);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.restore();
    });
  }
  function mod2(n, m) {
    return ((n % m) + m) % m;
  }

  function draw() {
    const d = clamp(depth / MAX_DEPTH, 0, 1);
    const midT = clamp((d - 0.15) / 0.7, 0, 1);
    const deepT = clamp((d - 0.35) / 0.65, 0, 1);
    const top = mixRgb(topA, topB, clamp(d * 1.4, 0, 1));
    const mid = mixRgb(midA, midB, midT);
    const bot = mixRgb(botA, botB, deepT);

    const grad = c.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, rgbStr(top));
    grad.addColorStop(0.3, rgbStr(mixRgb(top, mid, 0.72)));
    grad.addColorStop(0.62, rgbStr(mid));
    grad.addColorStop(1, rgbStr(bot));
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);

    // sun bloom near the surface
    if (d < 0.6) {
      const sunA = clamp(1 - d * 1.8, 0, 1);
      const sx = W * 0.6;
      const sy = -H * 0.05 + depth * H * 0.003;
      const sun = c.createRadialGradient(sx, sy, 5, sx, sy, W * 0.75);
      sun.addColorStop(0, `rgba(255, 236, 190, ${0.8 * sunA})`);
      sun.addColorStop(0.25, `rgba(255, 200, 128, ${0.34 * sunA})`);
      sun.addColorStop(1, 'rgba(255, 180, 100, 0)');
      c.fillStyle = sun;
      c.fillRect(0, 0, W, H * 0.8);

      // slanted light shafts
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const bx = W * (0.1 + i * 0.21) + Math.sin(elapsed * 0.22 + i) * 22;
        const sway = Math.sin(elapsed * 0.16 + i * 1.8) * 0.08;
        const g = c.createLinearGradient(0, 0, 0, H * 0.9);
        g.addColorStop(0, `rgba(255, 232, 184, ${0.19 * sunA})`);
        g.addColorStop(0.55, `rgba(190, 238, 230, ${0.05 * sunA})`);
        g.addColorStop(1, 'rgba(150, 220, 220, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(bx - 16, -20);
        c.lineTo(bx + 28, -20);
        c.lineTo(bx + 120 + sway * 500, H * 0.86);
        c.lineTo(bx - 100 + sway * 500, H * 0.86);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    // fine caustic shimmer near the top
    if (d < 0.35) {
      const a = clamp(1 - d / 0.35, 0, 1) * 0.22;
      c.save();
      c.strokeStyle = `rgba(220, 248, 238, ${a})`;
      c.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        for (let x = -10; x <= W + 10; x += 12) {
          const y = 36 + k * 22 + Math.sin(x * 0.022 + elapsed * 0.7 + k * 1.4) * 12 + Math.sin(x * 0.05 - elapsed * 0.4) * 4;
          if (x === -10) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.restore();
    }

    // far ridges, four parallax layers scrolling upward
    const layers = [
      { color: '#083a55', alpha: 0.55, speed: 0.011, gap: 0.52, offset: 0.1, amp: 1.0 },
      { color: '#062a48', alpha: 0.74, speed: 0.016, gap: 0.6, offset: 0.46, amp: 0.85 },
      { color: '#041b35', alpha: 0.9, speed: 0.022, gap: 0.7, offset: 0.22, amp: 0.7 },
      { color: '#020f22', alpha: 0.96, speed: 0.029, gap: 0.8, offset: 0.64, amp: 0.55 },
    ];
    layers.forEach((layer, li) => {
      const cycle = H * layer.gap;
      // as depth grows, each ridge pattern rises up the screen and wraps
      const shift = ((depth * layer.speed * cycle * 2.1 + layer.offset * cycle) % cycle) + cycle;
      for (let k = -1; k < 3; k++) {
        const topY = H + 40 - shift + k * cycle;
        if (topY > H + 80 || topY < -H * 0.55) continue;
        c.globalAlpha = layer.alpha;
        c.fillStyle = layer.color;
        c.beginPath();
        c.moveTo(-20, topY + 10);
        for (let x = -20; x <= W + 20; x += 14) {
          const n = ridge(x, li, elapsed) * layer.amp;
          c.lineTo(x, topY + n);
        }
        c.lineTo(W + 20, H + 20);
        c.lineTo(-20, H + 20);
        c.closePath();
        c.fill();
      }
    });
    c.globalAlpha = 1;

    drawFish(elapsed);

    // glowing particles / plankton, parallax to depth
    particles.forEach((p) => {
      const py = mod2(p.y * (H + 60) - depth * p.par * 8.5 + elapsed * 2.4 * (0.3 + p.par), H + 60) - 30;
      const px = mod2(p.x * W + Math.sin(elapsed * 0.35 + p.ph) * 12 + elapsed * p.drift * 40, W + 20) - 10;
      const a = clamp(0.16 + d * 0.4 + (p.glow ? 0.16 : 0), 0, 0.85);
      if (p.glow) {
        c.fillStyle = `rgba(183, 232, 226, ${a * 0.32})`;
        c.beginPath();
        c.arc(px, py, p.r * 3.4, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = `rgba(224, 248, 238, ${a})`;
      } else {
        c.fillStyle = `rgba(170, 220, 224, ${a * 0.55})`;
      }
      c.beginPath();
      c.arc(px, py, p.r, 0, Math.PI * 2);
      c.fill();
    });

    // jellyfish
    jellies.forEach((j) => drawJelly(j, elapsed));

    // the little lamp we are riding down in
    const bob = Math.sin(elapsed * 1.25) * 5;
    const subX = W * 0.54 + Math.sin(elapsed * 0.5) * 5;
    const subY = H * 0.45 + bob;
    const s = clamp(W * 0.045, 17, 28);
    const glow = c.createRadialGradient(subX, subY, 0, subX, subY, s * 6.5);
    glow.addColorStop(0, 'rgba(255, 218, 152, 0.42)');
    glow.addColorStop(0.35, 'rgba(255, 188, 110, 0.14)');
    glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(subX, subY, s * 6.5, 0, Math.PI * 2);
    c.fill();
    // tether
    c.strokeStyle = 'rgba(230, 215, 190, 0.35)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(subX, subY - s * 1.25);
    c.bezierCurveTo(subX - 8, subY - H * 0.25, subX + 12, subY - H * 0.5, subX + 2, -20);
    c.stroke();
    // sphere body
    const bodyGrad = c.createRadialGradient(subX - s * 0.35, subY - s * 0.4, 1, subX, subY, s * 1.15);
    bodyGrad.addColorStop(0, '#fff3d2');
    bodyGrad.addColorStop(0.45, '#f1b960');
    bodyGrad.addColorStop(1, '#9a5529');
    c.fillStyle = bodyGrad;
    c.beginPath();
    c.arc(subX, subY, s, 0, Math.PI * 2);
    c.fill();
    // ring and porthole
    c.strokeStyle = 'rgba(60, 32, 16, 0.55)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(subX, subY, s, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = 'rgba(36, 24, 16, 0.72)';
    c.beginPath();
    c.ellipse(subX - s * 0.12, subY - s * 0.05, s * 0.4, s * 0.34, -0.3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255, 248, 224, 0.9)';
    c.beginPath();
    c.ellipse(subX - s * 0.24, subY - s * 0.16, s * 0.12, s * 0.08, -0.4, 0, Math.PI * 2);
    c.fill();
    // bottom lamp
    c.fillStyle = 'rgba(255, 232, 174, 0.9)';
    c.beginPath();
    c.ellipse(subX, subY + s * 0.88, s * 0.34, s * 0.16, 0, 0, Math.PI * 2);
    c.fill();
    // a thin trail of bubbles
    for (let k = 0; k < 5; k++) {
      const u = (elapsed * 0.32 + k * 0.21) % 1;
      const bx = subX - s * 0.6 + Math.sin(u * 7 + k * 2) * 10 - u * 18;
      const by = subY - s * 1.5 - u * 130;
      c.strokeStyle = `rgba(215, 242, 240, ${(1 - u) * 0.5})`;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(bx, by, 2 + k * 0.5, 0, Math.PI * 2);
      c.stroke();
    }

    // vignette
    const vig = c.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.78);
    vig.addColorStop(0, 'rgba(0, 6, 16, 0)');
    vig.addColorStop(1, 'rgba(0, 6, 16, 0.42)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);

    // HUD
    const m = Math.round(depth);
    if (m !== lastNum) {
      lastNum = m;
      numEl.textContent = String(m);
      fillEl.style.height = `${(depth / MAX_DEPTH) * 100}%`;
      dotEl.style.top = `${(depth / MAX_DEPTH) * 100}%`;
    }
    const zone = depth < 28 ? 'Sunlit water' : depth < 62 ? 'Twilight zone' : depth < 100 ? 'Midnight water' : 'The deep';
    if (zone !== lastZone) {
      lastZone = zone;
      zoneEl.textContent = zone;
      gsap.fromTo(zoneEl, { opacity: 0.2, y: 4 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', overwrite: true });
    }
  }

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    elapsed += dt;
    depth = lerp(depth, targetDepth, 1 - Math.exp(-5.5 * dt));
    if (Math.abs(depth - targetDepth) < 0.02) depth = targetDepth;
    draw();
    raf = requestAnimationFrame(tick);
  }

  function onWheel(e) {
    e.preventDefault();
    targetDepth = clamp(targetDepth + clamp(e.deltaY, -150, 150) * 0.075, 0, MAX_DEPTH);
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const p = pointerPos(e, root);
    drag = { id: e.pointerId, y: p.y, depth: targetDepth };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      /* noop */
    }
    canvas.classList.add('is-grabbing');
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pointerPos(e, root);
    targetDepth = clamp(drag.depth + (drag.y - p.y) * 0.34, 0, MAX_DEPTH);
  }

  function onUp(e) {
    if (drag && e.pointerId !== undefined && drag.id !== e.pointerId) return;
    drag = null;
    canvas.classList.remove('is-grabbing');
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      targetDepth = clamp(targetDepth + 12, 0, MAX_DEPTH);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      targetDepth = clamp(targetDepth - 12, 0, MAX_DEPTH);
    }
  }

  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);

  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    gsap.killTweensOf(zoneEl);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    window.removeEventListener('keydown', onKey);
  };
}
