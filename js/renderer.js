/* =========================================
   RENDERER: HALFTONE, HUD, COVER & 14 SPREADS
   ========================================= */
function renderHalftone(canvasEl) {
  if (!canvasEl) return;
  const ctx = canvasEl.getContext('2d');
  const w = canvasEl.width, h = canvasEl.height;
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const octx = off.getContext('2d');

  const applyDots = () => {
    const data = octx.getImageData(0, 0, w, h).data;
    ctx.fillStyle = '#f5f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2347d8';

    const step = Math.max(3, Number(state.profile.dotSize) || 5);
    const contrast = Number(state.profile.contrast) || 1.15;

    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        const idx = (Math.floor(y) * w + Math.floor(x)) * 4;
        let lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
        lum = Math.min(1, Math.max(0, (lum - 0.5) * contrast + 0.5));
        const darkness = 1 - lum;
        if (darkness > 0.08) {
          const r = Math.min(step * 0.54, darkness * (step * 0.62));
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  };

  if (state.profile.photoDataUrl) {
    const img = new Image();
    img.onload = () => {
      const sc = Math.max(w / img.width, h / img.height);
      const sw = img.width * sc, sh = img.height * sc;
      octx.fillStyle = '#fff';
      octx.fillRect(0, 0, w, h);
      octx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh);
      applyDots();
    };
    img.src = state.profile.photoDataUrl;
  } else {
    octx.fillStyle = '#f5f5f5';
    octx.fillRect(0, 0, w, h);
    if (state.profile.portraitPreset === 'coffee') {
      octx.fillStyle = '#262626';
      octx.fillRect(w * 0.18, h * 0.52, w * 0.28, h * 0.26);
      octx.fillRect(w * 0.54, h * 0.52, w * 0.28, h * 0.26);
      octx.beginPath(); octx.arc(w * 0.5, h * 0.3, w * 0.16, 0, Math.PI * 2); octx.fill();
    } else {
      octx.fillStyle = '#181818';
      octx.beginPath(); octx.arc(w * 0.36, h * 0.38, w * 0.17, 0, Math.PI * 2); octx.fill();
      octx.beginPath(); octx.ellipse(w * 0.34, h * 0.94, w * 0.32, h * 0.35, 0, Math.PI, Math.PI * 2); octx.fill();

      octx.fillStyle = '#303030';
      octx.beginPath(); octx.arc(w * 0.65, h * 0.43, w * 0.155, 0, Math.PI * 2); octx.fill();
      octx.beginPath(); octx.ellipse(w * 0.67, h * 0.96, w * 0.29, h * 0.32, 0, Math.PI, Math.PI * 2); octx.fill();

      octx.fillStyle = '#000';
      const hx = w * 0.51, hy = h * 0.18;
      octx.beginPath();
      octx.moveTo(hx, hy + 8);
      octx.bezierCurveTo(hx - 14, hy - 6, hx - 22, hy + 11, hx, hy + 24);
      octx.bezierCurveTo(hx + 22, hy + 11, hx + 14, hy - 6, hx, hy + 8);
      octx.fill();
    }
    applyDots();
  }
}

/* =========================================
   RENDER HUD, INDEX BAR & CURRENT SPREAD
   ========================================= */
