import { clamp, lerp, mountCanvas, pointerPos } from './util.js';

export function mountBend(root, exp, ctx) {
  const rows = [
    { text: 'BEND THE PAGE', y: 0.19, size: 0.112, style: 'ink', amp: 1.0 },
    { text: 'HOLD THE CURVE', y: 0.335, size: 0.112, style: 'outlineCream', amp: 0.82 },
    { text: 'INTERACTION LIBRARY', y: 0.5, size: 0.09, style: 'ink', amp: 1.26 },
    { text: 'SCROLL TO BOW', y: 0.655, size: 0.112, style: 'cream', amp: 0.9 },
    { text: 'RELEASE TO SETTLE', y: 0.8, size: 0.086, style: 'outlineInk', amp: 1.12 },
  ];

  root.innerHTML = `
    <canvas class="demo-canvas" aria-label="Rows of type that bend as you scroll"></canvas>
    <div class="bend-tag"><span>Scroll Bend</span><i id="bend-angle">0°</i></div>
    <div class="demo-hint">Scroll or drag to bend the sheet</div>
  `;

  const canvas = root.querySelector('canvas');
  const c = canvas.getContext('2d');
  const angleEl = root.querySelector('#bend-angle');
  const off = document.createElement('canvas');
  const octx = off.getContext('2d');
  let W = 1;
  let H = 1;
  let dpr = 1;
  let raf = 0;
  let lastT = performance.now();
  let phase = 0.7;
  let targetPhase = 0.7;
  let drag = null;
  let lastAngleText = '';
  let grainPattern = null;

  function buildGrain() {
    const s = 128;
    off.width = s;
    off.height = s;
    const id = octx.createImageData(s, s);
    for (let i = 0; i < s * s; i++) {
      const v = 80 + Math.random() * 120;
      id.data[i * 4] = v;
      id.data[i * 4 + 1] = v * 0.85;
      id.data[i * 4 + 2] = v * 0.65;
      id.data[i * 4 + 3] = Math.random() * 26;
    }
    octx.putImageData(id, 0, 0);
    grainPattern = c.createPattern(off, 'repeat');
  }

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
  buildGrain();

  function rowGeometry(x, rowIndex, row, ph) {
    const amp = W * row.amp * (0.056 + 0.04 * Math.sin(ph * 0.72 + rowIndex * 0.65));
    const arg = (x / W) * Math.PI * 1.75 + ph * 1.18 + rowIndex * 0.82;
    const dy = Math.sin(arg + 0.3) * amp + Math.sin(arg * 1.7 + 0.5) * amp * 0.17;
    const lift = Math.sin(ph * 0.55 + rowIndex * 1.1) * H * 0.028;
    return { y: H * row.y + lift + dy, amp, arg };
  }

  function drawRow(row, ri, ph) {
    const fs = clamp(W * row.size, 28, 78);
    const font = `800 ${fs}px 'Manrope Variable', Manrope, Arial, sans-serif`;
    c.font = font;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const clean = row.text;
    const unit = `${clean}  ·  `;
    const unitW = c.measureText(unit).width;
    const drift = ph * W * 0.085 * (ri % 2 === 0 ? 1 : -0.72);
    const start = -((((drift % unitW) + unitW) % unitW)) - unitW * 0.35;
    let x = start;
    const count = clean.length + 3;

    for (let rep = 0; rep < 5; rep++) {
      for (let k = 0; k < count; k++) {
        const ch = unit[k % unit.length];
        if (!ch) continue;
        if (x > W + fs) break;
        if (x > -fs * 1.2) {
          const p0 = rowGeometry(x, ri, row, ph);
          const p1 = rowGeometry(x + 2, ri, row, ph);
          const slope = Math.atan2(p1.y - p0.y, 2);
          const angle = slope * 0.82 + Math.sin(ph * 0.6 + ri) * 0.045;
          c.save();
          c.translate(x, p0.y);
          c.rotate(angle);
          if (row.style === 'ink') {
            c.fillStyle = '#2b2115';
            c.fillText(ch, 0, 0);
          } else if (row.style === 'cream') {
            c.fillStyle = '#f6e8cf';
            c.fillText(ch, 0, 0);
          } else if (row.style === 'outlineCream') {
            c.strokeStyle = 'rgba(249, 237, 215, 0.9)';
            c.lineWidth = Math.max(1.4, fs * 0.026);
            c.lineJoin = 'round';
            c.strokeText(ch, 0, 0);
          } else {
            c.strokeStyle = 'rgba(43, 33, 21, 0.82)';
            c.lineWidth = Math.max(1.2, fs * 0.022);
            c.lineJoin = 'round';
            c.strokeText(ch, 0, 0);
          }
          c.restore();
        }
        x += c.measureText(unit[k % unit.length]).width + fs * (row.size > 0.1 ? 0.012 : 0.018);
      }
      x += unitW * 0;
      if (x > W + fs) break;
    }
  }

  function draw() {
    // background
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#e6b152');
    g.addColorStop(0.45, '#dda048');
    g.addColorStop(0.78, '#d48d52');
    g.addColorStop(1, '#c97a4e');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    // soft light patches
    const sun = c.createRadialGradient(W * 0.78, H * 0.12, 10, W * 0.78, H * 0.12, W * 0.65);
    sun.addColorStop(0, 'rgba(255, 238, 197, 0.52)');
    sun.addColorStop(0.5, 'rgba(255, 230, 180, 0.12)');
    sun.addColorStop(1, 'rgba(255, 230, 180, 0)');
    c.fillStyle = sun;
    c.fillRect(0, 0, W, H);
    const shade = c.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(60, 32, 14, 0.02)');
    shade.addColorStop(1, 'rgba(80, 38, 18, 0.18)');
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);

    // a few paper marks that sit behind the type
    c.fillStyle = 'rgba(248, 231, 198, 0.2)';
    c.beginPath();
    c.arc(W * (0.16 + Math.sin(phase * 0.4) * 0.02), H * 0.44, W * 0.21, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(50, 32, 15, 0.13)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(W * 0.83, H * 0.8, W * 0.26, 0, Math.PI * 2);
    c.stroke();

    rows.forEach((row, i) => drawRow(row, i, phase));

    // paper grain
    if (grainPattern) {
      c.save();
      c.globalAlpha = 0.55;
      c.fillStyle = grainPattern;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    // edge shading to feel like a sheet
    const edges = c.createLinearGradient(0, 0, W, 0);
    edges.addColorStop(0, 'rgba(66, 34, 16, 0.16)');
    edges.addColorStop(0.12, 'rgba(66, 34, 16, 0)');
    edges.addColorStop(0.88, 'rgba(66, 34, 16, 0)');
    edges.addColorStop(1, 'rgba(66, 34, 16, 0.15)');
    c.fillStyle = edges;
    c.fillRect(0, 0, W, H);

    const angleText = `${Math.round(Math.abs(Math.sin(phase * 0.8)) * 68)}°`;
    if (angleText !== lastAngleText) {
      lastAngleText = angleText;
      angleEl.textContent = angleText;
    }
  }

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    phase = lerp(phase, targetPhase, 1 - Math.exp(-8.5 * dt));
    draw();
    raf = requestAnimationFrame(tick);
  }

  function onWheel(e) {
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    targetPhase += clamp(delta, -140, 140) * 0.0052;
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const p = pointerPos(e, root);
    drag = { id: e.pointerId, x: p.x, y: p.y, phase: targetPhase };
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
    targetPhase = drag.phase + ((p.x - drag.x) * 0.011 - (p.y - drag.y) * 0.016);
  }

  function onUp(e) {
    if (drag && e.pointerId !== drag.id) return;
    drag = null;
    canvas.classList.remove('is-grabbing');
  }

  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  // open with a small settling bend
  targetPhase = 0.7;
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };
}
