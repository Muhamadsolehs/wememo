import '@fontsource-variable/manrope/index.css';
import './style.css';
import gsap from 'gsap';
import { EXPERIMENTS, EXTRA_BOOKS } from './data.js';

const getBook = (index) => (index < EXPERIMENTS.length ? EXPERIMENTS[index] : EXTRA_BOOKS[index - EXPERIMENTS.length]);
const TOTAL_BOOKS = EXPERIMENTS.length + EXTRA_BOOKS.length;
import { preloadImages, IMAGES } from './assets.js';
import { createRoom } from './scene.js';
import { DEMO_MOUNTS } from './demos/index.js';
import { thumbHTML } from './thumbs.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const pad2 = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const canvas = $('#room');
const loader = $('#loader');
const coversEl = $('#covers-view');
const coversViewport = $('#covers-viewport');
const coversRail = $('#covers-rail');
const coversCount = $('#covers-count');
const coversToggle = $('#covers-toggle');
const coversPrev = $('#covers-prev');
const coversNext = $('#covers-next');
const menuToggle = $('#menu-toggle');
const menuPanel = $('#menu-panel');
const detailEl = $('#detail');
const detailScroll = $('#detail-scroll');
const detailClose = $('#detail-close');
const spread = $('#spread');
const pageLeft = $('#page-left');
const pageNum = $('#page-num');
const pageThumb = $('#page-thumb');
const pageHow = $('#page-how-list');
const detailTitle = $('#detail-title');
const detailSub = $('#detail-sub');
const detailBody = $('#detail-body');
const detailMade = $('#detail-made');
const detailBuilt = $('#detail-built');
const demoPanel = $('#demo-panel');
const demoFallback = $('#demo-fallback');
const extraSpread = $('#extra-spread');
const extraLeft = $('#extra-left');
const extraRight = $('#extra-right');
const spreadPrev = $('#spread-prev');
const spreadNext = $('#spread-next');
const spreadIndicator = $('#spread-indicator');
const hoverLabel = $('#hover-label');

let room = null;
let imageCache = {};
let mode = 'loading'; // loading | shelf | covers | opening | detail | closing | info | desk | desk-closing
let detailIndex = -1;
let spreadIndex = 0; // 0..4 (5 spreads = 10 pages)
let currentSpreads = [];
let destroyDemo = null;
let currentInfo = null;
let deskView = null; // null | 'about' | 'contact'
let menuOpen = false;
let menuCloseTimer = 0;
let lastFocus = null;
let hoverShownIndex = -2;
let lastHoverPoint = { x: 0, y: 0 };
let coverDrag = null;
let coverDragMoved = false;
let coverDragEndedAt = 0;

/* ------------------------------------------------------------------ */
/* Covers view                                                         */
/* ------------------------------------------------------------------ */

function buildCovers() {
  coversRail.innerHTML = '';
  EXPERIMENTS.forEach((exp, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cover-card';
    btn.dataset.index = String(index);
    btn.style.setProperty('--cover', exp.color);
    btn.style.setProperty('--ink', exp.ink);
    btn.setAttribute('aria-label', `Open book ${exp.num}: ${exp.title}, ${exp.subtitle}`);
    btn.innerHTML = `
      <span class="cover-surface">
        <span class="cover-head">
          <strong>${exp.title}</strong>
          <em>${exp.subtitle}</em>
          <i class="cover-rule"></i>
        </span>
        <span class="cover-foot">
          <span class="cover-num">${exp.num}</span>
          <span class="cover-brand">Interaction<br />Library</span>
        </span>
      </span>`;
    btn.addEventListener('click', (e) => {
      if (performance.now() - coverDragEndedAt < 160) {
        e.preventDefault();
        return;
      }
      openDetail(index);
    });
    coversRail.appendChild(btn);
  });
}

function coverStep() {
  const card = coversRail.querySelector('.cover-card');
  if (!card) return 420;
  const gap = parseFloat(getComputedStyle(coversRail).columnGap || getComputedStyle(coversRail).gap || '0') || 0;
  return card.getBoundingClientRect().width + gap;
}

