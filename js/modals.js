/* =========================================
   MODALS: LIGHTBOX, PAGE TURN, EDIT MODE,
   STAMP FORM, CAMERA STUDIO
   ========================================= */

/* ---------- LIGHTBOX VIEWER ---------- */
function openLightbox(photoIdx) {
  if (!activeMonthPhotoList.length) return;
  activeLightboxIdx = (photoIdx + activeMonthPhotoList.length) % activeMonthPhotoList.length;
  const p = activeMonthPhotoList[activeLightboxIdx];
  if (!p) return;
  document.getElementById('lightboxImg').src = p.src;
  document.getElementById('lightboxTitle').textContent = p.title;
  document.getElementById('lightboxMeta').textContent = `${p.date} • 📍 ${p.location} (${activeLightboxIdx + 1}/${activeMonthPhotoList.length})`;
  document.getElementById('lightboxCat').textContent = p.category;
  document.getElementById('lightboxNote').textContent = p.note ? `"${p.note}"` : '';
  const showNav = activeMonthPhotoList.length > 1;
  document.getElementById('lightboxPrevBtn').style.display = showNav ? 'flex' : 'none';
  document.getElementById('lightboxNextBtn').style.display = showNav ? 'flex' : 'none';
  const m = document.getElementById('lightboxModal');
  m.classList.remove('hidden'); m.classList.add('flex');
}

function stepLightbox(delta) {
  openLightbox(activeLightboxIdx + delta);
}

function closeLightbox() {
  const m = document.getElementById('lightboxModal');
  m.classList.add('hidden'); m.classList.remove('flex');
}

/* ---------- SPREAD NAVIGATION (14 SPREADS + 3D PAPER TURN) ---------- */
let pageTurnTimer = null;

function getSpreadThemeClasses(canvasEl) {
  if (canvasEl && canvasEl.classList.contains('bg-[#f26d68]')) {
    return 'bg-[#f26d68] text-[#171615]';
  }
  return 'bg-[#f5f2ea] text-[#171615]';
}

function cloneSpreadHalf(halfEl, themeClasses, isNewlyRendered) {
  const wrapper = document.createElement('div');
  wrapper.className = `w-full h-full ${themeClasses} relative overflow-hidden`;
  if (!halfEl) return wrapper;

  const clone = halfEl.cloneNode(true);
  const origCanvases = halfEl.querySelectorAll('canvas');
  const clonedCanvases = clone.querySelectorAll('canvas');

  clonedCanvases.forEach((cClone, idx) => {
    const orig = origCanvases[idx];
    const origId = orig ? orig.id : '';
    cClone.removeAttribute('id');
    if (origId === 'portraitCanvas' && isNewlyRendered) {
      renderHalftone(cClone);
    } else if (orig && orig.width > 0 && orig.height > 0) {
      cClone.width = orig.width;
      cClone.height = orig.height;
      const ctx = cClone.getContext('2d');
      if (ctx) ctx.drawImage(orig, 0, 0);
    }
  });

  // Remove duplicate IDs from cloned nodes so live DOM stays clean
  clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  if (clone.id) clone.removeAttribute('id');

  wrapper.appendChild(clone);
  return wrapper;
}

function clearPageTurn() {
  if (pageTurnTimer) {
    clearTimeout(pageTurnTimer);
    pageTurnTimer = null;
  }
  const stage = document.getElementById('pageTurnStage');
  if (stage) stage.innerHTML = '';
}

