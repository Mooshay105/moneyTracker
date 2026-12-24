# NoteTrail

Track community sightings of New Zealand banknotes with two letters and eight digits. A serial identifies one note across denominations. Dates use New Zealand time.

## Local demo

Run `bun install --frozen-lockfile` then `bun run dev`. Without Turso, sample histories use generated imagery and new sightings stay in local storage. The sample serials are fictional and may differ from the images.

## Vercel

1. Create a Turso database and run the contents of schema.sql once in its SQL console.
2. Configure a Clerk application for your domain. Set all four values from .env.example in Vercel before building. Use separate credentials for preview and production.
3. Import the project as Next.js with Bun and run `bun run build`. Redeploy after changing environment variables.
4. Sign in, log a test sighting with a photo, then look up the serial while signed out.

Reads are public. Live writes require Clerk. Photos are converted to JPEG in the browser and stored in Turso alongside the sighting. Clerk user IDs stay private. Plan moderation, abuse limits and a removal process before accepting unrestricted public submissions.

Run `bun run check` for type checking.