function renderAll() {
  const s = computeStats();
  const p1 = state.profile.partner1 || 'Soleh';
  const p2 = state.profile.partner2 || 'Alya';

  // View Mode Pill & Top HUD
  document.getElementById('viewModeTitle').textContent = `${p1} & ${p2} · Passport ${s.yr}`;
  document.getElementById('hudCoupleBadge').textContent = `${p1.toUpperCase()} & ${p2.toUpperCase()}`;
  document.getElementById('postcardTabText').textContent = `Greetings from ${p1} & ${p2}`;
  document.getElementById('hudRankBadge').textContent = `LV.${s.level}`;
  document.getElementById('hudXpFill').style.width = `${s.xpPct}%`;

  document.getElementById('yearCartridgeBar').innerHTML = state.years.map(y => `
    <button onclick="switchYear(${y})" class="px-2 py-0.5 rounded-full font-mono-hud text-[10px] font-bold transition-all ${y === s.yr ? 'bg-amber-400 text-neutral-950 shadow' : 'bg-white/10 text-neutral-300 hover:bg-white/20'}">
      ${y}
    </button>
  `).join('');

  // Spread Indicator Pill
  const pageNum = String(currentSpread + 1).padStart(2, '0');
  let spreadName = 'SAMPUL';
  if (currentSpread === SPREAD_PASSPORT) spreadName = `PASPOR ${s.yr}`;
  else if (currentSpread === SPREAD_STATS) spreadName = `STATS ${s.yr}`;
  else if (currentSpread >= SPREAD_FIRST_MONTH) spreadName = `${MONTHS_FULL[currentSpread - SPREAD_FIRST_MONTH].toUpperCase()} ${s.yr}`;
  document.getElementById('hudSpreadPill').textContent = `HAL ${pageNum}/${TOTAL_SPREADS} · ${spreadName}`;

  // Pull-Out Heatmap Card (visible when Spread 2 is open)
  document.getElementById('bookAssembly').classList.toggle('spread-2-open', currentSpread === SPREAD_STATS);
  document.getElementById('heatmapYearLabel').textContent = s.yr;
  document.getElementById('heatmapDaysLabel').textContent = `${s.activeDays} HARI`;
  document.getElementById('heatmapRows').innerHTML = s.monthly.map(b => {
    let ticks = '';
    for (let d = 1; d <= 31; d++) {
      const c = b.daysMap[d] || 0;
      const col = c === 0 ? 'bg-neutral-300/75' : (c === 1 ? 'bg-neutral-600' : 'bg-neutral-950');
      ticks += `<span class="inline-block w-[3px] h-3 rounded-[1px] ${col}"></span>`;
    }
    return `
      <button onclick="goToSpread(${monthSpreadIndex(b.idx)})" title="Buka halaman ${b.full} ${s.yr}"
        class="w-full flex items-center gap-1.5 py-0.5 px-1 rounded hover:bg-neutral-200/80 transition-all text-left">
        <span class="font-mono-hud text-[8px] font-bold text-neutral-600 w-6">${b.short}</span>
        <div class="flex items-center gap-[1.5px] flex-1">${ticks}</div>
      </button>`;
  }).join('');

  // Bottom Monthly Index Bar (Edit Mode)
  let tabsHtml = `
    <button onclick="goToSpread(0)" class="px-2.5 py-1 rounded-xl font-mono-hud text-[9.5px] font-bold shrink-0 transition-all ${currentSpread === SPREAD_COVER ? 'bg-sky-400 text-neutral-950' : 'bg-white/10 text-neutral-300 hover:bg-white/20'}">COVER</button>
    <button onclick="goToSpread(1)" class="px-2.5 py-1 rounded-xl font-mono-hud text-[9.5px] font-bold shrink-0 transition-all ${currentSpread === SPREAD_PASSPORT ? 'bg-amber-400 text-neutral-950' : 'bg-white/10 text-neutral-300 hover:bg-white/20'}">01 PASPOR</button>
    <button onclick="goToSpread(2)" class="px-2.5 py-1 rounded-xl font-mono-hud text-[9.5px] font-bold shrink-0 transition-all ${currentSpread === SPREAD_STATS ? 'bg-[#f26d68] text-white' : 'bg-white/10 text-neutral-300 hover:bg-white/20'}">02 STATS</button>
    <span class="text-white/20 px-0.5">|</span>
  `;
  tabsHtml += s.monthly.map(b => {
    const spIdx = monthSpreadIndex(b.idx);
    const active = currentSpread === spIdx;
    const cnt = b.moments.length;
    return `
      <button onclick="goToSpread(${spIdx})" class="relative px-2 py-1 rounded-xl font-mono-hud text-[9.5px] font-bold shrink-0 transition-all ${active ? 'bg-blue-500 text-white shadow' : 'bg-white/5 text-neutral-300 hover:bg-white/15'}">
        ${b.short}
        ${cnt > 0 ? `<span class="ml-0.5 inline-block w-1.5 h-1.5 rounded-full ${active ? 'bg-amber-300' : 'bg-emerald-400'} align-middle"></span>` : ''}
      </button>`;
  }).join('');
  document.getElementById('chapterIndexBar').innerHTML = tabsHtml;

  // Prev / Next Arrows & Corner Peels
  const atStart = currentSpread === 0;
  const atEnd = currentSpread === TOTAL_SPREADS - 1;
  document.getElementById('prevSpreadBtn').disabled = atStart;
  document.getElementById('nextSpreadBtn').disabled = atEnd;
  const cPrev = document.getElementById('cornerPrevBtn');
  const cNext = document.getElementById('cornerNextBtn');
  if (cPrev) cPrev.disabled = atStart;
  if (cNext) cNext.disabled = atEnd;

  // Cover vs. open book
  const onCover = currentSpread === SPREAD_COVER;
  const coverEl = document.getElementById('coverBook');
  const assembly = document.getElementById('bookAssembly');
  if (assembly) assembly.classList.toggle('is-hidden', onCover);
  if (coverEl) {
    coverEl.classList.toggle('is-hidden', !onCover);
    if (onCover) renderCover(coverEl, s, p1, p2);
  }

  if (onCover) return;

  // Render Active Spread Content
  const canvas = document.getElementById('spreadCanvas');
  if (currentSpread === SPREAD_PASSPORT) {
    renderSpread1(canvas, s, p1, p2);
  } else if (currentSpread === SPREAD_STATS) {
    renderSpread2(canvas, s, p1, p2);
  } else {
    renderMonthlySpread(canvas, s, currentSpread - SPREAD_FIRST_MONTH);
  }
}

