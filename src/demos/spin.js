import gsap from 'gsap';
import { clamp, mod } from './util.js';

export function mountSpin(root, exp, ctx) {
  const { imageUrls } = ctx;
  const cards = [
    { img: imageUrls.p2, title: 'Slow Morning', sub: 'Cup & crumb' },
    { img: imageUrls.p4, title: 'Salt Air', sub: 'Two boats' },
    { img: imageUrls.p6, title: 'Six O’Clock', sub: 'Spritz, terrace' },
    { img: imageUrls.p3, title: 'Mint, Noon', sub: 'Paper bunting' },
    { img: imageUrls.p1, title: 'Pink Linen', sub: 'Two glasses' },
    { img: imageUrls.p8, title: 'Blue Table', sub: 'Oranges, flowers' },
    { img: imageUrls.p5, title: 'Lunch for One', sub: 'Greens & juice' },
    { img: imageUrls.p7, title: 'Garden Path', sub: 'Green shade' },
  ];
  const N = cards.length;
  const STEP = 360 / N;

  root.innerHTML = `
    <div class="spin-stage" tabindex="0" aria-label="A ring of eight postcards. Drag, scroll or use the arrow keys to spin it.">
      <div class="spin-floor" aria-hidden="true"></div>
      <div class="spin-persp">
        <div class="spin-ring">
          ${cards
            .map(
              (c, i) => `
            <article class="spin-card" data-i="${i}">
              <div class="spin-photo"><img src="${c.img}" alt="${c.title}" draggable="false" /></div>
              <div class="spin-meta"><span>${c.title}</span><i>0${i + 1}</i></div>
            </article>`,
            )
            .join('')}
        </div>
      </div>
      <div class="spin-caption">
        <span class="spin-cap-index" id="spin-cap-index">01 / 08</span>
        <span class="spin-cap-title" id="spin-cap-title">Slow Morning</span>
        <span class="spin-cap-sub" id="spin-cap-sub">Cup &amp; crumb</span>
      </div>
    </div>
    <div class="demo-hint">Drag to spin · Flick for momentum · Click a card to bring it forward</div>
  `;

  const stage = root.querySelector('.spin-stage');
  const persp = root.querySelector('.spin-persp');
  const ring = root.querySelector('.spin-ring');
  const cardEls = [...root.querySelectorAll('.spin-card')];
  const capIndex = root.querySelector('#spin-cap-index');
  const capTitle = root.querySelector('#spin-cap-title');
  const capSub = root.querySelector('#spin-cap-sub');
  const perspEl = root.querySelector('.spin-persp');

  const state = { angle: 16 };
  let radius = 220;
  let tween = null;
  let drag = null;
  let frontShown = -1;
  let cardW = 160;

  function frontIndex(angle = state.angle) {
    return mod(Math.round(-angle / STEP), N);
  }

  function apply() {
    ring.style.transform = `translateZ(${-radius * 0.15}px) rotateY(${state.angle}deg)`;
    const idx = frontIndex();
    if (idx !== frontShown) {
      frontShown = idx;
      const c = cards[idx];
      capIndex.textContent = `0${idx + 1} / 0${N}`;
      capTitle.textContent = c.title;
      capSub.textContent = c.sub;
      gsap.fromTo([capTitle, capSub], { opacity: 0, y: 5 }, { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', overwrite: true });
    }
  }

  function layout() {
    // clientWidth/clientHeight ignore the book's entrance transform, so the ring
    // gets the same size whether it mounts mid-reveal or after a resize.
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    // Keep the ring compact on the short phone panel so the front card clears the caption.
    cardW = clamp(Math.min(w * 0.365, h * 0.27), 108, 190);
    const cardH = cardW * 1.33;
    radius = (cardW + 26) / (2 * Math.tan(Math.PI / N));
    cardEls.forEach((el, i) => {
      el.style.width = `${cardW}px`;
      el.style.height = `${cardH}px`;
      el.style.transform = `rotateY(${i * STEP}deg) translateZ(${radius}px)`;
    });
    apply();
  }

  function animateTo(target, duration = 0.8, ease = 'power3.out') {
    if (tween) tween.kill();
    tween = gsap.to(state, {
      angle: target,
      duration,
      ease,
      onUpdate: apply,
      onComplete: () => {
        tween = null;
      },
    });
  }

  function trapAngle(angle) {
    // gently pull to the nearest facing card after free motion
    const snapped = Math.round(angle / STEP) * STEP;
    return snapped;
  }

  function nearestFacing(index, current) {
    const base = -index * STEP;
    const k = Math.round((current - base) / 360);
    return base + 360 * k;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (tween) {
      tween.kill();
      tween = null;
    }
    stage.focus({ preventScroll: true });
    drag = {
      id: e.pointerId,
      x: e.clientX,
      startAngle: state.angle,
      lastX: e.clientX,
      lastT: performance.now(),
      vx: 0,
      moved: 0,
    };
    stage.classList.add('is-grabbing');
  }

  function onWindowMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now();
    const dt = Math.max(8, now - drag.lastT) / 1000;
    const dx = e.clientX - drag.lastX;
    drag.vx = drag.vx * 0.55 + (dx / dt) * 0.45;
    drag.lastX = e.clientX;
    drag.lastT = now;
    drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x));
    state.angle = drag.startAngle + (e.clientX - drag.x) * 0.42;
    apply();
  }

  function onWindowUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    stage.classList.remove('is-grabbing');
    if (d.moved < 6) {
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const card = under && under.closest ? under.closest('.spin-card') : null;
      if (card) {
        const i = Number(card.dataset.i);
        const target = nearestFacing(i, state.angle);
        animateTo(target, 0.9, 'power3.inOut');
      }
      return;
    }
    const idle = performance.now() - d.lastT > 80 ? 0 : 1;
    const velocity = clamp(d.vx * idle, -2200, 2200); // px/s
    const projected = state.angle + velocity * 0.42 * 0.34;
    const target = trapAngle(projected);
    animateTo(target, clamp(0.55 + Math.abs(velocity) * 0.00035, 0.6, 1.3), 'power3.out');
  }

  function onWheel(e) {
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const next = state.angle + clamp(delta, -180, 180) * 0.19;
    animateTo(next, 0.55, 'power2.out');
  }

  function onKey(e) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      animateTo(state.angle - STEP, 0.6, 'power3.inOut');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      animateTo(state.angle + STEP, 0.6, 'power3.inOut');
    }
  }

  const ro = new ResizeObserver(layout);
  ro.observe(stage);
  layout();

  stage.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onWindowMove);
  window.addEventListener('pointerup', onWindowUp);
  window.addEventListener('pointercancel', onWindowUp);
  stage.addEventListener('wheel', onWheel, { passive: false });
  stage.addEventListener('keydown', onKey);
  stage.addEventListener('dragstart', (e) => e.preventDefault());

  gsap.from(capTitle, { opacity: 0, duration: 0.4, delay: 0.15 });

  return () => {
    ro.disconnect();
    if (tween) tween.kill();
    stage.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onWindowMove);
    window.removeEventListener('pointerup', onWindowUp);
    window.removeEventListener('pointercancel', onWindowUp);
    stage.removeEventListener('wheel', onWheel);
    stage.removeEventListener('keydown', onKey);
    gsap.killTweensOf([capTitle, capSub, state]);
  };
}
