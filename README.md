# Serenity 3-Bedroom Villa — 3D Walkthrough

A fully self-contained, offline 3D walkthrough of a furnished 3-bedroom duplex villa with a cantilevered balcony and a tree-lined street, built with Three.js.

Open **`index.html`** directly in a browser (double-click) — no server, install or internet connection required for the 3D scene. Everything (geometry, procedural textures, lighting, UI) is bundled into that single file. The file also works hosted (for example on GitHub Pages); YouTube videos need the hosted / online version.

## The home

- Full-footprint upper floor above a 16 × 11 m ground floor
- **Ground floor:** hall / living room, dining, modular kitchen with island and stools, GF master bedroom with attached bath, and an open **GF lounge / library** (bookcases, reading armchairs, study desk) in the south-east wing
- **Upper floor:** **Bedroom 2** (the RGB gaming / work corner with the Kohli ODI · Test · IPL frames above the desk) and the **Master suite** — sleeping area with wall-mounted TV, slatted feature wall with fireplace and art, north office desk, central lounge, east-wall vanity and a dressing area
- **Shared upper core:** tiled common bathroom, landing and staircase
- **Cantilevered south balcony** off the master suite with sliding door, armchair, side table, plants and festoon lights
- Garden with trees, shrubs, a path, street lamp, road and parked cars

Real-time sun with soft shadows through the windows, warm interior lighting, PBR-style materials and procedural canvas textures throughout.

## Screens (PC monitor + 3 TVs)

The video overlays are projected onto the physical screens with a CSS homography, so each video stays glued to its own screen, clips at the bezel and hides behind furniture and walls.

- **PC monitor** (Bedroom 2) — plays the GTA 6 loading-screen video by default (muted; click the monitor to mute / unmute). Override with `?yt=VIDEO_ID_OR_LINK`, disable with `?yt=off`.
- **TV Living** — ground-floor living room TV (button toggles power).
- **TV First Floor** — upper master suite TV.
- **TV Bedroom 2** — Bedroom 2 TV.

TV links are constants at the top of the screen code in `src/main.js` (`TV_GF_ID`, `TV_FF_ID`, `TV_FF2_ID`) and can also be overridden per URL without rebuilding:
`?tvgf=ID&tvff=ID&tvff2=ID` (video IDs or full YouTube links).

TV sound is pseudo-3D: volume falls off with distance, increases when you face the screen, drops sharply across floors and around walls, and glides smoothly while you move. Each TV has its own power state.

> **Note:** YouTube only allows playback inside embedded players when the video owner has enabled embedding. Blocked videos (YouTube error 101 / 150) show a clear "Blocked by YouTube" notice on the TV screen instead of a black screen, and the button/toast explains why. Opening `index.html` from `file://` also skips YouTube (the PC monitor shows its animated standby wallpaper and clicking it explains how to use the hosted site).

## Controls

| Action | Control |
| --- | --- |
| Jump to view | Bottom buttons or keys `1`–`0` |
| Orbit / zoom / pan | Drag / scroll / right-drag |
| Toggle roof | **Roof** button or `R` |
| Day / evening lighting | **Evening** button or `N` |
| Auto-rotate | **Rotate** button |
| TVs on / off | **TV Living**, **TV First Floor**, **TV Bedroom 2** buttons |
| PC monitor sound | Click the monitor (inside Bedroom 2) |
| Export the house | **Export .glb** (downloads `modern-2bhk-house.glb`) |

Views: Overview, First Floor, Upper Master, Upper Lounge, Upper Hall, Upper Bath, Balcony, Living, GF Lounge, Dining, Kitchen, GF Master, GF Bath, Top View, Front, Street.

## Development

```bash
npm install
node build.mjs      # bundles src/ into index.html
node test.mjs       # headless Chrome render check + screenshots in shots/
node test.mjs overview balcony --evening   # evening screenshots
node test.mjs overview --roof              # roof shown
```

- `src/main.js` — renderer, lighting, camera views, UI logic, TV / PC screen overlays and spatial audio
- `src/shell.js` — floors, walls, windows, doors, roof, balcony deck, stairs, garden
- `src/interiors.js` — furniture and room layouts
- `src/pc.js` — Bedroom 2 gaming / work corner and Kohli gallery
- `src/street.js` — street, cars, trees and street furniture
- `src/materials.js`, `src/lib.js` — materials, geometry helpers and procedural textures
- `src/template.html` — UI shell; `build.mjs` inlines the bundle
