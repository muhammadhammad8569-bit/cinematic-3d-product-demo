# Aura storefront

Aura pairs the original interactive watch showroom with a review storefront. Visitors can compare finishes, inspect the movement, save watches, use the bag and test checkout, request a viewing, and subscribe for a buyer's guide.

## Run locally

Use Node 22.13 or later. Node 24 is recommended for the local SQLite preview.

```sh
npm ci
cp .env.example .env
npm run dev
```

Vite prints the local URL. The development API applies the SQL migrations to `work/review.sqlite` on startup. Local records stay in that file. Use synthetic contact and shipping details for testing.

```sh
npm run check
npm run build
npm run build:sites
```

`build` makes the prerendered front end in `dist`. `build:sites` also generates the review Worker's ES module. Apply the SQL in `drizzle/` in order on the target database. The server requires a `DB` D1 binding. The original showroom's MP4 supplies the Sites review film download, and the standalone `dist` includes the original MP4 file.

## Edit and rebrand

Edit [content/storefront.json](content/storefront.json) for the brand name, wordmark, logo, palette, type families, contact details, approved policies, watch names, finishes, prices, imagery, specifications, availability, and related items. Use integer cents for prices and shipping. `taxBasisPoints` is the demo tax rate in hundredths of a percent. Uploaded images belong in `public/assets`. Edit [content/journal.json](content/journal.json) for article titles, images, metadata, and copy. Restart a local build or redeploy after changing content.

These JSON files are a CMS import and build contract. Client editing can use a content editor in GitHub or a connected CMS with the same object shape. Export published content to the JSON files before building. Existing 3D finish keys are `solstice`, `nocturne`, and `meridian`. A different physical watch requires a matching 3D model and approved imagery.

Fill in contact data and publish only reviews, logos, and quotes approved by their owners. Empty contact and endorsement fields stay out of the rendered pages. Policy copy in the review is written for the test showroom.

## Connect the services

Build settings and placeholders are in [.env.example](.env.example). Put server settings in the host's secret manager. Only public analytics identifiers use a `VITE_` prefix.

| Setting | Use |
| --- | --- |
| `AURA_PUBLIC_ORIGIN`, `AURA_INDEXABLE` | Build the canonical URLs and control search indexing. Keep indexing off for the review. |
| `PUBLIC_ORIGIN` | Set the permitted storefront origin on the API host. Used for form origin checks and Stripe return URLs. |
| `AURA_OWNER_EMAIL`, `AURA_EMAIL_FROM`, `RESEND_API_KEY` | Configure a verified sender and owner address. New submissions are saved before delivery. |
| `CRM_WEBHOOK_URL`, `CRM_WEBHOOK_SECRET` | Configure a verified HTTPS endpoint that accepts the submission JSON. Use an approved HubSpot, Google Sheets, or other CRM adapter. The endpoint receives contact data. |
| `AURA_STORE_MODE`, `STRIPE_TEST_SECRET`, `STRIPE_WEBHOOK_SECRET` | Use `stripe-test` and a Stripe test key to exercise hosted checkout. Register `/api/stripe/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. |
| `SEND_TEST_ORDER_EMAILS` | Enable sending the test order email after verified Stripe payment. Use test addresses you control. |
| `VITE_GA4_ID`, `VITE_META_PIXEL_ID`, `VITE_CLARITY_ID` | Replace the empty placeholders at build time. Visitor consent gates these scripts. |

Test an enquiry in the review first. Check that the row is stored, then confirm both the email inbox and CRM when configured. The submissions table records delivery status. Follow up on failed deliveries from the stored reference. Viewing submissions are requests with a preferred time and timezone. Confirm the booking separately.

Without a Stripe key, demo checkout stores a simulated order using the same server totals. With a test key, the API creates a hosted test session and checks the signed webhook and Stripe session before confirming payment. The app accepts test Stripe keys only. Live sales require approval of real products, taxes, shipping, policies and a live-payment launch change.

## Deploy on Vercel or Netlify

1. Deploy the Worker and D1 database first, using a Workers host or the private Sites workflow. Configure secrets on the API host and set `PUBLIC_ORIGIN` to your storefront's HTTPS origin.
2. Import the source branch in Vercel or Netlify. Use `npm ci`, build command `npm run build`, and publish directory `dist`. Set the build environment variables above.
3. Add a same-origin proxy for `/api/*` ahead of static routing, targeting the Worker API. For Vercel, use a rewrite from `/api/:path*` to `https://YOUR_API_HOST/api/:path*`. For Netlify, use the following redirect rule and replace the host.

```text
/api/* https://YOUR_API_HOST/api/:splat 200
```

4. Deploy and check a missing URL returns the branded `404.html` with an HTTP 404. Verify checkout and all form submissions through the deployed domain. Send Stripe webhooks directly to the API host. On a public production API, keep rate limits and server-side validation, use a restricted admin surface for records, and monitor failed notifications.

The private Sites review uses ChatGPT access controls. Use a separate API endpoint configured for your launch domain when migrating to Vercel or Netlify. For a direct Cloudflare deployment, use a Worker entrypoint at `dist/server/index.js` and bind a D1 database named `DB` after applying `drizzle/*.sql`.

## Handover

- [Launch and client handover checklist](docs/handover.md)
- [One-page feature summary](public/downloads/aura-feature-summary.pdf)
- [Watch Buyer’s Guide](public/downloads/watch-buyers-guide.pdf)
- [Future add-ons](docs/add-ons.md)

The product imagery and 3D renderings are concept assets. Confirm resale and production usage rights for the final photography and product identity before transferring the project. Font and dependency license notices ship in `public/licenses`. Any press, customer, warranty, or product information you add should be checked by the client before publication.
