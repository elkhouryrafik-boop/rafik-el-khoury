/**
 * The data layers drawn on the map (route, rings, rail, tower, heat, flow, lights) and the function that
 * advances them from scroll. Everything here is real GeoJSON anchored to the place. Layers only get
 * touched while their stop is on screen, and only when their value actually changed.
 */
import type { GeoJSONSource, Map as MapLibreMap, Marker, ExpressionSpecification } from "maplibre-gl";
import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";
import {
  localU,
  routeCoords,
  routeFractionAt,
  smooth,
  stopIndexAt,
  visibility,
  windowsLit,
} from "@/lib/journey";
import { publications } from "@/lib/publications";
import {
  HERO,
  flowCoords,
  flowNodePoints,
  flowNodes,
  heatPolygons,
  heatRings,
  lightPoints,
  partial,
  railCoords,
  railTicks,
  ringTags,
  ringsAt,
  shadeTrees,
} from "@/lib/mapdata";

const RED = "#C8362D";
const CLEAR = "rgba(200,54,45,0)";
const empty = <G extends LineString | Point | Polygon>(): FeatureCollection<G> => ({ type: "FeatureCollection", features: [] });
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const IDX = { rings: 2, rail: 3, tower: 4, heat: 5, flow: 6, lights: 7 };

type LL = [number, number];

export function addDataLayers(map: MapLibreMap) {
  const zoomWidth = (a: number, b: number): ExpressionSpecification =>
    ["interpolate", ["linear"], ["zoom"], 12, a, 17, b] as unknown as ExpressionSpecification;

  map.addSource("route", {
    type: "geojson",
    lineMetrics: true,
    data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: routeCoords } },
  });
  map.addLayer({
    id: "route-ahead",
    type: "line",
    source: "route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#111111", "line-opacity": 0.4, "line-width": zoomWidth(0.7, 1.6) },
  });
  map.addLayer({
    id: "route-done",
    type: "line",
    source: "route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-width": zoomWidth(1.6, 4.5),
      "line-gradient": ["step", ["line-progress"], RED, 0.0001, CLEAR] as unknown as ExpressionSpecification,
    },
  });

  for (const id of ["rings", "heat-lines", "rail-line", "flow-line"]) map.addSource(id, { type: "geojson", data: empty<LineString>() });
  map.addSource("heat-fill", { type: "geojson", data: heatPolygons });
  map.addSource("rail-ticks", { type: "geojson", data: { type: "FeatureCollection", features: railTicks } });
  map.addSource("trees", { type: "geojson", data: shadeTrees });
  map.addSource("flow-nodes", { type: "geojson", data: flowNodePoints });
  map.addSource("lights", { type: "geojson", data: lightPoints });
  map.addSource("hero", { type: "geojson", data: empty<Polygon>() });

  const line = (id: string, source: string, width: [number, number], dash?: number[]) =>
    map.addLayer({
      id,
      type: "line",
      source,
      layout: { "line-cap": dash ? "butt" : "round", "line-join": "round" },
      paint: { "line-color": RED, "line-opacity": 0, "line-width": zoomWidth(width[0], width[1]), ...(dash ? { "line-dasharray": dash } : {}) },
    });
  line("rings", "rings", [1, 2.2]);
  line("heat-lines", "heat-lines", [1, 2]);
  line("rail-line", "rail-line", [2, 4], [2.4, 1.6]);
  line("flow-line", "flow-line", [1.4, 3]);
  map.addLayer({
    id: "rail-ticks",
    type: "line",
    source: "rail-ticks",
    filter: ["<=", ["get", "k"], 0],
    paint: { "line-color": RED, "line-opacity": 0, "line-width": zoomWidth(1, 2.2) },
  });
  map.addLayer({
    id: "heat-fill",
    type: "fill",
    source: "heat-fill",
    paint: { "fill-color": RED, "fill-opacity": 0 },
  });
  map.addLayer({
    id: "hero",
    type: "fill-extrusion",
    source: "hero",
    paint: {
      "fill-extrusion-color": RED,
      "fill-extrusion-height": 0,
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": 0,
      "fill-extrusion-vertical-gradient": true,
    },
  });
  const dots = (id: string, source: string, r: [number, number], fill: string, stroke: string, filter?: ExpressionSpecification) =>
    map.addLayer({
      id,
      type: "circle",
      source,
      ...(filter ? { filter } : {}),
      paint: {
        "circle-color": fill,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, r[0], 17, r[1]] as unknown as ExpressionSpecification,
        "circle-stroke-color": stroke,
        "circle-stroke-width": 1.2,
        "circle-opacity": 0,
        "circle-stroke-opacity": 0,
      },
    });
  dots("trees", "trees", [2, 5], RED, "#F4F1EA", ["<", ["get", "i"], 0] as unknown as ExpressionSpecification);
  dots("flow-nodes", "flow-nodes", [3, 7], "#F4F1EA", RED, ["<", ["get", "i"], 0] as unknown as ExpressionSpecification);
  map.addLayer({
    id: "lights",
    type: "circle",
    source: "lights",
    filter: ["<", ["get", "i"], 0],
    paint: {
      "circle-color": "#FFE3A8",
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 4, 14, 8, 17, 14] as unknown as ExpressionSpecification,
      "circle-opacity": 0.95,
      "circle-stroke-color": "#FFF4D6",
      "circle-stroke-width": 1.5,
    },
  });
}

