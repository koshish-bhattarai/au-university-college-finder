CREATE TABLE IF NOT EXISTS providers (
  provider_code text PRIMARY KEY,
  provider_name text NOT NULL,
  trading_name text,
  institution_type text,
  institution_capacity integer,
  website text,
  city text,
  state text,
  postcode text,
  course_count integer NOT NULL DEFAULT 0,
  active_course_count integer NOT NULL DEFAULT 0,
  course_level_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  snapshot_date date NOT NULL
);

CREATE INDEX IF NOT EXISTS providers_state_idx ON providers (state);
CREATE INDEX IF NOT EXISTS providers_institution_type_idx ON providers (institution_type);
CREATE INDEX IF NOT EXISTS providers_name_lower_idx ON providers (lower(provider_name));
