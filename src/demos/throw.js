import gsap from 'gsap';
import { clamp, lerp } from './util.js';

export function mountThrow(root, exp, ctx) {
  const { imageUrls } = ctx;
  const defs = [
    { img: imageUrls.p8, cap: 'Blue table, 15:40', fx: 0.3, fy: 0.23, rot: -8 },
    { img: imageUrls.p5, cap: 'Lunch for one, 12:15', fx: 0.68, fy: 0.3, rot: 7 },
    { img: imageUrls.p3, cap: 'Mint room, 11:00', fx: 0.3, fy: 0.62, rot: 5 },
    { img: imageUrls.p6, cap: 'Terrace, 18:20', fx: 0.7, fy: 0.68, rot: -4 },
    { img: imageUrls.p4, cap: 'Salt air, 14:05', fx: 0.5, fy: 0.88, rot: 2 },
  ];

  root.innerHTML = `
    <div class="throw-stage" aria-label="A light table with five loose prints">
      <div class="throw-glow" aria-hidden="true"></div>
      <div class="throw-grid" aria-hidden="true"></div>
      ${defs
        .map(
          (d, i) => `
          <div class="throw-card" data-card="${i}">
            <div class="throw-photo"><img src="${d.img}" alt="${d.cap}" draggable="false" /></div>
            <div class="throw-cap"><span>${d.cap}</span><i>${String(i + 1).padStart(2, '0')}</i></div>
          </div>`,
        )
        .join('')}
    </div>
    <div class="demo-hint">Grab a print and flick it · Prints slide, turn and settle</div>
  `;

  const stage = root.querySelector('.throw-stage');
  const els = [...root.querySelectorAll('.throw-card')];
  const bodies = [];
  let W = 1;
  let H = 1;
  let cardW = 160;
  let cardH = 200;
  let zTop = 5;
  let raf = 0;
  let last = performance.now();
  let dragging = null;
  let ro;

  function measure(reposition) {
    const r = stage.getBoundingClientRect();
    const pw = W;
    const ph = H;
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    cardW = clamp(W * 0.39, 126, 210);
    cardH = cardW * 1.3;
    els.forEach((el, i) => {
      el.style.width = `${cardW}px`;
      el.style.height = `${cardH}px`;
      const b = bodies[i];
      if (!b) return;
      b.w = cardW;
      b.h = cardH;
      if (reposition) {
        b.x = clamp((b.x / Math.max(1, pw)) * W, 6, W - cardW - 6);
        b.y = clamp((b.y / Math.max(1, ph)) * H, 8, H - cardH - 8);
      } else {
        b.x = clamp(b.x, 4, W - cardW - 4);
        b.y = clamp(b.y, 4, H - cardH - 4);
      }
    });
  }

  function layout(initial) {
    measure(false);
    if (initial) {
      const yTop = 16;
      const availH = Math.max(1, H - cardH - 76);
      const availW = Math.max(1, W - cardW);
      defs.forEach((d, i) => {
        const b = bodies[i];
        b.x = clamp(availW * d.fx - cardW * 0.15, 6, Math.max(6, W - cardW - 6));
        b.y = clamp(yTop + availH * d.fy + 30, 6, Math.max(6, H - cardH - 6));
      });
    }
  }

  defs.forEach((d, i) => {
    const b = {
      el: els[i],
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rot: d.rot,
      vr: 0,
      scale: 1,
      targetScale: 1,
      w: cardW,
      h: cardH,
      drag: null,
    };
    bodies.push(b);
    b.el.style.zIndex = String(++zTop);
  });

  function draw(b) {
    b.el.style.transform = `translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0) rotate(${b.rot.toFixed(2)}deg) scale(${b.scale.toFixed(3)})`;
  }

  function applyBounds(b, bounce) {
    let hit = false;
    if (b.x < 5) {
      b.x = 5;
      if (bounce) {
        b.vx = Math.abs(b.vx) * 0.68;
        b.vr *= -0.82;
        hit = true;
      }
    } else if (b.x + b.w > W - 5) {
      b.x = W - b.w - 5;
      if (bounce) {
        b.vx = -Math.abs(b.vx) * 0.68;
        b.vr *= -0.82;
        hit = true;
      }
    }
    if (b.y < 5) {
      b.y = 5;
      if (bounce) {
        b.vy = Math.abs(b.vy) * 0.68;
        b.vr *= 0.82;
        hit = true;
      }
    } else if (b.y + b.h > H - 5) {
      b.y = H - b.h - 5;
      if (bounce) {
        b.vy = -Math.abs(b.vy) * 0.68;
        b.vr *= 0.82;
        hit = true;
      }
    }
    return hit;
  }

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;
    for (const b of bodies) {
      b.scale = lerp(b.scale, b.targetScale, 1 - Math.exp(-14 * dt));
      if (b.drag) {
        draw(b);
        continue;
      }
      const speed = Math.hypot(b.vx, b.vy);
      const spin = Math.abs(b.vr);
      if (speed > 0.4 || spin > 0.2) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
        b.vx *= Math.exp(-1.05 * dt);
        b.vy *= Math.exp(-1.05 * dt);
        b.vr *= Math.exp(-1.5 * dt);
        if (applyBounds(b, true)) {
          // a little extra settle when a print knocks into the frame
          b.vx *= 0.9;
          b.vy *= 0.9;
        }
        if (Math.hypot(b.vx, b.vy) < 0.6) {
          b.vx = 0;
          b.vy = 0;
        }
        if (Math.abs(b.vr) < 0.35) b.vr = 0;
      }
      draw(b);
    }
    raf = requestAnimationFrame(tick);
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const el = e.currentTarget;
    const b = bodies[Number(el.dataset.card)];
    if (!b) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('is-dragging');
    b.el.style.zIndex = String(++zTop);
    b.drag = {
      id: e.pointerId,
      px: e.clientX,
      py: e.clientY,
      bx: b.x,
      by: b.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
      vr: 0,
    };
    b.vx = 0;
    b.vy = 0;
    b.vr = 0;
    b.targetScale = 1.055;
    b.dragStartRot = b.rot;
    dragging = b;
  }

  function onMove(e) {
    const b = dragging;
    if (!b || !b.drag || e.pointerId !== b.drag.id) return;
    const d = b.drag;
    const now = performance.now();
    const dt = Math.max(8, now - d.lastT) / 1000;
    d.vx = lerp(d.vx, (e.clientX - d.lastX) / dt, 0.55);
    d.vy = lerp(d.vy, (e.clientY - d.lastY) / dt, 0.55);
    const dxNow = e.clientX - d.lastX;
    if (Math.abs(dxNow) > 0.4) {
      const spin = clamp(dxNow * 0.55, -14, 14);
      d.vr = lerp(d.vr, spin / dt, 0.35);
      b.rot = clamp(b.rot + spin * 0.7, b.dragStartRot - 55, b.dragStartRot + 55);
    }
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastT = now;
    b.x = clamp(d.bx + (e.clientX - d.px), 5, Math.max(5, W - b.w - 5));
    b.y = clamp(d.by + (e.clientY - d.py), 5, Math.max(5, H - b.h - 5));
  }

  function onUp(e) {
    const b = dragging;
    if (!b || !b.drag || (e.pointerId !== undefined && e.pointerId !== b.drag.id)) return;
    const d = b.drag;
    const idle = performance.now() - d.lastT > 90 ? 0 : 1;
    b.vx = clamp(d.vx * idle, -1900, 1900);
    b.vy = clamp(d.vy * idle, -1900, 1900);
    b.vr = clamp(d.vr * idle, -360, 360);
    b.targetScale = 1;
    b.el.classList.remove('is-dragging');
    b.drag = null;
    dragging = null;
    if (b.el.hasPointerCapture && b.el.hasPointerCapture(d.id)) b.el.releasePointerCapture(d.id);
  }

  // initial setup
  bodies.forEach((b) => {
    b.el.addEventListener('pointerdown', onDown);
    b.el.addEventListener('pointermove', onMove);
    b.el.addEventListener('pointerup', onUp);
    b.el.addEventListener('pointercancel', onUp);
    b.el.addEventListener('lostpointercapture', onUp);
    b.el.addEventListener('dragstart', (e) => e.preventDefault());
  });
  measure(false);
  layout(true);
  bodies.forEach((b, i) => {
    b.x = b.x;
    b.el.style.opacity = '0';
    gsap.to(b.el, { opacity: 1, duration: 0.5, delay: 0.08 + i * 0.06, ease: 'power2.out' });
    draw(b);
  });

  ro = new ResizeObserver(() => {
    measure(false);
  });
  ro.observe(stage);

  last = performance.now();
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    if (ro) ro.disconnect();
    dragging = null;
    bodies.forEach((b) => {
      gsap.killTweensOf(b.el);
      b.el.removeEventListener('pointerdown', onDown);
      b.el.removeEventListener('pointermove', onMove);
      b.el.removeEventListener('pointerup', onUp);
      b.el.removeEventListener('pointercancel', onUp);
      b.el.removeEventListener('lostpointercapture', onUp);
    });
  };
}
