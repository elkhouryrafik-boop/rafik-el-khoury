// MapLibre's web worker is a separate module file that bundlers do not emit. Copy it (and the shared
// chunk it imports) next to the site so the map can load it from /vendor/maplibre/.
import { copyFileSync, mkdirSync } from "node:fs";
const from = "node_modules/maplibre-gl/dist/";
const to = "public/vendor/maplibre/";
mkdirSync(to, { recursive: true });
for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) copyFileSync(from + f, to + f);
console.log("maplibre worker copied to", to);