function updateCoversHud() {
  const step = coverStep();
  const first = clamp(Math.round(coversViewport.scrollLeft / step), 0, EXPERIMENTS.length - 1);
  const pad = parseFloat(getComputedStyle(coversViewport).scrollPaddingLeft) || 0;
  const visible = Math.max(1, Math.floor((coversViewport.clientWidth - 2 * pad) / step + 0.3));
  const last = Math.min(EXPERIMENTS.length - 1, first + visible - 1);
  coversCount.textContent = `${pad2(first + 1)} — ${pad2(last + 1)}`;
  const max = coversViewport.scrollWidth - coversViewport.clientWidth;
  coversPrev.disabled = coversViewport.scrollLeft <= 4;
  coversNext.disabled = coversViewport.scrollLeft >= max - 4;
}

function scrollCoversBy(dir) {
  const step = coverStep();
  const max = coversViewport.scrollWidth - coversViewport.clientWidth;
  const target = clamp(Math.round(coversViewport.scrollLeft / step + dir * 0.51) * step, 0, max);
  const first = clamp(Math.round(coversViewport.scrollLeft / step) + dir, 0, EXPERIMENTS.length - 1);
  coversViewport.scrollTo({ left: Math.min(first * step, max), top: 0, behavior: 'smooth' });
}

function openCovers() {
  if (mode !== 'shelf') return;
  closeMenu();
  closeInfo();
  mode = 'covers';
  room?.setEnabled(false);
  lastFocus = document.activeElement;
  coversEl.classList.add('is-open');
  coversEl.setAttribute('aria-hidden', 'false');
  coversToggle.setAttribute('aria-pressed', 'true');
  coversToggle.setAttribute('aria-label', 'Back to the bookcase');
  requestAnimationFrame(() => {
    coversViewport.scrollLeft = 0;
    updateCoversHud();
  });
  const first = coversRail.querySelector('.cover-card');
  if (first) setTimeout(() => first.focus({ preventScroll: true }), 120);
}

function closeCovers() {
  if (mode !== 'covers') return;
  coversEl.classList.remove('is-open');
  coversEl.setAttribute('aria-hidden', 'true');
  coversToggle.setAttribute('aria-pressed', 'false');
  coversToggle.setAttribute('aria-label', 'Show the book covers');
  document.body.classList.remove('covers-open');
  mode = 'shelf';
  if (!currentInfo) room?.setEnabled(true);
}

/* ------------------------------------------------------------------ */
/* Menu + info overlays                                                */
/* ------------------------------------------------------------------ */

function openMenu() {
  if (menuOpen) return;
  clearTimeout(menuCloseTimer);
  menuOpen = true;
  menuPanel.hidden = false;
  menuToggle.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => menuPanel.classList.add('is-open'));
}

function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  menuPanel.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuCloseTimer = setTimeout(() => {
    if (!menuOpen) menuPanel.hidden = true;
  }, 220);
}

function hideCovers() {
  coversEl.classList.remove('is-open');
  coversEl.setAttribute('aria-hidden', 'true');
  coversToggle.setAttribute('aria-pressed', 'false');
  coversToggle.setAttribute('aria-label', 'Show the book covers');
  document.body.classList.remove('covers-open');
}

function openInfo(id) {
  if (id === 'about' && room) {
    openAbout();
    return;
  }
  if (id === 'contact' && room) {
    openContact();
    return;
  }
  if (mode === 'desk') {
    closeAbout(() => openInfo(id));
    return;
  }
  if (mode === 'desk-closing' || mode === 'detail' || mode === 'opening' || mode === 'closing' || mode === 'loading') return;
  closeMenu();
  if (mode === 'covers') closeCovers();
  closeInfo();
  const el = document.getElementById(id);
  if (!el) return;
  lastFocus = document.activeElement;
  currentInfo = id;
  mode = 'info';
  room?.setEnabled(false);
  el.classList.add('is-open');
  el.setAttribute('aria-hidden', 'false');
  const focusTarget = el.querySelector('.info-close');
  if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 100);
}

function closeInfo() {
  if (!currentInfo) return;
  const el = document.getElementById(currentInfo);
  if (el) {
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
  }
  currentInfo = null;
  if (mode === 'info') {
    mode = 'shelf';
    room?.setEnabled(true);
  }
  if (lastFocus && typeof lastFocus.focus === 'function') {
    try {
      lastFocus.focus({ preventScroll: true });
    } catch (_) {
      /* noop */
    }
  }
}

/* ------------------------------------------------------------------ */
/* About: the camera goes down to the note on the desk                 */
/* ------------------------------------------------------------------ */

