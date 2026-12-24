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
CREATE TABLE IF NOT EXISTS profiles (
 author TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 published INTEGER NOT NULL DEFAULT 0, alerts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS author_history ON sightings(author,date DESC,created DESC);

CREATE TABLE IF NOT EXISTS alert_delivery (
 author TEXT NOT NULL, serial TEXT NOT NULL, sent INTEGER NOT NULL,
 PRIMARY KEY(author,serial)
);
CREATE INDEX IF NOT EXISTS submission_time ON sightings(author,created);
CREATE TRIGGER IF NOT EXISTS submission_limit BEFORE INSERT ON sightings
WHEN (SELECT count(*) FROM sightings WHERE author=NEW.author AND created>NEW.created-60000)>=10
BEGIN SELECT RAISE(ABORT,'Submission limit'); END;
