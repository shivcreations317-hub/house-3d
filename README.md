# Serenity 2BHK — Realistic 3D House Walkthrough

A fully self-contained, offline 3D walkthrough of a furnished 2BHK home built with Three.js.

Open **`index.html`** directly in a browser (double-click) — no server, install or internet connection required. Everything (geometry, procedural textures, lighting, UI) is bundled into that single file.

## The home

- 16 × 11 m single-storey layout
- Hall with living, dining and a study nook
- Modular kitchen with island, stools and full appliance set
- Master bedroom with attached bath
- Second bedroom with attached bath
- Foyer, porch, garden with trees, shrubs and a path

Real-time sun with soft shadows through the windows, warm interior lighting, PBR-style materials and procedural canvas textures throughout.

## Controls

| Action | Control |
| --- | --- |
| Jump to view | Bottom buttons or keys `1`–`0` |
| Orbit / zoom / pan | Drag / scroll / right-drag |
| Toggle roof | **Roof** button or `R` |
| Day / evening lighting | **Evening** button or `N` |
| Auto-rotate | **Rotate** button |
| Export the house | **Export .glb** (downloads `modern-2bhk-house.glb`) |

Views: Overview, Living, Dining, Kitchen, Master Bed, Bed 2, Master Bath, Bath 2, Top, Front.

## Development

```bash
npm install
node build.mjs      # bundles src/ into index.html
node test.mjs       # headless Chrome render check + screenshots in shots/
```

- `src/main.js` — renderer, lighting, camera views, UI logic
- `src/shell.js` — floors, walls, windows, doors, roof, garden
- `src/interiors.js` — furniture and room layouts
- `src/materials.js`, `src/lib.js` — materials, geometry and procedural textures
- `src/template.html` — UI shell; `build.mjs` inlines the bundle
