import { clamp, lerp, mountCanvas, pointerPos } from './util.js';

export function mountRepel(root, exp, ctx) {
  root.innerHTML = `
    <canvas class="demo-canvas" aria-label="A field of small lights that moves away from the pointer"></canvas>
    <div class="repel-tag"><span>Cursor Field</span><i>Hold to pull</i></div>
    <div class="demo-hint">Move through the field · Press and hold to pull the dots in</div>
  `;
  const canvas = root.querySelector('canvas');
  const c = canvas.getContext('2d');
  let W = 1;
  let H = 1;
  let dpr = 1;
  let dots = [];
  let spacing = 24;
  let raf = 0;
  let lastT = performance.now();
  let down = false;
  const pointer = { x: -999, y: -999, px: -999, py: -999, vx: 0, vy: 0, inside: false, last: 0 };
  const palette = [
    [236, 223, 201],
    [232, 195, 122],
    [222, 145, 103],
    [176, 196, 181],
    [214, 202, 180],
  ];

  function build() {
    const rect = root.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    spacing = clamp(W / 22, 19, 27);
    const cols = Math.ceil(W / spacing) + 4;
    const rows = Math.ceil(H / spacing) + 4;
    const ox = (W - (cols - 1) * spacing) / 2;
    const oy = (H - (rows - 1) * spacing) / 2;
    dots = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const bx = ox + i * spacing;
        const by = oy + j * spacing;
        const base = (i + j) % 5 === 0 ? 2.15 : 1.55;
        dots.push({
          bx,
          by,
          x: bx,
          y: by,
          vx: 0,
          vy: 0,
          r: base,
          energy: 0,
          col: palette[(i * 3 + j * 2) % palette.length],
        });
      }
    }
  }

  const ro = new ResizeObserver(build);
  ro.observe(root);
  build();

  function pos(e) {
    return pointerPos(e, root);
  }

  function onEnter(e) {
    const p = pos(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.px = p.x;
    pointer.py = p.y;
    pointer.vx = 0;
    pointer.vy = 0;
    pointer.inside = true;
    pointer.last = performance.now();
  }

  function onMove(e) {
    const p = pos(e);
    const now = performance.now();
    const dt = Math.max(8, now - pointer.last) / 1000;
    const nx = p.x;
    const ny = p.y;
    if (pointer.inside) {
      const vx = (nx - pointer.x) / dt;
      const vy = (ny - pointer.y) / dt;
      pointer.vx = lerp(pointer.vx, clamp(vx, -1800, 1800), 0.35);
      pointer.vy = lerp(pointer.vy, clamp(vy, -1800, 1800), 0.35);
    }
    pointer.x = nx;
    pointer.y = ny;
    pointer.inside = true;
    pointer.last = now;
  }

  function onLeave() {
    pointer.inside = false;
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    onMove(e);
    down = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      /* noop */
    }
    pointer.downId = e.pointerId;
  }

  function onUp(e) {
    down = false;
    if (e && e.pointerType === 'touch') pointer.inside = false;
  }

  canvas.addEventListener('pointerenter', onEnter);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    const R = clamp(W * 0.31, 112, 168);
    const k = 118; // spring to home
    const damping = 5.5;
    const dampK = Math.exp(-damping * dt);
    const pullR = down ? R * 0.75 : R;
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      // spring back to rest
      d.vx += (d.bx - d.x) * k * dt;
      d.vy += (d.by - d.y) * k * dt;
      if (pointer.inside) {
        const dx = d.x - pointer.x;
        const dy = d.y - pointer.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < pullR) {
          const fall = 1 - dist / pullR;
          const fallSoft = fall * fall * (3 - 2 * fall);
          if (down) {
            const strength = 1500 * fallSoft;
            // gather toward the pointer, with a slight orbit
            d.vx += (-dx / dist) * strength * dt + (-dy / dist) * strength * 0.28 * dt;
            d.vy += (-dy / dist) * strength * dt + (dx / dist) * strength * 0.28 * dt;
          } else {
            const strength = 1550 * fallSoft;
            d.vx += ((dx / dist) * strength + pointer.vx * 0.36 * fallSoft) * dt;
            d.vy += ((dy / dist) * strength + pointer.vy * 0.36 * fallSoft) * dt;
          }
        }
      }
      d.vx *= dampK;
      d.vy *= dampK;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const disp = Math.hypot(d.x - d.bx, d.y - d.by);
      const speed = Math.hypot(d.vx, d.vy);
      d.energy = clamp(disp / 34 + speed / 600, 0, 1.4);
    }
    // pointer velocity relaxes when the pointer is still
    if (pointer.inside) {
      pointer.vx *= Math.exp(-7 * dt);
      pointer.vy *= Math.exp(-7 * dt);
    }

    // background
    c.clearRect(0, 0, W, H);
    const bg = c.createRadialGradient(W * 0.5, H * 0.48, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
    bg.addColorStop(0, '#1a1814');
    bg.addColorStop(0.6, '#12110f');
    bg.addColorStop(1, '#0b0a09');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // faint halo under the pointer
    if (pointer.inside) {
      const haloR = down ? R * 0.75 : R * 0.65;
      const halo = c.createRadialGradient(pointer.x, pointer.y, 4, pointer.x, pointer.y, haloR);
      if (down) {
        halo.addColorStop(0, 'rgba(240, 170, 96, 0.13)');
        halo.addColorStop(1, 'rgba(240, 170, 96, 0)');
      } else {
        halo.addColorStop(0, 'rgba(210, 180, 140, 0.05)');
        halo.addColorStop(1, 'rgba(210, 180, 140, 0)');
      }
      c.fillStyle = halo;
      c.beginPath();
      c.arc(pointer.x, pointer.y, haloR, 0, Math.PI * 2);
      c.fill();
    }

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      const e = d.energy;
      const r = d.r * (1 + e * 0.65);
      const col = d.col;
      const warm = [255, 206, 128];
      const rr = Math.round(col[0] + (warm[0] - col[0]) * Math.min(1, e));
      const gg = Math.round(col[1] + (warm[1] - col[1]) * Math.min(1, e));
      const bb = Math.round(col[2] + (warm[2] - col[2]) * Math.min(1, e));
      if (e > 0.12) {
        c.fillStyle = `rgba(${rr}, ${gg}, ${bb}, ${clamp(e * 0.16, 0, 0.26)})`;
        c.beginPath();
        c.arc(d.x, d.y, r * 2.6, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = `rgba(${rr}, ${gg}, ${bb}, ${clamp(0.52 + e * 0.45, 0, 1)})`;
      c.beginPath();
      c.arc(d.x, d.y, r, 0, Math.PI * 2);
      c.fill();
    }

    // pointer ring
    if (pointer.inside) {
      c.strokeStyle = down ? 'rgba(245, 183, 108, 0.7)' : 'rgba(233, 218, 195, 0.38)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(pointer.x, pointer.y, down ? 13 : 17, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = down ? 'rgba(245, 183, 108, 0.9)' : 'rgba(233, 218, 195, 0.8)';
      c.beginPath();
      c.arc(pointer.x, pointer.y, 2.2, 0, Math.PI * 2);
      c.fill();
    }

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
