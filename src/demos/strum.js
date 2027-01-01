import { clamp, lerp, pointerPos } from './util.js';
import { STRUM_GLYPHS, STRUM_ROWS } from '../strumGlyphs.js';

const COLD = [
  [208, 231, 214],
  [247, 216, 151],
  [238, 184, 206],
  [188, 179, 236],
  [238, 204, 164],
  [177, 222, 229],
];
const HOT = [
  [170, 236, 207],
  [255, 211, 112],
  [244, 143, 190],
  [172, 157, 240],
  [255, 168, 105],
  [153, 222, 238],
];

export function mountStrum(root, exp, ctx) {
  root.innerHTML = `
    <canvas class="strum-canvas" tabindex="0" aria-label="The words INTERACTION LIBRARY drawn as wire letters. Move slowly to lean the letters; move quickly to strum them."></canvas>
    <div class="strum-tag"><span>String Type</span><i>slow lean · quick strum</i></div>
    <div class="demo-hint">Move slowly to lean the letters · Move quickly to strum</div>
  `;
  const canvas = root.querySelector('canvas');
  const c = canvas.getContext('2d');
  let W = 1;
  let H = 1;
  let dpr = 1;
  let nodes = [];
  let wires = [];
  let raf = 0;
  let lastT = performance.now();
  let elapsed = 0;
  const pointer = { x: -999, y: -999, lastX: -999, lastY: -999, vx: 0, vy: 0, inside: false, down: false, lastT: 0, id: -1 };
  const R = { radius: 120 };

  function build() {
    const rect = root.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    nodes = [];
    wires = [];
    const glyphH = clamp(H * 0.092, 42, 72);
    const condense = 0.72;
    const step = clamp(glyphH * 0.2, 8, 13.5);
    R.radius = clamp(glyphH * 1.85, 88, 134);

    STRUM_ROWS.forEach((row, rowIndex) => {
      const word = row.word;
      const span = W * (rowIndex === 0 ? 0.82 : 0.62);
      const sumW = [...word].reduce((a, ch) => a + STRUM_GLYPHS[ch].w * condense, 0);
      const gapUnits = (span / glyphH - sumW) / (word.length - 1);
      let xCursor = (W - span) / 2 + (rowIndex === 0 ? -W * 0.005 : W * 0.006);
      const top = H * (rowIndex === 0 ? 0.4 : 0.57);

      [...word].forEach((ch, li) => {
        const glyph = STRUM_GLYPHS[ch];
        const gw = glyph.w * glyphH * condense;
        glyph.strokes.forEach((stroke, si) => {
          const pts = stroke.map(([px, py]) => [xCursor + px * glyphH * condense, top + py * glyphH]);
          const lens = [0];
          for (let k = 1; k < pts.length; k++) {
            lens.push(lens[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
          }
          const total = lens[lens.length - 1];
          const count = Math.max(2, Math.round(total / step));
          const colorIdx = (rowIndex * 2 + li + si * 2) % COLD.length;
          const wire = {
            idx: [],
            cold: COLD[colorIdx],
            hot: HOT[(colorIdx + si + li) % HOT.length],
          };
          for (let k = 0; k <= count; k++) {
            const d = (k / count) * total;
            let seg = 0;
            while (seg < lens.length - 2 && lens[seg + 1] < d) seg++;
            const spanLen = Math.max(0.0001, lens[seg + 1] - lens[seg]);
            const u = (d - lens[seg]) / spanLen;
            const rx = lerp(pts[seg][0], pts[seg + 1][0], u);
            const ry = lerp(pts[seg][1], pts[seg + 1][1], u);
            const pinned = k === 0 || k === count;
            const idx = nodes.length;
            nodes.push({
              rx,
              ry,
              x: rx,
              y: ry,
              vx: 0,
              vy: 0,
              energy: 0,
              e: 0,
              pin: pinned ? 0.2 : 1,
              spring: pinned ? 128 : 68,
            });
            wire.idx.push(idx);
          }
          wires.push(wire);
        });
        xCursor += gw + gapUnits * glyphH;
      });
    });
  }
  const ro = new ResizeObserver(build);
  ro.observe(root);
  build();

  function pos(e) {
    return pointerPos(e, root);
  }

  function onMove(e) {
    const p = pos(e);
    const now = performance.now();
    const dt = Math.max(6, now - pointer.lastT) / 1000;
    if (pointer.inside) {
      const ivx = (p.x - pointer.x) / dt;
      const ivy = (p.y - pointer.y) / dt;
      pointer.vx = lerp(pointer.vx, clamp(ivx, -4200, 4200), 0.5);
      pointer.vy = lerp(pointer.vy, clamp(ivy, -4200, 4200), 0.5);
    } else {
      pointer.vx = 0;
      pointer.vy = 0;
    }
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
    pointer.lastT = now;
  }

  function onEnter(e) {
    const p = pos(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
    pointer.lastT = performance.now();
  }

  function onLeave() {
    pointer.inside = false;
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    onMove(e);
    pointer.down = true;
    pointer.id = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      /* noop */
    }
    // a firm pluck when pressing
    for (const n of nodes) {
      const dx = n.x - pointer.x;
      const dy = n.y - pointer.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d < R.radius) {
        const fall = Math.pow(1 - d / R.radius, 2);
        n.vx += ((dx / d) * 520 + pointer.vx * 0.45) * fall * n.pin;
        n.vy += ((dy / d) * 520 + pointer.vy * 0.45) * fall * n.pin;
      }
    }
  }

  function onUp(e) {
    if (e.pointerId !== undefined && pointer.id !== -1 && e.pointerId !== pointer.id) return;
    pointer.down = false;
    pointer.inside = false;
    pointer.id = -1;
  }

  canvas.addEventListener('pointerenter', onEnter);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  function stepPhysics(dt) {
    const R2 = R.radius * R.radius;
    const kd = Math.exp(-3.8 * dt);
    const C = 26; // tension between neighbouring points on a wire

    // pointer velocity dies away when the hand stops
    pointer.vx *= Math.exp(-8.5 * dt);
    pointer.vy *= Math.exp(-8.5 * dt);

    // spring to rest + neighbour coupling
    for (const n of nodes) {
      n.vx += (n.rx - n.x) * n.spring * dt;
      n.vy += (n.ry - n.y) * n.spring * dt;
    }
    for (let w = 0; w < wires.length; w++) {
      const ids = wires[w].idx;
      const len = ids.length;
      for (let k = 0; k < len; k++) {
        const n = nodes[ids[k]];
        const left = k > 0 ? nodes[ids[k - 1]] : null;
        const right = k < len - 1 ? nodes[ids[k + 1]] : null;
        const dlx = left ? left.x - left.rx : 0;
        const dly = left ? left.y - left.ry : 0;
        const drx = right ? right.x - right.rx : 0;
        const dry = right ? right.y - right.ry : 0;
        const ax = (dlx + drx - 2 * (n.x - n.rx)) * C;
        const ay = (dly + dry - 2 * (n.y - n.ry)) * C;
        n.vx += ax * dt;
        n.vy += ay * dt;
      }
    }

    if (pointer.inside) {
      const px = pointer.x;
      const py = pointer.y;
      const pvx = clamp(pointer.vx, -2600, 2600);
      const pvy = clamp(pointer.vy, -2600, 2600);
      // only work on nearby nodes (letters are in two bands, so cull by y first)
      for (const n of nodes) {
        const dx = n.x - px;
        const dy = n.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        const dist = Math.sqrt(d2) || 0.001;
        const fall = 1 - dist / R.radius;
        const soft = fall * fall;
        const nx = dx / dist;
        const ny = dy / dist;
        // slow pointer: a steady push away, so the letters lean
        const push = 2050 * soft * n.pin;
        // fast pointer: drag the wires along with the hand
        const drag = 2.0 * soft * n.pin;
        n.vx += (nx * push + pvx * drag) * dt;
        n.vy += (ny * push + pvy * drag) * dt;
      }
    }

    // integrate + measure energy
    const maxDisp = 62;
    for (const n of nodes) {
      n.vx *= kd;
      n.vy *= kd;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      const dx = n.x - n.rx;
      const dy = n.y - n.ry;
      const disp = Math.hypot(dx, dy);
      if (disp > maxDisp) {
        const s = maxDisp / disp;
        n.x = n.rx + dx * s;
        n.y = n.ry + dy * s;
        n.vx *= 0.55;
        n.vy *= 0.55;
      }
      const speed = Math.hypot(n.vx, n.vy);
      const e = clamp(disp / 30 + speed / 720, 0, 1.25);
      n.e = e;
      n.energy = lerp(n.energy, e, 1 - Math.exp(-12 * dt));
    }
  }

  function draw() {
    // background
    const bg = c.createRadialGradient(W * 0.5, H * 0.48, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
    bg.addColorStop(0, '#121110');
    bg.addColorStop(0.55, '#090909');
    bg.addColorStop(1, '#050505');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // faint measuring guides behind the letters
    c.save();
    c.globalAlpha = 0.35;
    c.strokeStyle = 'rgba(215, 200, 175, 0.16)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(W * 0.09, H * 0.408);
    c.lineTo(W * 0.91, H * 0.408);
    c.moveTo(W * 0.09, H * 0.589);
    c.lineTo(W * 0.91, H * 0.589);
    c.stroke();
    c.restore();

    c.lineCap = 'round';
    c.lineJoin = 'round';

    // glow pass first
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const wire of wires) {
      const ids = wire.idx;
      for (let k = 1; k < ids.length; k++) {
        const a = nodes[ids[k - 1]];
        const b = nodes[ids[k]];
        const e = (a.energy + b.energy) * 0.5;
        c.strokeStyle = `rgba(${Math.round(wire.hot[0])}, ${Math.round(wire.hot[1])}, ${Math.round(wire.hot[2])}, ${clamp(0.035 + e * 0.16, 0, 0.24)})`;
        c.lineWidth = 2.4 + e * 9;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
      }
    }
    c.restore();

    // core strokes, coloured by how much each little wire is moving
    for (const wire of wires) {
      const ids = wire.idx;
      for (let k = 1; k < ids.length; k++) {
        const a = nodes[ids[k - 1]];
        const b = nodes[ids[k]];
        const e = clamp((a.energy + b.energy) * 0.5 * 1.15, 0, 1);
        const r = Math.round(lerp(wire.cold[0], wire.hot[0], e));
        const g = Math.round(lerp(wire.cold[1], wire.hot[1], e));
        const bl = Math.round(lerp(wire.cold[2], wire.hot[2], e));
        c.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${clamp(0.76 + e * 0.22, 0, 0.98)})`;
        c.lineWidth = 1.65 + e * 0.8;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
      }
      // little end caps at the fixed points
      const first = nodes[ids[0]];
      const last = nodes[ids[ids.length - 1]];
      c.fillStyle = 'rgba(226, 214, 194, 0.78)';
      c.beginPath();
      c.arc(first.x, first.y, 1.3, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(last.x, last.y, 1.3, 0, Math.PI * 2);
      c.fill();
    }

    // pointer guide
    if (pointer.inside) {
      c.save();
      c.strokeStyle = pointer.down ? 'rgba(245, 214, 165, 0.42)' : 'rgba(230, 216, 194, 0.24)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(pointer.x, pointer.y, pointer.down ? 10 : 13, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = pointer.down ? 'rgba(245, 214, 165, 0.85)' : 'rgba(230, 216, 194, 0.65)';
      c.beginPath();
      c.arc(pointer.x, pointer.y, 1.8, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // vignette
    const vig = c.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.78);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);
  }

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    elapsed += dt;
    stepPhysics(dt);
    draw();
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    canvas.removeEventListener('pointerenter', onEnter);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };
}
