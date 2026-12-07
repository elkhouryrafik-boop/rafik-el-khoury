/**
 * The map style: our own, minimal, on the OpenMapTiles schema. A restrained cartographic model:
 * warm paper land, off-white 3D buildings, hairline roads, flat grey-blue water, muted olive parks.
 * No icons, no shields, no text. Colours run with the time of day through one global-state number
 * (`tod`, 0 = 05:40 dawn, 1 = 19:10 dusk), so a frame costs one setGlobalStateProperty call.
 */
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { TILES } from "./map-config";

/** Stops of the time-of-day ramp as fractions of 05:40 to 19:10: 05:40, 09:00, 11:00, 13:00, 15:00, 17:00, 18:15, 19:10. */
const T = [0, 0.247, 0.395, 0.543, 0.691, 0.84, 0.932, 1] as const;

function tod(colors: readonly string[]): ExpressionSpecification {
  const out: (number | string | ExpressionSpecification)[] = [];
  colors.forEach((c, i) => out.push(T[i], c));
  return ["interpolate", ["linear"], ["global-state", "tod"], ...out] as unknown as ExpressionSpecification;
}

export const PALETTE = {
  //            dawn       9:00       11:00      13:00      15:00      17:00      dusk      night
  land: ["#E9DCCB", "#F1EADD", "#F4F1EA", "#F4F1EA", "#F2EBDD", "#EEDFC6", "#5A6584", "#26354A"],
  building: ["#FAF2E8", "#FBF8F1", "#FCFBF8", "#FBFAF7", "#FAF6EE", "#F9F0E0", "#8794B0", "#5E6F8E"],
  water: ["#B7C3C9", "#C3CED5", "#C8D3DA", "#C8D3DA", "#C4CFD6", "#BCC6CE", "#4F6280", "#1B2535"],
  road: ["#D3C5B0", "#D9D0BF", "#DBD4C5", "#DBD4C5", "#D8CEBB", "#D2C3A8", "#6A7694", "#3A4A64"],
  roadMajor: ["#C7B8A1", "#CFC4B0", "#D1C9B8", "#D1C9B8", "#CDC1AB", "#C6B596", "#7884A2", "#46577A"],
  park: ["#CDCDB0", "#D3D8BC", "#D6DBC0", "#D6DBC0", "#D2D3B4", "#CCCBA8", "#3A4A4E", "#2B3C3F"],
  rail: ["#9C9285", "#A29A8D", "#A29A8D", "#A29A8D", "#A29A8D", "#9A8E7B", "#7C88A6", "#5A6B88"],
} as const;

const SRC = "ofm";