/** Small mono tags anchored to map positions (ring distances, flow nodes). Not place names. */
export function addTags(maplibregl: typeof import("maplibre-gl"), map: MapLibreMap) {
  const make = (at: LL, text: string, anchor: "left" | "top-left") => {
    // MapLibre owns the marker element's opacity, so the visible tag is a child we control.
    const box = document.createElement("div");
    const el = document.createElement("span");
    el.className = "jy-maptag";
    el.textContent = text;
    el.style.opacity = "0";
    box.appendChild(el);
    const m: Marker = new maplibregl.Marker({ element: box, anchor }).setLngLat(at).addTo(map);
    return { el, m };
  };
  return {
    rings: ringTags.map((t) => make(t.at, t.text, "left")),
    flow: flowNodes.map((n) => make(n.at, n.text, "top-left")),
  };
}

type Tags = ReturnType<typeof addTags>;

type State = Record<string, number | string>;

/** Advances every data layer from the scroll position p. */
export function makeUpdater(map: MapLibreMap, tags: Tags) {
  const last: State = {};
  const changed = (key: string, value: number | string, eps = 0.002) => {
    const prev = last[key];
    if (typeof value === "number" && typeof prev === "number" ? Math.abs(prev - value) < eps : prev === value) return false;
    last[key] = value;
    return true;
  };
  const src = (id: string) => map.getSource(id) as GeoJSONSource | undefined;
  const op = (layer: string, prop: string, key: string, v: number) => {
    if (changed(`${layer}.${prop}`, v)) map.setPaintProperty(layer, prop as "line-opacity", v);
  };
  const draw = (u: number, from: number, len: number) => smooth(clamp01((u - from) / len));
  const tagOp = (list: { el: HTMLElement }[], v: number, key: string) => {
    if (changed(key, v, 0.01)) list.forEach((t) => (t.el.style.opacity = v.toFixed(2)));
  };

  return function update(p: number) {
    const idx = stopIndexAt(p);
    // Route: travelled part red, the rest thin ink.
    const f = clamp01(routeFractionAt(p));
    if (changed("route", f, 0.001)) {
      map.setPaintProperty("route-done", "line-gradient", ["step", ["line-progress"], RED, Math.max(f, 0.0001), CLEAR] as unknown as ExpressionSpecification);
    }
    for (let i = IDX.rings; i <= IDX.lights; i++) {
      const u = localU(p, i);
      const near = Math.abs(i - idx) <= 1 && u > -0.05 && u < 1.05;
      const vis = near ? visibility(Math.min(1, Math.max(0, u)), i) : 0;
      const hold = near ? 1 : 0;
      if (i === IDX.rings) {
        const ts = [0, 1, 2].map((k) => draw(u, 0.04 + k * 0.09, 0.32));
        if (hold && changed("rings.t", ts.join(","))) (src("rings") as GeoJSONSource).setData(ringsAt(ts));
        op("rings", "line-opacity", "rings", vis);
        tagOp(tags.rings, vis * (ts[0] > 0.9 ? 1 : 0), "rings.tags");
      } else if (i === IDX.rail) {
        const t = draw(u, 0.04, 0.5);
        if (hold && changed("rail.t", t, 0.004)) (src("rail-line") as GeoJSONSource).setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: partial(railCoords, t) } } as Feature<LineString>);
        const n = Math.floor(t * 5 + 1e-6);
        if (changed("rail.n", n)) map.setFilter("rail-ticks", ["<=", ["get", "k"], n] as unknown as ExpressionSpecification);
        op("rail-line", "line-opacity", "rail", vis);
        op("rail-ticks", "line-opacity", "railt", vis);
      } else if (i === IDX.tower) {
        if (changed("hero.shape", 1)) {
          (src("hero") as GeoJSONSource).setData({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [HERO.ring] } } as Feature<Polygon>);
        }
        const floors = Math.round(HERO.height / 3.2);
        const built = Math.floor(draw(u, 0.05, 0.5) * floors + 1e-6) * 3.2;
        if (changed("hero.h", built, 0.1)) map.setPaintProperty("hero", "fill-extrusion-height", built);
        op("hero", "fill-extrusion-opacity", "hero", vis * 0.5);
      } else if (i === IDX.heat) {
        const ts = [0, 1, 2].map((k) => draw(u, 0.04 + k * 0.1, 0.28));
        if (hold && changed("heat.t", ts.join(","))) {
          (src("heat-lines") as GeoJSONSource).setData({
            type: "FeatureCollection",
            features: heatRings.map((r, k) => ({ type: "Feature", properties: { k }, geometry: { type: "LineString", coordinates: partial(r, ts[k]) } })).filter((x) => x.geometry.coordinates.length > 1),
          } as FeatureCollection<LineString>);
        }
        op("heat-lines", "line-opacity", "heatl", vis);
        op("heat-fill", "fill-opacity", "heatf", vis * 0.09 * draw(u, 0.3, 0.2));
        const n = Math.floor(draw(u, 0.3, 0.45) * shadeTrees.features.length + 1e-6);
        if (changed("trees.n", n)) map.setFilter("trees", ["<", ["get", "i"], n] as unknown as ExpressionSpecification);
        op("trees", "circle-opacity", "treeso", vis);
        op("trees", "circle-stroke-opacity", "trees2", vis);
      } else if (i === IDX.flow) {
        const t = draw(u, 0.06, 0.5);
        if (hold && changed("flow.t", t, 0.004)) (src("flow-line") as GeoJSONSource).setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: partial(flowCoords, t) } } as Feature<LineString>);
        const n = t > 0.98 ? 3 : t > 0.5 ? 2 : t > 0.01 ? 1 : 0;
        if (changed("flow.n", n)) map.setFilter("flow-nodes", ["<", ["get", "i"], n] as unknown as ExpressionSpecification);
        op("flow-line", "line-opacity", "flow", vis);
        op("flow-nodes", "circle-opacity", "flown", vis);
        op("flow-nodes", "circle-stroke-opacity", "flown2", vis);
        if (changed("flow.tags", n * 10 + Math.round(vis * 5), 0.5)) tags.flow.forEach((tg, k) => (tg.el.style.opacity = (k < n ? vis : 0).toFixed(2)));
      } else if (i === IDX.lights) {
        const n = windowsLit(u, publications.length);
        if (changed("lights.n", n)) map.setFilter("lights", ["<", ["get", "i"], n] as unknown as ExpressionSpecification);
      }
    }
  };
}
