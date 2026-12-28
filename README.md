# Outdoor room studio

A one-page 3D configurator for a louvered aluminium pergola and the outdoor room under it. Buyers size the frame, set the roof blades, close each side with screens, glass or curtains, light it day to night, and furnish the deck by dragging real-scale pieces. Everything is custom Three.js geometry driven by validated state, so every change is undoable and exports cleanly to JSON, PNG, GLB and a PDF summary. It runs fully offline. An optional local server adds share links, estimates and AI text edits.

## Run it

Pick one. All need a modern browser with WebGL 2.

**1. Double-click (no install).** Open `index.html`. The bundled `studio.js` is already built.

**2. Local server (share links, estimates, optional AI).** Install Node.js 22+, then in this folder:

    npm start

Open http://127.0.0.1:4173. To enable AI text edits, copy `env.example` to `.env`, set `NVIDIA_API_KEY`, and run `npm start` again. Stop with Ctrl+C.

**3. GitHub Pages (public static site).** Push this folder to a GitHub repository on branch `main`. In the repository open **Settings → Pages → Source: GitHub Actions**. Each push runs `.github/workflows/pages.yml`, which builds, tests and publishes only `index.html`, `style.css`, `studio.js` and the Three.js licence. The Pages site works like the double-click version: no share links or estimates. AI edits there need the hosted assistant: in `worker/`, run `npx wrangler secret put NVIDIA_API_KEY` and `npx wrangler deploy`, set `assistantUrl` in `src/config.js` to the Worker URL, then build and push.

## Develop

    npm ci
    npm run build    # regenerates studio.js and models/*.glb
    npm test

Source lives in `src/` (see CLAUDE.md for the map). Never edit `studio.js` by hand.

## Using the studio

1. Drag to orbit, right-drag or two fingers to pan, scroll or pinch to zoom, double-click to focus. Views include Inside and Under roof. Walk (person icon) gives a first-person tour with W A S D, arrows or the on-screen pad. H hides controls. Design edits never move the camera.
2. Arrange (move icon) lets you drag pieces; R rotates, Delete removes, Ctrl+D duplicates. Pieces stay on the deck and clear of posts and each other. Ctrl+Z / Ctrl+Shift+Z undo and redo.
3. Panels cover structure (size, height, modules, wall mount), roof and LEDs, each side, furniture (layouts, catalog, per-piece fabric and wood, guided planner) and scene (time of day, floor, quality, zoom speed). A gold dot marks manufacturer options to verify; a ring marks concepts.
4. Type requests such as "Add an L-shaped beige sofa facing the garden" or "dining for eight". With a key configured the assistant reads every request except undo and redo; without one, common requests run offline.
5. Designs stores up to 12 named designs in the browser and compares any two. Exports: JSON (v1 files still open), HD/4K PNG, GLB, PDF summary.

## Optional local services

- The server listens on loopback only and logs starts and reviews to `private/events.jsonl`.
- `LOCAL_LEADS=1` saves demo review submissions to `private/leads.jsonl` in plain text. Use synthetic contacts. Nothing is emailed.
- Copy `pricing.example.json` to `pricing.private.json`, set `enabled` and `grossMargin`, and fill low/high USD ranges per row to test estimates. Any option without a price hides the range. No prices are included.
- Keep `.env`, `private/`, `pricing.private.json` and `reference/` out of any public build. The Pages workflow already excludes them.

## Model details

`models/NEOS-concept.glb` is the frame and roof, `Furnished-room.glb` the starting scene, plus one GLB per furniture piece (meters, Y-up). The editable parametric source is `src/model.js`. Colours, hardware, blade profiles and furniture are approximations for visualisation, not fabrication.

See reference/DECISIONS.md for open decisions. Three.js is bundled under THREE-LICENSE.txt.
