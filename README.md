# Aura

Aura is a luxury watch concept showroom. It pairs an editorial collection with an interactive Three.js studio, individual watch pages, and a cinematic product film.

## Client review

1. Open the landing page. Turn and tilt Solstice, then open the case while the hands keep local time.
2. Select **Movement** and explore the gear train, balance wheel, and ruby bearings in the close-up.
3. Choose a finish from the collection and inspect it in 3D. Prepare an enquiry, revise the draft, and copy or download it.
4. Play **A Study in Time** and use the MP4 download.

The review build demonstrates three watch concepts, the live showroom, the movement exhibit, the film, and enquiry drafts. A launch with customer enquiries requires approved product information, an approved audience, and a verified recipient.

### Design references

- Detailed movement photography informed the dedicated Solstice close-up. [A. Lange & Söhne DATOGRAPH UP/DOWN](https://www.alange-soehne.com/eu-en/timepieces/saxonia/datograph-updown)
- The movement exhibit describes established mechanical principles using Aura’s concept model. [Fondation Haute Horlogerie](https://www.hautehorlogerie.org/en/watches-and-culture/library/how-does-a-mechanical-watch-work)
- Tap controls let visitors turn and tilt the landing model without dragging. [W3C guidance on dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)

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
| Watch studio and movement | `/#studio` and `/#craft` |
| Solstice | `/watch/solstice/` |
| Nocturne | `/watch/nocturne/` |
| Meridian | `/watch/meridian/` |
| A Study in Time | `/film/` |

The watches and finishes are original Aura concepts. On the landing page, drag Solstice, use the turn and tilt buttons, or focus the watch and use the arrow keys. The hands follow the local clock. Open the movement to lift the dial and see the gear train, balance wheel, and ruby bearings. The landing page offers a rendered view of the movement on devices without WebGL. In the collection's 3D studio, use the zoom controls and focus presets to inspect each finish.

The film uses the same watch scene. Use its playback controls to pause, scrub, or replay. Download the finished 26-second MP4 from the film page, or record a new version in a browser that supports canvas recording. Keep the page visible during capture and save the resulting file when recording finishes. The finished MP4 also plays on devices without WebGL.

The enquiry flow prepares a draft that a visitor can edit, copy or download. The site uses illustrative watch names and finish descriptions. Confirm product specifications and pricing with Aura before publishing either.

## Deployment

Aura is deployed to an owner-only preview. [Open Aura](https://aura-horology.tenaciousmatch5.chatgpt.site)

For a static host, set the site's origin in `src/catalog.ts` and run `npm run build`. Deploy the contents of `dist/` at the root of the host and serve each directory's `index.html` at its corresponding URL. Review the site's audience settings before changing who can visit.

Campaign imagery, Instrument Serif, and DM Sans ship with the project. The distribution includes third-party license notices in `licenses/`.

## Verification

TypeScript, the production build, and static integrity checks passed for all five pages. Automated checks exercised hero rotation, the movement exhibit, editing an enquiry draft, and the no-WebGL fallback. The exported H.264 film decoded successfully at 960 × 540 and 24 frames per second. The managed preview connection prevented a live browser pass.
