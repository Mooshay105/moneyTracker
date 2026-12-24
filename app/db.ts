import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const sightings = sqliteTable("sightings", {
  id: text().primaryKey(),
  serial: text().notNull(),
  amount: integer().notNull(),
  city: text().notNull(),
  date: text().notNull(),
  story: text().notNull(),
  photo: text().notNull(),
  author: text().notNull(),
  created: integer().notNull(),
});
export function database() {
  return drizzle(
    createClient({
      url: process.env.TURSO_DATABASE_URL!,
      authToken: process.env.TURSO_AUTH_TOKEN,
    }),
  );
}

export const profiles = sqliteTable("profiles", {
  author: text().primaryKey(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  published: integer({ mode: "boolean" }).notNull(),
  alerts: integer({ mode: "boolean" }).notNull(),
});

let ready: Promise<void> | undefined;
export async function community() {
  const db = database();
  ready ??= db.$client
    .executeMultiple(
      `CREATE TABLE IF NOT EXISTS profiles (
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
`,
    )
    .catch((err) => {
      ready = undefined;
      throw err;
    });
  await ready;
  return db;
}
