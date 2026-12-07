"use client";

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { FilmPlayer, type Manifest } from "@/lib/film";
import { ATTRIBUTION } from "@/lib/map-config";
import { buildStyle, lightAt, skyAt } from "@/lib/mapstyle";
import { cameraAt } from "@/lib/camera";
import {
  LINKS,
  PROFILE,
  clockAt,
  clockStops,
  dayFraction,
  formatClock,
  localU,
  rise,
  routeCoords,
  routeFractionAt,
  smooth,
  stopIndexAt,
  stops,
  targetProgress,
  totalWeight,
  visibility,
  windowsLit,
} from "@/lib/journey";
import { publications } from "@/lib/publications";
import { prefetchTiles } from "@/lib/tileprefetch";
import { webglAvailable } from "@/lib/webgl";
import { FIGURES, FIG_H, FIG_W } from "./Figures";
import { addDataLayers, addTags, makeUpdater } from "./mapLayers";
import "./journey.css";

const JourneyPanel = lazy(() => import("./JourneyPanel"));

const SUN = { cx: 40, cy: 40, r: 36 };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Seconds the smoothed scroll takes to settle: long enough to hide wheel steps, short enough to feel direct. */
const SMOOTH_TIME = 0.28;

/* ---------- overview inset: the real route, north-up ---------- */
const INSET = (() => {
  const xs = routeCoords.map((c) => c[0]);
  const ys = routeCoords.map((c) => c[1]);
  const minX = Math.min(...xs);
  const maxY = Math.max(...ys);
  const k = 0.83;
  const w = (Math.max(...xs) - minX) * k;
  const h = maxY - Math.min(...ys);
  const scale = 100 / Math.max(w, h);
  const pt = (lon: number, lat: number) => ({ x: (lon - minX) * k * scale + 6, y: (maxY - lat) * scale + 6 });
  const thin = routeCoords.filter((_, i) => i % 3 === 0 || i === routeCoords.length - 1).map((c) => pt(c[0], c[1]));
  const cum: number[] = [0];
  thin.forEach((p, i) => i && cum.push(cum[i - 1] + Math.hypot(p.x - thin[i - 1].x, p.y - thin[i - 1].y)));
  return { pt, thin, cum, total: cum[cum.length - 1], W: w * scale + 12, H: h * scale + 12 };
})();

function insetAt(f: number): { x: number; y: number; points: string } {
  const want = f * INSET.total;
  const pts: string[] = [];
  let x = INSET.thin[0].x;
  let y = INSET.thin[0].y;
  for (let i = 0; i < INSET.thin.length; i++) {
    if (INSET.cum[i] <= want) {
      x = INSET.thin[i].x;
      y = INSET.thin[i].y;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    } else {
      const a = INSET.thin[i - 1];
      const b = INSET.thin[i];
      const k = (want - INSET.cum[i - 1]) / (INSET.cum[i] - INSET.cum[i - 1]);
      x = a.x + (b.x - a.x) * k;
      y = a.y + (b.y - a.y) * k;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      break;
    }
  }
  return { x, y, points: pts.join(" ") };
}

const doorHref = (id: string) =>
  id === "about" ? "/plain/#about" : id.startsWith("p:") ? `/plain/#project-${id.slice(2)}` : id.startsWith("e:") ? "/plain/#earlier" : "/plain/#work";

