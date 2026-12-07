# The home page: a scroll-flown map of Beirut

Status: concept changed on 2026-12-07. The first concept (a generated image-sequence film of a white model) is
replaced by a **full-screen 3D map of real Beirut** that the scroll flies through. Footage is now an optional
"dive" per stop, not the base layer.

## The idea in one sentence

You go through the site like a map: one continuous camera path over real Beirut, from the sea at dawn to the hills at
dusk, and each stop is a place that stands for a subject of the work, so the page shows the multidisciplinary angle
across the built environment (planning, infrastructure, architecture, climate, construction, publications).

## What is on screen

- **Map layer** (MapLibre GL, vector tiles from OpenFreeMap, our own minimal style on the OpenMapTiles schema):
  land, water, parks, hairline roads by class, rail, and 3D building extrusions from the footprint heights.
  **No place names, street names, icons or shields, no text of any kind on the map.** Stops are named by subject.
  Attribution (OpenStreetMap, OpenFreeMap, OpenMapTiles) sits small in the bottom-left corner. It is required.
- **Art direction**: a restrained cartographic model. Warm paper land, off-white buildings with a soft vertical
  gradient, slightly darker hairline roads, flat grey-blue water, muted olive parks. One red accent, kept for data
  and the route. No glow, no neon, no glass. Vignette and a very light grain in CSS.
- **Time of day runs with scroll**: 05:40 to 19:10. One number (`tod`, 0 to 1) drives the colours through
  `global-state` expressions, and the map light (direction, colour, intensity) and sky/fog are set from it each frame:
  low warm light from the east at dawn, white noon, golden afternoon, deep blue dusk.
- **Camera**: one path through keyframes (centre, zoom, pitch, bearing), cubic Hermite between them. At each stop the
  camera holds with a slow drift (zoom about 16 to 16.7, pitch 62 to 66). Between stops it rises and flattens so you
  see where you are going. The map is driven by `jumpTo`, once per animation frame, from a critically damped
  progress value, so wheel steps never show. `interactive: false`, `fadeDuration: 0`, device pixel ratio capped at 2.
- **Route**: real street geometry (OSRM driving route through the eight stops, saved in `src/data/route.json`),
  drawn on the map: travelled part red, the rest a thin ink line. A small north-up overview inset shows the whole
  route and the current position; its eight stops are links labelled by subject. Under 480 px it becomes a thin
  progress line along the top edge with eight tick links.
- **Data on the map** (GeoJSON layers anchored to the place, drawn in as the stop arrives): 50/100/200 m rings
  round a downtown block; heat contours and shade points in the pine park; a dashed rail line leaving the rail yard
  with kilometre ticks; one tall building highlighted and built floor by floor; a three-node flow line (message,
  check, record). The education timeline is drawn in screen space at stop 1.
- **Text**: bottom-left, straight on the map, on a soft scrim that follows the land colour (paper by day, dusk blue
  at night). Mono line (number, clock), the subject title in Archivo Black, one sentence, three numbers, then the
  doors (quiet text links). Text rises and fades in over the first 15 % of a stop and out over the last 12 %.
- **Doors** open the right-hand panel (accessible dialog): a project (the existing card), an earlier-work entry,
  an in-progress item, or the About text. Page scroll is locked while it is open and returns to the same frame.

## The route (stops are subjects)

| # | Clock | Subject | What it holds |
|---|---|---|---|
| 0 | 05:40 | Arrival (sea to the headland) | Name, role, the one-line "looking for", three numbers |
| 1 | 07:10 | Engineer turned planner | About text, education timeline. **Dive**: street-level footage along the Corniche |
| 2 | 09:00 | Planning and heritage | Coliath Castle, the planning entries of earlier work |
| 3 | 11:00 | Infrastructure and the field | Field report pipeline, the civil-engineering entries of earlier work |
| 4 | 13:00 | Architecture and BIM | Revit MCP, Render App, ARCHAI |
| 5 | 15:00 | Climate and public space | CoolSpend, FestCOOL / U-Shade, Microclimate Studio |
| 6 | 17:00 | Construction and practice | C-Gate, GigAI, Timesheet bot, the two in-progress items |
| 7 | 19:10 | Publications | 16 public repositories lighting up, then contact and the CV |

Scroll weight: stops 0 and 7 take 1.6 screens, the others 1.2 (about 10.4 in total).

## Footage dives (optional, per stop)

`public/journey/manifest.json` lists chapters. A chapter belongs to a stop, is one or more folders of numbered
frames treated as one clip, and names the part of the stop (`dive`) over which the map cross-dissolves to the
footage and back. The whole chapter is fetched and decoded before its dive begins (loading starts one stop ahead);
frames are drawn at the nearest loaded index from the smoothed progress. Stops without a chapter simply stay on
the map, which is complete on its own. Today only stop 1 has frames (the Corniche, 130 frames in two folders).
Real footage is generated separately and costs credits; nothing in the page depends on it.

## Fallbacks

The same content exists as ordinary sections (`/plain/`, and the sections inside `/` that are shown instead of the
map). They are what visitors get under `prefers-reduced-motion`, without WebGL, or without JavaScript, and what
search engines read.

## Open decisions for Rafik

1. Whether the home page should say he is looking for urban planning or urban design roles (the live site says so today).
2. Which parts of the story may name clients or places beyond what the live site already says (see `CONTENT-UPDATE.md`).
3. Whether to self-host the tiles (PMTiles) before launch. The tile and glyph URLs are in one file, `src/lib/map-config.ts`.