/* =========================================
   COVER: CLOSED PASSPORT BOOK
   ========================================= */
function renderCover(el, s, p1, p2) {
  if (el.dataset.signature === `${p1}|${p2}|${s.yr}`) return;
  el.dataset.signature = `${p1}|${p2}|${s.yr}`;
  const initials = `${(p1[0] || 'S').toUpperCase()}&${(p2[0] || 'A').toUpperCase()}`;
  el.innerHTML = `
    <div class="cover-inner" onclick="goToSpread(SPREAD_PASSPORT)" role="button" tabindex="0" title="Buka paspor"
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();goToSpread(SPREAD_PASSPORT);}">
      <span class="cover-spine"></span>
      <span class="cover-frame"></span>
      <div class="cover-body">
        <div class="cover-top">WEMEMO · COUPLE EDITION</div>

        <div class="cover-crest" aria-hidden="true">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" stroke-width="1.5" />
            <circle cx="60" cy="60" r="49" fill="none" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2 3.2" />
            <path d="M60 14 L66 53 L106 60 L66 67 L60 106 L54 67 L14 60 L54 53 Z" fill="none" stroke="currentColor" stroke-width="0.9" opacity="0.5" />
            <text x="60" y="70" text-anchor="middle" font-family="Anton, sans-serif" font-size="27" fill="currentColor">${escHtml(initials)}</text>
          </svg>
        </div>

        <div class="cover-word">PASSPORT</div>
        <div class="cover-tag">BUKU KENANGAN BERSAMA</div>

        <div class="cover-names">${escHtml(p1)} <em>&amp;</em> ${escHtml(p2)}</div>
        <div class="cover-year">${s.yr} · ${s.total} MOMEN</div>

        <button type="button" class="cover-cta" onclick="event.stopPropagation(); goToSpread(SPREAD_PASSPORT)">
          Buka Paspor <span aria-hidden="true">→</span>
        </button>
      </div>
      <div class="cover-hint">Klik sampul untuk membuka</div>
    </div>
  `;
}

/* =========================================
   SPREAD 1: PASSPORT ID & 12 MONTHLY STAMPS
   ========================================= */
