# WeMemo — Couple Passport Wrapped (Soleh & Alya)

Aplikasi *recap* momen kebersamaan bergaya paspor interaktif dengan sampul paspor tertutup, lalu 14 *spread* (Paspor ID, Big Stats & Heatmap, serta halaman khusus Januari–Desember), tumpukan polaroid multi-foto, Mode Edit dengan pulpen animasi, dan dukungan sinkronisasi **Supabase PostgreSQL**.

## Struktur Folder

```text
wememo/
├── index.html            # Halaman utama & kerangka modal
├── css/
│   └── styles.css        # Desain Cutting Mat, buku 2.5D, polaroid & transisi Mode Edit
├── js/
│   ├── config.js         # Konstanta, ilustrasi bawaan & data awal
│   ├── state.js          # Penyimpanan lokal & Calculation Engine (statistik, MRZ, narasi)
│   ├── renderer.js       # Render Halftone Canvas, HUD, 14 spread & album polaroid
│   ├── modals.js         # Lightbox, Boarding Pass multi-foto, Studio Kamera & pulpen animasi
│   ├── supabase.js       # Integrasi REST API Supabase PostgreSQL
│   └── main.js           # Penggaris meja, shortcut keyboard (←/→, E, Esc) & init
├── supabase/
│   └── schema.sql        # Skema SQL tabel PostgreSQL & Storage bucket
└── README.md
```

## Menjalankan Lokal

Buka `index.html` langsung di browser, atau jalankan server statis:

```bash
python3 -m http.server 3000
```

Lalu buka `http://localhost:3000`.

## Shortcut Keyboard

- `←` / `→` — pindah tampilan: sampul → 14 spread (atau geser foto saat lightbox terbuka)
- `E` — aktif/nonaktif Mode Edit
- `Esc` — tutup modal

## Push ke GitHub (Muhamadsolehs/wememo)

```bash
git init
git add .
git commit -m "Initial commit: Modular WeMemo Couple Passport"
git branch -M main
git remote add origin https://github.com/Muhamadsolehs/wememo.git
git push -u origin main
```

## Deploy ke Vercel

1. Login ke [vercel.com](https://vercel.com) menggunakan GitHub.
2. Klik **Add New... → Project** lalu pilih repositori **wememo**.
3. Biarkan **Framework Preset** di `Other` (tanpa build command), lalu klik **Deploy**.

## Setup Database Supabase (Opsional)

1. Buat proyek baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
3. Di aplikasi, masuk ke **Mode Edit** → klik tombol status **LOKAL** di bar atas → masukkan **Project URL** dan **Anon Public Key**.
