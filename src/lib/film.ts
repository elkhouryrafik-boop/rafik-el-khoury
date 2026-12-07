/**
 * Optional street-level "dive": an image sequence drawn on a canvas, scrubbed by scroll.
 * Only stops that have a chapter in public/journey/manifest.json get a dive; every other stop stays on the map.
 *
 * A chapter is one or more folders of numbered frames treated as one clip. Frames load coarse to fine:
 * first every 16th frame of every chapter (a few frames each, so a dive can show at any scroll speed),
 * then the frames in between for the chapters near the current stop. Frames are drawn at the nearest
 * loaded index, and nothing redraws unless the frame changes. First paint never waits for it.
 */

export type FilmPart = { folder: string; frames: number };

export type FilmChapter = {
  id: string;
  /** Index of the stop this clip belongs to. */
  stop: number;
  /** Part of the stop (0..1) over which the map cross-dissolves to footage and back. */
  dive: [number, number];
  parts: FilmPart[];
};

export type Manifest = {
  version: number;
  aspect: [number, number];
  /** Widths available on disk, any order. */
  widths: number[];
  frameExt: string;
  /** Digits in the frame file name. */
  frameDigits: number;
  /** Number of the first frame file (default 1). */
  frameStart?: number;
  /** Focal point kept on screen when the frame is cropped to fit, 0..1. */
  focus?: { x: number; y: number };
  chapters: FilmChapter[];
};

const BASE = "/journey/";
const CONCURRENCY = 6;
const MAX_DPR = 2;

const COARSE_STEP = 16;

type ChapterState = {
  stop: number;
  urls: string[];
  /** Frame indices in load order: the coarse pass first, then progressively finer passes. */
  order: number[];
  /** How many entries of `order` make up the coarse pass. */
  coarse: number;
  images: Map<number, HTMLImageElement>;
  next: number;
  /** 0 nothing, 1 coarse pass only, 2 every frame. */
  level: 0 | 1 | 2;
};

/** Indices 0..n-1 ordered coarse to fine: step 16 (plus the last frame), then 8, 4, 2, 1. */
function loadOrder(n: number): { order: number[]; coarse: number } {
  const seen = new Set<number>();
  const order: number[] = [];
  const add = (i: number) => {
    if (i >= 0 && i < n && !seen.has(i)) {
      seen.add(i);
      order.push(i);
    }
  };
  for (let i = 0; i < n; i += COARSE_STEP) add(i);
  add(n - 1);
  const coarse = order.length;
  for (let step = COARSE_STEP / 2; step >= 1; step /= 2) for (let i = 0; i < n; i += step) add(i);
  return { order, coarse };
}

