CREATE INDEX incidents_happened ON incidents(happened);
CREATE INDEX audit_target ON audit(target) WHERE target IS NOT NULL;
CREATE INDEX sessions_seen ON sessions(seen);
