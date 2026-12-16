/* =========================================
   STATE: STORAGE & CALCULATION ENGINE
   ========================================= */
let state = loadState();
let currentSpread = 0; // 0 = Sampul, 1 = Paspor, 2 = Stats, 3..14 = Jan..Des
let editMode = false;  // Default: View Mode (clean)
let penActive = false; // Animated fountain pen inline writing
let selectedCat = 'Coffee Date';
let tempUploadPhotos = [];
let monthViewMode = 'stack'; // 'stack' or 'grid'
let stackOffset = 0;
let activeMonthPhotoList = [];
let activeLightboxIdx = 0;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.profile && Array.isArray(parsed.moments)) {
        // Older saves may miss newer fields
        parsed.profile = Object.assign({}, getDefaultData().profile, parsed.profile);
        parsed.monthlyNotes = parsed.monthlyNotes || {};
        parsed.years = Array.isArray(parsed.years) && parsed.years.length ? parsed.years : [parsed.activeYear || 2026];
        return parsed;
      }
    }
  } catch (e) {}
  return getDefaultData();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    showToast('⚠️', 'Penyimpanan lokal hampir penuh. Hubungkan Supabase untuk foto lebih banyak.');
  }
}

/* =========================================
   CALCULATION ENGINE
   ========================================= */
function computeStats() {
  const yr = Number(state.activeYear);
  const moments = state.moments
    .filter(m => Number(m.year) === yr)
    .sort((a, b) => a.date.localeCompare(b.date));

  const total = moments.length;
  const activeDays = new Set(moments.map(m => m.date)).size;
  const totalPhotos = moments.reduce((acc, m) => acc + (Array.isArray(m.photos) ? m.photos.length : 0), 0);

  const monthly = Array.from({ length: 12 }, (_, idx) => ({
    idx, short: MONTHS_SHORT[idx], full: MONTHS_FULL[idx], moments: [], photos: [], daysMap: {}
  }));

  moments.forEach(m => {
    const parts = (m.date || '').split('-');
    if (parts.length === 3) {
      const mi = parseInt(parts[1], 10) - 1;
      const dn = parseInt(parts[2], 10);
      if (mi >= 0 && mi < 12) {
        monthly[mi].moments.push(m);
        monthly[mi].daysMap[dn] = (monthly[mi].daysMap[dn] || 0) + 1;
        const mPhotos = Array.isArray(m.photos) ? m.photos : [];
        mPhotos.forEach((src, pIdx) => {
          monthly[mi].photos.push({
            src,
            momentId: m.id,
            title: m.title,
            date: m.date,
            location: m.location,
            category: m.category,
            note: m.note,
            photoIndex: pIdx + 1
          });
        });
      }
    }
  });

  let busiest = null, maxM = 0;
  monthly.forEach(b => { if (b.moments.length > maxM) { maxM = b.moments.length; busiest = b; } });
  const firstActive = monthly.find(b => b.moments.length > 0) || null;

  const catMap = {};
  moments.forEach(m => { const c = m.category || 'Spesial'; catMap[c] = (catMap[c] || 0) + 1; });
  const categories = Object.entries(catMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);

  // Narrative
  let summary = `Lembaran ${yr} masih kosong. Klik tombol Stempel Karet di kiri untuk mulai mencatat kenangan!`;
  if (total > 0 && firstActive && busiest) {
    summary = `Dimulai di ${firstActive.full} dengan ${activeDays} hari kebersamaan & ${totalPhotos} foto. ${busiest.full} adalah bulan paling ramai kalian.`;
  }

  let narrative = `Klik stempel bulan mana saja di atas untuk membuka halaman jurnal & tumpukan polaroid bulan tersebut.`;
  if (total > 0) {
    for (let i = 1; i < 11; i++) {
      if (monthly[i].moments.length === 0 && monthly[i - 1].moments.length > 0 && monthly[i + 1].moments.length >= 2) {
        narrative = `${monthly[i].full} sempat jeda sejenak. Di ${monthly[i + 1].full} kalian kembali dengan ${monthly[i + 1].moments.length} momen manis!`;
        break;
      }
    }
  }

  // Dynamic Foil Badge
  let badge = { top: 'NEW CHAPTER', main: 'FRESH START', sub: `${yr} EDITION` };
  if (total > 0 && categories.length > 0) {
    const top = categories[0].name;
    if (top === 'Coffee Date') badge = { top: 'CAFFEINE CLUB', main: 'COFFEE SOULMATES', sub: `${yr} AWARD` };
    else if (top === 'Kuliner') badge = { top: 'TASTE EXPLORER', main: 'CERTIFIED FOODIES', sub: `${yr} AWARD` };
    else if (top === 'Roadtrip') badge = { top: 'WANDERLUST', main: 'SOULMATE EXPLORER', sub: `${yr} AWARD` };
    else badge = { top: 'MEMORY KEEPER', main: 'MOMENT COLLECTOR', sub: `${yr} AWARD` };
  }

  // MRZ Code
  const clean = s => (s || 'LOVE').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) || 'LOVE';
  const p1 = clean(state.profile.partner1);
  const p2 = clean(state.profile.partner2);
  const pk = busiest ? busiest.short : '---';
  const mrz1 = `P<IDN<${p1}<<${p2}<YEAR<${yr}`.padEnd(38, '<').slice(0, 38);
  const mrz2 = `${p1[0]}${p2[0]}${yr}<<${String(total).padStart(2, '0')}M<<PEAK<${pk}`.padEnd(36, '<').slice(0, 36) + String(yr).slice(-2);

  // XP & Level
  const xp = total * 15 + totalPhotos * 5;
  const level = Math.min(12, Math.floor(xp / 60) + 1);
  const xpPct = Math.min(100, Math.max(10, ((xp % 60) / 60) * 100));

  return { yr, moments, total, activeDays, totalPhotos, monthly, busiest, categories, summary, narrative, badge, mrz1, mrz2, level, xpPct };
}
