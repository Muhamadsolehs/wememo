import { clamp, lerp, mixRgb, pointerPos } from './util.js';

export function mountDraw(root, exp, ctx) {
  root.innerHTML = `
    <div class="draw-wrap">
      <div class="draw-sun" aria-hidden="true"></div>
      <div class="draw-dots" aria-hidden="true"></div>
      <canvas class="draw-canvas" aria-label="A blank sheet for drawing one line. Press and drag to draw."></canvas>
      <div class="draw-placeholder" id="draw-placeholder">
        <span>One line.</span>
        <small>Slow for weight · quick for warmth</small>
      </div>
      <div class="draw-tools">
        <button type="button" id="draw-undo" disabled>Undo</button>
        <button type="button" id="draw-clear" disabled>Clear</button>
      </div>
      <div class="draw-cursor" id="draw-cursor" aria-hidden="true"></div>
      <div class="demo-hint">Press and drag to draw · Undo or Clear to begin again</div>
    </div>
  `;
  const wrap = root.querySelector('.draw-wrap');
  const canvas = root.querySelector('.draw-canvas');
  const c = canvas.getContext('2d');
  const placeholder = root.querySelector('#draw-placeholder');
  const undoBtn = root.querySelector('#draw-undo');
  const clearBtn = root.querySelector('#draw-clear');
  const cursorEl = root.querySelector('#draw-cursor');

  const inkDark = [47, 35, 25];
  const inkWarm = [208, 110, 59];
  let W = 1;
  let H = 1;
  let prevW = 0;
  let prevH = 0;
  let dpr = 1;
  const strokes = [];
  let active = null;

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
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (prevW > 0 && strokes.length) {
      const sx = W / prevW;
      const sy = H / prevH;
      strokes.forEach((st) => st.samples.forEach((s) => { s.x *= sx; s.y *= sy; s.w *= (sx + sy) / 2; }));
    }
    prevW = W;
    prevH = H;
    redrawAll();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);

  function styleFor(speed) {
    const t = clamp(speed / 1.25, 0, 1);
    const eased = Math.pow(t, 0.72);
    const rgb = mixRgb(inkDark, inkWarm, eased);
    return {
      w: lerp(13, 2.7, eased),
      color: `rgb(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])})`,
    };
  }

  function drawSegment(fromMid, through, toMid, sample) {
    c.beginPath();
    c.moveTo(fromMid.x, fromMid.y);
    c.quadraticCurveTo(through.x, through.y, toMid.x, toMid.y);
    c.lineWidth = sample.w;
    c.strokeStyle = sample.color;
    c.globalAlpha = sample.alpha === undefined ? 0.96 : sample.alpha;
    c.stroke();
    c.globalAlpha = 1;
  }

  function drawRound(sample) {
    c.beginPath();
    c.arc(sample.x, sample.y, Math.max(0.6, sample.w / 2), 0, Math.PI * 2);
    c.fillStyle = sample.color;
    c.fill();
  }

  function redrawStroke(st) {
    const s = st.samples;
    if (!s.length) return;
    drawRound(s[0]);
    if (s.length === 1) return;
    let lastMid = { x: s[0].x, y: s[0].y };
    for (let i = 1; i < s.length; i++) {
      const mid = { x: (s[i - 1].x + s[i].x) / 2, y: (s[i - 1].y + s[i].y) / 2 };
      drawSegment(lastMid, s[i - 1], mid, s[i - 1]);
      lastMid = mid;
    }
    const last = s[s.length - 1];
    // tail from the last midpoint to the final point
    c.beginPath();
    c.moveTo(lastMid.x, lastMid.y);
    c.lineTo(last.x, last.y);
    c.lineWidth = last.w;
    c.strokeStyle = last.color;
    c.globalAlpha = 0.96;
    c.stroke();
    c.globalAlpha = 1;
    drawRound(last);
  }

  function clearCanvas() {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();
  }

  function redrawAll() {
    clearCanvas();
    strokes.forEach((st) => redrawStroke(st));
  }

  function updateUi() {
    const has = strokes.length > 0;
    placeholder.classList.toggle('is-hidden', has);
    undoBtn.disabled = !has;
    clearBtn.disabled = !has;
  }

  function strokeStart(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (active) return;
    e.preventDefault();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      /* noop */
    }
    const p = pointerPos(e, wrap);
    const first = styleFor(0.08);
    const sample = { x: p.x, y: p.y, w: first.w, color: first.color, t: performance.now() };
    const st = {
      id: e.pointerId,
      samples: [sample],
      lastMid: { x: p.x, y: p.y },
      last: sample,
      lastT: sample.t,
      speed: 0.08,
    };
    strokes.push(st);
    active = st;
    drawRound(sample);
    canvas.classList.add('is-drawing');
    updateUi();
  }

  function strokeMove(e) {
    if (!active || e.pointerId !== active.id) return;
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    const list = events && events.length ? events : [e];
    for (const ev of list) {
      const p = pointerPos(ev, wrap);
      const last = active.last;
      const dx = p.x - last.x;
      const dy = p.y - last.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.2) continue;
      const now = performance.now();
      const dt = Math.max(4, now - active.lastT) / 1000;
      const speed = dist / (dt * 1000); // px per millisecond
      active.speed = lerp(active.speed, speed, 0.55);
      const style = styleFor(active.speed);
      const sample = { x: p.x, y: p.y, w: style.w, color: style.color, t: now };
      const mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
      drawSegment(active.lastMid, last, mid, last);
      active.samples.push(sample);
      active.lastMid = mid;
      active.last = sample;
      active.lastT = now;
    }
  }

  function strokeEnd(e) {
    if (!active || (e.pointerId !== undefined && e.pointerId !== active.id)) return;
    const st = active;
    active = null;
    canvas.classList.remove('is-drawing');
    if (st.samples.length > 1) {
      const last = st.samples[st.samples.length - 1];
      c.beginPath();
      c.moveTo(st.lastMid.x, st.lastMid.y);
      c.lineTo(last.x, last.y);
      c.lineWidth = last.w;
      c.strokeStyle = last.color;
      c.globalAlpha = 0.96;
      c.stroke();
      c.globalAlpha = 1;
      drawRound(last);
    } else {
      redrawAll();
    }
  }

  function undo() {
    if (!strokes.length) return;
    strokes.pop();
    redrawAll();
    updateUi();
  }

  function clear() {
    if (!strokes.length) return;
    strokes.length = 0;
    clearCanvas();
    updateUi();
  }

  function moveCursor(e) {
    if (e.pointerType === 'touch') {
      cursorEl.classList.remove('is-visible');
      return;
    }
    const p = pointerPos(e, wrap);
    cursorEl.style.transform = `translate3d(${p.x - 11}px, ${p.y - 11}px, 0)`;
    cursorEl.classList.add('is-visible');
  }

  canvas.addEventListener('pointerdown', strokeStart);
  canvas.addEventListener('pointermove', (e) => {
    moveCursor(e);
    strokeMove(e);
  });
  canvas.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') cursorEl.classList.add('is-visible');
  });
  canvas.addEventListener('pointerleave', () => cursorEl.classList.remove('is-visible'));
  canvas.addEventListener('pointerup', strokeEnd);
  canvas.addEventListener('pointercancel', strokeEnd);
  window.addEventListener('pointerup', strokeEnd);
  undoBtn.addEventListener('click', undo);
  clearBtn.addEventListener('click', clear);

  resize();
  updateUi();

  return () => {
    ro.disconnect();
    canvas.removeEventListener('pointerdown', strokeStart);
    canvas.removeEventListener('pointermove', strokeMove);
    canvas.removeEventListener('pointerup', strokeEnd);
    canvas.removeEventListener('pointercancel', strokeEnd);
    window.removeEventListener('pointerup', strokeEnd);
    undoBtn.removeEventListener('click', undo);
    clearBtn.removeEventListener('click', clear);
  };
}