function goToSpread(idx) {
  if (idx < 0 || idx > TOTAL_SPREADS - 1 || idx === currentSpread) return;

  const canvas = document.getElementById('spreadCanvas');
  const stage = document.getElementById('pageTurnStage');
  const goingForward = idx > currentSpread;

  // Cancel any ongoing flip cleanly before starting a new one
  clearPageTurn();

  // Cover <-> open book: use a cover reveal, not a paper flip
  if (currentSpread === SPREAD_COVER || idx === SPREAD_COVER) {
    const opening = currentSpread === SPREAD_COVER;
    currentSpread = idx;
    stackOffset = 0;
    renderAll();

    if (opening) {
      const coverEl = document.getElementById('coverBook');
      const assembly = document.getElementById('bookAssembly');
      if (coverEl) {
        coverEl.classList.remove('is-hidden');
        coverEl.classList.add('cover-opening');
        setTimeout(() => {
          coverEl.classList.remove('cover-opening');
          coverEl.classList.add('is-hidden');
        }, 640);
      }
      if (assembly) {
        assembly.classList.add('spread-enter');
        setTimeout(() => assembly.classList.remove('spread-enter'), 560);
      }
    } else {
      const coverEl = document.getElementById('coverBook');
      if (coverEl) {
        coverEl.classList.remove('is-hidden');
        coverEl.classList.add('cover-enter');
        setTimeout(() => coverEl.classList.remove('cover-enter'), 480);
      }
    }
    return;
  }

  // 1. Snapshot OLD spread halves before rendering the new spread
  const oldTheme = getSpreadThemeClasses(canvas);
  const oldLeftEl = canvas && canvas.children[0] ? cloneSpreadHalf(canvas.children[0], oldTheme, false) : null;
  const oldRightEl = canvas && canvas.children[1] ? cloneSpreadHalf(canvas.children[1], oldTheme, false) : null;

  // 2. Render NEW spread underneath
  currentSpread = idx;
  stackOffset = 0;
  renderAll();

  if (!stage || !oldLeftEl || !oldRightEl || !canvas || canvas.children.length < 2) return;

  // 3. Snapshot NEW spread halves for the back face of the turning paper
  const newTheme = getSpreadThemeClasses(canvas);
  const newLeftEl = cloneSpreadHalf(canvas.children[0], newTheme, true);
  const newRightEl = cloneSpreadHalf(canvas.children[1], newTheme, true);

  // 4. Assemble 3D physical turning paper layer
  const staticMask = document.createElement('div');
  const revealCast = document.createElement('div');
  const landCast = document.createElement('div');
  const leaf = document.createElement('div');
  const frontFace = document.createElement('div');
  const backFace = document.createElement('div');
  const frontSheen = document.createElement('div');
  const backSheen = document.createElement('div');
  frontSheen.className = 'leaf-sheen';
  backSheen.className = 'leaf-sheen';

  if (goingForward) {
    // Left side temporarily stays OLD until the turning sheet lands on it
    staticMask.className = 'page-turn-static half-left';
    staticMask.appendChild(oldLeftEl);

    revealCast.className = 'page-turn-cast cast-right-reveal';
    landCast.className = 'page-turn-cast cast-left-land';

    leaf.className = 'page-turn-leaf turn-forward';
    frontFace.className = 'leaf-face leaf-front face-round-right';
    frontFace.appendChild(oldRightEl);
    frontFace.appendChild(frontSheen);

    backFace.className = 'leaf-face leaf-back face-round-left';
    backFace.appendChild(newLeftEl);
    backFace.appendChild(backSheen);
  } else {
    // Right side temporarily stays OLD until the turning sheet lands on it
    staticMask.className = 'page-turn-static half-right';
    staticMask.appendChild(oldRightEl);

    revealCast.className = 'page-turn-cast cast-left-reveal';
    landCast.className = 'page-turn-cast cast-right-land';

    leaf.className = 'page-turn-leaf turn-backward';
    frontFace.className = 'leaf-face leaf-front face-round-left';
    frontFace.appendChild(oldLeftEl);
    frontFace.appendChild(frontSheen);

    backFace.className = 'leaf-face leaf-back face-round-right';
    backFace.appendChild(newRightEl);
    backFace.appendChild(backSheen);
  }

  leaf.appendChild(frontFace);
  leaf.appendChild(backFace);

  stage.appendChild(staticMask);
  stage.appendChild(revealCast);
  stage.appendChild(landCast);
  stage.appendChild(leaf);

  // 5. Clean up overlay right when the paper lands flat
  pageTurnTimer = setTimeout(() => {
    clearPageTurn();
  }, 630);
}

function changeSpread(delta) { goToSpread(currentSpread + delta); }

/* ---------- YEAR CARTRIDGES ---------- */
function switchYear(yr) {
  state.activeYear = yr;
  stackOffset = 0;
  saveState();
  renderAll();
  showToast('💾', `Cartridge Tahun ${yr} aktif!`);
}

function addNewYear() {
  const nextYr = Math.max(...state.years) + 1;
  state.years.push(nextYr);
  switchYear(nextYr);
}

