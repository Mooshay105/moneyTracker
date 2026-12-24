import { auth } from "@clerk/nextjs/server";
import { after } from "next/server";
import { notifyFinders } from "../../notifications";
import { and, desc, eq, sql } from "drizzle-orm";
import { community, profiles as p, sightings as s } from "../../db";
import { normalize, validate, valid } from "../../model";

const error = (message: string, status = 400) =>
  Response.json({ message }, { status });
export async function GET(req: Request) {
  const serial = normalize(new URL(req.url).searchParams.get("serial") || "");
  if (serial && !valid(serial)) return error("Invalid serial number.");
  const db = await community();
  const rows = await db
    .select({
      id: s.id,
      profile: p.slug,
      alias: p.name,
      serial: s.serial,
      amount: s.amount,
      city: s.city,
      date: s.date,
      story: s.story,
      photo: sql<string>`case when photo='' then '' else '/api/photos/' || id end`,
    })
    .from(s)
    .leftJoin(p, and(eq(s.author, p.author), eq(p.published, true)))
    .where(serial ? eq(s.serial, serial) : undefined)
    .orderBy(desc(s.date), desc(s.created))
    .limit(serial ? -1 : 60);
  return Response.json(rows);
}
export async function POST(req: Request) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
    return error("Sign-in unavailable.", 503);
  const { userId } = await auth();
  if (!userId) return error("Sign in to log a note.", 401);
  const body = await req.json().catch(() => null);
  if (
    !body ||
    !["serial", "city", "date", "story", "photo"].every(
      (k) => typeof body[k] === "string",
    )
  )
    return error("Invalid sighting.");
  const { serial, city, date, amount, story, photo } = body;
  const entry = {
    id: crypto.randomUUID(),
    serial: normalize(serial),
    city: city.trim(),
    date,
    amount,
    story,
    photo,
  };
  const problem = validate(entry);
  if (problem) return error(problem);
  const created = Date.now();
  const db = await community();
  try {
    await db.insert(s).values({ ...entry, author: userId, created });
  } catch (e) {
    if (String((e as Error).cause).includes("Submission limit"))
      return error("Please wait a minute before adding more sightings.", 429);
    if (String((e as Error).cause).includes("Denomination mismatch"))
      return error("This serial already has a different denomination.", 409);
    throw e;
  }
  after(() => notifyFinders(entry.serial, userId, entry.id, created));
  return Response.json({
    ...entry,
    photo: photo ? "/api/photos/" + entry.id : "",
  });
}
