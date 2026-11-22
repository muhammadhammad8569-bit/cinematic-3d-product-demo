# AURA X1

A cinematic product site for a fictional pair of premium wireless headphones. The live model is built from procedural meshes and textures in Three.js. The site runs locally with React, TypeScript, Vite, Tailwind CSS, React Three Fiber, Drei, and Motion.

## Run locally

Use Node.js 22.12+ or 20.19+.

```sh
npm install
npm run dev
```

Open **http://localhost:5173** or use the URL Vite prints if that port is busy.

To verify and preview the production build:

```sh
npm run build
npm run preview
```

Open **http://localhost:4173** or use the URL Vite prints. The build writes the site to `dist/`.

## Explore the product

- Select **Play cinematic** to start the 30-second sequence. Use the same button to pause, resume, or replay. The timeline supports scrubbing.
- Drag the model to orbit it. Use the mouse wheel, a two-finger pinch, or the zoom buttons to change the view. The reset button restores the starting view.
- With the viewer focused, use the left and right arrow keys to orbit, **+** and **−** to zoom, and **0** to reset.
- Choose Obsidian, Moonstone, or Amethyst in the Design section to preview a finish in the live model.
- Reduced-motion preferences replace cinematic camera interpolation with cuts. Browsers without WebGL 2 show a still of the same model.

## Model and assets

`src/components/Headphones.tsx` contains the headphone geometry, procedural textures, and finishes. `src/components/ProductScene.tsx` contains the studio lighting, camera keyframes, and view controls. Both product stills were rendered from the same procedural geometry.

The project uses no stock imagery, downloaded models, or runtime CDN requests. React, Vite, Tailwind CSS, Three.js, React Three Fiber, Drei, and Motion use MIT licenses, TypeScript uses Apache-2.0, and Lucide uses ISC. Inter and Space Grotesk use the SIL Open Font License. Their license notices are included in [public/licenses](public/licenses).