function openAbout() {
  if (!room) {
    // No 3D room to show: keep the readable card as a fallback.
    openInfo('about');
    return;
  }
  if (mode === 'desk') {
    if (deskView === 'about') {
      closeAbout();
    } else {
      deskView = 'about';
      document.body.classList.add('desk-open');
      document.body.classList.remove('contact-open');
      room.openAbout();
    }
    return;
  }
  if (mode === 'desk-closing' || mode === 'detail' || mode === 'opening' || mode === 'closing' || mode === 'loading') return;
  closeMenu();
  if (mode === 'covers') hideCovers();
  if (currentInfo) closeInfo();
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  currentInfo = null;
  deskView = 'about';
  mode = 'desk';
  document.body.classList.add('desk-open');
  document.body.classList.remove('contact-open');
  room.setEnabled(false);
  if (hoverLabel) hoverLabel.classList.remove('is-visible');
  room.openAbout();
}

function openContact() {
  if (!room) {
    openInfo('contact');
    return;
  }
  if (mode === 'desk') {
    if (deskView === 'contact') {
      closeAbout();
    } else {
      deskView = 'contact';
      document.body.classList.add('contact-open');
      document.body.classList.remove('desk-open');
      room.openContact();
    }
    return;
  }
  if (mode === 'desk-closing' || mode === 'detail' || mode === 'opening' || mode === 'closing' || mode === 'loading') return;
  closeMenu();
  if (mode === 'covers') hideCovers();
  if (currentInfo) closeInfo();
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  currentInfo = null;
  deskView = 'contact';
  mode = 'desk';
  document.body.classList.add('contact-open');
  document.body.classList.remove('desk-open');
  room.setEnabled(false);
  if (hoverLabel) hoverLabel.classList.remove('is-visible');
  room.openContact();
}

function closeAbout(after) {
  if (mode !== 'desk') return;
  mode = 'desk-closing';
  room.closeAbout(() => {
    mode = 'shelf';
    deskView = null;
    document.body.classList.remove('desk-open');
    document.body.classList.remove('contact-open');
    room?.setEnabled(true);
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try {
        lastFocus.focus({ preventScroll: true });
      } catch (_) {
        /* noop */
      }
    }
    lastFocus = null;
    if (after) after();
  });
}

/* ------------------------------------------------------------------ */
/* Open book                                                           */
/* ------------------------------------------------------------------ */

