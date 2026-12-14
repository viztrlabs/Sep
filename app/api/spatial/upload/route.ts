export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import {
  handleSpatialBundleGet,
  handleSpatialBundlePost,
} from '@/lib/spatial/bundle-upload-handler';

/**
 * Resumable & Streaming Spatial Bundle Upload Endpoint (`/api/spatial/upload`).
 * - `GET ?uploadId=...` reports already-committed file byte offsets in `/tmp` staging.
 * - `POST` supports JSON `init`/`finalize`, raw `application/octet-stream` positional chunk streaming,
 *   and small multipart batches so 272+ MB / 620+ file Pano2VR + `.sog` bundles upload cleanly.
 */
export async function GET(req: NextRequest) {
  return handleSpatialBundleGet(req);
}

export async function POST(req: NextRequest) {
  return handleSpatialBundlePost(req);
}
