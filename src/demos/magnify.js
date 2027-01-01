import gsap from 'gsap';
import { clamp } from './util.js';

export function mountMagnify(root, exp, ctx) {
  const { images, imageUrls } = ctx;
  const list = [
    ['p5', 'Sunday table'],
    ['p8', 'Oranges and blue'],
    ['p9', 'Palm shadow'],
    ['p3', 'Mint, noon'],
    ['p4', 'Salt air'],
    ['p1', 'Pink linen'],
    ['p2', 'Slow morning'],
    ['p6', 'Six o’clock'],
    ['p7', 'Garden path'],
    ['p9', 'Curve of noon'],
    ['p8', 'Dried flowers'],
    ['p4', 'Two boats'],
  ];
  const zooms = [2.25, 3.2, 1.65];

  root.innerHTML = `
    <div class="mag-stage" aria-label="An index of twelve prints with a magnifying lens">
      <div class="mag-grid">
        ${list
          .map(
            ([key, title], i) =>
              `<figure class="mag-cell" data-i="${i}" style="--d:${(i % 6) * 0.04}s"><img src="${imageUrls[key]}" alt="${title}" draggable="false" /></figure>`,
          )
          .join('')}
      </div>
      <div class="mag-lens" aria-hidden="true">
        <img class="mag-lens-img" alt="" draggable="false" />
        <span class="mag-glass"></span>
      </div>
      <span class="mag-power" aria-hidden="true">×2.25</span>
    </div>
    <div class="demo-hint">Move the lens across the index · Click to change power</div>
  `;

  const stage = root.querySelector('.mag-stage');
  const lens = root.querySelector('.mag-lens');
  const lensImg = root.querySelector('.mag-lens-img');
  const powerBadge = root.querySelector('.mag-power');
  const cells = [...root.querySelectorAll('.mag-cell')];

  let zoomIndex = 0;
  let lensD = 160;
  let innerD = 148;
  let parked = true;
  let activeCell = 5;
  let pointer = { x: 0, y: 0 };
  const moveX = gsap.quickTo(lens, 'x', { duration: 0.32, ease: 'power3.out' });
  const moveY = gsap.quickTo(lens, 'y', { duration: 0.32, ease: 'power3.out' });

  // Layout offsets stay true while the book spread is still tilting or scaling in.
  // getBoundingClientRect() would include that ancestor transform and leave the
  // parked lens (and its power badge) off the grid.
  function offsetIn(el, ancestor) {
    let x = 0;
    let y = 0;
    let node = el;
    while (node && node !== ancestor) {
      x += node.offsetLeft;
      y += node.offsetTop;
      node = node.offsetParent;
    }
    return { x, y };
  }

  function sizeLens() {
    lensD = clamp(stage.clientWidth * 0.37, 96, 196);
    const border = 3;
    innerD = lensD - border * 2;
    lens.style.width = `${lensD}px`;
    lens.style.height = `${lensD}px`;
  }

  function showZoomed(cell, localX, localY) {
    const img = cell.querySelector('img');
    const zoom = zooms[zoomIndex];
    const cw = cell.clientWidth;
    const ch = cell.clientHeight;
    const src = img.currentSrc || img.src;
    if (lensImg.dataset.src !== src) {
      lensImg.dataset.src = src;
      lensImg.src = src;
    }
    lensImg.style.width = `${cw * zoom}px`;
    lensImg.style.height = `${ch * zoom}px`;
    lensImg.style.left = `${innerD / 2 - localX * zoom}px`;
    lensImg.style.top = `${innerD / 2 - localY * zoom}px`;
  }

  function parkLens(animate = true) {
    parked = true;
    activeCell = 5;
    const cell = cells[activeCell];
    const localX = cell.offsetWidth / 2;
    const localY = cell.offsetHeight / 2;
    showZoomed(cell, localX, localY);
    const off = offsetIn(cell, stage);
    const tx = off.x + localX;
    const ty = off.y + localY;
    if (animate) {
      moveX(tx - lensD / 2);
      moveY(ty - lensD / 2);
    } else {
      gsap.set(lens, { x: tx - lensD / 2, y: ty - lensD / 2 });
    }
    // position the power badge near the lens, bottom centre
    gsap.to(powerBadge, { x: tx - lensD / 2, y: ty + lensD / 2 - 24, duration: animate ? 0.32 : 0, ease: 'power3.out' });
    cells.forEach((c, i) => c.classList.toggle('is-focused', i === activeCell));
  }

  function handleMove(e) {
    if (e.pointerType === 'touch' && e.buttons === 0) {
      // touch: tap/drag still works because pointermove fires while touching
    }
    const r = stage.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    pointer = { x, y };
    // find the cell under the pointer, or the nearest cell when in the gaps
    let cell = e.target && e.target.closest ? e.target.closest('.mag-cell') : null;
    if (!cell) {
      let best = Infinity;
      cells.forEach((c) => {
        const cr = c.getBoundingClientRect();
        const dx = e.clientX - (cr.left + cr.width / 2);
        const dy = e.clientY - (cr.top + cr.height / 2);
        const d = dx * dx + dy * dy;
        if (d < best) {
          best = d;
          cell = c;
        }
      });
    }
    if (!cell) return;
    const idx = Number(cell.dataset.i);
    cell = cells[idx];
    const cr = cell.getBoundingClientRect();
    const localX = clamp(e.clientX - cr.left, 0, cr.width);
    const localY = clamp(e.clientY - cr.top, 0, cr.height);
    if (parked) {
      parked = false;
      gsap.killTweensOf(lens, 'x,y');
    }
    activeCell = idx;
    cells.forEach((c, i) => c.classList.toggle('is-focused', i === idx));
    showZoomed(cell, localX, localY);
    const cx = x;
    const cy = y;
    gsap.to(lens, { x: cx - lensD / 2, y: cy - lensD / 2, duration: 0.28, ease: 'power3.out', overwrite: 'auto' });
    gsap.to(powerBadge, { x: cx - lensD / 2, y: cy + lensD / 2 - 24, duration: 0.28, ease: 'power3.out', overwrite: 'auto' });
  }

  function handleLeave() {
    parkLens(true);
  }

  function handleClick() {
    zoomIndex = (zoomIndex + 1) % zooms.length;
    powerBadge.textContent = `×${zooms[zoomIndex]}`;
    const cell = cells[activeCell] || cells[5];
    if (parked) {
      parkLens(false);
    } else {
      const off = offsetIn(cell, stage);
      const localX = clamp(pointer.x - off.x, 0, cell.offsetWidth);
      const localY = clamp(pointer.y - off.y, 0, cell.offsetHeight);
      showZoomed(cell, localX, localY);
    }
    gsap.fromTo(lens, { scale: 0.94 }, { scale: 1, duration: 0.45, ease: 'back.out(2.2)' });
  }

  // layout + initial parked state
  function layout() {
    sizeLens();
    parkLens(false);
  }

  const ro = new ResizeObserver(() => {
    layout();
  });
  ro.observe(stage);
  layout();

  stage.addEventListener('pointermove', handleMove);
  stage.addEventListener('pointerdown', handleMove);
  stage.addEventListener('pointerleave', handleLeave);
  stage.addEventListener('click', handleClick);

  // gentle entry
  gsap.from(cells, { opacity: 0, y: 10, duration: 0.55, stagger: 0.025, ease: 'power2.out' });
  gsap.fromTo(lens, { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, delay: 0.15, ease: 'back.out(1.6)' });
  gsap.fromTo(powerBadge, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.35 });

  return () => {
    ro.disconnect();
    stage.removeEventListener('pointermove', handleMove);
    stage.removeEventListener('pointerdown', handleMove);
    stage.removeEventListener('pointerleave', handleLeave);
    stage.removeEventListener('click', handleClick);
    gsap.killTweensOf([lens, powerBadge, cells]);
  };
}
