'use client';

import type { CreateLeadInput, FrontendWorkspaceState, ProjectStatus } from '@/lib/frontend/types';

export type BackendSyncMode = 'local_preview' | 'supabase';

export interface WorkspaceHydrationResult {
  configured: boolean;
  mode: BackendSyncMode;
  state: Partial<FrontendWorkspaceState> | null;
}

export interface RemoteClientAccessResult {
  configured: boolean;
  mode: BackendSyncMode;
  project: {
    id: string;
    slug: string;
    code: string;
    title: string;
    clientOrganization: string;
    status: ProjectStatus;
  } | null;
  error?: string;
}

export type SegregatedStorageBucket = 'viztr-masters' | 'viztr-derivatives' | 'viztr-tours';

export interface SignedUploadResponse {
  success: boolean;
  configured?: boolean;
  mode?: BackendSyncMode;
  bucket?: SegregatedStorageBucket;
  storagePath?: string;
  signedUrl?: string;
  token?: string;
  assetId?: string;
  expiresInSeconds?: number;
  error?: string;
}

export interface SignedDownloadResponse {
  success: boolean;
  configured?: boolean;
  mode?: BackendSyncMode;
  signedUrl?: string;
  expiresInSeconds?: number;
  error?: string;
}

/**
 * Client-side API bridge that communicates exclusively with server-side `/api/backend/*`
 * routes. Browser components never import the Supabase SDK directly.
 */
export async function fetchBackendWorkspace(): Promise<WorkspaceHydrationResult> {
  try {
    const res = await fetch('/api/backend/workspace', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    if (!res.ok) {
      return { configured: false, mode: 'local_preview', state: null };
    }
    const json = (await res.json()) as {
      success?: boolean;
      configured?: boolean;
      mode?: BackendSyncMode;
      state?: Partial<FrontendWorkspaceState> | null;
    };
    return {
      configured: Boolean(json.configured),
      mode: json.mode === 'supabase' ? 'supabase' : 'local_preview',
      state: json.state ?? null,
    };
  } catch {
    return { configured: false, mode: 'local_preview', state: null };
  }
}

export function dispatchBackendMutation(
  action: string,
  payload: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return;
  void fetch('/api/backend/workspace', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ action, payload }),
  }).catch(() => {
    // Non-blocking sync: local optimistic state remains intact in preview mode
  });
}

export function dispatchPublicLead(input: CreateLeadInput): void {
  if (typeof window === 'undefined') return;
  void fetch('/api/backend/public-lead', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(input),
  }).catch(() => {
    // Non-blocking sync: local lead record remains visible in preview mode
  });
}

export async function verifyClientAccessCodeRemote(
  code: string
): Promise<RemoteClientAccessResult> {
  try {
    const res = await fetch('/api/backend/client-access', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ code }),
    });
    const json = (await res.json().catch(() => ({}))) as Partial<RemoteClientAccessResult>;
    return {
      configured: Boolean(json.configured),
      mode: json.mode === 'supabase' ? 'supabase' : 'local_preview',
      project: json.project ?? null,
      error: json.error,
    };
  } catch {
    return { configured: false, mode: 'local_preview', project: null };
  }
}

export async function requestSignedAssetUpload(params: {
  bucket: SegregatedStorageBucket;
  projectId: string;
  projectServiceId?: string;
  experienceId?: string;
  assetKind:
    | 'still_render'
    | 'video'
    | 'glb'
    | 'usdz'
    | 'panorama'
    | 'splat'
    | 'cad'
    | 'document'
    | 'thumbnail';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<SignedUploadResponse> {
  try {
    const res = await fetch('/api/backend/storage/sign-upload', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(params),
    });
    return (await res.json()) as SignedUploadResponse;
  } catch {
    return { success: false, error: 'Unable to reach storage upload service' };
  }
}

export async function requestSignedAssetDownload(
  bucket: SegregatedStorageBucket,
  storagePath: string
): Promise<SignedDownloadResponse> {
  try {
    const res = await fetch('/api/backend/storage/sign-download', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ bucket, storagePath }),
    });
    return (await res.json()) as SignedDownloadResponse;
  } catch {
    return { success: false, error: 'Unable to reach storage download service' };
  }
}
