/* =========================================
   SUPABASE POSTGRESQL CARTRIDGE MODAL
   ========================================= */
function loadSupabaseConfig() {
  try {
    const raw = localStorage.getItem(SB_CONF_KEY);
    if (raw) {
      const cfg = JSON.parse(raw);
      if (cfg && cfg.url && cfg.key) {
        document.getElementById('sbUrlInput').value = cfg.url;
        document.getElementById('sbKeyInput').value = cfg.key;
        updateDbBadge(true);
        return cfg;
      }
    }
  } catch (e) {}
  updateDbBadge(false);
  return null;
}

function updateDbBadge(connected) {
  const dot = document.getElementById('dbStatusDot');
  const txt = document.getElementById('dbStatusText');
  if (!dot || !txt) return;
  if (connected) {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]';
    txt.textContent = 'CLOUD';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]';
    txt.textContent = 'LOKAL';
  }
}

function openSupabaseModal() {
  loadSupabaseConfig();
  const modal = document.getElementById('supabaseModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeSupabaseModal() {
  const modal = document.getElementById('supabaseModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function switchSbTab(tab) {
  const isConnect = tab === 'connect';
  document.getElementById('sbPanelConnect').classList.toggle('hidden', !isConnect);
  document.getElementById('sbPanelSql').classList.toggle('hidden', isConnect);
  document.getElementById('sbTabConnect').className = isConnect
    ? 'py-1.5 rounded-lg bg-emerald-500 text-neutral-950 font-mono-hud text-[10.5px] font-bold uppercase'
    : 'py-1.5 rounded-lg bg-white/5 text-neutral-300 hover:bg-white/10 font-mono-hud text-[10.5px] font-bold uppercase';
  document.getElementById('sbTabSql').className = !isConnect
    ? 'py-1.5 rounded-lg bg-emerald-500 text-neutral-950 font-mono-hud text-[10.5px] font-bold uppercase'
    : 'py-1.5 rounded-lg bg-white/5 text-neutral-300 hover:bg-white/10 font-mono-hud text-[10.5px] font-bold uppercase';
}

async function syncSupabase(direction) {
  const url = document.getElementById('sbUrlInput').value.trim().replace(/\/$/, '');
  const key = document.getElementById('sbKeyInput').value.trim();
  if (!url || !key) {
    showToast('⚠️', 'Isi Supabase Project URL dan Anon Public Key terlebih dahulu.');
    return;
  }

  localStorage.setItem(SB_CONF_KEY, JSON.stringify({ url, key }));
  updateDbBadge(true);

  const headers = {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Prefer': 'resolution=merge-duplicates,return=representation'
  };
  const slug = 'soleh-alya-passport';

  try {
    if (direction === 'push') {
      showToast('☁️', 'Menyimpan paspor ke Supabase PostgreSQL...');
      const pRes = await fetch(`${url}/rest/v1/passports?on_conflict=slug`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          slug,
          partner_one: state.profile.partner1,
          partner_two: state.profile.partner2,
          anniversary: state.profile.anniversary,
          portrait_url: state.profile.photoDataUrl
        })
      });
      if (!pRes.ok) throw new Error('Tabel passports belum dibuat atau kredensial tidak valid.');
      const [passport] = await pRes.json();

      if (state.moments.length > 0 && passport && passport.id) {
        const payload = state.moments.map(m => ({
          id: m.id,
          passport_id: passport.id,
          year: Number(m.year),
          title: m.title,
          moment_date: m.date,
          category: m.category,
          location: m.location,
          note: m.note,
          photo_urls: Array.isArray(m.photos) ? m.photos : []
        }));
        const mRes = await fetch(`${url}/rest/v1/moments?on_conflict=id`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        if (!mRes.ok) throw new Error('Gagal menyimpan daftar momen ke Supabase.');
      }
      showToast('✅', 'Berhasil tersinkron ke Supabase Cloud!');
    } else {
      showToast('☁️', 'Menarik data dari Supabase PostgreSQL...');
      const pRes = await fetch(`${url}/rest/v1/passports?slug=eq.${slug}&select=*`, { headers });
      if (!pRes.ok) throw new Error('Gagal terhubung ke Supabase.');
      const passports = await pRes.json();
      if (!passports.length) {
        showToast('ℹ️', 'Belum ada data di cloud. Klik \"Simpan ke Cloud\" dulu.');
        return;
      }
      const passport = passports[0];
      state.profile.partner1 = passport.partner_one || state.profile.partner1;
      state.profile.partner2 = passport.partner_two || state.profile.partner2;
      state.profile.anniversary = passport.anniversary || state.profile.anniversary;
      if (passport.portrait_url) state.profile.photoDataUrl = passport.portrait_url;

      const mRes = await fetch(`${url}/rest/v1/moments?passport_id=eq.${passport.id}&select=*`, { headers });
      if (mRes.ok) {
        const rows = await mRes.json();
        state.moments = rows.map(r => ({
          id: r.id,
          year: Number(r.year),
          title: r.title,
          date: r.moment_date,
          category: r.category,
          location: r.location || '',
          note: r.note || '',
          photos: Array.isArray(r.photo_urls) ? r.photo_urls : []
        }));
        const yrs = new Set([...state.years, ...state.moments.map(m => m.year)]);
        state.years = Array.from(yrs).sort((a, b) => a - b);
      }
      saveState();
      renderAll();
      showToast('✅', 'Data berhasil ditarik dari Supabase!');
    }
  } catch (err) {
    showToast('⚠️', err.message || 'Koneksi Supabase gagal. Pastikan SQL sudah dijalankan.');
  }
}

function disconnectSupabase() {
  localStorage.removeItem(SB_CONF_KEY);
  document.getElementById('sbUrlInput').value = '';
  document.getElementById('sbKeyInput').value = '';
  updateDbBadge(false);
  showToast('💾', 'Kembali ke Mode Penyimpanan Lokal.');
}

function copySqlSchema() {
  const codeEl = document.getElementById('sqlSchemaCode');
  if (!codeEl) return;
  const ta = document.createElement('textarea');
  ta.value = codeEl.textContent;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('📋', 'Skema SQL PostgreSQL berhasil disalin!');
  } catch (e) {
    showToast('⚠️', 'Salin manual teks SQL di dalam kotak.');
  }
  ta.remove();
}
