# Outdoor room studio

Work directly in this existing project. Preserve a one-page, fast residential configurator for Mr. Thompson. The model is custom geometry. All edits must change that geometry or its materials using validated state. Never generate images for furniture or replace the 3D scene with a picture.

## First useful task

Improve material realism and the small-screen experience against reference/NEOS-9s.png. Keep the dark slim frame, rows of moving blades, inset perimeter, timber deck and warm seating. Check the room from above and below, adjust geometry where needed and fix any clipping before adding features. For the next furniture upgrade, let a buyer reposition individual chairs and the sofa on the deck. Use one explicit move mode, preserve orbit elsewhere, constrain placement, and persist the transforms through undo, JSON and GLB. Keep old designs loadable. Make the same operations available through validated AI edits. Test one mobile and one desktop path.

## Token budget

Read this and the relevant source only. Search before opening files. Skip node_modules, studio.js, package-lock.json, models, screenshots and historical research unless a specific task requires one. Avoid restating the brief, speculative roadmaps, pasted source, routine progress narration and full logs. Work in small diffs. Finish with changes, tests and one blocker if needed, under 100 words. Ask one precise question only when a missing decision or connection actually prevents the next step.

## Source map

- src/model.js builds the geometry in meters. GLBs are generated snapshots.
- src/scene.js manages camera, lights, transitions and image/GLB export.
- src/config.js owns editable question copy, limits, palette, units and local commands.
- src/main.js owns state, inputs, undo/redo, saved designs, JSON import, exports and review. src/pdf.js writes the PDF summary.
- src/config.js also holds the furniture catalog, placement rules and the shared operation grammar (applyOps) used by buttons, the offline parser and Claude.
- index.html and style.css own layout. Keep the preview visible, controls quiet and touch targets usable. No marketing hero, AI badges, chat transcript or extra survey.
- server.mjs and api.mjs cover optional local services and a schema-constrained Claude adapter. No keys, contact data or private price book in the client.
- npm ci once. Run npm run build and npm test after source changes. Verify the actual UI. Preserve double-click offline use. Never edit the minified bundle by hand.

The December brief in reference/DECISIONS.md takes priority over older plans. The old survey, image prompting and commercial flow are historical. Keep vendor names internal. Do not publish, send messages, connect paid services, load private files or change Drive access without Marcel's approval. Explain any needed connection in one line with the exact setting and what works without it. Never ask Marcel to paste a secret in chat.
