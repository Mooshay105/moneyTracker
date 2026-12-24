# NoteTrail

Track community sightings of New Zealand banknotes with two letters and eight digits. A serial identifies one note across denominations. Dates use New Zealand time.

## Local demo

Run `bun install --frozen-lockfile` then `bun run dev`. Without Turso, sample histories use generated imagery and new sightings stay in local storage. The sample serials are fictional and may differ from the images.

## Vercel

1. Create a Turso database and run the contents of schema.sql once in its SQL console.
2. Configure a Clerk application for your domain. Set the four Clerk and Turso values from .env.example in Vercel before building. Use separate credentials for preview and production.
3. Import the project as Next.js with Bun and run `bun run build`. Redeploy after changing environment variables.
4. Sign in, log a test sighting with a photo, then look up the serial while signed out.

Reads are public. Live writes require Clerk. Photos are converted to JPEG in the browser and stored in Turso alongside the sighting. Clerk user IDs stay private. Plan moderation, abuse limits and a removal process before accepting unrestricted public submissions.

Run `bun run check` for type checking.

## Journeys and profiles

The first community request creates the profiles table and sighting author index if missing. Existing databases need schema write access for that step. Every profile starts private. Publishing links the chosen display name to all past and future sightings. Unpublishing removes the association from public queries. A profile link uses a random UUID and never contains a Clerk identifier.

Distance is the sum of great-circle legs between consecutive recognised town centres. A missing town breaks the route. Days measure the interval between the earliest and latest reports. The leaderboard ranks the top 50 positive distances. Same-day sightings use submission order.

Town coordinates in app/places.json are adapted from the [GeoNames NZ extract](https://download.geonames.org/export/dump/NZ.zip) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Populated places were reduced to names and coordinates, preferring the largest population for duplicate names. Manukau defaults to Manukau City and Waiheke Island uses Oneroa. Tile requests reveal the map area and visitor IP address to OpenStreetMap. Maps use Leaflet with [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/). Arrange a dedicated tile service if usage grows.

## Camera and email

The build and dev scripts copy the Tesseract worker, core and English model into public/ocr. Tap the camera and photograph the serial closely in landscape orientation. Check the result before submitting. Scanning happens locally. Attaching a public sighting photo is a separate action.

Set RESEND_API_KEY and NOTETRAIL_FROM in Vercel production using a verified Resend sender. Set NOTETRAIL_URL to the public site origin without a trailing slash. Redeploy after changing variables. Without a sender and API key the site stores preferences and skips delivery. Delivery runs after saving a sighting, with one email per opted-in previous finder with a verified primary Clerk email. Failures are logged without recipient details. Transient failures get one retry. Alerts are limited to one attempt cycle per recipient and serial per 24 hours. Sightings are limited to ten per account per minute. There is no durable retry queue.

Before deleting a Clerk account, unpublish its profile. For deleted accounts, an operator can remove the association by deleting the profiles and alert_delivery rows for that Clerk author ID in Turso. Public sightings remain anonymous.