function renderSpread1(container, s, p1, p2) {
  const angles = [-5, 4, -3, 6, -4, 5, -6, 3, -4, 5, -3, 4];
  const stampsHtml = s.monthly.map((b, i) => {
    const count = b.moments.length;
    const isPeak = s.busiest && s.busiest.idx === b.idx && count > 0;
    const rot = angles[i];
    const cls = isPeak ? 'stamp-btn is-peak' : (count > 0 ? 'stamp-btn is-active' : 'stamp-btn is-empty');
    const sub = count > 0 ? `${count} MOMEN` : 'KOSONG';
    return `
      <button onclick="goToSpread(${monthSpreadIndex(b.idx)})" title="Buka halaman ${b.full} ${s.yr}"
        style="transform: rotate(${rot}deg)" class="${cls}">
        <span class="stamp-month">${b.short}</span>
        <span class="stamp-count">${sub}</span>
      </button>`;
  }).join('');

  container.className = 'spread-canvas bg-[#f5f2ea] text-[#171615]';
  container.innerHTML = `
    <!-- Left Page: Data Page -->
    <div class="page">
      <div class="p-head">
        <span class="badge-num"># 01</span>
        <span class="kicker">YOUR YEAR</span>
      </div>

      <div class="id-block">
        <div class="portrait-wrap ${editMode ? 'is-editable' : ''}" ${editMode ? 'onclick="openCameraModal()" title="Klik untuk ganti foto potret"' : ''}>
          <div class="portrait-back"></div>
          <div class="portrait-frame">
            <span class="corner tl"></span><span class="corner tr"></span>
            <span class="corner bl"></span><span class="corner br"></span>
            <canvas id="portraitCanvas" width="144" height="182"></canvas>
          </div>
        </div>

        <div class="id-info">
          <div class="label-mono">PASPOR PRIBADI</div>
          <div class="id-names">
            <span id="inlinePartner1" class="editable-field" contenteditable="${editMode && penActive}">${escHtml(p1.toUpperCase())}</span>
            <em>&amp;</em>
            <span id="inlinePartner2" class="editable-field" contenteditable="${editMode && penActive}">${escHtml(p2.toUpperCase())}</span>
          </div>
          <div class="id-anniv">
            SEJAK <span id="inlineAnniv" class="editable-field" contenteditable="${editMode && penActive}">${escHtml(state.profile.anniversary)}</span>
          </div>

          <div class="id-rows">
            <div class="id-row"><span>HARI BERSAMA</span><i></i><b class="is-blue">${s.activeDays}</b></div>
            <div class="id-row"><span>MOMEN TERCAP</span><i></i><b>${s.total}</b></div>
            <div class="id-row"><span>TOTAL FOTO</span><i></i><b class="is-coral">${s.totalPhotos}</b></div>
          </div>
        </div>
      </div>

      <div class="sign-block">
        <div class="label-mono">TANDA TANGAN BERDUA</div>
        <div class="sign-names">${escHtml(p1)} <em>&amp;</em> ${escHtml(p2)}</div>
        <div class="sign-line"></div>
      </div>

      <div class="mrz">
        <div>${escHtml(s.mrz1)}</div>
        <div>${escHtml(s.mrz2)}</div>
      </div>
    </div>

    <!-- Right Page: Stamps -->
    <div class="page page-right">
      <div class="margin-text">PASSPORT ${s.yr}</div>

      <div>
        <h1 class="h-title">Your Year,<br />Stamped</h1>
        <p class="body-serif summary">${escHtml(s.summary)}</p>
      </div>

      <div class="stamps-grid">${stampsHtml}</div>

      <p class="body-serif narrative">${escHtml(s.narrative)}</p>
    </div>
  `;

  renderHalftone(document.getElementById('portraitCanvas'));
  bindInlineProfileEditors();
}

/* =========================================
   SPREAD 2: BIG STAT & CATEGORY BREAKDOWN
   ========================================= */
