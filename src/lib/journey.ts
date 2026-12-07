/**
 * Story content and timing for the home page: a scroll-flown 3D map of Beirut.
 * Content only. The renderer lives in src/components/journey/, the camera maths in camera.ts.
 *
 * Stops are named by SUBJECT, never by place: the page shows no place names, no street names and no
 * coordinates. Places exist only as camera positions below. Coordinates are approximate landmark
 * centres (lat N, lon E), good for pointing a camera, not for surveying.
 * Every number comes from the live site text, src/lib/projects.ts or the public READMEs.
 * Design: docs/journey/DESIGN.md.
 */
import type { Metric } from "./projects";
import { publications } from "./publications";
import route from "@/data/route.json";

export type Cam = { lng: number; lat: number; zoom: number; pitch: number; bearing: number };

/** A door opens the side panel. Ids: "p:<project id>", "e:<earlier work index>", "i:<in-progress index>", "about". */
export type Door = { id: string; label: string };

export type Stop = {
  id: string;
  /** Clock the sun shows when this stop is centred, "HH:MM". */
  clock: string;
  /** Subject title, shown large. */
  title: string;
  sentence: string;
  /** Up to three numbers, each already stated on the site. */
  metrics: Metric[];
  doors: Door[];
  /** Plain links shown with the doors (not panel doors). */
  links?: { label: string; href: string }[];
  /** Share of the scroll, in screens. */
  weight: number;
  /** Where the camera stands while this stop is read (the camera drifts a little during the hold). */
  cam: Cam;
  /** Where the stop is on the real map, used for the route and the overview inset. */
  at: { lat: number; lon: number };
  /** Optional line figure drawn in screen space (the education timeline). */
  figure?: "timeline";
};

export const PROFILE = {
  name: "Rafik El Khoury",
  role: "Urbanist and AI strategist",
};

export const LINKS = {
  plain: "/plain/",
  cv: "/cv/rafik_el_khoury_cv.pdf",
};

/** Sun clock: scroll 0 is 05:40, scroll 100 % is 19:10. */
export const DAY = { start: "05:40", end: "19:10" };