export class FilmPlayer {
  private ctx: CanvasRenderingContext2D | null;
  private width: number;
  private cssW = 0;
  private chapters: ChapterState[] = [];
  private active = 0;
  private paused = false;
  private disposed = false;
  private drawn = "";
  private dirty = true;
  private last: { ci: number; t: number } = { ci: -1, t: 0 };
  private focusStop = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private manifest: Manifest,
  ) {
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.width = this.pickWidth();
    this.buildUrls();
  }

  private pickWidth(): number {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const want = (this.cssW || window.innerWidth) * dpr * 0.75;
    const widths = [...this.manifest.widths].sort((a, b) => a - b);
    return widths.find((w) => w >= want) ?? widths[widths.length - 1];
  }

  private buildUrls() {
    const start = this.manifest.frameStart ?? 1;
    this.chapters = this.manifest.chapters.map((c) => {
      const urls: string[] = [];
      for (const part of c.parts) {
        for (let i = 0; i < part.frames; i++) {
          urls.push(`${BASE}${part.folder}/${this.width}/${String(i + start).padStart(this.manifest.frameDigits, "0")}.${this.manifest.frameExt}`);
        }
      }
      return { stop: c.stop, urls, ...loadOrder(urls.length), images: new Map(), next: 0, level: 0 as const };
    });
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = rect.width;
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const next = this.pickWidth();
    if (next !== this.width) {
      const levels = this.chapters.map((c) => c.level);
      this.width = next;
      this.buildUrls();
      levels.forEach((l, i) => (this.chapters[i].level = l));
      this.pump();
    }
    this.dirty = true;
    this.drawn = "";
    this.redraw();
  }

  /** Fetch the coarse pass of every chapter, so any dive can show whatever the scroll speed. */
  warm(): void {
    let changed = false;
    this.chapters.forEach((c) => {
      if (c.level === 0) {
        c.level = 1;
        changed = true;
      }
    });
    if (changed) this.pump();
  }

  /** Begin fetching every frame of a chapter. Safe to call repeatedly. */
  prefetch(ci: number): void {
    const c = this.chapters[ci];
    if (!c || c.level === 2) return;
    c.level = 2;
    this.pump();
  }

  /** Drop a chapter's in-between frames once the scroll is well away from it; the coarse pass stays. */
  release(ci: number): void {
    const c = this.chapters[ci];
    if (!c || c.level !== 2) return;
    const keep = new Set(c.order.slice(0, c.coarse));
    for (const k of [...c.images.keys()]) if (!keep.has(k)) c.images.delete(k);
    c.level = 1;
    c.next = Math.min(c.next, c.coarse);
  }

  /** Loading is served nearest stop first. */
  setFocusStop(stop: number): void {
    if (stop === this.focusStop) return;
    this.focusStop = stop;
    this.pump();
  }

  /** True once enough frames are in to show the dive (the rest sharpen the motion as they arrive). */
  usable(ci: number): boolean {
    const c = this.chapters[ci];
    return !!c && c.images.size >= Math.min(4, c.coarse);
  }

  /** 0..1: how much of the chapter is ready. */
  readiness(ci: number): number {
    const c = this.chapters[ci];
    return c ? c.images.size / c.urls.length : 0;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) this.pump();
  }

  private pump(): void {
    if (this.disposed || this.paused) return;
    // Nearest stop first; within a stop, the coarse pass of every chapter comes before any fine pass.
    const near = this.chapters
      .map((_, i) => i)
      .sort((a, b) => Math.abs(this.chapters[a].stop - this.focusStop) - Math.abs(this.chapters[b].stop - this.focusStop));
    const jobs: Array<[number, number]> = [];
    for (const ci of near) if (this.chapters[ci].level >= 1) jobs.push([ci, this.chapters[ci].coarse]);
    for (const ci of near) if (this.chapters[ci].level === 2) jobs.push([ci, this.chapters[ci].order.length]);
    for (const [ci, limit] of jobs) {
      if (this.active >= CONCURRENCY) break;
      const c = this.chapters[ci];
      while (this.active < CONCURRENCY && c.next < limit) {
        const idx = c.order[c.next++];
        if (c.images.has(idx)) continue;
        this.active++;
        const img = new Image();
        img.decoding = "async";
        img.src = c.urls[idx];
        const done = (ok: boolean) => {
          this.active--;
          const wanted = c.level === 2 || (c.level === 1 && c.order.indexOf(idx) < c.coarse);
          if (!this.disposed && wanted && ok) {
            c.images.set(idx, img);
            this.dirty = true;
            if (this.last.ci === ci) this.redraw();
          }
          this.pump();
        };
        img.decode().then(
          () => done(true),
          () => done(false),
        );
      }
    }
  }

  /** Draw chapter `ci` at t in 0..1 (nearest loaded frame). Cheap when nothing changed. */
  show(ci: number, t: number): void {
    this.last = { ci, t };
    this.redraw();
  }

  private redraw(): void {
    const { ci, t } = this.last;
    const c = this.chapters[ci];
    if (!c || !this.ctx || this.disposed) return;
    const n = c.urls.length;
    const want = Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))));
    let hit = -1;
    for (let d = 0; d < n && hit < 0; d++) {
      if (c.images.has(want - d)) hit = want - d;
      else if (c.images.has(want + d)) hit = want + d;
    }
    if (hit < 0) return;
    const key = `${ci}:${hit}:${this.width}`;
    if (!this.dirty && key === this.drawn) return;
    this.dirty = false;
    this.drawn = key;
    const img = c.images.get(hit)!;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const fx = this.manifest.focus?.x ?? 0.5;
    const fy = this.manifest.focus?.y ?? 0.5;
    this.ctx.drawImage(img, (cw - dw) * fx, (ch - dh) * fy, dw, dh);
  }

  dispose(): void {
    this.disposed = true;
    this.chapters.forEach((c) => c.images.clear());
  }
}
