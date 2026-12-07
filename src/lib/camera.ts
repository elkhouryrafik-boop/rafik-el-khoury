/**
 * The scroll-driven camera: one path through keyframes (centre, zoom, pitch, bearing).
 * Each stop gets two keys (start and end of its hold) with a slow drift between them; between stops
 * a higher, flatter key shows where you are going. Values are joined by cubic Hermite curves, so the
 * camera eases through every key with continuous velocity and never stops dead.
 */
import { HOLD, stopSpans, stops, type Cam } from "./journey";

type Key = { p: number; cam: Cam; tangent?: "drift" };

const KEYS: Key[] = (() => {
  const keys: Key[] = [];
  // Arrival: low over the sea, to the west of the headland, looking east.
  keys.push({
    p: 0,
    cam: { lng: 35.4672, lat: 33.8912, zoom: 15.8, pitch: 66, bearing: 80 },
  });
  stops.forEach((s, i) => {
    const [a, b] = stopSpans[i];
    const len = b - a;
    const pa = i === 0 ? a + len * 0.34 : a + len * HOLD.from;
    const pb = i === stops.length - 1 ? b : a + len * HOLD.to;
    const c = s.cam;
    keys.push({ p: pa, cam: c, tangent: "drift" });
    keys.push({
      p: pb,
      cam: { ...c, zoom: c.zoom + 0.14, bearing: c.bearing + 5, lng: c.lng + 0.00018 * Math.sin((c.bearing * Math.PI) / 180), lat: c.lat + 0.00018 * Math.cos((c.bearing * Math.PI) / 180) },
      tangent: "drift",
    });
    const next = stops[i + 1];
    if (next) {
      const mid: Cam = {
        lng: (c.lng + next.cam.lng) / 2,
        lat: (c.lat + next.cam.lat) / 2,
        zoom: Math.min(c.zoom, next.cam.zoom) - 1.6,
        pitch: 50,
        bearing: (c.bearing + next.cam.bearing) / 2,
      };
      keys.push({ p: b, cam: mid });
    }
  });
  return keys;
})();

const FIELDS = ["lng", "lat", "zoom", "pitch", "bearing"] as const;

function slope(i: number, f: (typeof FIELDS)[number]): number {
  const k = KEYS[i];
  if (k.tangent === "drift") {
    // Inside a hold: the slope of the slow drift between the two hold keys.
    const j = KEYS[i + 1]?.tangent === "drift" && KEYS[i + 1].p > k.p ? i + 1 : i - 1;
    const o = KEYS[j];
    return (o.cam[f] - k.cam[f]) / (o.p - k.p);
  }
  const a = KEYS[Math.max(0, i - 1)];
  const b = KEYS[Math.min(KEYS.length - 1, i + 1)];
  return (b.cam[f] - a.cam[f]) / (b.p - a.p);
}

export function cameraAt(p: number): Cam {
  const q = Math.min(1, Math.max(0, p));
  let i = 0;
  while (i < KEYS.length - 2 && q > KEYS[i + 1].p) i++;
  const k0 = KEYS[i];
  const k1 = KEYS[i + 1];
  const h = k1.p - k0.p;
  const t = h > 0 ? (q - k0.p) / h : 0;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  const out: Record<string, number> = {};
  for (const f of FIELDS) {
    out[f] = h00 * k0.cam[f] + h10 * h * slope(i, f) + h01 * k1.cam[f] + h11 * h * slope(i + 1, f);
  }
  out.pitch = Math.min(72, Math.max(40, out.pitch));
  return out as unknown as Cam;
}