function renderSpread2(container, s, p1, p2) {
  const topCat = s.categories[0] || { name: 'Belum ada kategori', count: 0 };
  const subCats = s.categories.slice(1, 6).map(c => `
    <div class="cat-row">
      <span>${escHtml(c.name)}</span>
      <b>${c.count}</b>
    </div>
  `).join('');

  container.className = 'spread-canvas bg-[#f26d68] text-[#171615]';
  container.innerHTML = `
    <!-- Left Page -->
    <div class="page">
      <div class="p-head">
        <span class="badge-num"># 02</span>
        <span class="kicker is-dark">WHAT WE SHARED</span>
      </div>

      <div class="stat-hero">
        <div class="stat-big">${s.total}</div>
        <div class="stat-caption">momen berdua.</div>
      </div>

      <div class="kicker is-dark">${escHtml(p1.toUpperCase())} &amp; ${escHtml(p2.toUpperCase())} · ${s.yr} RECAP</div>
    </div>

    <!-- Right Page -->
    <div class="page page-right">
      <div class="margin-text">PASSPORT ${s.yr}</div>

      <div class="cat-block">
        <div class="cat-top">
          <span class="cat-count">${topCat.count}</span>
          <span class="cat-name">${escHtml(topCat.name)}</span>
        </div>
        <div class="cat-list">${subCats}</div>
      </div>

      <!-- Vintage Diamond Foil Badge -->
      <div class="foil-wrap">
        <svg viewBox="0 0 140 140" aria-hidden="true">
          <defs>
            <linearGradient id="foilGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="50%" stop-color="#e5e7eb" />
              <stop offset="100%" stop-color="#d1d5db" />
            </linearGradient>
          </defs>
          <polygon points="70,6 134,70 70,134 6,70" fill="url(#foilGrad)" stroke="#171615" stroke-width="3" />
          <polygon points="70,15 125,70 70,125 15,70" fill="none" stroke="#f26d68" stroke-width="1.4" stroke-dasharray="4 3" />
          <text x="70" y="47" text-anchor="middle" font-family="Space Mono, monospace" font-size="7" font-weight="700" fill="#2347d8" textLength="86" lengthAdjust="spacingAndGlyphs">${escHtml(s.badge.top)}</text>
          <rect x="15" y="54" width="110" height="25" rx="2" fill="#171615" />
          <text x="70" y="71" text-anchor="middle" font-family="Anton, sans-serif" font-size="11" fill="#ffffff" textLength="98" lengthAdjust="spacingAndGlyphs">${escHtml(s.badge.main)}</text>
          <text x="70" y="95" text-anchor="middle" font-family="Space Mono, monospace" font-size="7" font-weight="700" fill="#525252" textLength="62" lengthAdjust="spacingAndGlyphs">${escHtml(s.badge.sub)}</text>
        </svg>
      </div>
    </div>
  `;
}

/* =========================================
   SPREADS 3..14: DEDICATED MONTHLY SPREAD (JAN..DES)
   ========================================= */
