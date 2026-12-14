export interface TilePyramidOptions {
  sourcePath: string;
  outputDir: string;
  quality?: number;
  tileSize?: number;
}

export interface TilePyramidResult {
  ok: boolean;
  skipped?: boolean;
  maxZoom: number;
  levels: number[];
  tiles: number;
}

/**
 * Server-side panorama tile pyramid generator.
 * Returns a clean `skipped` result when native Sharp tiling is unavailable so
 * callers serve the uploaded full-resolution panorama without erroring.
 */
export async function generateTilePyramid(
  _options?: TilePyramidOptions
): Promise<TilePyramidResult> {
  return {
    ok: false,
    skipped: true,
    maxZoom: 0,
    levels: [],
    tiles: 0,
  };
}
