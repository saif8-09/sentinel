CREATE TABLE dependencies (
  resource_id BIGINT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  depends_on_id BIGINT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  PRIMARY KEY (resource_id, depends_on_id),
  CHECK (resource_id <> depends_on_id)
);
ALTER TABLE incidents ADD COLUMN root_incident_id BIGINT;
ALTER TABLE incidents ADD COLUMN notified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE incidents ADD COLUMN notify_after TIMESTAMPTZ NOT NULL DEFAULT now();
UPDATE incidents SET notified = TRUE;