function mountExtraDemo(root, exp) {
  root.style.position = 'relative';
  root.style.width = '100%';
  root.style.height = '100%';
  root.style.overflow = 'hidden';
  root.style.display = 'grid';
  root.style.placeItems = 'center';
  root.style.userSelect = 'none';

  if (exp.id === 'overhear') {
    root.style.cursor = 'pointer';
    root.innerHTML = `<div style="text-align:center;color:rgba(243,233,216,0.5);font-size:12px;letter-spacing:0.16em;text-transform:uppercase;pointer-events:none">Tap to send a ripple</div>`;
    const onDown = (e) => {
      const rect = root.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const ring = document.createElement('span');
      Object.assign(ring.style, {
        position: 'absolute',
        left: `${x}px`,
        top: `${y}px`,
        width: '16px',
        height: '16px',
        borderRadius: '50%',
        border: '1.5px solid rgba(224,178,119,0.75)',
        transform: 'translate(-50%,-50%) scale(1)',
        pointerEvents: 'none',
      });
      root.appendChild(ring);
      gsap.to(ring, { scale: 16, opacity: 0, duration: 1.4, ease: 'power2.out', onComplete: () => ring.remove() });
    };
    root.addEventListener('pointerdown', onDown);
    return () => root.removeEventListener('pointerdown', onDown);
  }

  if (exp.id === 'friction') {
    root.innerHTML = `<div class="friction-block" style="width:128px;height:128px;border-radius:16px;background:linear-gradient(145deg,#c9a278,#8e643f);box-shadow:0 22px 44px rgba(0,0,0,0.45);display:grid;place-items:center;color:#211912;font-weight:700;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;cursor:grab;touch-action:none">Drag</div>`;
    const block = root.querySelector('.friction-block');
    let dragging = false;
    let bx = 0;
    let by = 0;
    let vx = 0;
    let vy = 0;
    let lx = 0;
    let ly = 0;
    let raf = 0;
    const step = () => {
      if (!dragging) {
        bx += vx;
        by += vy;
        vx *= 0.88;
        vy *= 0.88;
        const maxX = Math.max(40, root.clientWidth / 2 - 76);
        const maxY = Math.max(40, root.clientHeight / 2 - 76);
        if (Math.abs(bx) > maxX) { bx = Math.sign(bx) * maxX; vx *= -0.35; }
        if (Math.abs(by) > maxY) { by = Math.sign(by) * maxY; vy *= -0.35; }
        block.style.transform = `translate3d(${bx}px,${by}px,0)`;
      }
      if (Math.abs(vx) > 0.08 || Math.abs(vy) > 0.08 || dragging) raf = requestAnimationFrame(step);
      else raf = 0;
    };
    const onDown = (e) => {
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
      vx = 0;
      vy = 0;
      block.style.cursor = 'grabbing';
      block.setPointerCapture(e.pointerId);
      if (!raf) raf = requestAnimationFrame(step);
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      vx = dx * 0.7;
      vy = dy * 0.7;
      bx += dx;
      by += dy;
      block.style.transform = `translate3d(${bx}px,${by}px,0)`;
    };
    const onUp = () => {
      dragging = false;
      block.style.cursor = 'grab';
    };
    block.addEventListener('pointerdown', onDown);
    block.addEventListener('pointermove', onMove);
    block.addEventListener('pointerup', onUp);
    block.addEventListener('pointercancel', onUp);
    return () => cancelAnimationFrame(raf);
  }

  // Light
  root.innerHTML = `<div style="position:relative;width:100%;height:100%;display:grid;place-items:center;padding:36px;text-align:center">
    <p style="margin:0;max-width:280px;font-size:20px;line-height:1.45;font-weight:500;color:rgba(246,232,208,0.92)">“A single warm lamp turns an ordinary shelf into a quiet room.”</p>
    <div class="light-mask" style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle 130px at 50% 50%, rgba(255,212,150,0.06) 0%, rgba(12,13,20,0.92) 72%)"></div>
  </div>`;
  const mask = root.querySelector('.light-mask');
  const onMove = (e) => {
    const rect = root.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    mask.style.background = `radial-gradient(circle 135px at ${x}% ${y}%, rgba(255,212,150,0.08) 0%, rgba(12,13,20,0.92) 72%)`;
  };
  root.addEventListener('pointermove', onMove);
  return () => root.removeEventListener('pointermove', onMove);
}