/* ---------- VIEW MODE VS EDIT MODE & PULPEN ANIMASI ---------- */
function toggleEditMode() {
  editMode = !editMode;
  document.body.classList.toggle('edit-mode-on', editMode);

  // Automatically turn off pen cursor when leaving Edit Mode
  if (!editMode && penActive) {
    penActive = false;
    document.body.classList.remove('pen-active-on');
    document.getElementById('floatingPen').classList.add('hidden');
    const btn = document.getElementById('toolPenBtn');
    if (btn) btn.classList.remove('active-tool');
  }

  renderAll();
  showToast(editMode ? '✏️' : '📘', editMode ? 'Mode Edit Aktif — semua alat meja & HUD terbuka.' : 'Kembali ke Mode Tampilan Bersih.');
}

function togglePenMode() {
  if (!editMode) return;
  penActive = !penActive;
  document.body.classList.toggle('pen-active-on', penActive);
  const btn = document.getElementById('toolPenBtn');
  if (btn) btn.classList.toggle('active-tool', penActive);

  const pen = document.getElementById('floatingPen');
  pen.classList.toggle('hidden', !penActive);
  renderAll();
  showToast('✒️', penActive ? 'Pulpen Aktif — klik teks bergaris biru untuk menulis langsung!' : 'Pulpen disimpan.');
}

let lastPenX = window.innerWidth / 2, lastPenY = window.innerHeight / 2;
window.addEventListener('mousemove', (e) => {
  if (!editMode || !penActive) return;
  lastPenX = e.clientX; lastPenY = e.clientY;
  const pen = document.getElementById('floatingPen');
  pen.style.left = `${e.clientX}px`;
  pen.style.top = `${e.clientY}px`;
});

function triggerInkSpark() {
  const pen = document.getElementById('floatingPen');
  pen.classList.add('writing');
  clearTimeout(window._penStopTimer);
  window._penStopTimer = setTimeout(() => pen.classList.remove('writing'), 240);

  for (let i = 0; i < 3; i++) {
    const sp = document.createElement('div');
    sp.className = 'ink-spark';
    sp.style.left = `${lastPenX}px`;
    sp.style.top = `${lastPenY}px`;
    sp.style.setProperty('--dx', `${(Math.random() - 0.5) * 32}px`);
    sp.style.setProperty('--dy', `${-10 - Math.random() * 24}px`);
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 540);
  }
}

function bindInlineProfileEditors() {
  ['inlinePartner1', 'inlinePartner2', 'inlineAnniv'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      triggerInkSpark();
      state.profile.partner1 = document.getElementById('inlinePartner1').textContent.trim() || 'Soleh';
      state.profile.partner2 = document.getElementById('inlinePartner2').textContent.trim() || 'Alya';
      state.profile.anniversary = document.getElementById('inlineAnniv').textContent.trim() || '18 SEP 2024';
      saveState();
      document.getElementById('hudCoupleBadge').textContent = `${state.profile.partner1.toUpperCase()} & ${state.profile.partner2.toUpperCase()}`;
      document.getElementById('viewModeTitle').textContent = `${state.profile.partner1} & ${state.profile.partner2} · Passport ${state.activeYear}`;
      document.getElementById('postcardTabText').textContent = `Greetings from ${state.profile.partner1} & ${state.profile.partner2}`;
    });
  });
}

/* ---------- TOAST NOTIFICATION ---------- */
function showToast(icon, text) {
  const box = document.getElementById('toastBox');
  const iconEl = document.getElementById('toastIcon');
  const textEl = document.getElementById('toastText');
  if (!box || !iconEl || !textEl) return;

  iconEl.textContent = icon || '✨';
  textEl.textContent = text || '';
  box.classList.remove('opacity-0', '-translate-y-2');
  box.classList.add('opacity-100', 'translate-y-0');

  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    box.classList.add('opacity-0', '-translate-y-2');
    box.classList.remove('opacity-100', 'translate-y-0');
  }, 2800);
}

