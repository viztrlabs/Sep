export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { handleSpatialBundlePost } from '@/lib/spatial/bundle-upload-handler';

/**
 * Chunked & Batched Spatial Bundle Upload Endpoint (`/api/spatial/upload`).
 * Supports `init`, `batch` (10–15 files or ~3.5 MB chunks), and `finalize`
 * so large Pano2VR bundles (150+ MB) never trigger reverse-proxy HTTP 413 limits.
 */
export async function POST(req: NextRequest) {
  return handleSpatialBundlePost(req);
}
