ALTER TABLE users ADD COLUMN temporary_until INTEGER;
UPDATE users SET temporary_until=0 WHERE must_change=1;
