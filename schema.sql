CREATE TABLE IF NOT EXISTS sightings (
 id TEXT PRIMARY KEY, serial TEXT NOT NULL, amount INTEGER NOT NULL,
 city TEXT NOT NULL, date TEXT NOT NULL, story TEXT NOT NULL,
 photo TEXT NOT NULL, author TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS history ON sightings(serial,date DESC,created DESC);
CREATE INDEX IF NOT EXISTS recent ON sightings(date DESC,created DESC);
CREATE TRIGGER IF NOT EXISTS denomination BEFORE INSERT ON sightings
WHEN EXISTS(SELECT 1 FROM sightings WHERE serial=NEW.serial AND amount<>NEW.amount)
BEGIN SELECT RAISE(ABORT,'Denomination mismatch'); END;
