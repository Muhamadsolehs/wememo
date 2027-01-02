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
import {
  isFirebaseReady,
  fetchAllPageOverrides,
  uploadPagePhoto,
  savePageOverrideToCloud,
} from './firebase.js';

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
const themeToggle = $('#theme-toggle');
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
const flipSheet = $('#flip-sheet');
const spreadPrev = $('#spread-prev');
const spreadNext = $('#spread-next');
const spreadIndicator = $('#spread-indicator');
const spreadEditBtn = $('#spread-edit');
const inlinePhotoInput = $('#inline-photo-input');
const hoverLabel = $('#hover-label');

const STORAGE_KEY = 'interaction-library:page-overrides:v1';
function loadPageOverrides() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}
function savePageOverrides(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('Could not save page overrides', err);
  }
}
let pageOverrides = loadPageOverrides();
let editMode = false;
let uploadTarget = null; // { type: 'left' } | { type: 'tile', tileIdx: string }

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
  const num = exp.num || '01';
  const baseHow = exp.how || [];
  const chapters = [
    [num, exp.title, exp.subtitle, exp.body, baseHow, exp.made, exp.built],
    ['03', exp.title, 'Chapter I · The Idea', exp.body, baseHow, exp.made, exp.built],
    ['05', exp.title, 'Chapter II · Feel & Rhythm', 'Good interactions rarely shout. They answer just quickly enough to feel alive, then settle back without lingering in your way.', ['Alternate slow gestures with quick flicks.', 'Notice how the motion settles at rest.', 'Compare the rhythm across different speeds.'], exp.made, exp.built],
    ['07', exp.title, 'Chapter III · Build Notes', 'Kept self-contained so it can live on a single shelf without external dependencies or state leaking between books.', ['Every study can be reopened and reset.', 'Nothing saves or leaves this room.', 'Play with the sample beside these notes.'], exp.made, exp.built],
    ['09', exp.title, 'Chapter IV · Gestures', 'A pointer moving across glass is a blunt tool. Careful velocity sampling and damping turn raw coordinates into something closer to touch.', ['Pointer down captures intent without lag.', 'Move samples velocity continuously.', 'Release hands control back to inertia.'], exp.made, exp.built],
    ['11', exp.title, 'Chapter V · Boundaries', 'Hard stops break illusion. Letting objects slow as they approach a boundary keeps motion grounded inside the frame.', ['Measure distance from the visible margin.', 'Attenuate energy before contact.', 'Return cleanly without nervous jitter.'], exp.made, exp.built],
    ['13', exp.title, 'Chapter VI · Silence', 'Between interactions, the page should breathe. A good sketch knows how to become still again and yield attention to the reader.', ['Stop moving and watch the calm state.', 'Stillness makes the next gesture intentional.', 'Take your time with the demo on the right.'], exp.made, exp.built],
    ['15', exp.title, 'Chapter VII · Craft', 'No single easing curve works for everything. Curves are adjusted frame by frame until the start, middle, and settle all agree.', ['Trim durations that feel sluggish.', 'Avoid overshoots that distract.', 'Test both mouse and touch rhythm.'], exp.made, exp.built],
    ['17', exp.title, 'Chapter VIII · Contrast', 'Warm paper on a dark room creates natural hierarchy. Only the focal element asks for your eye; the rest stays calm.', ['Keep primary copy high contrast.', 'Let supporting notes step back quietly.', 'Use a single accent sparingly.'], exp.made, exp.built],
    ['19', exp.title, 'Chapter IX · Scale', 'Proportional spacing ensures the study feels balanced on a wide desktop monitor and a handheld phone alike.', ['Maintain comfortable reading line lengths.', 'Preserve generous vertical breathing room.', 'Keep interactive targets easy to reach.'], exp.made, exp.built],
    ['21', exp.title, 'Chapter X · Variations', 'Small changes in mass, friction, or timing can turn one study into a family of related moods.', ['Pair it with softer damping for a calmer tempo.', 'Reduce travel distance on smaller screens.', 'Combine with subtle light cues for feedback.'], exp.made, exp.built],
    ['23', exp.title, 'Chapter XI · Colophon', 'Return to the shelf anytime, or flip back through these notes while playing with the live sample beside them.', ['Use the arrows below or Left/Right keys.', 'Press Esc to put the book back.', 'Thanks for reading this volume.'], exp.made, exp.built],
  ];
  const maxChapters = exp.id === 'overhear' ? 6 : chapters.length;
  const spreads = chapters.slice(0, maxChapters + 1).map(([page, title, subtitle, body, how, made, built]) => ({
    page,
    title,
    subtitle,
    body,
    how,
    made,
    built,
  }));
  if (exp.id === 'overhear') {
    const last = chapters[chapters.length - 1];
    spreads.push({
      page: '15',
      title: last[1],
      subtitle: last[2],
      body: last[3],
      how: last[4],
      made: last[5],
      built: last[6],
    });
  }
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

