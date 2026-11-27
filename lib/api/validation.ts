import { NextResponse } from 'next/server';

export interface RateLimitConfig {
  limit?: number;
  window?: string;
  windowMs?: number;
  maxRequests?: number;
  keyPrefix?: string;
}

export function generateRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function addRequestIdHeaders(res: NextResponse, requestId?: string): NextResponse {
  res.headers.set('x-request-id', requestId || generateRequestId());
  return res;
}

export async function applyRateLimit(_req?: Request | any, _config?: RateLimitConfig): Promise<NextResponse | null> {
  return null;
}

export function successResponse(data: any, status = 200, requestId?: string) {
  const res = NextResponse.json(data, { status });
  return addRequestIdHeaders(res, requestId);
}

export function createdResponse(data: any, requestId?: string) {
  return successResponse(data, 201, requestId);
}

export function noContentResponse(requestId?: string) {
  const res = new NextResponse(null, { status: 204 });
  return addRequestIdHeaders(res, requestId);
}

export function handleApiError(error: unknown, requestId?: string) {
  const message = error instanceof Error ? error.message : 'Internal server error';
  const res = NextResponse.json({ error: message }, { status: 500 });
  return addRequestIdHeaders(res, requestId);
}
