/**
 * Data drawn ON the map: real GeoJSON anchored to the place, not screen-space drawing.
 * Positions are illustrative (rings, contours, trees, rail line) and sized in metres around the stop;
 * they are drawings of the method, not survey results.
 */
import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";
import { publications } from "./publications";

type LL = [number, number];
const R = 6378137;

/** Point `d` metres from [lon, lat] along bearing `b` degrees. */
export function destination([lon, lat]: LL, b: number, d: number): LL {
  const br = (b * Math.PI) / 180;
  const la = (lat * Math.PI) / 180;
  const lo = (lon * Math.PI) / 180;
  const dr = d / R;
  const la2 = Math.asin(Math.sin(la) * Math.cos(dr) + Math.cos(la) * Math.sin(dr) * Math.cos(br));
  const lo2 = lo + Math.atan2(Math.sin(br) * Math.sin(dr) * Math.cos(la), Math.cos(dr) - Math.sin(la) * Math.sin(la2));
  return [(lo2 * 180) / Math.PI, (la2 * 180) / Math.PI];
}

/** The first part (0..1 of the length) of a polyline. */
export function partial(coords: LL[], t: number): LL[] {
  if (t >= 1) return coords;
  if (t <= 0) return [];
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const d = Math.hypot((coords[i][0] - coords[i - 1][0]) * 0.83, coords[i][1] - coords[i - 1][1]);
    seg.push(d);
    total += d;
  }
  let want = total * t;
  const out: LL[] = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    if (want >= seg[i - 1]) {
      out.push(coords[i]);
      want -= seg[i - 1];
    } else {
      const k = want / seg[i - 1];
      out.push([coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * k, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * k]);
      break;
    }
  }
  return out;
}

const line = (coords: LL[], props: Record<string, unknown> = {}): Feature<LineString> => ({
  type: "Feature",
  properties: props,
  geometry: { type: "LineString", coordinates: coords },
});
const fc = <G extends LineString | Point | Polygon>(features: Feature<G>[]): FeatureCollection<G> => ({ type: "FeatureCollection", features });

/* ---------- stop 2: 50 / 100 / 200 m rings round one block ---------- */
export const RING_CENTRE: LL = [35.5078, 33.8959];
export const RING_RADII = [50, 100, 200];
export const ringCoords: LL[][] = RING_RADII.map((r) => Array.from({ length: 73 }, (_, i) => destination(RING_CENTRE, i * 5, r)));
export function ringsAt(t: number[]): FeatureCollection<LineString> {
  return fc(ringCoords.map((c, i) => line(partial(c, t[i] ?? 0), { r: RING_RADII[i] })).filter((f) => f.geometry.coordinates.length > 1));
}
/** Where the "50 m / 100 m / 200 m" tags sit (north-east of the centre). */
export const ringTags: { at: LL; text: string }[] = RING_RADII.map((r) => ({ at: destination(RING_CENTRE, 45, r), text: `${r} m` }));

/* ---------- stop 3: a rail line leaving the yard to the north-east, with km ticks ---------- */
const RAIL_START: LL = [35.5292, 33.8992];
const railPts: LL[] = [RAIL_START];
for (const [bearing, metres] of [[78, 900], [70, 1100], [62, 1400], [54, 1700]] as const) {
  railPts.push(destination(railPts[railPts.length - 1], bearing, metres));
}
export const railCoords: LL[] = railPts;
function along(coords: LL[], dist: number): { at: LL; bearing: number } {
  let left = dist;
  for (let i = 1; i < coords.length; i++) {
    const dx = (coords[i][0] - coords[i - 1][0]) * 0.83 * 111320;
    const dy = (coords[i][1] - coords[i - 1][1]) * 111320;
    const d = Math.hypot(dx, dy);
    const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
    if (left <= d) {
      const k = left / d;
      return { at: [coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * k, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * k], bearing };
    }
    left -= d;
  }
  const n = coords.length;
  return { at: coords[n - 1], bearing: 40 };
}
export const RAIL_LENGTH_M = 5100;
/** Short ticks across the line, one per kilometre, as small line features. */
export const railTicks: Feature<LineString>[] = [1, 2, 3, 4, 5].map((k) => {
  const { at, bearing } = along(railCoords, k * 1000);
  return line([destination(at, bearing + 90, 40), destination(at, bearing - 90, 40)], { k });
});

