export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import {
  handleSpatialBundleGet,
  handleSpatialBundlePost,
} from '@/lib/spatial/bundle-upload-handler';

/**
 * Streaming Spatial Bundle Chunk Endpoint (`/api/spatial/bundle/chunk`).
 * Delegates to the unified handler supporting `GET ?uploadId=...` offset checks,
 * raw `application/octet-stream` positional streaming, JSON `init`/`finalize`, and multipart batches.
 */
export async function GET(req: NextRequest) {
  return handleSpatialBundleGet(req);
}

export async function POST(req: NextRequest) {
  return handleSpatialBundlePost(req);
}
