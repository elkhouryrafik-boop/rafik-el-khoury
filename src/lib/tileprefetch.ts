import { TILES } from "./map-config";

/**
 * Warms the browser cache with the vector tiles the whole flight will need (the tiles are cached for years),
 * so a fast scroll does not outrun the network. The source's max zoom is 14, so a handful of z14 tiles cover
 * every view. Runs after the reveal, a few at a time, at low priority.
 */
const AREA = { west: 35.44, east: 35.58, south: 33.82, north: 33.92, z: 14 };

function tileXY(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  return [x, y];
}

export async function prefetchTiles(signal: { cancelled: boolean }): Promise<void> {
  try {
    const tj = (await (await fetch(TILES.url)).json()) as { tiles?: string[] };
    const tpl = tj.tiles?.[0];
    if (!tpl) return;
    const [x0, y0] = tileXY(AREA.west, AREA.north, AREA.z);
    const [x1, y1] = tileXY(AREA.east, AREA.south, AREA.z);
    const urls: string[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) urls.push(tpl.replace("{z}", String(AREA.z)).replace("{x}", String(x)).replace("{y}", String(y)));
    let next = 0;
    const worker = async () => {
      while (next < urls.length && !signal.cancelled) {
        const u = urls[next++];
        try {
          const r = await fetch(u, { priority: "low" } as RequestInit);
          await r.arrayBuffer();
        } catch {
          /* a missed tile is fetched normally later */
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  } catch {
    /* offline or blocked: the map still loads tiles as it needs them */
  }
}
