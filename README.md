# Keytone

Keytone is a 3D keyboard playground for the browser. Pick from 71 keyboards, type or click to hear them, paste a text to have it typed for you, and compare 76 sound banks. Switch to the night scene to see the backlight glow. Built with Vite, React, TypeScript, Three.js, and Web Audio.

![Keytone showing a white NuPhy Air75 V3 in 3D, with keyboard tabs above and view, backlight, and demo controls below](docs/keytone.webp)

## Development

Requires Node.js 24 and pnpm.

```sh
pnpm install
pnpm dev        # start the dev server
pnpm test       # check layouts, models, and audio
pnpm typecheck  # check types only
pnpm build      # type-check and build the static site to dist/
pnpm preview    # serve the production build
```

Add `#library` to the URL to open the gallery, or a model ID such as `#air75` to open a keyboard. Imported recordings stay in the browser and are cleared on reload.

### Analytics

Analytics use PostHog and are off by default. To turn them on, copy `.env.example` to `.env.local` and add your project token. Vite reads these variables at build time, so set them on your host too and redeploy after a change. Key presses, search text, text to type, and imported recordings are not sent, and session replay is off.

## Project Structure

- `src/App.tsx`, `src/Gallery.tsx`, `src/Specs.tsx`: interface
- `src/studio.ts`, `src/model.ts`: 3D scene and keyboard models, with a Canvas fallback in `src/software.ts`
- `src/lighting.ts`, `src/effects.ts`, `src/glows.ts`, `src/haze.ts`, `src/night.css`: backlight effects and the night scene
- `src/layout.ts`, `src/collection.ts`, `src/lineup.ts`, `src/raycast.ts`: keyboard definitions, layouts, and sound mappings
- `src/caps.ts`, `src/outline.ts`, `src/trim.ts`: keycap shapes, case outlines, and deck parts
- `src/art.ts`, `src/print.ts`, `src/legends.ts`, `src/magic.ts`, `src/alto.ts`: logos, icons, and keycap legends
- `src/sound.ts`, `src/sampler.ts`: playback and recording import
- `src/typist.ts`, `src/Typist.tsx`: automatic typing
- `src/analytics.ts`: PostHog setup and event names
- `public/`: audio samples, previews, fonts, and licenses

## Credits and Usage

Models approximate public photographs and specifications, and sounds are cut from typing recordings. The Ducky One 3 Pro uses a One 3 SF recording as an approximation. The Raycast Keyboard's sounds and keycap icons come from its [product page](https://www.raycast.com/keyboard). The Magic Keyboard uses two CC0 recordings from Freesound, by [muffinrealsound](https://freesound.org/people/muffinrealsound/sounds/521678/) and [MinecraftM153](https://freesound.org/people/MinecraftM153/sounds/634107/), and the Alto Keys K98M uses a [GIGAZINE typing video](https://www.youtube.com/watch?v=k_BzQQ0TUq4). Recording credits are in the in-app guide, `src/layout.ts`, `src/lineup.ts`, and `src/sources.ts`. Check the rights to the assets before redistribution or commercial use.