function mountRightDrag(exp, customTiles = {}) {
  if (destroyDemo) {
    const old = destroyDemo;
    destroyDemo = null;
    try {
      old();
    } catch (err) {
      console.warn('Could not clean up previous demo', err);
    }
  }
  demoPanel.innerHTML = '<div class="demo-root" id="demo-root"></div>';
  const demoRoot = demoPanel.querySelector('#demo-root');
  const mount = DEMO_MOUNTS.drag;
  if (!mount) throw new Error('No drag demo');
  const cleanup = mount(demoRoot, exp, { images: imageCache, imageUrls: IMAGES, gsap, customTiles });
  destroyDemo = typeof cleanup === 'function' ? cleanup : () => {};
}

function setSpreadPage(nextIndex, animate = true) {
  const prevIndex = spreadIndex;
  const clamped = clamp(nextIndex, 0, Math.max(0, currentSpreads.length - 1));
  spreadIndex = clamped;
  const data = currentSpreads[clamped];
  extraSpread.hidden = true;
  if (!data) return;

  const apply = () => {
    const exp = detailIndex >= 0 ? getBook(detailIndex) : null;
    const saved = exp ? pageOverrides[exp.id]?.[clamped] : null;
    pageNum.textContent = clamped === 0 ? data.page : pad2(clamped * 2 + 1);
    detailTitle.textContent = saved?.title ?? data.title;
    detailSub.textContent = saved?.subtitle ?? data.subtitle;
    detailBody.textContent = saved?.body ?? data.body;
    detailMade.textContent = data.made;
    detailBuilt.textContent = data.built;
    pageHow.innerHTML = data.how.map((line) => `<p>${line}</p>`).join('');
    const photoKey = `p${((detailIndex + clamped) % 9) + 1}`;
    const src = saved?.photo || IMAGES[photoKey];
    if (src) {
      pageThumb.innerHTML = `<img src="${src}" alt="${detailTitle.textContent} — ${detailSub.textContent}" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:2px" /><button type="button" class="inline-upload-btn" data-left-upload aria-label="Ganti foto halaman" title="Ganti foto"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></button>`;
    }
    if (exp && saved?.tiles) {
      try {
        mountRightDrag(exp, saved.tiles);
      } catch (err) {
        console.warn('Could not remount drag tiles', err);
      }
    }
    updateSpreadNav();
  };

  if (!animate) {
    apply();
    return;
  }

  const forward = clamped >= prevIndex;
  gsap.killTweensOf(flipSheet);
  gsap.killTweensOf(pageLeft);
  apply();

  // Real Flipbook sheet turning right -> left (forward) or left -> right (backward)
  const rightBg = demoPanel.style.backgroundColor || '#141210';
  flipSheet.style.background = forward
    ? `linear-gradient(90deg, ${rightBg} 0%, #1c1916 88%, #100e0c 100%)`
    : 'linear-gradient(270deg, #e8dfd0 0%, #f5f1e8 18%, #f4f0e7 88%, #e4dac9 100%)';

  gsap.set(flipSheet, {
    left: forward ? '50%' : '0%',
    transformOrigin: forward ? 'left center' : 'right center',
    transformPerspective: 1800,
    rotateY: 0,
    opacity: 0.96,
    force3D: true,
  });
  gsap.to(flipSheet, {
    rotateY: forward ? -180 : 180,
    opacity: 0,
    duration: 0.62,
    ease: 'power2.inOut',
    force3D: true,
  });
  gsap.fromTo(
    pageLeft,
    { opacity: 0.55 },
    { opacity: 1, duration: 0.45, delay: 0.14, ease: 'power2.out' },
  );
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
  demoPanel.dataset.demo = 'drag';
  demoPanel.style.backgroundColor = '#141210';
  demoPanel.innerHTML = '<div class="demo-root" id="demo-root"></div>';
  const demoRoot = demoPanel.querySelector('#demo-root');
  try {
    const savedTiles = pageOverrides[exp.id]?.[0]?.tiles || {};
    mountRightDrag(exp, savedTiles);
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

themeToggle?.addEventListener('click', () => {
  if (!room) return;
  const next = room.getTimeMode() === 'malam' ? 'siang' : 'malam';
  room.setTimeMode(next);
  themeToggle.setAttribute('aria-pressed', String(next === 'siang'));
  themeToggle.setAttribute('title', next === 'siang' ? 'Mode Siang (klik untuk Malam)' : 'Mode Malam (klik untuk Siang)');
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

function setEditMode(on) {
  editMode = on;
  document.body.classList.toggle('is-editing', on);
  spreadEditBtn.setAttribute('aria-pressed', String(on));
  spreadEditBtn.textContent = on ? 'Selesai' : 'Edit';
  [detailTitle, detailSub, detailBody].forEach((el) => {
    if (on) el.setAttribute('contenteditable', 'true');
    else el.removeAttribute('contenteditable');
  });
}

function saveInlineText() {
  if (detailIndex < 0) return;
  const exp = getBook(detailIndex);
  if (!pageOverrides[exp.id]) pageOverrides[exp.id] = {};
  const prev = pageOverrides[exp.id][spreadIndex] || {};
  const nextData = {
    ...prev,
    title: detailTitle.textContent.trim(),
    subtitle: detailSub.textContent.trim(),
    body: detailBody.textContent.trim(),
  };
  pageOverrides[exp.id][spreadIndex] = nextData;
  savePageOverrides(pageOverrides);
  savePageOverrideToCloud(exp.id, spreadIndex, nextData).catch((err) => console.warn('Cloud save failed', err));
}

[detailTitle, detailSub, detailBody].forEach((el) => {
  el.addEventListener('input', saveInlineText);
  el.addEventListener('blur', saveInlineText);
});

spreadEditBtn?.addEventListener('click', () => {
  if (mode !== 'detail') return;
  setEditMode(!editMode);
});

pageThumb?.addEventListener('click', (e) => {
  if (!editMode || mode !== 'detail') return;
  e.stopPropagation();
  uploadTarget = { type: 'left' };
  inlinePhotoInput.value = '';
  inlinePhotoInput.click();
});

demoPanel?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tile-upload]');
  if (!btn || !editMode || mode !== 'detail') return;
  e.stopPropagation();
  uploadTarget = { type: 'tile', tileIdx: btn.dataset.tileUpload };
  inlinePhotoInput.value = '';
  inlinePhotoInput.click();
});

function compressImageFile(file, maxDim = 720, quality = 0.8) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

inlinePhotoInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file || !uploadTarget || detailIndex < 0) return;
  const dataUrl = await compressImageFile(file);
  if (!dataUrl) return;
  const exp = getBook(detailIndex);
  if (!pageOverrides[exp.id]) pageOverrides[exp.id] = {};
  const prev = pageOverrides[exp.id][spreadIndex] || {};
  if (uploadTarget.type === 'left') {
    const photoUrl = await uploadPagePhoto(exp.id, spreadIndex, 'left', dataUrl).catch(() => dataUrl);
    pageOverrides[exp.id][spreadIndex] = { ...prev, photo: photoUrl };
  } else {
    const photoUrl = await uploadPagePhoto(exp.id, spreadIndex, `tile_${uploadTarget.tileIdx}`, dataUrl).catch(() => dataUrl);
    const tiles = { ...(prev.tiles || {}), [uploadTarget.tileIdx]: photoUrl };
    pageOverrides[exp.id][spreadIndex] = { ...prev, tiles };
  }
  savePageOverrides(pageOverrides);
  savePageOverrideToCloud(exp.id, spreadIndex, pageOverrides[exp.id][spreadIndex]).catch((err) =>
    console.warn('Cloud save failed', err),
  );
  setSpreadPage(spreadIndex, false);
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
  if (isFirebaseReady()) {
    fetchAllPageOverrides()
      .then((cloud) => {
        if (cloud) {
          pageOverrides = { ...pageOverrides, ...cloud };
          savePageOverrides(pageOverrides);
        }
      })
      .catch((err) => console.warn('Could not fetch cloud overrides', err));
  }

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
