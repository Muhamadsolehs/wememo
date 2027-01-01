import gsap from 'gsap';
import { clamp, lerp, mod, roundRect, pointerPos } from './util.js';

export function mountSkew(root, exp, ctx) {
  const { images } = ctx;
  const cards = [
    { img: images.p1, cap: 'Two glasses, lunch' },
    { img: images.p2, cap: 'Slow morning, café' },
    { img: images.p3, cap: 'Mint, noon' },
    { img: images.p6, cap: 'Six o’clock, the terrace' },
    { img: images.p4, cap: 'Salt air, the coast' },
  ];
  const N = cards.length;

  root.innerHTML = `
    <div class="skew-wrap">
      <canvas class="skew-canvas" aria-label="A horizontal reel of photographs. Drag or scroll to skew them; click a photograph to bring it in."></canvas>
      <div class="demo-hint">Drag or scroll sideways · Let go to settle · Click a photograph</div>
    </div>
  `;
  const wrap = root.querySelector('.skew-wrap');
  const canvas = root.querySelector('canvas');
  const c = canvas.getContext('2d');
  let W = 1;
  let H = 1;
  let dpr = 1;
  let cardW = 240;
  let cardH = 340;
  let step = 260;
  let centerY = 300;
  let raf = 0;
  let lastT = performance.now();
  let lastUpdate = performance.now();
  let vel = 0; // frames per second
  let focusIndex = -1;
  let focusAmt = 0;
  let snapTween = null;
  let focusTween = null;
  let targetPos = 0;
  let wheelTimer = 0;
  let drag = null;

  const state = { pos: 0, pos2: 0 };

  /* pre-split each photograph into red, green and blue channel copies for the split-colour trail */
  function channels(img) {
    const s = 384;
    const base = document.createElement('canvas');
    base.width = base.height = s;
    const bctx = base.getContext('2d', { willReadFrequently: true });
    bctx.drawImage(img, 0, 0, s, s);
    const src = bctx.getImageData(0, 0, s, s).data;
    const make = (keep) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = s;
      const cx = cv.getContext('2d');
      const out = cx.createImageData(s, s);
      const d = out.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = keep[0] ? src[i] : 0;
        d[i + 1] = keep[1] ? src[i + 1] : 0;
        d[i + 2] = keep[2] ? src[i + 2] : 0;
        d[i + 3] = 255;
      }
      cx.putImageData(out, 0, 0);
      return cv;
    };
    return { r: make([1, 0, 0]), g: make([0, 1, 0]), b: make([0, 0, 1]), size: s };
  }
  cards.forEach((card) => {
    card.ch = channels(card.img);
  });

  function resize() {
    const rect = wrap.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    cardW = Math.min(clamp(W * 0.6, 180, 300), H * 0.66 / 1.36);
    cardH = cardW * 1.36;
    step = cardW + 20;
    centerY = H * 0.46;
    canvas.style.cursor = focusIndex >= 0 ? 'zoom-out' : 'grab';
  }
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  resize();

  function drawCropped(src, sw0, cw, ch, dx = 0) {
    const sw = sw0 * (cw / ch);
    const sx = (sw0 - sw) / 2;
    c.drawImage(src, sx, 0, sw, sw0, -cw / 2 + dx, -ch / 2, cw, ch);
  }

  function drawPhoto(card, cx, cy, cw, ch, scale, stretch, shear, split, alpha, radius) {
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy);
    c.transform(stretch * scale, shear * scale, 0, scale, 0, 0);
    roundRect(c, -cw / 2, -ch / 2, cw, ch, radius);
    c.clip();
    if (split > 0.6) {
      c.globalCompositeOperation = 'lighter';
      const chn = card.ch;
      drawCropped(chn.r, chn.size, cw, ch, -split);
      drawCropped(chn.g, chn.size, cw, ch, 0);
      drawCropped(chn.b, chn.size, cw, ch, split);
    } else {
      drawCropped(card.img, 1024, cw, ch, 0);
    }
    c.restore();
  }

  function drawCaption(card, cx, cy, ch, alpha, focused, index) {
    if (alpha <= 0.01) return;
    c.save();
    c.globalAlpha = alpha;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = focused ? 'rgba(244, 235, 222, 0.9)' : 'rgba(244, 235, 222, 0.62)';
    c.font = `${focused ? 600 : 500} ${focused ? 14 : 12.5}px 'Manrope Variable', Manrope, Arial, sans-serif`;
    c.fillText(card.cap, cx, cy + ch / 2 + (focused ? 34 : 27));
    if (focused) {
      c.strokeStyle = 'rgba(244, 235, 222, 0.3)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(cx - 16, cy + ch / 2 + 50);
      c.lineTo(cx + 16, cy + ch / 2 + 50);
      c.stroke();
    }
    c.restore();
  }

  function draw(now) {
    const vn = clamp((vel * step) / 1700, -1.25, 1.25);
    const av = Math.abs(vn);
    const stretch = 1 + av * 0.22;
    const shear = vn * 0.2;
    const split = av * 26;
    const focused = focusIndex >= 0 ? focusAmt : 0;

    // backdrop
    const bg = c.createRadialGradient(W * 0.5, H * 0.44, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
    bg.addColorStop(0, '#191613');
    bg.addColorStop(0.6, '#0e0d0c');
    bg.addColorStop(1, '#080808');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // the title that leans with the speed
    c.save();
    c.translate(W * 0.5 - mod(state.pos * step * 0.03, 40), H * 0.45);
    c.transform(1, clamp(vn * 0.16, -0.22, 0.22), 0, 1, 0, 0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = `rgba(244, 222, 190, ${0.05 + av * 0.04 + focused * 0.02})`;
    c.font = `800 ${clamp(W * 0.27, 96, 150)}px 'Manrope Variable', Manrope, Arial, sans-serif`;
    c.letterSpacing = '6px';
    c.fillText('SKEW', 0, 0);
    c.restore();

    const kMin = Math.floor((state.pos * step - (W * 0.5 + cardW)) / step) - 1;
    const kMax = Math.ceil((state.pos * step + (W * 0.5 + cardW)) / step) + 1;
    const drawReel = (alphaMul, push) => {
      for (let k = kMin; k <= kMax; k++) {
        const idx = mod(k, N);
        let cx = W * 0.5 + (k - state.pos) * step;
        if (push !== 0) {
          const dir = cx >= W * 0.5 ? 1 : -1;
          cx += dir * push * W * 0.26;
        }
        if (cx < -cardW * 1.4 || cx > W + cardW * 1.4) continue;
        const card = cards[idx];
        const visible = clamp(1 - Math.max(0, Math.abs(cx - W * 0.5) - cardW * 0.6) / (cardW * 0.9), 0, 1);
        drawPhoto(card, cx, centerY, cardW, cardH, 1, stretch, shear, split, alphaMul * (0.55 + visible * 0.45), 5);
        drawCaption(card, cx, centerY, cardH, alphaMul * (0.25 + visible * 0.75), false, idx);
      }
    };

    drawReel(1 - focused, focused);

    if (focused > 0.005 && focusIndex >= 0) {
      const card = cards[focusIndex];
      const sc = lerp(1, 1.16, focused);
      const fy = lerp(centerY, H * 0.45, focused);
      // soft plate behind the raised photograph
      const halo = c.createRadialGradient(W / 2, fy, cardW * 0.2, W / 2, fy, cardH * 0.85);
      halo.addColorStop(0, `rgba(255, 214, 160, ${0.1 * focused})`);
      halo.addColorStop(1, 'rgba(255, 214, 160, 0)');
      c.fillStyle = halo;
      c.fillRect(0, 0, W, H);
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = 36 * focused;
      c.shadowOffsetY = 18 * focused;
      drawPhoto(card, W / 2, fy, cardW, cardH, sc, 1 + (1 - focused) * 0.16 * Math.abs(vn), 0, 0, 1, 5);
      c.restore();
      drawCaption(card, W / 2, fy, cardH * sc, focused, true, focusIndex);
    }

    // thin frame markers
    c.save();
    c.globalAlpha = 0.35;
    c.fillStyle = 'rgba(238, 224, 202, 0.6)';
    c.font = "600 10.5px 'Manrope Variable', Manrope, Arial, sans-serif";
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText('VELOCITY REEL', 22, 27);
    c.textAlign = 'right';
    c.fillText(`${String((mod(Math.round(state.pos), N) + 1)).padStart(2, '0')} / ${String(N).padStart(2, '0')}`, W - 22, 27);
    c.restore();

    // movement readout line
    c.save();
    c.globalAlpha = clamp(av * 0.8 + 0.15, 0, 1);
    c.fillStyle = av > 0.08 ? '#f0b777' : 'rgba(238, 224, 202, 0.5)';
    const barW = clamp(Math.abs(vn) * (W - 44), 2, W - 44);
    c.fillRect(W / 2 - barW / 2, H - 58, barW, 1.5);
    c.restore();
  }

  function killSnap() {
    if (snapTween) {
      snapTween.kill();
      snapTween = null;
    }
  }

  function animateTo(pos, duration, ease = 'power3.out', onDone) {
    killSnap();
    targetPos = pos;
    const startPos = state.pos;
    const startT = performance.now();
    let prev = state.pos;
    let prevT = startT;
    snapTween = gsap.to(state, {
      pos,
      duration,
      ease,
      onUpdate: () => {
        const now = performance.now();
        const dt = Math.max(4, now - prevT) / 1000;
        const inst = (state.pos - prev) / dt;
        vel = lerp(vel, inst, 0.6);
        prev = state.pos;
        prevT = now;
      },
      onComplete: () => {
        // let the last bit of speed fade quickly so the frame settles crisp
        vel = 0;
        state.pos = pos;
        snapTween = null;
        if (onDone) onDone();
      },
    });
  }

  function focusOn(idx) {
    focusIndex = idx;
    canvas.style.cursor = 'zoom-out';
    if (focusTween) focusTween.kill();
    focusTween = gsap.to(state, {
      pos2: 1,
      duration: 0.55,
      ease: 'power3.out',
      onUpdate: () => {
        focusAmt = state.pos2;
      },
    });
  }

  function unfocus() {
    canvas.style.cursor = 'grab';
    if (focusTween) focusTween.kill();
    focusTween = gsap.to(state, {
      pos2: 0,
      duration: 0.45,
      ease: 'power3.inOut',
      onUpdate: () => {
        focusAmt = state.pos2;
      },
      onComplete: () => {
        focusIndex = -1;
        focusAmt = 0;
        state.pos2 = 0;
        focusTween = null;
      },
    });
  }

  function handleTap(x, y) {
    if (focusAmt > 0.01) {
      unfocus();
      return;
    }
    const kHit = Math.round(state.pos + (x - W / 2) / step);
    const centerX = W / 2 + (kHit - state.pos) * step;
    const inY = Math.abs(y - centerY) <= cardH * 0.56;
    if (Math.abs(x - centerX) <= cardW * 0.52 && inY) {
      focusOn(mod(kHit, N));
    } else {
      animateTo(Math.round(state.pos), 0.5, 'power3.out');
    }
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const p = pointerPos(e, wrap);
    if (focusAmt > 0.01) {
      drag = { id: e.pointerId, clickOnly: true, x: e.clientX, y: e.clientY, moved: 0, px: p.x, py: p.y };
      return;
    }
    killSnap();
    clearTimeout(wheelTimer);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      px: p.x,
      py: p.y,
      startPos: state.pos,
      moved: 0,
      lastX: e.clientX,
      lastT: performance.now(),
      vpx: 0,
    };
    canvas.classList.add('is-grabbing');
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      /* noop */
    }
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now();
    if (drag.clickOnly) return;
    const p = pointerPos(e, wrap);
    drag.px = p.x;
    drag.py = p.y;
    const dxTotal = e.clientX - drag.x;
    drag.moved = Math.max(drag.moved, Math.abs(dxTotal));
    const dt = Math.max(8, now - drag.lastT) / 1000;
    const dx = e.clientX - drag.lastX;
    drag.vpx = lerp(drag.vpx, dx / dt, 0.55);
    drag.lastX = e.clientX;
    drag.lastT = now;
    state.pos = drag.startPos - dxTotal / step;
    targetPos = state.pos;
    vel = clamp(-drag.vpx / step, -22, 22);
  }

  function onUp(e) {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    const d = drag;
    drag = null;
    canvas.classList.remove('is-grabbing');
    if (d.clickOnly) {
      const p = pointerPos(e, wrap);
      handleTap(p.x, p.y);
      return;
    }
    if (d.moved < 7) {
      handleTap(d.px, d.py);
      return;
    }
    const idle = performance.now() - d.lastT > 90 ? 0 : 1;
    vel = idle ? clamp(-d.vpx / step, -20, 20) : 0;
    const projected = state.pos + vel * 0.16;
    const target = Math.round(projected);
    const duration = clamp(0.62 + Math.abs(vel) * 0.07, 0.62, 1.25);
    animateTo(target, duration, 'power3.out');
  }

  function onWheel(e) {
    e.preventDefault();
    if (focusAmt > 0.01) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    killSnap();
    const base = targetPos || state.pos;
    targetPos = base + delta / step;
    const startPos = state.pos;
    const startT = performance.now();
    let prev = state.pos;
    let prevT = startT;
    snapTween = gsap.to(state, {
      pos: targetPos,
      duration: 0.22,
      ease: 'power2.out',
      onUpdate: () => {
        const now = performance.now();
        const dt = Math.max(4, now - prevT) / 1000;
        vel = lerp(vel, (state.pos - prev) / dt, 0.55);
        prev = state.pos;
        prevT = now;
      },
    });
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      const target = Math.round(targetPos);
      const need = Math.abs(target - state.pos);
      if (need > 0.001) {
        animateTo(target, clamp(0.5 + Math.abs(vel) * 0.035, 0.5, 0.95), 'power3.out');
      } else {
        vel = 0;
      }
    }, 150);
  }

  function onKey(e) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      if (focusAmt > 0.01) return;
      animateTo(Math.round(targetPos || state.pos) + 1, 0.6, 'power3.out');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      if (focusAmt > 0.01) return;
      animateTo(Math.round(targetPos || state.pos) - 1, 0.6, 'power3.out');
    } else if (e.key === 'Escape') {
      if (focusAmt > 0.01) {
        e.preventDefault();
        e.stopPropagation();
        unfocus();
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (focusAmt > 0.01) {
        e.preventDefault();
        unfocus();
      } else if (Math.abs(state.pos - Math.round(state.pos)) < 0.01) {
        e.preventDefault();
        focusOn(mod(Math.round(state.pos), N));
      }
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('keydown', onKey);
  canvas.setAttribute('tabindex', '0');

  // gentle entrance: settle card 0 a touch with a little stretch
  state.pos = -0.32;
  vel = 2.2;
  animateTo(0, 0.95, 'power3.out');

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    if (!drag && !snapTween) {
      // free coasting (mostly unused, keeps the reel alive if an input interrupts a tween)
      vel *= Math.exp(-4 * dt);
      if (Math.abs(vel) < 0.015) vel = 0;
    }
    draw(now);
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(wheelTimer);
    ro.disconnect();
    killSnap();
    if (focusTween) focusTween.kill();
    gsap.killTweensOf(state);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('keydown', onKey);
  };
}
