-- Cromoforte - Migration 0002: Configuracoes Editaveis, Midia Persistente, Depoimentos e Triagem B2B/Substrato

CREATE TABLE IF NOT EXISTS company_settings (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  whatsapp_e164 TEXT NOT NULL DEFAULT '5571991022674',
  phone_display TEXT NOT NULL DEFAULT '(71) 9 9102-2674',
  city_region TEXT NOT NULL DEFAULT 'Salvador - BA',
  accepts_national_shipping INTEGER NOT NULL DEFAULT 1,
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  business_hours TEXT NOT NULL DEFAULT '',
  about_history TEXT NOT NULL DEFAULT '',
  years_experience_label TEXT NOT NULL DEFAULT '',
  google_reviews_url TEXT NOT NULL DEFAULT '',
  google_rating_label TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media_blobs (
  stored_filename TEXT PRIMARY KEY NOT NULL,
  visibility TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_visibility ON media_blobs(visibility);

CREATE TABLE IF NOT EXISTS testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_role_or_city TEXT NOT NULL DEFAULT '',
  part_or_vehicle TEXT NOT NULL,
  service_title TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  quote_text TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_testimonials_active ON testimonials(is_active, sort_order);

ALTER TABLE quote_requests ADD COLUMN customer_segment TEXT NOT NULL DEFAULT 'automotivo_particular';
ALTER TABLE quote_requests ADD COLUMN substrate_material TEXT NOT NULL DEFAULT 'nao_sei';
ALTER TABLE quote_requests ADD COLUMN city_state TEXT NOT NULL DEFAULT '';
ALTER TABLE quote_requests ADD COLUMN company_document TEXT NOT NULL DEFAULT '';