/* ---------- BOARDING PASS STAMP MODAL (+ MULTI-PHOTO) ---------- */
function renderCatStampButtons() {
  const wrap = document.getElementById('catStampButtons');
  if (!wrap) return;
  wrap.innerHTML = CATEGORIES.map(c => `
    <button type="button" onclick="selectCatStamp('${c.id}')"
      class="py-1.5 px-2 rounded-xl border font-mono-hud text-[9.5px] font-bold flex items-center justify-center gap-1 transition-all ${
        selectedCat === c.id
          ? 'bg-[#2347d8] text-white border-[#2347d8] shadow-sm'
          : 'bg-white text-neutral-700 border-neutral-300 hover:border-blue-400'
      }">
      <span>${c.icon}</span>
      <span class="truncate">${c.id}</span>
    </button>
  `).join('');
}

function selectCatStamp(catId) {
  selectedCat = catId;
  renderCatStampButtons();
}

function openStampModal(presetMonthIdx = null, editId = null) {
  const modal = document.getElementById('stampModal');
  const slam = document.getElementById('stampSlamBadge');
  if (slam) {
    slam.classList.add('hidden');
    slam.classList.remove('flex');
  }

  document.getElementById('editMomentId').value = editId || '';
  const heading = document.getElementById('stampModalHeading');

  if (editId) {
    const found = state.moments.find(m => m.id === editId);
    if (found) {
      heading.textContent = 'EDIT MOMEN KENANGAN';
      selectedCat = found.category || 'Coffee Date';
      document.getElementById('inputMomentTitle').value = found.title || '';
      document.getElementById('inputMomentLocation').value = found.location || '';
      document.getElementById('inputMomentDate').value = found.date || `${state.activeYear}-01-15`;
      document.getElementById('inputMomentNote').value = found.note || '';
      tempUploadPhotos = Array.isArray(found.photos) ? [...found.photos] : [];
    }
  } else {
    heading.textContent = 'CAP MOMEN BARU';
    selectedCat = 'Coffee Date';
    document.getElementById('inputMomentTitle').value = '';
    document.getElementById('inputMomentLocation').value = '';
    document.getElementById('inputMomentNote').value = '';
    tempUploadPhotos = [];

    let mIdx = presetMonthIdx;
    if (mIdx === null && currentSpread >= SPREAD_FIRST_MONTH) {
      mIdx = currentSpread - SPREAD_FIRST_MONTH;
    }
    if (mIdx === null) {
      mIdx = new Date().getMonth();
    }
    const mm = String(Math.max(1, Math.min(12, mIdx + 1))).padStart(2, '0');
    document.getElementById('inputMomentDate').value = `${state.activeYear}-${mm}-15`;
  }

  renderCatStampButtons();
  renderMultiPhotoPreview();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeStampModal() {
  const modal = document.getElementById('stampModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function compressImageToDataUrl(file, maxW = 720, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleMultiPhotoUpload(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  for (const file of files) {
    try {
      const compressed = await compressImageToDataUrl(file, 720, 0.76);
      tempUploadPhotos.push(compressed);
    } catch (err) {
      showToast('⚠️', 'Salah satu gambar gagal diproses.');
    }
  }
  event.target.value = '';
  renderMultiPhotoPreview();
  showToast('📷', `${files.length} foto siap ditempel ke album!`);
}

function removeTempPhoto(idx) {
  tempUploadPhotos.splice(idx, 1);
  renderMultiPhotoPreview();
}

function renderMultiPhotoPreview() {
  const wrap = document.getElementById('multiPhotoPreviewWrap');
  const grid = document.getElementById('multiPhotoPreviewGrid');
  const lbl = document.getElementById('multiPhotoCountLabel');
  if (!wrap || !grid || !lbl) return;

  if (tempUploadPhotos.length === 0) {
    wrap.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }

  wrap.classList.remove('hidden');
  lbl.textContent = `${tempUploadPhotos.length} FOTO SIAP DITEMPEL`;
  grid.innerHTML = tempUploadPhotos.map((src, i) => `
    <div class="relative w-16 h-16 shrink-0 rounded-lg overflow-hidden border border-neutral-300 bg-white">
      <img src="${src}" alt="Preview ${i + 1}" class="w-full h-full object-cover" />
      <button type="button" onclick="removeTempPhoto(${i})"
        class="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white text-[9px] flex items-center justify-center">✕</button>
    </div>
  `).join('');
}

function submitMoment(event) {
  event.preventDefault();
  const editId = document.getElementById('editMomentId').value;
  const title = document.getElementById('inputMomentTitle').value.trim();
  const location = document.getElementById('inputMomentLocation').value.trim();
  const date = document.getElementById('inputMomentDate').value;
  const note = document.getElementById('inputMomentNote').value.trim();

  if (!title || !location || !date) {
    showToast('⚠️', 'Lengkapi judul, lokasi, dan tanggal terlebih dahulu.');
    return;
  }

  const parts = date.split('-');
  const yr = parseInt(parts[0], 10) || state.activeYear;
  const mIdx = Math.max(0, Math.min(11, (parseInt(parts[1], 10) || 1) - 1));

  if (!state.years.includes(yr)) {
    state.years.push(yr);
    state.years.sort((a, b) => a - b);
  }

  if (editId) {
    const idx = state.moments.findIndex(m => m.id === editId);
    if (idx !== -1) {
      state.moments[idx] = {
        ...state.moments[idx],
        year: yr,
        title,
        location,
        date,
        category: selectedCat,
        note,
        photos: [...tempUploadPhotos]
      };
    }
  } else {
    state.moments.push({
      id: 'm_' + Date.now(),
      year: yr,
      title,
      location,
      date,
      category: selectedCat,
      note,
      photos: [...tempUploadPhotos]
    });
  }

  state.activeYear = yr;
  saveState();

  // Play stamp slam animation before jumping to that month's spread
  const slam = document.getElementById('stampSlamBadge');
  if (slam) {
    slam.classList.remove('hidden');
    slam.classList.add('flex');
  }

  setTimeout(() => {
    closeStampModal();
    goToSpread(monthSpreadIndex(mIdx));
    stackOffset = 0;
    renderAll();
    showToast('🔖', editId ? `Momen "${title}" diperbarui!` : `Momen "${title}" tercetak di ${MONTHS_FULL[mIdx]} ${yr}!`);
  }, 520);
}

function deleteMoment(id) {
  const idx = state.moments.findIndex(m => m.id === id);
  if (idx === -1) return;
  const removed = state.moments[idx];
  state.moments.splice(idx, 1);
  saveState();
  renderAll();
  showToast('🗑', `Momen "${removed.title}" dihapus dari paspor.`);
}

/* ---------- VINTAGE CAMERA STUDIO MODAL (HALFTONE) ---------- */
function openCameraModal() {
  const modal = document.getElementById('cameraModal');
  document.getElementById('dotSizeSlider').value = state.profile.dotSize || 5;
  document.getElementById('dotSizeVal').textContent = `${state.profile.dotSize || 5}px`;
  document.getElementById('contrastSlider').value = state.profile.contrast || 1.15;
  document.getElementById('contrastVal').textContent = Number(state.profile.contrast || 1.15).toFixed(2);
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  renderHalftone(document.getElementById('cameraPreviewCanvas'));
}

function closeCameraModal() {
  const modal = document.getElementById('cameraModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function selectBuiltInPortrait(preset) {
  state.profile.photoDataUrl = null;
  state.profile.portraitPreset = preset;
  saveState();
  renderHalftone(document.getElementById('cameraPreviewCanvas'));
  renderAll();
  showToast('📷', 'Potret halftone diperbarui!');
}

async function handlePortraitUpload(event) {
  const file = (event.target.files || [])[0];
  if (!file) return;
  try {
    const compressed = await compressImageToDataUrl(file, 420, 0.8);
    state.profile.photoDataUrl = compressed;
    saveState();
    renderHalftone(document.getElementById('cameraPreviewCanvas'));
    renderAll();
    showToast('📸', 'Foto potret berhasil diubah ke gaya halftone biru!');
  } catch (err) {
    showToast('⚠️', 'Gagal memuat foto potret.');
  }
  event.target.value = '';
}

function updateHalftoneSliders() {
  const dot = Number(document.getElementById('dotSizeSlider').value);
  const contrast = Number(document.getElementById('contrastSlider').value);
  state.profile.dotSize = dot;
  state.profile.contrast = contrast;
  document.getElementById('dotSizeVal').textContent = `${dot}px`;
  document.getElementById('contrastVal').textContent = contrast.toFixed(2);
  saveState();
  renderHalftone(document.getElementById('cameraPreviewCanvas'));
  const mainCanvas = document.getElementById('portraitCanvas');
  if (mainCanvas) renderHalftone(mainCanvas);
}
