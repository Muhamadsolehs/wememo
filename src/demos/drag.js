import gsap from 'gsap';
import { clamp, lerp } from './util.js';

export function mountDrag(root, exp, ctx) {
  const { imageUrls, customTiles = {} } = ctx;
  const photoTiles = [
    { src: customTiles[0] || imageUrls.p4, label: 'Salt air', fx: 0.27, fy: 0.25, rot: -7 },
    { type: true, label: 'Loose tiles', fx: 0.74, fy: 0.22, rot: 6 },
    { src: customTiles[2] || imageUrls.p6, label: 'Six o’clock', fx: 0.72, fy: 0.54, rot: 4 },
    { src: customTiles[3] || imageUrls.p1, label: 'Pink linen', fx: 0.27, fy: 0.62, rot: -3 },
    { src: customTiles[4] || imageUrls.p2, label: 'Slow morning', fx: 0.51, fy: 0.86, rot: 2 },
  ];

  root.innerHTML = `
    <div class="drag-stage" aria-label="A table of five loose prints">
      <div class="drag-dots" aria-hidden="true"></div>
      ${photoTiles
        .map((t, i) =>
          t.type
            ? `<div class="drag-tile drag-type" data-tile="${i}" tabindex="-1">
                 <span class="drag-type-kicker">Interaction Library</span>
                 <strong>Loose<br/><em>Tiles</em></strong>
                 <span class="drag-type-foot">drag · flick · settle</span>
               </div>`
            : `<div class="drag-tile" data-tile="${i}" tabindex="-1">
                 <img src="${t.src}" alt="${t.label}" draggable="false" />
                 <span class="drag-cap"><i></i>${t.label}</span>
                 <button type="button" class="inline-upload-btn" data-tile-upload="${i}" aria-label="Ganti foto ${t.label}" title="Ganti foto">
                   <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                 </button>
               </div>`,
        )
        .join('')}
    </div>
    <div class="demo-hint">Drag a print · Flick to send it gliding</div>
  `;

  const stage = root.querySelector('.drag-stage');
  const els = [...root.querySelectorAll('.drag-tile')];
  let W = 1;
  let H = 1;
  let zTop = 10;
  let drag = null;
  const tiles = [];

  const tileW = () => clamp(W * 0.3, 108, 166);
  const tileH = () => tileW() * 1.18;

  function initialLayout() {
    const tw = tileW();
    const th = tileH();
    const yTop = 42;
    const availH = Math.max(1, H - 112);
    return photoTiles.map((t, i) => {
      let x = W * t.fx;
      if (t.fx > 0.6) x = W * 0.7;
      return {
        x: clamp(x - tw / 2, 8, W - tw - 8),
        y: clamp(yTop + availH * t.fy - th / 2 + 14, 10, H - th - 14),
      };
    });
  }

  function measure() {
    const r = stage.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    const tw = tileW();
    const th = tileH();
    els.forEach((el) => {
      el.style.width = `${tw}px`;
      el.style.height = `${th}px`;
    });
  }

  function setup() {
    measure();
    const layout = initialLayout();
    els.forEach((el, i) => {
      const tile = {
        el,
        i,
        x: layout[i].x,
        y: layout[i].y,
        rot: photoTiles[i].rot,
        baseRot: photoTiles[i].rot,
        w: tileW(),
        h: tileH(),
      };
      tiles.push(tile);
      el.style.zIndex = String(++zTop);
      gsap.set(el, { x: tile.x, y: tile.y, rotation: tile.rot });
    });
  }

  function apply(tile, x, y, rot) {
    tile.x = clamp(x, 4, W - tile.w - 4);
    tile.y = clamp(y, 4, H - tile.h - 4);
    tile.rot = rot;
    gsap.set(tile.el, { x: tile.x, y: tile.y, rotation: tile.rot });
  }

  function onPointerDown(e) {
    if (e.target.closest('.inline-upload-btn')) return;
    if (e.button !== undefined && e.button !== 0) return;
    const el = e.currentTarget;
    const tile = tiles[Number(el.dataset.tile)];
    if (!tile) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    gsap.killTweensOf(el);
    el.classList.add('is-dragging');
    el.style.zIndex = String(++zTop);
    drag = {
      tile,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      tileX: tile.x,
      tileY: tile.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
    };
    gsap.to(el, { scale: 1.06, duration: 0.2, ease: 'power2.out' });
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const now = performance.now();
    const dt = Math.max(8, now - drag.lastT) / 1000;
    const ivx = (e.clientX - drag.lastX) / dt;
    const ivy = (e.clientY - drag.lastY) / dt;
    drag.vx = lerp(drag.vx, ivx, 0.5);
    drag.vy = lerp(drag.vy, ivy, 0.5);
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastT = now;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const t = drag.tile;
    const rot = t.baseRot * 0.5 + clamp(drag.vx * 0.006, -9, 9);
    apply(t, drag.tileX + dx, drag.tileY + dy, rot);
  }

  function endDrag(e) {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.pointerId)) return;
    const d = drag;
    drag = null;
    const t = d.tile;
    const el = t.el;
    el.classList.remove('is-dragging');
    const now = performance.now();
    // if the pointer rested before release, only keep a little of the old speed
    const idle = now - d.lastT > 90 ? 0 : 1;
    const vx = clamp(d.vx * idle, -2400, 2400);
    const vy = clamp(d.vy * idle, -2400, 2400);
    const tx = clamp(t.x + vx * 0.16, 4, W - t.w - 4);
    const ty = clamp(t.y + vy * 0.16, 4, H - t.h - 4);
    const rot = t.baseRot * 0.55 + clamp(vx * 0.0045, -10, 10);
    t.x = tx;
    t.y = ty;
    t.rot = rot;
    gsap.to(el, { x: tx, y: ty, rotation: rot, scale: 1, duration: 0.85, ease: 'power3.out', overwrite: true });
    if (el.hasPointerCapture && el.hasPointerCapture(d.pointerId)) el.releasePointerCapture(d.pointerId);
  }

  function gather() {
    const layout = initialLayout();
    tiles.forEach((t, i) => {
      const order = [3, 0, 2, 4, 1];
      const delay = order.indexOf(i) * 0.045;
      t.x = layout[i].x;
      t.y = layout[i].y;
      t.rot = photoTiles[i].rot;
      gsap.to(t.el, {
        x: layout[i].x,
        y: layout[i].y,
        rotation: t.rot,
        scale: 1,
        duration: 0.85,
        delay,
        ease: 'back.out(1.25)',
        overwrite: true,
      });
      t.el.style.zIndex = String(++zTop);
    });
  }

  setup();

  els.forEach((el) => {
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('lostpointercapture', endDrag);
    el.addEventListener('dragstart', (e) => e.preventDefault());
  });
  stage.addEventListener('dblclick', gather);

  return () => {
    tiles.forEach((t) => gsap.killTweensOf(t.el));
    els.forEach((el) => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', endDrag);
      el.removeEventListener('pointercancel', endDrag);
    });
    stage.removeEventListener('dblclick', gather);
  };
}
