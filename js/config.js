/* =========================================
   CONFIG: CONSTANTS, STARTER DATA & HELPERS
   ========================================= */
const STORAGE_KEY = 'couple_passport_14spreads_soleh_alya_v1';
const SB_CONF_KEY = 'couple_passport_14spreads_sb_v1';

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const CATEGORIES = [
  { id: 'Coffee Date', icon: '☕' },
  { id: 'Roadtrip', icon: '🚗' },
  { id: 'Kuliner', icon: '🍜' },
  { id: 'Nonton', icon: '🎬' },
  { id: 'Deep Talk', icon: '🌙' },
  { id: 'Spesial', icon: '✨' }
];

/* Spread order: 0 = closed cover, 1 = passport ID, 2 = stats, 3..14 = JAN..DES */
const SPREAD_COVER = 0;
const SPREAD_PASSPORT = 1;
const SPREAD_STATS = 2;
const SPREAD_FIRST_MONTH = 3;
const TOTAL_SPREADS = 15;
function monthSpreadIndex(monthIdx) { return monthIdx + SPREAD_FIRST_MONTH; }

/* Escape text before inserting user content into innerHTML */
function escHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* Aesthetic SVG Data-URI Photo Illustrations for Preloaded Memories */
function makeIllustration(type, label) {
  const themes = {
    coffee: `<rect width="320" height="240" fill="#f3e5d8"/><circle cx="250" cy="55" r="34" fill="#fbbf24" opacity="0.35"/><rect x="0" y="165" width="320" height="75" fill="#d6b89c"/><rect x="78" y="112" width="54" height="58" rx="8" fill="#ffffff" stroke="#78350f" stroke-width="4"/><path d="M132 124 C148 124 148 152 132 152" fill="none" stroke="#78350f" stroke-width="4"/><rect x="182" y="118" width="54" height="52" rx="8" fill="#1e3a8a" stroke="#0f172a" stroke-width="4"/><path d="M236 128 C250 128 250 152 236 152" fill="none" stroke="#0f172a" stroke-width="4"/><path d="M98 96 Q104 82 98 70 M112 98 Q118 84 112 72 M205 102 Q211 88 205 76" stroke="#b45309" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    sunset: `<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e3a8a"/><stop offset="55%" stop-color="#f26d68"/><stop offset="100%" stop-color="#fde68a"/></linearGradient></defs><rect width="320" height="240" fill="url(#g1)"/><circle cx="160" cy="145" r="46" fill="#fef08a"/><path d="M0 165 Q80 132 160 158 T320 150 L320 240 L0 240 Z" fill="#1e293b"/><path d="M0 192 Q110 172 220 195 T320 185 L320 240 L0 240 Z" fill="#0f172a"/>`,
    roadtrip: `<rect width="320" height="240" fill="#bae6fd"/><circle cx="72" cy="52" r="24" fill="#fef08a"/><path d="M0 148 L75 88 L155 142 L235 78 L320 148 Z" fill="#15803d"/><path d="M0 155 L320 155 L320 240 L0 240 Z" fill="#475569"/><polygon points="145,155 175,155 210,240 110,240" fill="#1e293b"/><line x1="160" y1="164" x2="160" y2="235" stroke="#facc15" stroke-width="4" stroke-dasharray="12 10"/>`,
    cinema: `<rect width="320" height="240" fill="#18181b"/><rect x="36" y="28" width="248" height="122" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="4"/><circle cx="160" cy="89" r="26" fill="#f26d68" opacity="0.85"/><polygon points="153,76 175,89 153,102" fill="#ffffff"/><rect x="65" y="176" width="84" height="36" rx="4" fill="#f26d68"/><rect x="171" y="176" width="84" height="36" rx="4" fill="#3b82f6"/>`,
    ramen: `<rect width="320" height="240" fill="#fef3c7"/><circle cx="160" cy="130" r="78" fill="#1e293b"/><circle cx="160" cy="130" r="66" fill="#f59e0b"/><circle cx="132" cy="116" r="18" fill="#ffffff"/><circle cx="132" cy="116" r="9" fill="#f97316"/><rect x="164" y="102" width="38" height="22" rx="10" fill="#fda4af"/><circle cx="168" cy="152" r="14" fill="#22c55e"/><line x1="210" y1="44" x2="145" y2="120" stroke="#78350f" stroke-width="6" stroke-linecap="round"/><line x1="228" y1="54" x2="162" y2="128" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>`,
    night: `<rect width="320" height="240" fill="#0f172a"/><circle cx="245" cy="54" r="22" fill="#fef08a"/><circle cx="255" cy="48" r="18" fill="#0f172a"/><circle cx="62" cy="48" r="2.5" fill="#fff"/><circle cx="122" cy="36" r="2" fill="#fff"/><circle cx="184" cy="64" r="2.5" fill="#fff"/><circle cx="94" cy="82" r="2" fill="#fff"/><rect x="28" y="142" width="46" height="98" fill="#1e293b"/><rect x="82" y="114" width="54" height="126" fill="#334155"/><rect x="148" y="132" width="58" height="108" fill="#1e293b"/><rect x="218" y="104" width="66" height="136" fill="#334155"/><rect x="96" y="128" width="10" height="10" fill="#fde047"/><rect x="114" y="148" width="10" height="10" fill="#fde047"/><rect x="234" y="122" width="12" height="12" fill="#fde047"/>`,
    anniv: `<rect width="320" height="240" fill="#ffe4e6"/><rect x="92" y="132" width="136" height="62" rx="10" fill="#92400e"/><rect x="92" y="132" width="136" height="20" rx="8" fill="#fbcfe8"/><rect x="155" y="96" width="10" height="36" rx="2" fill="#3b82f6"/><ellipse cx="160" cy="88" rx="7" ry="12" fill="#facc15"/><circle cx="72" cy="70" r="10" fill="#f26d68" opacity="0.5"/><circle cx="248" cy="62" r="14" fill="#2347d8" opacity="0.35"/>`
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">${themes[type] || themes.coffee}<rect x="10" y="206" width="112" height="22" rx="4" fill="rgba(0,0,0,0.45)"/><text x="18" y="221" font-family="monospace" font-size="10" font-weight="bold" fill="#ffffff">${label}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function getDefaultData() {
  return {
    profile: {
      partner1: 'Soleh',
      partner2: 'Alya',
      anniversary: '18 SEP 2024',
      portraitPreset: 'couple',
      photoDataUrl: null,
      dotSize: 5,
      contrast: 1.15
    },
    activeYear: 2026,
    years: [2025, 2026, 2027],
    monthlyNotes: {
      '2026-8': 'Bulan paling spesial di 2026 — dari roadtrip pagi ke Subang sampai merayakan anniversary ke-2 kita!'
    },
    moments: [
      // === 2025 STARTER MEMORIES ===
      { id: 'm25_1', year: 2025, title: 'Kopi Pertama Tahun Baru', date: '2025-01-19', category: 'Coffee Date', location: 'Bandung', note: 'Menulis harapan kecil sambil menikmati hujan sore.', photos: [makeIllustration('coffee', 'JAN 2025')] },
      { id: 'm25_2', year: 2025, title: 'Roadtrip Kebun Teh Ciater', date: '2025-08-17', category: 'Roadtrip', location: 'Subang', note: 'Udara sejuk pagi hari dan foto polaroid di kebun teh.', photos: [makeIllustration('roadtrip', 'CIATER'), makeIllustration('sunset', 'SORE')] },
      { id: 'm25_3', year: 2025, title: 'Anniversary Pertama Kita', date: '2025-09-18', category: 'Spesial', location: 'Bandung', note: 'Makan malam sederhana penuh syukur dan doa.', photos: [makeIllustration('anniv', 'ANNIV #1')] },

      // === 2026 RICH MEMORIES (Feb & Mei sengaja kosong; Sep puncak 4 momen + multi-foto!) ===
      { id: 'm26_1', year: 2026, title: 'Sarapan & Resolusi 2026', date: '2026-01-10', category: 'Coffee Date', location: 'Bandung', note: 'Bikin bucket list tempat yang mau dikunjungi bareng.', photos: [makeIllustration('coffee', 'BRAGA AM'), makeIllustration('ramen', 'SARAPAN')] },
      { id: 'm26_2', year: 2026, title: 'Nonton Film Indie Malam Minggu', date: '2026-03-14', category: 'Nonton', location: 'Bandung', note: 'Debat seru soal ending filmnya sampai parkiran.', photos: [makeIllustration('cinema', 'BIOSKOP')] },
      { id: 'm26_3', year: 2026, title: 'Ngopi Sore Hujan di Braga', date: '2026-04-05', category: 'Coffee Date', location: 'Bandung', note: 'Berbagi payung kecil dan menikmati aroma kopi hangat.', photos: [makeIllustration('coffee', 'HUJAN'), makeIllustration('night', 'BRAGA')] },
      { id: 'm26_4', year: 2026, title: 'Kuliner Ramen Hangat', date: '2026-04-25', category: 'Kuliner', location: 'Bandung', note: 'Antre 30 menit tapi kuahnya benar-benar sepadan.', photos: [makeIllustration('ramen', 'RAMEN')] },
      { id: 'm26_5', year: 2026, title: 'Roadtrip Kabut ke Lembang', date: '2026-06-07', category: 'Roadtrip', location: 'Lembang', note: 'Jagung bakar hangat dan playlist nostalgia di mobil.', photos: [makeIllustration('roadtrip', 'LEMBANG'), makeIllustration('sunset', 'SENJA')] },
      { id: 'm26_6', year: 2026, title: 'Deep Talk di Bawah Bintang', date: '2026-06-21', category: 'Deep Talk', location: 'Bandung', note: 'Cerita panjang soal mimpi-mimpi kecil kita ke depan.', photos: [makeIllustration('night', 'STARGAZE')] },
      { id: 'm26_7', year: 2026, title: 'Akhir Pekan ke Jakarta', date: '2026-07-18', category: 'Roadtrip', location: 'Jakarta', note: 'Jalan kaki di taman kota dan mampir toko buku.', photos: [makeIllustration('night', 'JAKARTA'), makeIllustration('coffee', 'KEDAI')] },
      { id: 'm26_8', year: 2026, title: 'Ngopi & Main Boardgame', date: '2026-08-15', category: 'Coffee Date', location: 'Bandung', note: 'Soleh menang tipis 3-2, Alya langsung minta rematch!', photos: [makeIllustration('coffee', 'BOARDGAME')] },

      // SEPTEMBER 2026 (BUSIEST MONTH: 4 moments, 7 total photos!)
      { id: 'm26_9', year: 2026, title: 'Roadtrip Pagi ke Subang', date: '2026-09-05', category: 'Roadtrip', location: 'Subang', note: 'Berangkat jam 6 pagi, mampir kebun teh dan minum teh hangat.', photos: [makeIllustration('roadtrip', 'SUBANG'), makeIllustration('sunset', 'GOLDEN HR')] },
      { id: 'm26_10', year: 2026, title: 'Kopi Pagi & Croissant Hangat', date: '2026-09-12', category: 'Coffee Date', location: 'Bandung', note: 'Spot favorit baru dengan sinar matahari pagi.', photos: [makeIllustration('coffee', 'CROISSANT')] },
      { id: 'm26_11', year: 2026, title: 'Anniversary Ke-2 Soleh & Alya', date: '2026-09-18', category: 'Spesial', location: 'Bandung', note: 'Kue cokelat favorit, tukar surat, dan doa terbaik untuk kita.', photos: [makeIllustration('anniv', 'ANNIV #2'), makeIllustration('sunset', 'DINNER')] },
      { id: 'm26_12', year: 2026, title: 'Kuliner Malam Pasar Baru', date: '2026-09-27', category: 'Kuliner', location: 'Jakarta', note: 'Cicip 4 jajanan berbeda dalam satu malam.', photos: [makeIllustration('ramen', 'KULINER'), makeIllustration('night', 'MALAM')] },

      { id: 'm26_13', year: 2026, title: 'Nonton Bioskop Dadakan', date: '2026-10-18', category: 'Nonton', location: 'Bandung', note: 'Keputusan spontan jam 7 malam yang super seru.', photos: [makeIllustration('cinema', 'MIDNIGHT')] },
      { id: 'm26_14', year: 2026, title: 'Makan Malam Penutup Tahun', date: '2026-11-28', category: 'Kuliner', location: 'Bandung', note: 'Merayakan semua pencapaian dan tawa di 2026.', photos: [makeIllustration('ramen', 'FEAST')] },
      { id: 'm26_15', year: 2026, title: 'Senja Desember di Dago', date: '2026-12-12', category: 'Deep Talk', location: 'Bandung', note: 'Menutup tahun 2026 dengan hati penuh rasa syukur.', photos: [makeIllustration('sunset', 'DES 2026'), makeIllustration('night', 'CITY LIGHT')] }
    ]
  };
}
