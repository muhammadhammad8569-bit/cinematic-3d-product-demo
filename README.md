# Aura

Aura is a luxury watch concept showroom. It pairs an editorial collection with an interactive Three.js studio, individual watch pages, and a cinematic product film.

## Start the site

Use Node.js 22.12 or later. Install the locked dependencies and start Vite from the project directory.

```sh
npm ci
npm run dev
```

Open the address Vite prints. Use these commands to check and serve the production build.

```sh
npm run check
npm run build
npm run preview
```

The production site is in `dist/`. The preview command serves that build for review.

## Explore Aura

| Page | Address |
| --- | --- |
| Home and collection | `/` and `/#collection` |
| Watch studio and craft | `/#studio` and `/#craft` |
| Solstice | `/watch/solstice/` |
| Nocturne | `/watch/nocturne/` |
| Meridian | `/watch/meridian/` |
| A Study in Time | `/film/` |

The watches and finishes are original Aura concepts. Drag the model to rotate it and use the zoom controls to inspect the finish. Browsers without WebGL can show the corresponding watch photography.

The film uses the same watch scene. Use its playback controls to pause, scrub, or replay. Download the finished 26-second MP4 from the film page, or record a new version in a browser that supports canvas recording. Keep the page visible during capture and save the resulting file when recording finishes. The finished MP4 also plays on devices without WebGL.

The enquiry flow prepares a draft that a visitor can copy or download. Connect a verified contact destination or enquiry service before accepting real customer submissions. The site uses illustrative watch names and finish descriptions. Confirm product specifications and pricing with Aura before publishing either.

## Deployment

Aura is deployed to an owner-only preview. [Open Aura](https://aura-horology.tenaciousmatch5.chatgpt.site)

For a static host, set the site's origin in `src/catalog.ts` and run `npm run build`. Deploy the contents of `dist/` at the root of the host and serve each directory's `index.html` at its corresponding URL. Review the site's audience settings before changing who can visit.

Campaign imagery, Instrument Serif, and DM Sans ship with the project. The distribution includes third-party license notices in `licenses/`.

## Verification

TypeScript, the production build, and static integrity checks passed for all five pages. DOM simulation verified hydration, menu, enquiry and WebGL fallback behavior. The exported H.264 film decoded successfully at 960 × 540 and 24 frames per second. The managed preview relay and cloud browser connection prevented a live browser pass.
