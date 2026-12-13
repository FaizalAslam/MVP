-- Operator test conditions are separate from the actual appointment records.
CREATE TABLE demo_scenarios (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  generation INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  no_slots INTEGER NOT NULL DEFAULT 0 CHECK (no_slots IN (0,1)),
  pause_updates INTEGER NOT NULL DEFAULT 0 CHECK (pause_updates IN (0,1)),
  next_outcome TEXT NOT NULL DEFAULT 'unanswered' CHECK (next_outcome IN ('unanswered','answered','busy','failed'))
) STRICT;
INSERT INTO demo_scenarios(singleton) VALUES (1);
ALTER TABLE replacement_provider_settings ADD COLUMN scenario TEXT NOT NULL DEFAULT 'normal'
  CHECK (scenario IN ('normal','busy','out_of_area','late_16'));
CREATE INDEX booking_events ON domain_events(booking_id,occurred_at);
