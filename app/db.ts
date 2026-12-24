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
