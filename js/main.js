/* =========================================
   MAIN: RULERS, KEYBOARD SHORTCUTS & INIT
   ========================================= */
function initRulers() {
  const top = document.getElementById('rulerTop');
  const bot = document.getElementById('rulerBottom');
  if (top && bot) {
    top.innerHTML = '';
    bot.innerHTML = '';
    for (let i = 1; i <= 23; i++) {
      top.innerHTML += `<span>${i}</span>`;
      bot.innerHTML += `<span>${i}</span>`;
    }
  }
  const left = document.getElementById('rulerLeft');
  const right = document.getElementById('rulerRight');
  if (left && right) {
    left.innerHTML = '';
    right.innerHTML = '';
    for (let j = 1; j <= 10; j++) {
      left.innerHTML += `<span>${j}</span>`;
      right.innerHTML += `<span>${j}</span>`;
    }
  }
}

window.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);

  if (e.key === 'Escape') {
    closeLightbox();
    closeStampModal();
    closeCameraModal();
    closeSupabaseModal();
    return;
  }

  if (typing) return;

  const lightboxOpen = !document.getElementById('lightboxModal').classList.contains('hidden');
  if (lightboxOpen) {
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    if (e.key === 'ArrowRight') stepLightbox(1);
    return;
  }

  if (e.key === 'ArrowLeft') changeSpread(-1);
  else if (e.key === 'ArrowRight') changeSpread(1);
  else if (e.key === 'e' || e.key === 'E') toggleEditMode();
});

window.onload = function () {
  initRulers();
  loadSupabaseConfig();
  renderAll();
};