function renderMonthlySpread(container, s, monthIdx) {
  const b = s.monthly[monthIdx];
  const pageNum = String(monthIdx + 3).padStart(2, '0');
  const noteKey = `${s.yr}-${monthIdx}`;
  const defaultNote = b.moments.length > 0
    ? `Bulan ${b.full} ${s.yr} tercatat ${b.moments.length} momen berharga dengan ${b.photos.length} kenangan foto.`
    : (editMode
        ? `Belum ada catatan di bulan ${b.full} ${s.yr}. Klik pulpen untuk menulis refleksi bulan ini.`
        : `Bulan ${b.full} ${s.yr} belum memiliki catatan momen.`);
  const monthNote = state.monthlyNotes[noteKey] || defaultNote;

  activeMonthPhotoList = b.photos;
  if (stackOffset >= activeMonthPhotoList.length) stackOffset = 0;

  // Left Page: Moments List or Vintage Empty State
  let leftBodyHtml = '';
  if (b.moments.length === 0) {
    leftBodyHtml = `
      <div class="month-empty">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" fill="none" stroke="#171615" stroke-width="2" stroke-dasharray="4 4" />
          <polygon points="60,14 70,60 60,106 50,60" fill="#171615" />
          <polygon points="14,60 60,50 106,60 60,70" fill="#171615" />
        </svg>
        <p class="body-serif">Halaman ${b.full} ${s.yr} masih menunggu stempel pertamanya.</p>
        ${editMode ? `
          <button onclick="openStampModal(${monthIdx})" class="empty-cta">
            + Cap Momen di Bulan ${b.full}
          </button>
        ` : ''}
      </div>`;
  } else {
    leftBodyHtml = `
      <div class="moment-list thin-scroll">
        ${b.moments.map(m => {
          const pCount = Array.isArray(m.photos) ? m.photos.length : 0;
          const dayNum = (m.date || '').split('-')[2] || '--';
          return `
            <div onclick="focusMomentPhotos('${m.id}')" class="moment-card">
              <div class="moment-top">
                <span class="moment-day">${escHtml(dayNum)}</span>
                <div class="moment-main">
                  <div class="moment-title">${escHtml(m.title)}</div>
                  <div class="moment-meta">📍 ${escHtml(m.location)} · ${escHtml(m.category)}${pCount > 0 ? ` · ${pCount} foto` : ''}</div>
                </div>
                ${editMode ? `
                  <div class="moment-actions">
                    <button onclick="event.stopPropagation(); openStampModal(${monthIdx}, '${m.id}')" title="Edit">✒️</button>
                    <button onclick="event.stopPropagation(); deleteMoment('${m.id}')" title="Hapus">🗑</button>
                  </div>
                ` : ''}
              </div>
              ${m.note ? `<p class="moment-note">"${escHtml(m.note)}"</p>` : ''}
            </div>`;
        }).join('')}
      </div>`;
  }

  container.className = 'spread-canvas bg-[#f5f2ea] text-[#171615]';
  container.innerHTML = `
    <!-- LEFT PAGE: MONTHLY JOURNAL & STAMP LOG -->
    <div class="page month-left">
      <div class="month-head">
        <div class="month-head-text">
          <div class="p-head">
            <span class="badge-num"># ${pageNum}</span>
            <span class="kicker">${b.full} ${s.yr}</span>
          </div>
          <h2 class="month-title">${b.full}</h2>
        </div>

        <!-- Rotated Monthly Ink Stamp -->
        <div class="month-stamp ${b.moments.length > 0 ? 'is-active' : 'is-empty'}">
          <span class="month-stamp-month">${b.short}</span>
          <span class="month-stamp-sub">${b.moments.length > 0 ? `${b.moments.length}M · ${b.photos.length}F` : 'KOSONG'}</span>
        </div>
      </div>

      <!-- Editable Monthly Reflection -->
      <p id="inlineMonthNote" contenteditable="${editMode && penActive}"
        class="editable-field month-note">${escHtml(monthNote)}</p>

      ${leftBodyHtml}
    </div>

    <!-- RIGHT PAGE: MULTI-PHOTO INTERACTIVE POLAROID ALBUM -->
    <div class="page page-right month-right">
      <div class="album-head">
        <div class="kicker is-dark">${b.photos.length} FOTO DI ${b.short}</div>
        <div class="album-tools">
          <button onclick="setMonthViewMode('stack')" class="tool-pill ${monthViewMode === 'stack' ? 'is-on' : ''}">Tumpukan</button>
          <button onclick="setMonthViewMode('grid')" class="tool-pill ${monthViewMode === 'grid' ? 'is-on' : ''}">Grid</button>
          ${editMode ? `<button onclick="openStampModal(${monthIdx})" class="tool-pill is-add">+ Momen</button>` : ''}
        </div>
      </div>

      <!-- Polaroid Content Area -->
      <div id="polaroidAlbumBody" class="album-body"></div>
    </div>
  `;

  // Bind inline monthly note editor
  const noteEl = document.getElementById('inlineMonthNote');
  if (noteEl) {
    noteEl.addEventListener('input', () => {
      triggerInkSpark();
      state.monthlyNotes[noteKey] = noteEl.textContent.trim();
      saveState();
    });
  }

  renderPolaroidAlbum(b, monthIdx);
}

/* =========================================
   MULTI-PHOTO POLAROID STACK & GRID VIEW
   ========================================= */
