# Aura repository guidance

- Run `npm ci`, `npm run check`, and `npm run build` when validating source changes. Serve the production build with `npm run preview` for local checks.
- Preserve direct static entry points for the watch pages and the film. Check direct navigation and refresh on each route after build or routing changes.
- Keep finish identifiers consistent across the catalog, routes, and Three.js scene. Run viewer and film checks when changing the shared scene.
- Treat photography as the fallback for unsupported WebGL. Check readable content, keyboard operation, and reduced-motion behavior alongside pointer and touch interactions.
- Treat descriptions and finishes as concept content. Confirm any real business, pricing, availability, specifications, and contact information before adding it.
- The enquiry prepares a browser-side draft. Update copy and document the contact destination when enabling real delivery.
- Keep the Sites project identity and audience for changes to Aura. Use a separate checkout and asset set for a new client's site. Reusable workflow guidance is in `.agents/skills/premium-3d-site/SKILL.md`.
