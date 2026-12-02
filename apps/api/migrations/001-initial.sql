CREATE TABLE users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('teacher','office','director','admin')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  must_change INTEGER NOT NULL DEFAULT 1 CHECK(must_change IN (0,1))
) STRICT;
CREATE TABLE sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL, seen INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE classes (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, grade TEXT NOT NULL, shift TEXT NOT NULL,
  year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100), archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1))
) STRICT;
CREATE TABLE links (
  teacher TEXT NOT NULL REFERENCES users(id), class_id TEXT NOT NULL REFERENCES classes(id),
  PRIMARY KEY(teacher,class_id)
) STRICT;
CREATE TABLE students (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1))
) STRICT;
CREATE TABLE enrollments (
  id TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES classes(id), started TEXT NOT NULL, ended TEXT,
  UNIQUE(id,student,class_id)
) STRICT;
CREATE UNIQUE INDEX current_enrollment ON enrollments(student) WHERE ended IS NULL;
CREATE INDEX roster ON enrollments(class_id,ended,student);
CREATE TABLE categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
) STRICT;
INSERT INTO categories(id,name) VALUES
 ('convivencia','Convivência'),('atraso','Atraso'),('frequencia','Frequência'),
 ('material','Material escolar'),('orientacao','Orientação pedagógica'),
 ('secretaria','Comunicação à secretaria'),('outros','Outros');
CREATE TABLE incidents (
  id TEXT PRIMARY KEY, request_key TEXT NOT NULL, request_hash TEXT NOT NULL, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES classes(id), enrollment TEXT NOT NULL,
  author TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL REFERENCES categories(id),
  happened TEXT NOT NULL, created TEXT NOT NULL, facts TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'registered' CHECK(state IN ('registered','review','following','closed')),
  version INTEGER NOT NULL DEFAULT 1, closed_at TEXT,
  FOREIGN KEY(enrollment,student,class_id) REFERENCES enrollments(id,student,class_id) ON DELETE CASCADE,
  UNIQUE(author,request_key)
) STRICT;
CREATE INDEX incidents_author ON incidents(author,created DESC);
CREATE INDEX incidents_class ON incidents(class_id,created DESC);
CREATE INDEX incidents_student ON incidents(student,created DESC);
CREATE INDEX incidents_created ON incidents(created DESC,id DESC);
CREATE INDEX incidents_status ON incidents(state,closed_at);
CREATE TABLE history (
  seq INTEGER PRIMARY KEY, incident TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  author TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('note','referral','request','correction','state')),
  body TEXT NOT NULL, previous TEXT, next TEXT
) STRICT;
CREATE INDEX history_incident ON history(incident,seq DESC);
CREATE TABLE audit (
  id TEXT PRIMARY KEY, actor TEXT REFERENCES users(id), action TEXT NOT NULL,
  target TEXT, created TEXT NOT NULL
) STRICT;
CREATE INDEX audit_age ON audit(created);
CREATE TABLE settings (key TEXT PRIMARY KEY, value INTEGER NOT NULL) STRICT;
