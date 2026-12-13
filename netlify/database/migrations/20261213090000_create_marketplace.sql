CREATE TABLE marketplace_listings (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('co', 'pro')),
  listing jsonb NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  skipper_review text NOT NULL DEFAULT 'pending' CHECK (skipper_review IN ('pending', 'approved', 'rejected')),
  boat_review text NOT NULL DEFAULT 'pending' CHECK (boat_review IN ('pending', 'approved', 'rejected')),
  operator_review text NOT NULL DEFAULT 'not_applicable' CHECK (operator_review IN ('not_applicable', 'pending', 'approved', 'rejected')),
  lifecycle text NOT NULL DEFAULT 'planned' CHECK (lifecycle IN ('planned', 'underway', 'completed', 'cancelled')),
  position jsonb,
  position_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketplace_listings_public_idx ON marketplace_listings (lifecycle, updated_at DESC)
  WHERE skipper_review = 'approved' AND boat_review = 'approved' AND (mode = 'co' OR operator_review = 'approved');
CREATE INDEX marketplace_listings_owner_idx ON marketplace_listings (owner_id, updated_at DESC);
CREATE TABLE marketplace_review_events (
  id bigserial PRIMARY KEY,
  listing_id uuid NOT NULL REFERENCES marketplace_listings(id),
  reviewer_id text NOT NULL,
  subject text NOT NULL CHECK (subject IN ('skipper', 'boat', 'operator')),
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