export const stops: Stop[] = [
  {
    id: "arrival",
    clock: "05:40",
    title: PROFILE.name,
    sentence:
      "An urbanist and AI strategist, looking for urban planning or urban design roles where GIS, data and AI are part of the job.",
    metrics: [
      { value: "3", label: "regions I am authorised to work in: UK, EU, UAE" },
      { value: "4", label: "institutions studied at: Loughborough, Dundee, IAAC, EADA" },
      { value: "2018", label: "year the first degree began" },
    ],
    doors: [],
    weight: 1.6,
    at: { lat: 33.89, lon: 35.4706 },
    cam: { lng: 35.4722, lat: 33.8903, zoom: 15.7, pitch: 64, bearing: 92 },
  },
  {
    id: "engineer-turned-planner",
    clock: "07:10",
    title: "Engineer turned planner",
    sentence:
      "I trained as a civil engineer, then in spatial planning and urban design, then in AI for architecture.",
    metrics: [
      { value: "1967", label: "year the firm I work at was founded" },
      { value: "3 days", label: "from the site walk to the first GIS figures" },
      { value: "2", label: "master's degrees completed in July 2026" },
    ],
    doors: [{ id: "about", label: "About me" }],
    weight: 1.2,
    at: { lat: 33.901, lon: 35.486 },
    cam: { lng: 35.4862, lat: 33.9006, zoom: 16.1, pitch: 66, bearing: 72 },
    figure: "timeline",
  },
  {
    id: "planning-and-heritage",
    clock: "09:00",
    title: "Planning and heritage",
    sentence:
      "A heritage castle and its village, island masterplans, community parks and a planning dissertation.",
    metrics: [
      { value: "162", label: "buildings mapped within 200 m of the castle" },
      { value: "19 km²", label: "island development whose masterplan proposals I scored" },
      { value: "3", label: "community parks programmed from site analysis" },
    ],
    doors: [
      { id: "p:coliath", label: "Coliath Castle" },
      { id: "e:0", label: "Graduate urban planner" },
      { id: "e:3", label: "MSc spatial planning" },
      { id: "e:4", label: "Permaculture design" },
    ],
    weight: 1.2,
    at: { lat: 33.8959, lon: 35.5078 },
    cam: { lng: 35.5078, lat: 33.8962, zoom: 16.5, pitch: 62, bearing: 40 },
  },
  {
    id: "infrastructure-and-the-field",
    clock: "11:00",
    title: "Infrastructure and the field",
    sentence:
      "Site visits turned into reports, site engineering on villas, a landfill internship and a flood-management dissertation.",
    metrics: [
      { value: "10", label: "stages in the field-report pipeline" },
      { value: "324", label: "tests passed in the field-report pipeline, 1 skipped" },
      { value: "0.90", label: "word recall on 8 scripted voice notes" },
    ],
    doors: [
      { id: "p:field-report-pipeline", label: "Field report pipeline" },
      { id: "e:1", label: "Site engineer" },
      { id: "e:2", label: "Engineering intern" },
      { id: "e:5", label: "BEng civil engineering" },
    ],
    weight: 1.2,
    at: { lat: 33.899, lon: 35.529 },
    cam: { lng: 35.5278, lat: 33.8992, zoom: 16.2, pitch: 64, bearing: 72 },
  },
  {
    id: "architecture-and-bim",
    clock: "13:00",
    title: "Architecture and BIM",
    sentence:
      "Software that puts AI agents inside Revit, turns sketches into renders and checks Rhino geometry against zoning rules.",
    metrics: [
      { value: "9", label: "tools added to the open-source Revit bridge" },
      { value: "12 of 14", label: "render tasks switched on in Render Studio" },
      { value: "20", label: "checks run on the ARCHAI sample: 8 pass, 2 fail" },
    ],
    doors: [
      { id: "p:revit-mcp", label: "Revit MCP" },
      { id: "p:render-app", label: "Render App" },
      { id: "p:archai", label: "ARCHAI" },
    ],
    weight: 1.2,
    at: { lat: 33.887, lon: 35.52 },
    cam: { lng: 35.5198, lat: 33.8874, zoom: 16.7, pitch: 66, bearing: 168 },
  },
  {
    id: "climate-and-public-space",
    clock: "15:00",
    title: "Climate and public space",
    sentence:
      "Three projects on heat in the street: where trees and shade should go, and a tool to run the simulations.",
    metrics: [
      { value: "90 trees", label: "placed on a €1M citywide plan, cooling 20,609 m²" },
      { value: "4.8 °C", label: "mean UTCI reduction at full coverage, against a 4 °C minimum" },
      { value: "8", label: "microclimate analyses in Microclimate Studio" },
    ],
    doors: [
      { id: "p:coolspend", label: "CoolSpend" },
      { id: "p:festcool", label: "FestCOOL / U-Shade" },
      { id: "p:microclimate-studio", label: "Microclimate Studio" },
    ],
    weight: 1.2,
    at: { lat: 33.872, lon: 35.512 },
    cam: { lng: 35.5103, lat: 33.8722, zoom: 16.1, pitch: 62, bearing: 200 },
  },
  {
    id: "construction-and-practice",
    clock: "17:00",
    title: "Construction and practice",
    sentence:
      "Tools for the daily running of a design office: tender checks, change coordination for construction, hours by chat.",
    metrics: [
      { value: "396", label: "tests passed in C-Gate, 2 skipped" },
      { value: "134 of 134", label: "real tender notices processed by C-Gate without an error" },
      { value: "3,315", label: "tests passing, ERP AI layer package 1, on a test site" },
    ],
    doors: [
      { id: "p:cgate", label: "C-Gate" },
      { id: "p:gigai", label: "GigAI" },
      { id: "p:timesheets", label: "Timesheet bot" },
      { id: "i:0", label: "AI layer for the office ERP" },
      { id: "i:1", label: "Company website rebuild" },
    ],
    weight: 1.2,
    at: { lat: 33.876, lon: 35.517 },
    cam: { lng: 35.5170, lat: 33.8760, zoom: 16.5, pitch: 63, bearing: 82 },
  },
  {
    id: "publications",
    clock: "19:10",
    title: "Publications",
    sentence:
      "Every public repository is a lit window, switched on in the order it was published.",
    metrics: publicationMetrics(),
    doors: [],
    links: [
      { label: "Contact", href: "#contact" },
      { label: "CV (PDF)", href: LINKS.cv },
    ],
    weight: 1.6,
    at: { lat: 33.834, lon: 35.544 },
    cam: { lng: 35.5105, lat: 33.8845, zoom: 13.9, pitch: 68, bearing: 332 },
  },
];

function publicationMetrics(): Metric[] {
  const first = publications[0].created.slice(0, 7);
  const last = publications[publications.length - 1].created.slice(0, 7);
  return [
    { value: String(publications.length), label: "public repositories" },
    { value: first, label: "first published" },
    { value: last, label: "latest published" },
  ];
}

/* ------------------------------------------------------------------ */
/* Timing. Pure functions of scroll progress p in 0..1.               */
/* ------------------------------------------------------------------ */

export const totalWeight = stops.reduce((s, b) => s + b.weight, 0);

/** Normalised [start, end] of each stop on the scroll. */
export const stopSpans: [number, number][] = (() => {
  let acc = 0;
  return stops.map((b) => {
    const start = acc / totalWeight;
    acc += b.weight;
    return [start, acc / totalWeight] as [number, number];
  });
})();

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);

export function toMinutes(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}