/* ---------- stop 5: heat contours and shade dots inside the pine triangle ---------- */
export const HEAT_CENTRE: LL = [35.5099, 33.8717];
function blob(rad: number, seed: number): LL[] {
  return Array.from({ length: 49 }, (_, i) => {
    const a = (i % 48) * 7.5;
    const r = rad * (1 + 0.16 * Math.sin((a * Math.PI) / 90 + seed) + 0.09 * Math.cos((a * Math.PI) / 60 + seed * 2));
    return destination(HEAT_CENTRE, a, r);
  });
}
export const heatRings: LL[][] = [blob(260, 0.4), blob(170, 1.7), blob(90, 2.6)];
export const heatPolygons: FeatureCollection<Polygon> = fc(
  heatRings.map((r, i): Feature<Polygon> => ({ type: "Feature", properties: { level: i }, geometry: { type: "Polygon", coordinates: [r] } })),
);
export const heatLines: FeatureCollection<LineString> = fc(heatRings.map((r, i) => line(r, { level: i })));
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
export const shadeTrees: FeatureCollection<Point> = (() => {
  const r = rng(7);
  return fc(
    Array.from({ length: 26 }, (_, i): Feature<Point> => {
      const a = r() * 360;
      const d = 40 + r() * 190;
      return { type: "Feature", properties: { i }, geometry: { type: "Point", coordinates: destination(HEAT_CENTRE, a, d) } };
    }),
  );
})();

/* ---------- stop 6: a three-node flow line: message, check, record ---------- */
const FLOW_A: LL = [35.5160, 33.8758];
export const flowNodes: { at: LL; text: string }[] = [
  { at: FLOW_A, text: "message" },
  { at: destination(FLOW_A, 78, 170), text: "check" },
  { at: destination(FLOW_A, 78, 340), text: "record" },
];
export const flowCoords: LL[] = flowNodes.map((n) => n.at);
export const flowNodePoints: FeatureCollection<Point> = fc(
  flowNodes.map((n, i): Feature<Point> => ({ type: "Feature", properties: { i }, geometry: { type: "Point", coordinates: n.at } })),
);

/* ---------- stop 7: one lit window per public repository ---------- */
export const lightPoints: FeatureCollection<Point> = (() => {
  const r = rng(21);
  const n = publications.length;
  return fc(
    Array.from({ length: n }, (_, i): Feature<Point> => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const lon = 35.488 + col * 0.0125 + (r() - 0.5) * 0.006;
      const lat = 33.878 + row * 0.0075 + (r() - 0.5) * 0.004;
      return { type: "Feature", properties: { i }, geometry: { type: "Point", coordinates: [lon, lat] } };
    }),
  );
})();

/**
 * Stop 4: one tall building highlighted and "built" floor by floor. The footprint is the tallest building
 * in the OpenStreetMap data near the stop (about 181 m in the tiles of 2026-12), enclosed by a slightly larger
 * box so the highlight never fights the real building's faces. Height is capped so the box stays below the roof.
 */
export const HERO = {
  centre: [35.51746, 33.88766] as LL,
  half: [0.00022, 0.00018] as LL,
  height: 168,
  ring: [
    [35.51746 - 0.00022, 33.88766 - 0.00018],
    [35.51746 + 0.00022, 33.88766 - 0.00018],
    [35.51746 + 0.00022, 33.88766 + 0.00018],
    [35.51746 - 0.00022, 33.88766 + 0.00018],
    [35.51746 - 0.00022, 33.88766 - 0.00018],
  ] as LL[],
};