function buildBookSpreads(exp) {
  const num = exp.num || '—';
  const accent = exp.color === '#3b342d' || exp.color === '#292623' || exp.color === '#2f3149' ? '#8d6f4e' : exp.color;
  const howItems = (exp.how || []).map((line, i) => `<li><span>0${i + 1}</span>${line}</li>`).join('');
  const chapters = [
    ['Chapter I · The Idea', exp.subtitle, exp.body, exp.made, 'How It Responds', howItems],
    ['Chapter II · Feel & Rhythm', 'Weight, timing, and pause.', 'Good interactions rarely shout. They answer just quickly enough to feel alive, then settle back without lingering in your way.', 'Alternate slow gestures with quick flicks on pages 01–02.', 'Field Study', null],
    ['Chapter III · Build Notes', exp.built, 'Kept self-contained so it can live on a single shelf without external dependencies or state leaking between books.', 'Every study can be reopened, reset, and explored freely.', 'Where It Fits', `<li><span>01</span>Small editorial moments where curiosity is rewarded.</li><li><span>02</span>Quiet transitions that preserve spatial continuity.</li><li><span>03</span>Tactile controls that invite a second look.</li>`],
    ['Chapter IV · Gestures', 'Input as conversation.', 'A pointer moving across glass is a blunt tool. Careful velocity sampling and damping turn raw coordinates into something closer to touch.', 'Observe how direction and speed shape the response.', 'Input Notes', `<li><span>01</span>Pointer down captures intent without lag.</li><li><span>02</span>Move samples velocity continuously.</li><li><span>03</span>Release hands control back to inertia.</li>`],
    ['Chapter V · Boundaries', 'Edges that feel soft.', 'Hard stops break illusion. Letting objects slow as they approach a boundary keeps motion grounded inside the frame.', 'Nothing snaps rigidly when it can settle gently.', 'Edge Study', `<li><span>01</span>Measure distance from the visible margin.</li><li><span>02</span>Attenuate energy before contact.</li><li><span>03</span>Return cleanly without nervous jitter.</li>`],
    ['Chapter VI · Silence', 'What happens at rest.', 'Between interactions, the page should breathe. A good sketch knows how to become still again and yield attention to the reader.', 'Stillness makes the next movement feel intentional.', 'Rest State', null],
    ['Chapter VII · Craft', 'Tuning by hand.', 'No single easing curve works for everything. Curves are adjusted frame by frame until the start, middle, and settle all agree.', exp.built, 'Tuning Notes', `<li><span>01</span>Trim durations that feel sluggish.</li><li><span>02</span>Avoid overshoots that distract from the content.</li><li><span>03</span>Test both mouse and touch rhythm.</li>`],
    ['Chapter VIII · Contrast', 'Clarity in low light.', 'Warm paper on a dark room creates natural hierarchy. Only the focal element asks for your eye; the rest stays calm.', 'Soft shadows anchor floating elements in space.', 'Light & Tone', `<li><span>01</span>Keep primary copy high contrast and unhurried.</li><li><span>02</span>Let supporting metadata step back quietly.</li><li><span>03</span>Use a single accent sparingly.</li>`],
    ['Chapter IX · Scale', 'Small screens, large screens.', 'Proportional spacing ensures the study feels balanced on a wide desktop monitor and a handheld phone alike.', 'Margins scale fluidly with the spread width.', 'Layout Notes', `<li><span>01</span>Maintain comfortable reading line lengths.</li><li><span>02</span>Preserve generous vertical breathing room.</li><li><span>03</span>Keep interactive targets easy to reach.</li>`],
    ['Chapter X · Variations', 'Things to try next.', 'Small changes in mass, friction, or timing can turn one study into a family of related moods.', 'Fork the sketch in your mind before writing a line.', 'Experiments', `<li><span>01</span>Pair it with softer damping for a calmer tempo.</li><li><span>02</span>Reduce travel distance on smaller touch screens.</li><li><span>03</span>Combine with subtle light cues for feedback.</li>`],
  ];

  const spreads = [null]; // Spread 0 (pages 01–02): original notes + live demo
  chapters.forEach(([kicker, heading, p1, p2, rightLabel, listHtml], idx) => {
    const lp = pad2(idx * 2 + 3);
    const rp = pad2(idx * 2 + 4);
    const rightBody = listHtml
      ? `<div class="extra-body"><p class="extra-kicker">${rightLabel}</p><ul class="extra-list">${listHtml}</ul></div>`
      : `<div class="extra-body extra-center"><span class="extra-monogram" style="color:${accent}">${num}</span><p class="extra-quote">“${exp.title} is most noticeable the moment it stops.”</p></div>`;
    spreads.push({
      left: `<header class="page-head"><span class="page-brand">${exp.title}</span><span class="page-num">${lp}</span></header>
        <div class="extra-body">
          <p class="extra-kicker">${kicker}</p>
          <h3>${heading}</h3>
          <p>${p1}</p>
          <p class="extra-note">${p2}</p>
        </div>
        <footer class="page-foot"><span>Interaction Library</span><span>Page ${lp}</span></footer>`,
      right: `<header class="page-head"><span class="page-brand">${rightLabel}</span><span class="page-num">${rp}</span></header>
        ${rightBody}
        <footer class="page-foot"><span>Book ${num}</span><span>Page ${rp}</span></footer>`,
    });
  });

  // Spread 11 (pages 23–24): Closing Notes & Colophon
  spreads.push({
    left: `<header class="page-head"><span class="page-brand">${exp.title}</span><span class="page-num">23</span></header>
      <div class="extra-body">
        <p class="extra-kicker">Chapter XI · Closing</p>
        <h3>Return to the shelf.</h3>
        <p>Flip back to pages 01–02 anytime to try the live sample again, or press Esc to return this volume to its place under the lamp.</p>
      </div>
      <footer class="page-foot"><span>Interaction Library</span><span>Page 23</span></footer>`,
    right: `<header class="page-head"><span class="page-brand">Colophon</span><span class="page-num">24</span></header>
      <div class="extra-body extra-center">
        <p class="extra-kicker">End of Book ${num}</p>
        <h3 style="margin-top:8px">${exp.title}</h3>
        <p style="max-width:240px;margin-top:10px">${exp.made}</p>
        <p class="extra-note" style="margin-top:22px">${exp.built}</p>
      </div>
      <footer class="page-foot"><span>Interaction Library</span><span>Page 24</span></footer>`,
  });

  return spreads;
}

