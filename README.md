# Key Studio

Keytone is a Vite, React, and TypeScript keyboard playground featuring 29 keyboards, 30 layouts, and 33 sound banks. It uses Three.js for the 3D models, a Canvas fallback for devices without WebGL 2, and Web Audio for playback and local recordings.

## Local Development

Use Node.js 24 and pnpm. From the project root:

```sh
pnpm install
pnpm dev
```

Open the URL printed by Vite. Append `#library` to open the keyboard gallery or a model ID such as `#air75` to select a keyboard. Click or type to enable audio. Imported recordings are processed locally and cleared on reload.

## Tests and Deployment

- `pnpm test` checks brand grouping, recent tabs, layouts, geometry, ray casting, preview files, audio samples, and recording segmentation. Canvas drawing is mocked.
- `pnpm typecheck` runs the TypeScript compiler in strict mode without emitting files.
- `pnpm build` type-checks the project and generates the static site in `dist/`. Deploy that directory, not the project root.
- `pnpm preview` serves the production build locally over HTTP.

## Project Structure

- `index.html` and `src/main.tsx`: Vite entry and React root.
- `src/App.tsx`, `src/Gallery.tsx`, `src/Specs.tsx`, `src/ui.tsx`, and `src/style.css`: controls, gallery, search, source details, and responsive layout.
- `src/types.ts`: shared types for boards, keys, layouts, and materials.
- `src/studio.ts`: scene lifecycle, camera, lighting, input, and key movement.
- `src/hologram.ts`: projected typing display, off by default and switched from the view controls.
- `src/layout.ts` and `src/collection.ts`: keyboard definitions, layouts, colors, and sound mappings.
- `src/catalog.ts`: gallery search and brand grouping.
- `src/recent.ts`: recently used keyboard tabs, saved in `localStorage`.
- `src/model.ts`, `src/trim.ts`, `src/legends.ts`, and `src/software.ts`: meshes, key legends, and Canvas rendering.
- `src/sound.ts` and `src/sampler.ts`: playback, stereo positioning, and recording import.
- `public/`: WAV samples, WebP previews, fonts, and third-party licenses.
- `tests/verify.ts`: layout, model, and audio checks.

## Sources and Usage

Based on the [Key Studio v2 export](https://keystudio-75-lab.exact-llama-2678.chatgpt.site/) at commit `50edd49dd35f72fa91b23a479b0efec230374126`. The original hosting configuration in `.openai/hosting.json` points to `dist/`. Use a separate project configuration for a new site.

Models approximate public photographs and specifications. Keys share samples cut from typing recordings. The Ducky One 3 Pro uses a One 3 SF recording as an approximation. See the in-app guide, `src/layout.ts`, and `src/sources.ts` for recording credits. Check the rights to the assets before redistribution or commercial use.
