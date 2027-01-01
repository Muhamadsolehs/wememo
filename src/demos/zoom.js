import gsap from 'gsap';
import { clamp, lerp, mountCanvas, pointerPos, roundRect } from './util.js';

export function mountZoom(root, exp, ctx) {
  const { images } = ctx;
  const tileDefs = [
    ['p1', 'Table for two', 0.2, 0.3],
    ['p4', 'Salt air', 0.5, 0.5],
    ['p8', 'Oranges and blue', 0.72, 0.42],
    ['p9', 'Curve of noon', 0.38, 0.28],
    ['p5', 'Sunday table', 0.55, 0.6],
    ['p6', 'Six o’clock', 0.3, 0.45],
    ['p3', 'Mint, noon', 0.64, 0.3],
    ['p2', 'Slow morning', 0.45, 0.55],
    ['p7', 'Garden path', 0.52, 0.5],
    ['p1', 'Pink linen', 0.7, 0.38],
    ['p9', 'Palm shadow', 0.3, 0.7],
    ['p4', 'Two boats', 0.6, 0.36],
    ['p6', 'Terrace view', 0.48, 0.62],
    ['p8', 'Dried flowers', 0.28, 0.44],
    ['p5', 'Lunch for one', 0.68, 0.7],
    ['p3', 'Paper bunting', 0.36, 0.38],
  ];
  const COLS = 4;
  const ROWS = 4;
  const TILE = 220;
  const GAP = 6;
  const GRID_W = COLS * TILE + (COLS - 1) * GAP;
  const GRID_H = ROWS * TILE + (ROWS - 1) * GAP;
  const CROP = 680;

  root.innerHTML = `
    <div class="zoom-wrap" aria-label="A mosaic of sixteen photographs. Scroll or pinch to zoom, drag to move, double-click a square to go into it.">
      <canvas class="demo-canvas"></canvas>
      <div class="zoom-top"><span>Mosaic Zoom</span><i>16 photographs, one picture</i></div>
      <button type="button" class="zoom-back" id="zoom-back" hidden>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>
        All photos
      </button>
      <div class="zoom-caption" id="zoom-caption"><i></i><span></span><i></i></div>
      <div class="demo-hint">Scroll or pinch to zoom · Drag to move · Double-click a square</div>
    </div>
  `;
  const wrap = root.querySelector('.zoom-wrap');
  const canvas = root.querySelector('canvas');
  const c = canvas.getContext('2d');
  const backBtn = root.querySelector('#zoom-back');
  const captionEl = root.querySelector('#zoom-caption');
  const captionText = captionEl.querySelector('span');
  let W = 1;
  let H = 1;
  let dpr = 1;
  let raf = 0;
  let lastT = performance.now();
  let fitScale = 0.6;
  let initialScale = 0.8;
  let maxScale = 5.5;
  let started = false;
  let lastCaption = '';
  let lastBackState = false;
  let introTween = null;

  const cam = { x: GRID_W / 2, y: GRID_H / 2, scale: 0.6 };
  const target = { x: GRID_W / 2, y: GRID_H / 2, scale: 0.6 };
  const pointers = new Map();
  let drag = null;
  let pinch = null;
  let lastTap = null;

  const tiles = tileDefs.map(([key, title, rx, ry], i) => {
    const img = images[key];
    const maxCrop = 1024 - CROP;
    return {
      i,
      r: Math.floor(i / COLS),
      c: i % COLS,
      img,
      title,
      sx: maxCrop * rx,
      sy: maxCrop * ry,
      sw: CROP,
      cx: (i % COLS) * (TILE + GAP) + TILE / 2,
      cy: Math.floor(i / COLS) * (TILE + GAP) + TILE / 2,
    };
  });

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
    fitScale = Math.min(W / GRID_W, H / GRID_H) * 0.95;
    initialScale = Math.max((H / GRID_H) * 0.965, (W / GRID_W) * 0.97);
    initialScale = Math.max(initialScale, fitScale * 1.02);
    maxScale = 5.6;
    if (!started) {
      cam.scale = target.scale = fitScale;
    }
  }
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  resize();

  function clampTarget(t) {
    const halfW = W / (2 * t.scale);
    const halfH = H / (2 * t.scale);
    const pad = 14;
    if (halfW > GRID_W / 2 + pad) t.x = GRID_W / 2;
    else t.x = clamp(t.x, halfW - pad, GRID_W - halfW + pad);
    if (halfH > GRID_H / 2 + pad) t.y = GRID_H / 2;
    else t.y = clamp(t.y, halfH - pad, GRID_H - halfH + pad);
    t.scale = clamp(t.scale, fitScale * 0.92, maxScale);
  }

  function tileAtScreen(px, py, camera = cam) {
    const wx = camera.x + (px - W / 2) / camera.scale;
    const wy = camera.y + (py - H / 2) / camera.scale;
    const col = Math.floor(wx / (TILE + GAP));
    const row = Math.floor(wy / (TILE + GAP));
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    if (wx - col * (TILE + GAP) > TILE) return null;
    if (wy - row * (TILE + GAP) > TILE) return null;
    return tiles[row * COLS + col];
  }

  function tileAtCenter(camera = target) {
    return tileAtScreen(W / 2, H / 2, camera);
  }

  function updateHud() {
    const zoomed = target.scale > initialScale * 1.18;
    if (zoomed !== lastBackState) {
      lastBackState = zoomed;
      if (zoomed) {
        backBtn.hidden = false;
        backBtn.classList.remove('is-leaving');
      } else {
        backBtn.hidden = true;
      }
    }
    const deep = target.scale > Math.max(initialScale * 1.85, fitScale * 2.0);
    const tile = deep ? tileAtCenter(cam) : null;
    const title = tile ? tile.title : '';
    if (title !== lastCaption) {
      lastCaption = title;
      if (title) {
        captionText.textContent = title;
        captionEl.classList.add('is-visible');
      } else {
        captionEl.classList.remove('is-visible');
      }
    }
  }

  function goOverview() {
    killTween();
    gsap.to(target, {
      x: GRID_W / 2,
      y: GRID_H / 2,
      scale: fitScale,
      duration: 0.95,
      ease: 'power3.inOut',
      onUpdate: () => clampTarget(target),
    });
  }

  function goInto(tile) {
    killTween();
    const deepBase = Math.max(H / (TILE * 1.12), fitScale * 2.3);
    const alreadyDeep = target.scale > Math.max(initialScale * 1.85, fitScale * 2.0);
    const deep = clamp(alreadyDeep ? deepBase * 1.5 : deepBase, fitScale * 2.4, maxScale);
    gsap.to(target, {
      x: tile.cx,
      y: tile.cy,
      scale: deep,
      duration: 1.0,
      ease: 'power3.inOut',
      onUpdate: () => clampTarget(target),
    });
  }

  function handleDouble(px, py) {
    const tile = tileAtScreen(px, py, cam);
    if (!tile) return;
    const center = tileAtCenter(cam);
    const deep = target.scale > Math.max(initialScale * 1.85, fitScale * 2.0);
    if (deep && center && center.i === tile.i) {
      goOverview();
    } else if (deep && center && center.i === tile.i) {
      goOverview();
    } else {
      goInto(tile);
    }
  }

  function killTween() {
    gsap.killTweensOf(target);
    if (introTween) {
      introTween.kill();
      introTween = null;
    }
  }

  function zoomAt(px, py, factor) {
    killTween();
    const before = target.scale;
    const next = clamp(before * factor, fitScale * 0.92, maxScale);
    const wx = target.x + (px - W / 2) / before;
    const wy = target.y + (py - H / 2) / before;
    target.scale = next;
    target.x = wx - (px - W / 2) / next;
    target.y = wy - (py - H / 2) / next;
    clampTarget(target);
  }

  function onWheel(e) {
    e.preventDefault();
    const p = pointerPos(e, root);
    const unit = e.deltaMode === 1 ? 16 : 1;
    const dy = e.deltaY * unit;
    const factor = Math.exp(-clamp(dy, -260, 260) * 0.00185);
    zoomAt(p.x, p.y, factor);
  }

  function startPinch() {
    const pts = [...pointers.values()];
    const [a, b] = pts;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const localX = midX - wrap.getBoundingClientRect().left;
    const localY = midY - wrap.getBoundingClientRect().top;
    pinch = {
      dist,
      scale: target.scale,
      localX,
      localY,
      wx: target.x + (localX - W / 2) / target.scale,
      wy: target.y + (localY - H / 2) / target.scale,
    };
    drag = null;
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const p = pointerPos(e, wrap);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      /* noop */
    }
    if (pointers.size === 2) {
      startPinch();
    } else if (pointers.size === 1) {
      drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        tx: target.x,
        ty: target.y,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: performance.now(),
        vx: 0,
        vy: 0,
        moved: 0,
        downT: performance.now(),
        downX: p.x,
        downY: p.y,
      };
      canvas.classList.add('is-grabbing');
    }
  }

  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const rect = wrap.getBoundingClientRect();
      const localX = midX - rect.left;
      const localY = midY - rect.top;
      const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const next = clamp(pinch.scale * (dist / pinch.dist), fitScale * 0.92, maxScale);
      target.scale = next;
      target.x = pinch.wx - (localX - W / 2) / next;
      target.y = pinch.wy - (localY - H / 2) / next;
      clampTarget(target);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now();
    const dt = Math.max(8, now - drag.lastT) / 1000;
    drag.vx = lerp(drag.vx, (e.clientX - drag.lastX) / dt, 0.5);
    drag.vy = lerp(drag.vy, (e.clientY - drag.lastY) / dt, 0.5);
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastT = now;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    if (drag.moved > 4) killTween();
    target.x = drag.tx - dx / target.scale;
    target.y = drag.ty - dy / target.scale;
    clampTarget(target);
  }

  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!drag || e.pointerId !== drag.id) {
      if (pointers.size === 1) {
        const [id, pt] = [...pointers.entries()][0];
        drag = {
          id,
          startX: pt.x,
          startY: pt.y,
          tx: target.x,
          ty: target.y,
          lastX: pt.x,
          lastY: pt.y,
          lastT: performance.now(),
          vx: 0,
          vy: 0,
          moved: 99,
          downT: performance.now(),
          downX: 0,
          downY: 0,
        };
      }
      return;
    }
    const d = drag;
    drag = null;
    canvas.classList.remove('is-grabbing');
    if (!wasSingle) return;
    if (d.moved < 7) {
      // tap: detect double-tap for touch / pen
      if (e.pointerType !== 'mouse') {
        const now = performance.now();
        const p = pointerPos(e, wrap);
        if (lastTap && now - lastTap.t < 340 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 32) {
          lastTap = null;
          handleDouble(p.x, p.y);
        } else {
          lastTap = { t: now, x: p.x, y: p.y };
        }
      }
      return;
    }
    // gentle glide after a drag
    const idle = performance.now() - d.lastT > 90 ? 0 : 1;
    if (idle) {
      const kx = clamp(-d.vx * 0.16 / target.scale, -140, 140);
      const ky = clamp(-d.vy * 0.16 / target.scale, -140, 140);
      if (Math.abs(kx) + Math.abs(ky) > 2) {
        gsap.to(target, {
          x: target.x + kx,
          y: target.y + ky,
          duration: 0.6,
          ease: 'power3.out',
          onUpdate: () => clampTarget(target),
          overwrite: 'auto',
        });
      }
    }
  }

  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('dblclick', (e) => {
    e.preventDefault();
    const p = pointerPos(e, wrap);
    handleDouble(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  backBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    goOverview();
  });

  function draw(now) {
    // backdrop
    const bg = c.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
    bg.addColorStop(0, '#1e1a15');
    bg.addColorStop(0.6, '#12100d');
    bg.addColorStop(1, '#0a0908');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    const sc = cam.scale;
    const halfW = W / (2 * sc);
    const halfH = H / (2 * sc);
    const x0 = cam.x - halfW;
    const x1 = cam.x + halfW;
    const y0 = cam.y - halfH;
    const y1 = cam.y + halfH;
    const pitch = TILE + GAP;
    const col0 = clamp(Math.floor(x0 / pitch), 0, COLS - 1);
    const col1 = clamp(Math.ceil(x1 / pitch), 0, COLS - 1);
    const row0 = clamp(Math.floor(y0 / pitch), 0, ROWS - 1);
    const row1 = clamp(Math.ceil(y1 / pitch), 0, ROWS - 1);
    const radius = clamp(7 * sc, 0, 12);

    // subtle shadow bed around the mosaic
    const gx0 = W / 2 + (0 - cam.x) * sc;
    const gy0 = H / 2 + (0 - cam.y) * sc;
    c.save();
    c.shadowColor = 'rgba(0, 0, 0, 0.55)';
    c.shadowBlur = 34;
    c.shadowOffsetY = 14;
    c.fillStyle = '#17130f';
    c.fillRect(gx0 - 6, gy0 - 6, GRID_W * sc + 12, GRID_H * sc + 12);
    c.restore();

    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    for (let r = row0; r <= row1; r++) {
      for (let col = col0; col <= col1; col++) {
        const tile = tiles[r * COLS + col];
        const wx = col * pitch;
        const wy = r * pitch;
        const sx = W / 2 + (wx - cam.x) * sc;
        const sy = H / 2 + (wy - cam.y) * sc;
        const sw = TILE * sc;
        c.save();
        roundRect(c, sx, sy, sw, sw, radius);
        c.clip();
        c.fillStyle = '#1a1612';
        c.fillRect(sx, sy, sw, sw);
        c.drawImage(tile.img, tile.sx, tile.sy, tile.sw, tile.sw, sx, sy, sw, sw);
        // soft inner edge so tiles read as separate sheets
        if (sc < 2.5) {
          c.strokeStyle = 'rgba(255, 244, 225, 0.07)';
          c.lineWidth = 1;
          c.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sw - 1);
        }
        c.restore();
      }
    }

    // vignette
    const vig = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.8);
    vig.addColorStop(0, 'rgba(6, 5, 4, 0)');
    vig.addColorStop(1, 'rgba(6, 5, 4, 0.42)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);

    // top and bottom scrims for HUD legibility
    const topScrim = c.createLinearGradient(0, 0, 0, 90);
    topScrim.addColorStop(0, 'rgba(8, 7, 6, 0.75)');
    topScrim.addColorStop(1, 'rgba(8, 7, 6, 0)');
    c.fillStyle = topScrim;
    c.fillRect(0, 0, W, 90);
    const botScrim = c.createLinearGradient(0, H - 110, 0, H);
    botScrim.addColorStop(0, 'rgba(8, 7, 6, 0)');
    botScrim.addColorStop(1, 'rgba(8, 7, 6, 0.82)');
    c.fillStyle = botScrim;
    c.fillRect(0, H - 110, W, 110);
  }

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    const k = 1 - Math.exp(-(drag || pinch ? 22 : 10) * dt);
    cam.x = lerp(cam.x, target.x, k);
    cam.y = lerp(cam.y, target.y, k);
    cam.scale = Math.exp(lerp(Math.log(Math.max(0.001, cam.scale)), Math.log(Math.max(0.001, target.scale)), k));
    if (Math.abs(cam.x - target.x) < 0.02 && Math.abs(cam.y - target.y) < 0.02 && Math.abs(cam.scale - target.scale) < 0.0002) {
      cam.x = target.x;
      cam.y = target.y;
      cam.scale = target.scale;
    }
    updateHud();
    draw(now);
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  // open on the overview, then step in to the first framing
  started = true;
  introTween = gsap.to(target, {
    x: GRID_W / 2,
    y: GRID_H / 2,
    scale: initialScale,
    duration: 1.15,
    delay: 0.35,
    ease: 'power3.inOut',
    onUpdate: () => clampTarget(target),
    onComplete: () => {
      introTween = null;
    },
  });

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    killTween();
    gsap.killTweensOf(target);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
  };
}