function updateSpreadNav() {
  const p1 = pad2(spreadIndex * 2 + 1);
  const p2 = pad2(spreadIndex * 2 + 2);
  const total = pad2(currentSpreads.length * 2);
  spreadIndicator.textContent = `${p1}–${p2} / ${total}`;
  spreadPrev.disabled = spreadIndex <= 0;
  spreadNext.disabled = spreadIndex >= currentSpreads.length - 1;
}

function setSpreadPage(nextIndex, animate = true) {
  const clamped = clamp(nextIndex, 0, Math.max(0, currentSpreads.length - 1));
  spreadIndex = clamped;
  const data = currentSpreads[clamped];
  const apply = () => {
    if (!data) {
      extraSpread.hidden = true;
      extraLeft.innerHTML = '';
      extraRight.innerHTML = '';
    } else {
      extraLeft.innerHTML = data.left;
      extraRight.innerHTML = data.right;
      extraSpread.hidden = false;
    }
    updateSpreadNav();
  };
  if (!animate) {
    apply();
    return;
  }
  gsap.killTweensOf(extraSpread);
  apply();
  if (data) {
    gsap.fromTo(extraSpread, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' });
  }
}

function fillDetail(index) {
  const exp = getBook(index);
  currentSpreads = buildBookSpreads(exp);
  setSpreadPage(0, false);
  pageNum.textContent = exp.num;
  detailTitle.textContent = exp.title;
  detailSub.textContent = exp.subtitle;
  detailBody.textContent = exp.body;
  detailMade.textContent = exp.made;
  detailBuilt.textContent = exp.built;
  pageHow.innerHTML = exp.how.map((line) => `<p>${line}</p>`).join('');
  pageThumb.className = `page-thumb page-thumb--${exp.id}`;
  pageThumb.innerHTML = thumbHTML(exp);

  if (destroyDemo) {
    const old = destroyDemo;
    destroyDemo = null;
    try {
      old();
    } catch (err) {
      console.warn('Could not clean up previous demo', err);
    }
  }
  demoFallback.hidden = true;
  demoFallback.innerHTML = '';
  demoPanel.classList.remove('demo-failed');
  demoPanel.dataset.demo = exp.id;
  demoPanel.style.backgroundColor = exp.demoBg;
  demoPanel.innerHTML = '<div class="demo-root" id="demo-root"></div>';
  const demoRoot = demoPanel.querySelector('#demo-root');
  try {
    if (index >= EXPERIMENTS.length) {
      destroyDemo = mountExtraDemo(demoRoot, exp);
    } else {
      const mount = DEMO_MOUNTS[exp.id];
      if (!mount) throw new Error(`No demo for ${exp.id}`);
      const cleanup = mount(demoRoot, exp, { images: imageCache, imageUrls: IMAGES, gsap });
      destroyDemo = typeof cleanup === 'function' ? cleanup : () => {};
    }
  } catch (err) {
    console.error(`Demo "${exp.id}" failed to start:`, err);
    demoRoot.innerHTML = '';
    demoFallback.hidden = false;
    demoFallback.innerHTML = `<strong>${exp.title}</strong><span>This sample could not start in this browser.</span>`;
    demoPanel.classList.add('demo-failed');
  }
}

function revealDetail(index) {
  fillDetail(index);
  mode = 'detail';
  detailEl.classList.add('is-open');
  detailEl.setAttribute('aria-hidden', 'false');
  document.body.classList.add('detail-open');
  gsap.killTweensOf(spread);
  gsap.fromTo(
    spread,
    { opacity: 0, scale: 0.84, rotateY: -22, y: 28 },
    { opacity: 1, scale: 1, rotateY: 0, y: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform' },
  );
  detailClose.focus({ preventScroll: true });
}

function openDetail(index) {
  if (index < 0 || index >= TOTAL_BOOKS) return;
  if (mode !== 'shelf' && mode !== 'covers') return;
  if (menuOpen) closeMenu();
  if (mode === 'detail') {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (spreadIndex < currentSpreads.length - 1) setSpreadPage(spreadIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (spreadIndex > 0) setSpreadPage(spreadIndex - 1);
    }
    return;
  }
  if (mode === 'covers') {
    // lift the covers away and let the book come out of the case
    coversEl.classList.remove('is-open');
    coversEl.setAttribute('aria-hidden', 'true');
    coversToggle.setAttribute('aria-pressed', 'false');
    coversToggle.setAttribute('aria-label', 'Show the book covers');
    room?.setEnabled(false);
  }
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  mode = 'opening';
  detailIndex = index;
  document.body.classList.add('has-opened');
  room?.setEnabled(false);
  if (hoverLabel) hoverLabel.classList.remove('is-visible');
  if (!room) {
    revealDetail(index);
    return;
  }
  room.openBook(index, () => revealDetail(index));
}

function closeDetail() {
  if (mode !== 'detail' && mode !== 'opening') return;
  if (!detailEl.classList.contains('is-open')) {
    // closed before the spread was revealed
    mode = 'closing';
    room?.closeBook(() => {
      mode = 'shelf';
      room?.setEnabled(true);
    });
    return;
  }
  mode = 'closing';
  gsap.killTweensOf(spread);
  gsap.to(spread, {
    opacity: 0,
    scale: 0.92,
    rotateY: 10,
    y: 16,
    duration: 0.3,
    ease: 'power2.in',
    onComplete: () => {
      detailEl.classList.remove('is-open');
      detailEl.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('detail-open');
      if (destroyDemo) {
        const old = destroyDemo;
        destroyDemo = null;
        try {
          old();
        } catch (err) {
          console.warn('Could not clean up demo', err);
        }
      }
      gsap.set(spread, { clearProps: 'opacity,transform' });
      detailIndex = -1;
      room?.closeBook(() => {
        mode = 'shelf';
        room?.setEnabled(true);
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Hover label on the shelf                                            */
/* ------------------------------------------------------------------ */

function placeHoverLabel(x, y) {
  const rect = hoverLabel.getBoundingClientRect();
  let left = x + 20;
  let top = y + 20;
  if (left + rect.width > window.innerWidth - 12) left = x - rect.width - 16;
  if (top + rect.height > window.innerHeight - 12) top = y - rect.height - 16;
  hoverLabel.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
}

function onHover(index, x, y) {
  if (index < 0 || mode !== 'shelf') {
    hoverLabel.classList.remove('is-visible');
    return;
  }
  if (index !== hoverShownIndex) {
    hoverShownIndex = index;
    const exp = getBook(index);
    hoverLabel.innerHTML = `<b>${exp.num}</b><span>${exp.title}</span><em>${exp.subtitle}</em>`;
  }
  lastHoverPoint = { x, y };
  placeHoverLabel(x, y);
  hoverLabel.classList.add('is-visible');
}

function onPointerMove(e) {
  if (hoverLabel.classList.contains('is-visible')) {
    lastHoverPoint = { x: e.clientX, y: e.clientY };
    placeHoverLabel(e.clientX, e.clientY);
  }
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

$$('.top-link').forEach((btn) => {
  btn.addEventListener('click', () => openInfo(btn.dataset.open));
});

coversToggle.addEventListener('click', () => {
  if (mode === 'covers') closeCovers();
  else if (mode === 'shelf') openCovers();
  else if (mode === 'desk') closeAbout(() => openCovers());
  else if (menuOpen) closeMenu();
});

menuToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  if (menuOpen) closeMenu();
  else openMenu();
});

$$('#menu-panel [data-open]').forEach((btn) => {
  btn.addEventListener('click', () => openInfo(btn.dataset.open));
});

$$('#menu-panel [data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    closeMenu();
    if (view === 'covers') {
      if (mode === 'covers') return;
      if (mode === 'desk') closeAbout(() => openCovers());
      else openCovers();
    } else if (view === 'shelf') {
      if (mode === 'covers') closeCovers();
      else if (mode === 'info') closeInfo();
      else if (mode === 'desk') closeAbout();
    }
  });
});

document.addEventListener(
  'pointerdown',
  (e) => {
    if (!menuOpen) return;
    if (menuPanel.contains(e.target) || menuToggle.contains(e.target)) return;
    closeMenu();
  },
  true,
);

$$('[data-close-info]').forEach((btn) => btn.addEventListener('click', closeInfo));
$$('.info-overlay').forEach((overlay) => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeInfo();
  });
});

detailClose.addEventListener('click', closeDetail);
spreadPrev.addEventListener('click', () => {
  if (mode === 'detail' && spreadIndex > 0) setSpreadPage(spreadIndex - 1);
});
spreadNext.addEventListener('click', () => {
  if (mode === 'detail' && spreadIndex < currentSpreads.length - 1) setSpreadPage(spreadIndex + 1);
});
detailScroll.addEventListener('click', (e) => {
  if (e.target === detailScroll || e.target === detailEl) closeDetail();
});

// With the About note on the desk, a click on the room puts it back.
canvas.addEventListener('click', () => {
  if (mode === 'desk') closeAbout();
});

coversPrev.addEventListener('click', () => scrollCoversBy(-1));
coversNext.addEventListener('click', () => scrollCoversBy(1));
let coverScrollRaf = 0;
coversViewport.addEventListener('scroll', () => {
  if (coverScrollRaf) return;
  coverScrollRaf = requestAnimationFrame(() => {
    coverScrollRaf = 0;
    updateCoversHud();
  });
});
window.addEventListener('resize', () => {
  if (mode === 'covers') updateCoversHud();
});

coversViewport.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  coversViewport.scrollLeft += e.deltaY;
}, { passive: false });

