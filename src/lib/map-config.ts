/**
 * Where the map gets its data. Everything that points at a third party lives here, so it can be
 * swapped for self-hosted PMTiles later without touching the style or the renderer.
 *
 * Today: OpenFreeMap vector tiles (OpenMapTiles schema), free, no key. https://openfreemap.org
 * The TileJSON URL has no date in it, so it always resolves to the current planet build.
 *
 * To self-host: replace TILES.url with a pmtiles:// URL (and register the pmtiles protocol),
 * or point TILES.url at your own TileJSON. The style in mapstyle.ts only needs the
 * OpenMapTiles layers (water, landcover, landuse, park, transportation, building).
 *
 * Glyphs: the style has no text layers on purpose (the site shows no place or street labels),
 * so no glyph server is needed. If labels are ever added, set GLYPHS here.
 */
export const TILES = {
  url: "https://tiles.openfreemap.org/planet",
  /** Not used while the map has no labels. */
  glyphs: undefined as string | undefined,
};

/** Shown, small, in a corner. Required by the data licences. */
export const ATTRIBUTION = [
  { label: "© OpenStreetMap", href: "https://www.openstreetmap.org/copyright" },
  { label: "OpenFreeMap", href: "https://openfreemap.org" },
  { label: "OpenMapTiles", href: "https://www.openmaptiles.org/" },
];
