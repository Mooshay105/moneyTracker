import { clerkClient } from "@clerk/nextjs/server";
import { and, eq, ne, lt } from "drizzle-orm";
import { community, profiles as p, sightings as s } from "./db";

export async function notifyFinders(
  serial: string,
  author: string,
  id: string,
  created: number,
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.NOTETRAIL_FROM;
  if (!key || !from) return;
  const db = await community();
  const recipients = await db
    .selectDistinct({ author: p.author, slug: p.slug })
    .from(p)
    .innerJoin(s, eq(p.author, s.author))
    .where(
      and(
        eq(s.serial, serial),
        ne(p.author, author),
        eq(p.alerts, true),
        lt(s.created, created),
      ),
    );
  const clerk = await clerkClient();
  for (const recipient of recipients) {
    try {
      const claim = await db.$client.execute({
        sql: "INSERT INTO alert_delivery(author,serial,sent) VALUES(?,?,?) ON CONFLICT(author,serial) DO UPDATE SET sent=excluded.sent WHERE sent<=excluded.sent-86400000",
        args: [recipient.author, serial, created],
      });
      if (!claim.rowsAffected) continue;
      const user = await clerk.users.getUser(recipient.author);
      const email = user.primaryEmailAddress;
      if (email?.verification?.status !== "verified") continue;
      const site =
        process.env.NOTETRAIL_URL || "https://note-trail.malcolmjh.com";
      const deliver = () =>
        fetch("https://api.resend.com/emails", {
          method: "POST",
          signal: AbortSignal.timeout(5000),
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            "Idempotency-Key": id + "-" + recipient.slug,
          },
          body: JSON.stringify({
            from,
            to: [email.emailAddress],
            subject: "Your note " + serial + " was spotted again",
            text:
              "Someone else logged a sighting of " +
              serial +
              ".\n\nView its journey: " +
              site +
              "/?note=" +
              serial +
              "\n\nManage email alerts: " +
              site +
              "/?settings=1",
          }),
        });
      let response = await deliver().catch(() => null);
      if (!response || response.status === 429 || response.status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, 1100));
        response = await deliver();
      }
      if (!response.ok)
        console.error("Resend rejected a sighting alert", response.status);
      if (recipients.length > 1)
        await new Promise((resolve) => setTimeout(resolve, 550));
    } catch {
      console.error("Could not deliver a sighting alert");
    }
  }
}