export function formatClock(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Scroll position at which each stop shows its own clock time. */
export const clockStops: { p: number; minutes: number }[] = stops.map((b, i) => {
  const [s, e] = stopSpans[i];
  const p = i === 0 ? 0 : i === stops.length - 1 ? 1 : (s + e) / 2;
  return { p, minutes: toMinutes(b.clock) };
});

function piecewise(p: number, pts: { p: number; v: number }[]): number {
  if (p <= pts[0].p) return pts[0].v;
  for (let i = 1; i < pts.length; i++) {
    if (p <= pts[i].p) {
      const a = pts[i - 1];
      const b = pts[i];
      return a.v + ((p - a.p) / (b.p - a.p)) * (b.v - a.v);
    }
  }
  return pts[pts.length - 1].v;
}

/** Minutes after midnight shown by the sun clock. */
export function clockAt(p: number): number {
  return piecewise(p, clockStops.map((s) => ({ p: s.p, v: s.minutes })));
}

/** 0 at dawn (05:40), 1 at dusk (19:10): the map's time-of-day number and the sun arc. */
export function dayFraction(minutes: number): number {
  const a = toMinutes(DAY.start);
  const b = toMinutes(DAY.end);
  return clamp01((minutes - a) / (b - a));
}

export function stopIndexAt(p: number): number {
  for (let i = stopSpans.length - 1; i >= 0; i--) {
    if (p >= stopSpans[i][0]) return i;
  }
  return 0;
}

/** Position inside stop i, 0..1 (can fall outside 0..1 for other stops). */
export function localU(p: number, i: number): number {
  const [s, e] = stopSpans[i];
  return (p - s) / (e - s);
}

/** Text rises and fades in over the first 15 % of a stop and fades out over the last 12 %. */
export function visibility(u: number, i: number): number {
  const first = i === 0;
  const last = i === stops.length - 1;
  const fadeIn = first ? 1 : smooth(clamp01(u / 0.15));
  const fadeOut = last ? 1 : smooth(clamp01((1 - u) / 0.12));
  return Math.min(fadeIn, fadeOut);
}

/** 1 while the text is still rising into place, 0 once it has settled. */
export function rise(u: number, i: number): number {
  return i === 0 ? 0 : 1 - smooth(clamp01(u / 0.15));
}

/** The camera holds still (with a slow drift) over this part of each stop. */
export const HOLD = { from: 0.2, to: 0.8 };

/** Scroll progress a click on a stop should travel to. */
export function targetProgress(i: number): number {
  const [s, e] = stopSpans[i];
  const u = i === 0 ? 0 : i === stops.length - 1 ? 0.85 : 0.5;
  return s + (e - s) * u;
}

/** Windows (publications) switch on one by one across this part of the last stop. */
export const WINDOWS = { from: 0.22, to: 0.82 };

export function windowsLit(u: number, count: number): number {
  const t = clamp01((u - WINDOWS.from) / (WINDOWS.to - WINDOWS.from));
  return Math.floor(t * count + 1e-9);
}

/* ------------------------------------------------------------------ */
/* The route: real street geometry (OSRM driving route through the    */
/* stops, saved in src/data/route.json).                              */
/* ------------------------------------------------------------------ */

export const routeCoords = (route.features[0].geometry.coordinates as number[][]) ?? [];

const cum: number[] = (() => {
  const out = [0];
  for (let i = 1; i < routeCoords.length; i++) {
    const [x0, y0] = routeCoords[i - 1];
    const [x1, y1] = routeCoords[i];
    out.push(out[i - 1] + Math.hypot((x1 - x0) * 0.83, y1 - y0));
  }
  return out;
})();

/** Fraction of the route length at which each stop sits (nearest vertex, searched forwards). */
export const stopRouteFractions: number[] = (() => {
  let from = 0;
  return stops.map((s) => {
    let best = from;
    let bd = Infinity;
    for (let i = from; i < routeCoords.length; i++) {
      const d = Math.hypot((routeCoords[i][0] - s.at.lon) * 0.83, routeCoords[i][1] - s.at.lat);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    from = best;
    return cum[best] / cum[cum.length - 1];
  });
})();

/** Route fraction at scroll p: still while a stop is read, moving between stops. */
export function routeFractionAt(p: number): number {
  const i = stopIndexAt(p);
  const u = localU(p, i);
  const f = stopRouteFractions;
  if (u < HOLD.from && i > 0) {
    return f[i - 1] + (f[i] - f[i - 1]) * smooth(clamp01((u + (1 - HOLD.to)) / (HOLD.from + 1 - HOLD.to)));
  }
  if (u > HOLD.to && i < stops.length - 1) {
    return f[i] + (f[i + 1] - f[i]) * smooth(clamp01((u - HOLD.to) / (HOLD.from + 1 - HOLD.to)));
  }
  return f[i];
}