function renderPolaroidAlbum(b, monthIdx) {
  const body = document.getElementById('polaroidAlbumBody');
  if (!body) return;
  const photos = b.photos;

  if (photos.length === 0) {
    body.innerHTML = `
      <div class="album-empty">
        <div class="album-empty-icon" aria-hidden="true">📷</div>
        <div class="body-serif">Belum ada polaroid di ${b.full}.</div>
        ${editMode ? `<button onclick="openStampModal(${monthIdx})" class="empty-cta">+ Unggah Foto Pertama</button>` : ''}
      </div>`;
    return;
  }

  if (monthViewMode === 'grid') {
    body.innerHTML = `
      <div class="album-grid thin-scroll">
        ${photos.map((p, idx) => `
          <div onclick="openLightbox(${idx})" class="album-grid-item">
            <div class="album-grid-photo">
              <img src="${p.src}" alt="${escHtml(p.title)}" />
            </div>
            <div class="polaroid-title">${escHtml(p.title)}</div>
            <div class="album-grid-meta">${escHtml(p.date.slice(8))} ${MONTHS_SHORT[Number(p.date.slice(5, 7)) - 1] || ''} · ${escHtml(p.location)}</div>
          </div>
        `).join('')}
      </div>`;
    return;
  }

  // Interactive Polaroid Stack Mode
  const ordered = [];
  for (let i = 0; i < photos.length; i++) {
    ordered.push({ ...photos[(stackOffset + i) % photos.length], origIdx: (stackOffset + i) % photos.length });
  }
  const visible = ordered.slice(0, Math.min(4, ordered.length)).reverse();
  const tilts = ['-5deg', '4deg', '-2.5deg', '1.2deg'];

  body.innerHTML = `
    <div class="polaroid-stage">
      ${visible.map((p, idx) => {
        const isTop = idx === visible.length - 1;
        const depth = visible.length - 1 - idx;
        const rot = tilts[idx % tilts.length];
        const tx = depth * 4;
        const ty = depth * 3;
        return `
          <div id="${isTop ? 'topPolaroidCard' : ''}"
            onclick="${isTop ? 'shuffleTopPolaroid()' : ''}"
            style="transform: translate(${tx}px, ${ty}px) rotate(${rot}); z-index: ${idx + 1};"
            class="polaroid-card">
            <div class="polaroid-photo">
              <img src="${p.src}" alt="${escHtml(p.title)}" />
              ${isTop && photos.length > 1 ? `<span class="polaroid-badge">+${photos.length - 1} lainnya</span>` : ''}
            </div>
            <div class="polaroid-title">${escHtml(p.title)}</div>
            <div class="polaroid-meta">
              <span>📍 ${escHtml(p.location)}</span>
              <span>${escHtml(p.date)}</span>
            </div>
          </div>`;
      }).join('')}
    </div>

    <!-- Stack Mini Controls -->
    <div class="album-controls">
      <div class="album-nav">
        <button onclick="stepPolaroid(-1)" class="album-btn" aria-label="Foto sebelumnya">‹</button>
        <span class="album-counter">${stackOffset + 1} / ${photos.length}</span>
        <button onclick="stepPolaroid(1)" class="album-btn" aria-label="Foto berikutnya">›</button>
      </div>
      <button onclick="openLightbox(${ordered[0].origIdx})" class="album-zoom">🔍 Perbesar</button>
    </div>
  `;
}

function setMonthViewMode(mode) {
  monthViewMode = mode;
  renderAll();
}

function shuffleTopPolaroid() {
  if (activeMonthPhotoList.length <= 1) {
    openLightbox(0);
    return;
  }
  const card = document.getElementById('topPolaroidCard');
  if (card) card.classList.add('shuffling-out');
  setTimeout(() => {
    stackOffset = (stackOffset + 1) % activeMonthPhotoList.length;
    renderAll();
  }, 240);
}

function stepPolaroid(delta) {
  if (activeMonthPhotoList.length <= 1) return;
  stackOffset = (stackOffset + delta + activeMonthPhotoList.length) % activeMonthPhotoList.length;
  renderAll();
}

function focusMomentPhotos(momentId) {
  const idx = activeMonthPhotoList.findIndex(p => p.momentId === momentId);
  if (idx !== -1) {
    stackOffset = idx;
    monthViewMode = 'stack';
    renderAll();
  }
}
