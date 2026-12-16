-- 1. Tabel Profil Paspor
CREATE TABLE IF NOT EXISTS passports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  partner_one TEXT NOT NULL DEFAULT 'Soleh',
  partner_two TEXT NOT NULL DEFAULT 'Alya',
  anniversary TEXT DEFAULT '18 SEP 2024',
  portrait_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabel Catatan / Refleksi Per Tahun & Bulan
CREATE TABLE IF NOT EXISTS passport_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_id UUID REFERENCES passports(id) ON DELETE CASCADE,
  year INT NOT NULL,
  monthly_notes JSONB DEFAULT '{}'::jsonb,
  UNIQUE(passport_id, year)
);

-- 3. Tabel Momen Kenangan (mendukung photo_urls array)
CREATE TABLE IF NOT EXISTS moments (
  id TEXT PRIMARY KEY,
  passport_id UUID REFERENCES passports(id) ON DELETE CASCADE,
  year INT NOT NULL,
  title TEXT NOT NULL,
  moment_date DATE NOT NULL,
  category TEXT NOT NULL,
  location TEXT,
  note TEXT,
  photo_urls TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Tabel Relasi Multi-Foto Per Momen
CREATE TABLE IF NOT EXISTS moment_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moment_id TEXT REFERENCES moments(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  caption TEXT,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_moments_year ON moments(passport_id, year);
CREATE INDEX IF NOT EXISTS idx_photos_moment ON moment_photos(moment_id);

-- 5. Row Level Security (Demo Publik)
ALTER TABLE passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE passport_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE moments ENABLE ROW LEVEL SECURITY;
ALTER TABLE moment_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public passports" ON passports FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public years" ON passport_years FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public moments" ON moments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public photos" ON moment_photos FOR ALL USING (true) WITH CHECK (true);

-- 6. Storage Bucket untuk Foto Polaroid & Potret
INSERT INTO storage.buckets (id, name, public)
VALUES ('passport-photos', 'passport-photos', true)
ON CONFLICT (id) DO NOTHING;
