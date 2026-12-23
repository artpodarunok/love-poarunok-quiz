BEGIN;
CREATE TABLE IF NOT EXISTS podarunok_quiz_leads (
  request_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  product text NOT NULL CHECK (product IN ('photo_canvas','paint_by_numbers','help_choose')),
  occasion text NOT NULL CHECK (occasion IN ('partner','family','friends','pet','self')),
  priority text NOT NULL CHECK (priority IN ('quality','price','deadline','photo')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  phone text NOT NULL CHECK (phone ~ '^\+380[1-9][0-9]{8}$'),
  contact_method text NOT NULL CHECK (contact_method IN ('viber','telegram','phone')),
  consent boolean NOT NULL CHECK (consent = TRUE)
);
CREATE INDEX IF NOT EXISTS podarunok_quiz_leads_created_idx
  ON podarunok_quiz_leads (created_at DESC);
COMMIT;