coversViewport.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || e.button !== 0) return;
  if (e.target.closest('.rail-btn')) return;
  coverDrag = { id: e.pointerId, x: e.clientX, left: coversViewport.scrollLeft };
  coverDragMoved = false;
  coversViewport.classList.add('is-dragging');
});
window.addEventListener('pointermove', (e) => {
  if (!coverDrag || e.pointerId !== coverDrag.id) return;
  const dx = e.clientX - coverDrag.x;
  if (Math.abs(dx) > 5) coverDragMoved = true;
  coversViewport.scrollLeft = coverDrag.left - dx;
});
window.addEventListener('pointerup', (e) => {
  if (!coverDrag || (e.pointerId !== undefined && e.pointerId !== coverDrag.id)) return;
  coverDrag = null;
  coversViewport.classList.remove('is-dragging');
  if (coverDragMoved) coverDragEndedAt = performance.now();
});
window.addEventListener('pointercancel', () => {
  coverDrag = null;
  coversViewport.classList.remove('is-dragging');
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (mode === 'detail' || mode === 'opening') {
      e.preventDefault();
      closeDetail();
    } else if (mode === 'desk') {
      e.preventDefault();
      closeAbout();
    } else if (currentInfo) {
      e.preventDefault();
      closeInfo();
    } else if (mode === 'covers') {
      e.preventDefault();
      closeCovers();
    } else if (menuOpen) {
      closeMenu();
    }
    return;
  }
  if (mode === 'detail') {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (spreadIndex < currentSpreads.length - 1) setSpreadPage(spreadIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (spreadIndex > 0) setSpreadPage(spreadIndex - 1);
    }
    return;
  }
  if (mode === 'covers') {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollCoversBy(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollCoversBy(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      coversViewport.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (e.key === 'End') {
      e.preventDefault();
      coversViewport.scrollTo({ left: coversViewport.scrollWidth, behavior: 'smooth' });
    }
  }
});

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

async function boot() {
  buildCovers();

  // wait for photographs + the variable font so canvas text and spines are sharp
  try {
    const [, imgs] = await Promise.all([
      Promise.all([
        document.fonts.load('800 64px "Manrope Variable"'),
        document.fonts.load('700 40px "Manrope Variable"'),
        document.fonts.load('600 16px "Manrope Variable"'),
        document.fonts.load('500 16px "Manrope Variable"'),
      ]),
      preloadImages(),
    ]);
    imageCache = imgs;
  } catch (err) {
    console.warn('Asset preload issue', err);
    imageCache = Object.fromEntries(
      Object.entries(IMAGES).map(([k, src]) => {
        const img = new Image();
        img.src = src;
        return [k, img];
      }),
    );
  }

  try {
    room = createRoom(canvas, { onSelect: openDetail, onHover, onPointerMove });
  } catch (err) {
    console.error('The 3D room could not start:', err);
    canvas.style.display = 'none';
    room = null;
  }

  // let the first frame paint, then sweep the curtain away
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  mode = 'shelf';
  document.body.classList.add('is-ready');
  room?.enter();
  room?.setEnabled(true);
  loader.classList.add('is-done');
  window.setTimeout(() => {
    loader.remove();
  }, 900);
}

boot();