export function Journey({ manifest }: { manifest: Manifest }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mapElRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const sunArcRef = useRef<SVGPathElement>(null);
  const sunDotRef = useRef<SVGCircleElement>(null);
  const insetDoneRef = useRef<SVGPolylineElement>(null);
  const insetDotRef = useRef<SVGCircleElement>(null);
  const insetCaptionRef = useRef<HTMLParagraphElement>(null);
  const loaderFillRef = useRef<HTMLSpanElement>(null);
  const beatRefs = useRef<(HTMLElement | null)[]>([]);
  const stopRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const tickRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const tickFillRef = useRef<HTMLSpanElement>(null);
  const windowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const figRef = useRef<SVGGElement>(null);
  const pinnedRef = useRef(false);

  const [openId, setOpenId] = useState<string | null>(null);
  const [fig, setFig] = useState<{ x: number; y: number; scale: number } | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  /* ---------- pinned vs. plain fallback (reduced motion, no WebGL, no JS) ---------- */
  useLayoutEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const sync = () => {
      pinnedRef.current = !mql.matches && webglAvailable();
      root.classList.toggle("jy-pinned", pinnedRef.current);
    };
    sync();
    mql.addEventListener("change", sync);
    return () => {
      mql.removeEventListener("change", sync);
      root.classList.remove("jy-pinned");
    };
  }, []);

  /* ---------- the engine: one rAF loop, one smoothed progress value ---------- */
  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const mapEl = mapElRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !mapEl || !canvas || !pinnedRef.current) return;
    const narrow = window.matchMedia("(max-width: 759px)").matches;
    const setLoader = (v: number) => loaderFillRef.current?.style.setProperty("transform", `scaleX(${v})`);
    setLoader(0.12);

    let disposed = false;
    const prefetchSignal = { cancelled: false };
    let map: MapLibreMap | null = null;
    let film: FilmPlayer | null = null;
    let raf = 0;
    let inView = true;
    let cur = -1;
    let vel = 0;
    let target = 0;
    let revealed = false;
    let mapReady = false;
    let diveAlpha = 0;
    let updateLayers: ((p: number) => void) | null = null;
    const lastCam = { s: "" };
    const lastTod = { v: -1 };
    const lastFrame = { t: 0 };
    const root = document.documentElement;
    // ?perf in the address bar collects how long our own per-frame work takes (see docs/journey/DESIGN.md).
    const perfStats: number[] | null = location.search.includes("perf") ? ((window as unknown as { __jyPerf?: number[] }).__jyPerf = []) : null;

    const readProgress = () => {
      const range = section.offsetHeight - stage.offsetHeight;
      if (range <= 0) return 0;
      return clamp01(-section.getBoundingClientRect().top / range);
    };

    const layout = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (w < 760) {
        const plateTop = Math.min(...beatRefs.current.slice(1, 6).map((el) => (el?.querySelector<HTMLElement>(".jy-plate")?.getBoundingClientRect().top ?? h) - stage.getBoundingClientRect().top));
        const y0 = 96;
        const y1 = plateTop - 14;
        const sc = Math.min((w - 32) / FIG_W, (y1 - y0) / FIG_H, 1.2);
        setFig(sc >= 0.55 ? { x: (w - FIG_W * sc) / 2, y: y0 + (y1 - y0 - FIG_H * sc) / 2, scale: sc } : null);
      } else {
        const x0 = w * 0.62;
        const x1 = w - 56;
        const sc = Math.min((x1 - x0) / FIG_W, 1.6);
        setFig(sc >= 0.6 ? { x: x1 - FIG_W * sc, y: 110, scale: sc } : null);
      }
    };

    /* everything that depends on the smoothed progress p */
    const apply = (p: number) => {
      const idx = stopIndexAt(p);
      const minutes = clockAt(p);
      const tod = dayFraction(minutes);

      // Map camera: one jumpTo per frame, only when it changed.
      if (map && mapReady) {
        const cam = cameraAt(p);
        const pitch = narrow ? Math.max(40, cam.pitch - 8) : cam.pitch;
        const key = `${cam.lng.toFixed(6)},${cam.lat.toFixed(6)},${cam.zoom.toFixed(3)},${pitch.toFixed(2)},${cam.bearing.toFixed(2)}`;
        if (inView && key !== lastCam.s) {
          lastCam.s = key;
          const h = stage.clientHeight;
          const w = stage.clientWidth;
          map.jumpTo({
            center: [cam.lng, cam.lat],
            zoom: narrow ? cam.zoom - 0.25 : cam.zoom,
            pitch,
            bearing: cam.bearing,
            padding: narrow ? { top: 0, left: 0, right: 0, bottom: Math.round(h * 0.34) } : { top: 0, left: Math.round(w * 0.16), right: 0, bottom: 0 },
          });
        }
        if (Math.abs(tod - lastTod.v) > 0.0015) {
          lastTod.v = tod;
          map.setGlobalStateProperty("tod", tod);
          map.setLight(lightAt(tod));
          map.setSky(skyAt(tod));
        }
        if (inView && updateLayers) {
          updateLayers(p);
        }
      }

      // Furniture: clock, sun arc, route inset.
      if (clockRef.current) clockRef.current.textContent = formatClock(minutes);
      sunArcRef.current?.style.setProperty("stroke-dashoffset", String(1 - tod));
      const a = Math.PI * tod;
      sunDotRef.current?.setAttribute("cx", String(SUN.cx - SUN.r * Math.cos(a)));
      sunDotRef.current?.setAttribute("cy", String(SUN.cy - SUN.r * Math.sin(a)));
      const f = routeFractionAt(p);
      const at = insetAt(f);
      insetDoneRef.current?.setAttribute("points", at.points);
      insetDotRef.current?.setAttribute("cx", at.x.toFixed(1));
      insetDotRef.current?.setAttribute("cy", at.y.toFixed(1));
      if (insetCaptionRef.current && insetCaptionRef.current.dataset.i !== String(idx)) {
        insetCaptionRef.current.dataset.i = String(idx);
        insetCaptionRef.current.textContent = stops[idx].title === PROFILE.name ? "Arrival" : stops[idx].title;
      }
      tickFillRef.current?.style.setProperty("transform", `scaleX(${p.toFixed(4)})`);
      const mark = (el: HTMLElement | null, i: number) => {
        if (!el) return;
        if ((el.getAttribute("aria-current") === "step") !== (i === idx)) {
          if (i === idx) el.setAttribute("aria-current", "step");
          else el.removeAttribute("aria-current");
        }
      };
      stopRefs.current.forEach((el, i) => mark(el, i));
      tickRefs.current.forEach((el, i) => mark(el, i));

      // Street-level dive: the map cross-dissolves to footage and back, scrubbed by the same progress.
      if (film) {
        let alpha = 0;
        film.setFocusStop(idx);
        manifest.chapters.forEach((c, ci) => {
          const u = localU(p, c.stop);
          if (u > c.dive[0] - 0.02 && u < c.dive[1] + 0.02) {
            const fadeIn = smooth(clamp01((u - c.dive[0]) / 0.08));
            const fadeOut = smooth(clamp01((c.dive[1] - u) / 0.08));
            const ready = film!.usable(ci) ? 1 : 0;
            alpha = Math.min(fadeIn, fadeOut) * ready;
            film!.show(ci, clamp01((u - c.dive[0]) / (c.dive[1] - c.dive[0])));
          }
          // Every frame for the current stop and its neighbours; further away only the coarse pass stays.
          if (Math.abs(idx - c.stop) <= 1) film!.prefetch(ci);
          else if (Math.abs(idx - c.stop) > 2) film!.release(ci);
        });
        diveAlpha = alpha;
        if (Math.abs(alpha - (Number(canvas.dataset.a) || 0)) > 0.004) {
          canvas.dataset.a = alpha.toFixed(3);
          canvas.style.opacity = alpha.toFixed(3);
        }
      }

      // Text: rises and fades in over the first 15 % of a stop, out over the last 12 %.
      let scrim = 0;
      stops.forEach((s, i) => {
        const u = localU(p, i);
        const off = u < -0.02 || u > 1.02;
        const vis = off ? 0 : visibility(clamp01(u), i);
        const el = beatRefs.current[i];
        if (el) {
          el.style.setProperty("--vis", vis.toFixed(3));
          el.style.setProperty("--rise", off ? "0" : rise(clamp01(u), i).toFixed(3));
          const on = vis > 0.01 ? "1" : "0";
          if (el.dataset.on !== on) el.dataset.on = on;
          scrim = Math.max(scrim, vis);
        }
        if (s.figure && figRef.current) {
          const g = figRef.current;
          g.style.opacity = vis.toFixed(3);
          if (vis > 0.01) {
            const fu = clamp01(u) / 0.5;
            g.querySelectorAll<SVGElement>("[data-d]").forEach((e) => {
              const [st, len] = (e.dataset.d as string).split(",").map(Number);
              const t = clamp01((fu - st) / len);
              e.style.strokeDashoffset = String(1 - smooth(t));
              e.classList.toggle("jy-live", t > 0 && t < 1);
            });
            g.querySelectorAll<SVGElement>("[data-f]").forEach((e) => {
              e.style.opacity = String(smooth(clamp01((fu - Number(e.dataset.f)) / 0.06)));
            });
          }
        }
        if (i === stops.length - 1) {
          const lit = windowsLit(clamp01(u), publications.length);
          windowRefs.current.forEach((w, k) => {
            if (!w) return;
            const on = k < lit ? "1" : "0";
            if (w.dataset.lit !== on) w.dataset.lit = on;
          });
        }
      });
      stage.style.setProperty("--jy-scrim", scrim.toFixed(3));
      // Paper text on a dark scrim over footage and at dusk; ink on paper over the map by day.
      const theme = idx === stops.length - 1 || diveAlpha > 0.35 ? "dusk" : "day";
      if (stage.dataset.theme !== theme) stage.dataset.theme = theme;

    };

    /* the loop runs only while the smoothed value is still moving */
    const frame = (now: number) => {
      raf = 0;
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - (lastFrame.t || now - 16)) / 1000));
      lastFrame.t = now;
      target = readProgress();
      if (cur < 0) cur = target;
      // Critically damped smoothing (no overshoot): wheel steps never show.
      const omega = 2 / SMOOTH_TIME;
      const x = omega * dt;
      const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const change = cur - target;
      const tmp = (vel + omega * change) * dt;
      vel = (vel - omega * tmp) * e;
      cur = target + (change + tmp) * e;
      const settled = Math.abs(cur - target) < 0.00002 && Math.abs(vel) < 0.0003;
      if (settled) {
        cur = target;
        vel = 0;
      }
      if (perfStats) {
        const t0 = performance.now();
        apply(cur);
        perfStats.push(performance.now() - t0);
      } else apply(cur);
      const flag = settled ? "1" : "0";
      if (stage.dataset.settled !== flag) stage.dataset.settled = flag;
      if (!settled) raf = requestAnimationFrame(frame);
      else lastFrame.t = 0;
    };
    const kick = () => {
      if (!raf && !disposed) raf = requestAnimationFrame(frame);
    };

    const reveal = () => {
      if (revealed || disposed) return;
      revealed = true;
      setLoader(1);
      stage.dataset.ready = "1";
      film?.setPaused(false);
      void prefetchTiles(prefetchSignal);
      film?.warm();
    };

    (async () => {
      const maplibregl = await import("maplibre-gl");
      if (disposed) return;
      // The worker is a separate file that bundlers do not emit; scripts/copy-maplibre-worker.mjs puts it in /vendor.
      maplibregl.setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");
      setLoader(0.3);
      const start = cameraAt(readProgress());
      try {
        map = new maplibregl.Map({
          container: mapEl,
          style: buildStyle({ mobile: narrow }),
          center: [start.lng, start.lat],
          zoom: start.zoom,
          pitch: start.pitch,
          bearing: start.bearing,
          maxPitch: 80,
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          canvasContextAttributes: { antialias: !narrow },
        });
      } catch {
        root.classList.remove("jy-pinned");
        return;
      }
      const m = map;
      if (process.env.NODE_ENV !== "production") (window as unknown as { __jyMap?: MapLibreMap }).__jyMap = m;
      m.on("error", (e) => {
        // A failed tile is not fatal; a style that never loads is handled by the timeout below.
        if (process.env.NODE_ENV !== "production") console.debug("map", e?.error?.message);
      });
      m.once("load", () => {
        if (disposed) return;
        setLoader(0.6);
        addDataLayers(m);
        const tags = addTags(maplibregl, m);
        updateLayers = makeUpdater(m, tags);
        mapReady = true;
        m.setLight(lightAt(0));
        m.setSky(skyAt(0));
        film = new FilmPlayer(canvas, manifest);
        film.setPaused(true);
        film.resize();
        layout();
        cur = target = readProgress();
        apply(cur);
        m.once("idle", () => {
          setLoader(0.9);
          Promise.resolve(document.fonts?.ready).then(() => reveal());
        });
      });
      window.setTimeout(reveal, 9000);
    })();

    const onResize = () => {
      film?.resize();
      layout();
      lastCam.s = "";
      kick();
    };
    const io = new IntersectionObserver(
      ([en]) => {
        inView = en.isIntersecting;
        film?.setPaused(!inView || document.hidden);
        if (inView) {
          lastCam.s = "";
          kick();
        }
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(section);
    const onVis = () => {
      film?.setPaused(document.hidden || !inView);
      if (!document.hidden) kick();
    };
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    document.fonts?.ready.then(() => {
      layout();
      kick();
    });

    return () => {
      disposed = true;
      prefetchSignal.cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
      film?.dispose();
      map?.remove();
      map = null;
    };
  }, [manifest]);

  /* ---------- travel to a stop ---------- */
  const travel = (i: number) => {
    const sec = sectionRef.current;
    const stage = stageRef.current;
    if (!sec || !stage) return;
    const range = sec.offsetHeight - stage.offsetHeight;
    const top = sec.getBoundingClientRect().top + window.scrollY + targetProgress(i) * range;
    window.scrollTo({ top: Math.round(top) + (i === 0 ? 0 : 1), behavior: "smooth" });
  };
  const onStop = (i: number) => (e: React.MouseEvent) => {
    if (!pinnedRef.current || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    travel(i);
  };

  /* ---------- doors: the project panel ---------- */
  const openDoor = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    returnFocus.current = e.currentTarget;
    setOpenId(id);
  };
  const closeDoor = () => {
    setOpenId(null);
    const el = returnFocus.current;
    requestAnimationFrame(() => el?.focus({ preventScroll: true }));
  };
  useEffect(() => {
    if (!openId) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, [openId]);

  const Timeline = FIGURES.timeline;

  return (
    <>
      <section
        ref={sectionRef}
        id="journey"
        className="jy-section"
        aria-label="A scroll through the work, flown over a map"
        style={{ "--jy-w": totalWeight } as React.CSSProperties}
      >
        <div ref={stageRef} className="jy-stage" data-dim={openId ? "1" : "0"} data-theme="day" data-ready="0">
          <div ref={mapElRef} className="jy-map" aria-hidden="true" />
          <canvas ref={canvasRef} className="jy-canvas" aria-hidden="true" />
          <div className="jy-vignette" aria-hidden="true" />
          <div className="jy-grain" aria-hidden="true" />
          <div className="jy-scrim-top" aria-hidden="true" />
          <div className="jy-scrim" aria-hidden="true" />

          {/* Education timeline, drawn over the footage at stop 1 */}
          <svg className="jy-overlay" aria-hidden="true" focusable="false">
            {fig && (
              <g
                ref={figRef}
                className="jy-fig"
                style={{ opacity: 0, "--sw": 1.5 / fig.scale } as React.CSSProperties}
                transform={`translate(${fig.x.toFixed(1)} ${fig.y.toFixed(1)}) scale(${fig.scale.toFixed(3)})`}
              >
                <Timeline />
              </g>
            )}
          </svg>

          {/* Fixed furniture: name and role, clock and sun arc */}
          <header className="jy-top">
            <p className="jy-name">
              <span className="jy-name-main">{PROFILE.name}</span>
              <span className="jy-name-role">{PROFILE.role}</span>
            </p>
            <div className="jy-clockbox" aria-hidden="true">
              <svg viewBox="0 0 80 46" className="jy-sun" focusable="false">
                <path d="M4,40 A36,36 0 0 1 76,40" className="jy-sun-track" />
                <path ref={sunArcRef} d="M4,40 A36,36 0 0 1 76,40" pathLength={1} className="jy-sun-arc" style={{ strokeDashoffset: 1 }} />
                <circle ref={sunDotRef} cx={4} cy={40} r={3.2} className="jy-sun-dot" />
              </svg>
              <span ref={clockRef} className="jy-clock-now">
                {stops[0].clock}
              </span>
            </div>
          </header>

          {/* Narrow screens: thin progress line along the top edge, eight ticks that are links */}
          <nav className="jy-tickline" aria-label="The eight stops (progress line)">
            <span className="jy-tickline-bar" aria-hidden="true" />
            <span ref={tickFillRef} className="jy-tickline-fill" aria-hidden="true" />
            <ol>
              {stops.map((s, i) => (
                <li key={s.id} style={{ left: `${clockStops[i].p * 100}%` }}>
                  <a
                    ref={(el) => {
                      tickRefs.current[i] = el;
                    }}
                    href={`#beat-${i}`}
                    aria-label={`Stop ${i + 1}: ${s.title}`}
                    aria-current={i === 0 ? "step" : undefined}
                    onClick={onStop(i)}
                  />
                </li>
              ))}
            </ol>
          </nav>

          {/* Overview inset: the whole route, north-up, current position. The eight stops are links. */}
          <nav className="jy-inset" aria-label="The eight stops">
            <div className="jy-inset-box" style={{ aspectRatio: `${INSET.W} / ${INSET.H}` }}>
              <svg viewBox={`0 0 ${INSET.W.toFixed(1)} ${INSET.H.toFixed(1)}`} className="jy-inset-svg" aria-hidden="true" focusable="false">
                <polyline points={INSET.thin.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ")} className="jy-route-all" />
                <polyline ref={insetDoneRef} points="" className="jy-route-done" />
                {stops.map((s) => {
                  const q = INSET.pt(s.at.lon, s.at.lat);
                  return <circle key={s.id} cx={q.x} cy={q.y} r={1.7} className="jy-inset-tick" />;
                })}
                <circle ref={insetDotRef} cx={INSET.thin[0].x} cy={INSET.thin[0].y} r={3} className="jy-route-dot" />
              </svg>
              <ol className="jy-stops">
                {stops.map((s, i) => {
                  const q = INSET.pt(s.at.lon, s.at.lat);
                  return (
                    <li key={s.id} style={{ left: `${(q.x / INSET.W) * 100}%`, top: `${(q.y / INSET.H) * 100}%` }}>
                      <a
                        ref={(el) => {
                          stopRefs.current[i] = el;
                        }}
                        href={`#beat-${i}`}
                        className="jy-stop"
                        aria-label={`Stop ${i + 1}: ${s.title}`}
                        title={s.title}
                        aria-current={i === 0 ? "step" : undefined}
                        onClick={onStop(i)}
                      >
                        <span className="jy-sr">{i + 1}</span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </div>
            <p ref={insetCaptionRef} className="jy-inset-caption" aria-hidden="true">
              Arrival
            </p>
          </nav>

          {/* Stops: all eight are real HTML, in reading order */}
          <div className="jy-beats">
            {stops.map((s, i) => {
              const last = i === stops.length - 1;
              const Title = i === 0 ? "h1" : "h2";
              return (
                <article
                  key={s.id}
                  id={`beat-${i}`}
                  ref={(el) => {
                    beatRefs.current[i] = el;
                  }}
                  className={`jy-beat${last ? " jy-beat-last" : ""}${i === 0 ? " jy-beat-first" : ""}`}
                  data-on={i === 0 ? "1" : "0"}
                  aria-labelledby={`beat-${i}-title`}
                >
                  <div className="jy-plate">
                    <p className="jy-meta">
                      <span className="jy-meta-n">{String(i + 1).padStart(2, "0")}</span>
                      <time className="jy-meta-clock">{s.clock}</time>
                    </p>
                    <Title id={`beat-${i}-title`} className={i === 0 ? "jy-h jy-h-display" : "jy-h"}>
                      {s.title}
                    </Title>
                    {i === 0 && <p className="jy-role">{PROFILE.role}</p>}
                    <p className="jy-sentence">{s.sentence}</p>

                    {s.metrics.length > 0 && (
                      <ul className="jy-metrics" aria-label="Three numbers">
                        {s.metrics.map((m) => (
                          <li key={m.label}>
                            <span className="jy-metric-v">{m.value}</span>
                            <span className="jy-metric-l">{m.label}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {last && (
                      <ol className="jy-windows" aria-label="Public repositories, oldest first">
                        {publications.map((pub, k) => (
                          <li
                            key={pub.name}
                            ref={(el) => {
                              windowRefs.current[k] = el;
                            }}
                            data-lit="0"
                            className="jy-window"
                          >
                            <a href={pub.href} target="_blank" rel="noreferrer" title={pub.description}>
                              <span className="jy-win" aria-hidden="true" />
                              <span className="jy-win-text">
                                <span className="jy-win-name">{pub.name}</span>
                                <span className="jy-win-date">{pub.created.slice(0, 7)}</span>
                                <span className="jy-win-desc">{pub.description}</span>
                              </span>
                            </a>
                          </li>
                        ))}
                      </ol>
                    )}

                    {(s.doors.length > 0 || s.links) && (
                      <ul className="jy-doors" aria-label={s.doors.length ? "Projects and background" : "Links"}>
                        {s.doors.map((d) => (
                          <li key={d.id}>
                            <a href={doorHref(d.id)} onClick={openDoor(d.id)} data-door={d.id}>
                              {d.label}
                            </a>
                          </li>
                        ))}
                        {s.links?.map((l) => (
                          <li key={l.href}>
                            <a href={l.href}>{l.label}</a>
                          </li>
                        ))}
                      </ul>
                    )}
                    {i === 0 && (
                      <p className="jy-scroll" aria-hidden="true">
                        <span className="jy-scroll-tick" />
                        Scroll
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Fixed furniture: links and the required map credit */}
          <footer className="jy-bottom">
            <p className="jy-attrib">
              {ATTRIBUTION.map((a, i) => (
                <span key={a.href}>
                  {i > 0 && " · "}
                  <a href={a.href} target="_blank" rel="noreferrer">
                    {a.label}
                  </a>
                </span>
              ))}
            </p>
            <p className="jy-links">
              <a href={LINKS.plain}>Read as plain CV</a>
              <a href={LINKS.cv}>CV (PDF)</a>
            </p>
          </footer>

          {/* Loading state: name and a thin progress line, until style, tiles and fonts are ready */}
          <div className="jy-loader" aria-hidden="true">
            <p className="jy-loader-name">{PROFILE.name}</p>
            <p className="jy-loader-role">{PROFILE.role}</p>
            <span className="jy-loader-bar">
              <span ref={loaderFillRef} className="jy-loader-fill" />
            </span>
          </div>
        </div>
      </section>

      {openId && (
        <Suspense fallback={null}>
          <JourneyPanel doorId={openId} onClose={closeDoor} />
        </Suspense>
      )}
    </>
  );
}
