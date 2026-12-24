import { auth } from "@clerk/nextjs/server";
import { and, desc, eq } from "drizzle-orm";
import { community, profiles as p, sightings as s } from "../../db";
import { rank } from "../../travel";

const failure = (message: string, status = 400) =>
  Response.json({ message }, { status });
const settings = {
  slug: p.slug,
  name: p.name,
  published: p.published,
  alerts: p.alerts,
};
async function current() {
  return process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
    ? (await auth()).userId
    : null;
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const db = await community();
  const fields = {
    serial: s.serial,
    amount: s.amount,
    city: s.city,
    date: s.date,
  };
  if (params.has("leaders")) {
    const rows = await db
      .select(fields)
      .from(s)
      .orderBy(desc(s.date), desc(s.created));
    return Response.json(
      rank(rows)
        .filter((r) => r.km > 0)
        .slice(0, 50),
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=60",
        },
      },
    );
  }
  const slug = params.get("profile");
  if (slug) {
    const [profile] = await db
      .select({ name: p.name })
      .from(p)
      .where(and(eq(p.slug, slug), eq(p.published, true)));
    if (!profile)
      return failure("This profile is private or unavailable.", 404);
    const notes = await db
      .select(fields)
      .from(s)
      .innerJoin(p, eq(s.author, p.author))
      .where(and(eq(p.slug, slug), eq(p.published, true)))
      .orderBy(desc(s.date), desc(s.created));
    return Response.json({ ...profile, notes });
  }
  const id = await current();
  if (!id) return failure("Sign in to manage your profile.", 401);
  const [profile] = await db.select(settings).from(p).where(eq(p.author, id));
  return Response.json({
    ...(profile ?? { name: "", published: false, alerts: false }),
    emailReady: Boolean(
      process.env.RESEND_API_KEY && process.env.NOTETRAIL_FROM,
    ),
  });
}
export async function POST(req: Request) {
  const author = await current();
  if (!author) return failure("Sign in to save your profile.", 401);
  const body = await req.json().catch(() => null);
  if (
    typeof body?.name !== "string" ||
    typeof body.published !== "boolean" ||
    typeof body.alerts !== "boolean"
  )
    return failure("Invalid settings.");
  const { published, alerts } = body;
  const name = body.name.trim();
  if ((published && !name) || name.length > 40)
    return failure("Enter a display name up to 40 characters.");
  const db = await community();
  const changes = { name, published, alerts };
  const [result] = await db
    .insert(p)
    .values({ ...changes, author, slug: crypto.randomUUID() })
    .onConflictDoUpdate({ target: p.author, set: changes })
    .returning(settings);
  return Response.json(result);
}
