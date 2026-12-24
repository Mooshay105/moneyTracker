import { eq } from "drizzle-orm";
import { database, sightings } from "../../../db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const [row] = await database()
    .select({ photo: sightings.photo })
    .from(sightings)
    .where(eq(sightings.id, (await params).id));
  if (!row?.photo) return new Response(null, { status: 404 });
  return new Response(Buffer.from(row.photo.split(",")[1], "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public,max-age=86400",
    },
  });
}