export function buildStyle(opts: { mobile: boolean }): StyleSpecification {
  const hz = ["coalesce", ["get", "render_height"], 6] as unknown as ExpressionSpecification;
  const base = ["coalesce", ["get", "render_min_height"], 0] as unknown as ExpressionSpecification;

  const road = (id: string, classes: string[], widths: [number, number, number], color: ExpressionSpecification, minzoom = 10): LayerSpecification => ({
    id,
    type: "line",
    source: SRC,
    "source-layer": "transportation",
    minzoom,
    filter: ["all", ["in", ["get", "class"], ["literal", classes]], ["!=", ["get", "brunnel"], "tunnel"]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": color,
      "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 10, widths[0] * 0.4, 14, widths[1], 18, widths[2]],
    },
  });

  const layers: LayerSpecification[] = [
    { id: "land", type: "background", paint: { "background-color": tod(PALETTE.land) } },
    {
      id: "landcover-green",
      type: "fill",
      source: SRC,
      "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["wood", "grass"]]],
      paint: { "fill-color": tod(PALETTE.park), "fill-opacity": 0.55 },
    },
    {
      id: "park",
      type: "fill",
      source: SRC,
      "source-layer": "park",
      paint: { "fill-color": tod(PALETTE.park), "fill-opacity": 0.9 },
    },
    {
      id: "landuse-green",
      type: "fill",
      source: SRC,
      "source-layer": "landuse",
      filter: ["in", ["get", "class"], ["literal", ["cemetery", "pitch", "playground", "stadium"]]],
      paint: { "fill-color": tod(PALETTE.park), "fill-opacity": 0.55 },
    },
    { id: "water", type: "fill", source: SRC, "source-layer": "water", paint: { "fill-color": tod(PALETTE.water) } },
    {
      id: "waterway",
      type: "line",
      source: SRC,
      "source-layer": "waterway",
      paint: { "line-color": tod(PALETTE.water), "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.6, 17, 3] },
    },
    // Roads: hairlines, a little darker than the land. Minor streets only once you are close.
    road("road-minor", ["minor", "service", "track"], [0.5, 0.7, 2.2], tod(PALETTE.road), 13),
    road("road-tertiary", ["tertiary"], [0.7, 1.1, 3.4], tod(PALETTE.road), 11),
    road("road-secondary", ["secondary", "primary"], [0.9, 1.6, 4.6], tod(PALETTE.roadMajor), 10),
    road("road-trunk", ["trunk", "motorway"], [1.1, 2.0, 5.5], tod(PALETTE.roadMajor), 9),
    {
      id: "rail",
      type: "line",
      source: SRC,
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["==", ["get", "class"], "rail"],
      paint: {
        "line-color": tod(PALETTE.rail),
        "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.4, 17, 1.4],
      },
    },
    // Footprints, flat: what you see when the camera is far away.
    {
      id: "building-flat",
      type: "fill",
      source: SRC,
      "source-layer": "building",
      minzoom: 12,
      maxzoom: opts.mobile ? 15 : 14.5,
      paint: { "fill-color": tod(PALETTE.building), "fill-opacity": 0.85 },
    },
    // The model: extruded footprints. Vertical gradient gives the soft ambient-occlusion look.
    {
      id: "building-3d",
      type: "fill-extrusion",
      source: SRC,
      "source-layer": "building",
      minzoom: opts.mobile ? 15 : 14.5,
      filter: ["!=", ["get", "hide_3d"], true],
      paint: {
        "fill-extrusion-color": tod(PALETTE.building),
        "fill-extrusion-height": hz,
        "fill-extrusion-base": base,
        "fill-extrusion-opacity": 1,
        "fill-extrusion-vertical-gradient": true,
      },
    },
  ];

  return {
    version: 8,
    name: "beirut-model",
    state: { tod: { default: 0 } },
    sources: { [SRC]: { type: "vector", url: TILES.url } },
    ...(TILES.glyphs ? { glyphs: TILES.glyphs } : {}),
    light: { anchor: "map", position: [1.5, 90, 80], color: "#FFD9B0", intensity: 0.45 },
    layers,
  } as StyleSpecification;
}

/* ---------- time-of-day helpers (JS side: light and sky change per frame) ---------- */

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

function ramp(colors: readonly string[], t: number): string {
  if (t <= T[0]) return colors[0];
  for (let i = 1; i < T.length; i++) {
    if (t <= T[i]) {
      const k = (t - T[i - 1]) / (T[i] - T[i - 1]);
      const a = hex(colors[i - 1]);
      const b = hex(colors[i]);
      return toHex([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
    }
  }
  return colors[colors.length - 1];
}

function num(values: readonly number[], t: number): number {
  if (t <= T[0]) return values[0];
  for (let i = 1; i < T.length; i++) {
    if (t <= T[i]) return values[i - 1] + ((t - T[i - 1]) / (T[i] - T[i - 1])) * (values[i] - values[i - 1]);
  }
  return values[values.length - 1];
}

const LIGHT_COLOR = ["#FFEBD6", "#FFF6EA", "#FFFFFF", "#FFFFFF", "#FFFAF0", "#FFE6C4", "#B3C2EA", "#8EA2D4"];
const LIGHT_AZIMUTH = [95, 115, 145, 180, 220, 252, 270, 275];
const LIGHT_POLAR = [44, 40, 34, 30, 34, 42, 62, 72];
const LIGHT_INTENSITY = [0.3, 0.36, 0.36, 0.36, 0.4, 0.5, 0.45, 0.5];
const SKY = ["#EBC7AA", "#C9D6E0", "#BFD3E4", "#BDD2E4", "#C7D4DF", "#E7C9A6", "#3A4868", "#141C2B"];
const HORIZON = ["#F6DFC8", "#EDE9E0", "#EEF0EE", "#EEF0EE", "#EEEAE0", "#F3DDBC", "#6F7FA2", "#34435E"];
const FOG = ["#EEDCC8", "#F1EADD", "#F4F1EA", "#F4F1EA", "#F2EBDD", "#EEDFC6", "#4D5978", "#26354A"];

export function lightAt(t: number) {
  return {
    anchor: "map" as const,
    position: [1.5, num(LIGHT_AZIMUTH, t), num(LIGHT_POLAR, t)] as [number, number, number],
    color: ramp(LIGHT_COLOR, t),
    intensity: num(LIGHT_INTENSITY, t),
  };
}

export function skyAt(t: number) {
  return {
    "sky-color": ramp(SKY, t),
    "horizon-color": ramp(HORIZON, t),
    "fog-color": ramp(FOG, t),
    "fog-ground-blend": 0.35,
    "horizon-fog-blend": 0.7,
    "sky-horizon-blend": 0.6,
    "atmosphere-blend": 0,
  };
}
