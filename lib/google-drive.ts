export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  thumbnailLink?: string;
  category?: 'cad' | 'render' | 'document' | 'folder' | 'other';
  owners?: Array<{ displayName?: string; emailAddress?: string }>;
}

export interface DriveStorageQuota {
  limit: string;
  usage: string;
  usageInDrive: string;
  usageInTrash: string;
  usagePercentage: number;
}

export const DEMO_DRIVE_FILES: DriveFile[] = [];

function formatBytes(bytesRaw?: string | number): string {
  const bytes = typeof bytesRaw === 'string' ? Number(bytesRaw) : bytesRaw || 0;
  if (!bytes || Number.isNaN(bytes)) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 100 ? 0 : 1)} ${units[idx]}`;
}

function classifyMimeType(mimeType: string, name: string): DriveFile['category'] {
  if (mimeType === 'application/vnd.google-apps.folder') return 'folder';
  const lower = name.toLowerCase();
  if (/\.(glb|gltf|fbx|obj|dwg|rvt|3dm|skp|spz|ply|sog|rad)$/.test(lower)) return 'cad';
  if (mimeType.startsWith('image/') || mimeType.startsWith('video/')) return 'render';
  if (
    mimeType.includes('pdf') ||
    mimeType.includes('document') ||
    mimeType.includes('spreadsheet') ||
    mimeType.includes('presentation')
  ) {
    return 'document';
  }
  return 'other';
}

export async function fetchGoogleDriveFiles(
  accessToken: string,
  options?: { searchQuery?: string; pageSize?: number; folderId?: string }
): Promise<{ files: DriveFile[]; nextPageToken?: string }> {
  if (!accessToken) {
    throw new Error('Missing Google Drive access token');
  }
  const pageSize = Math.min(Math.max(options?.pageSize ?? 25, 1), 100);
  const queryParts = ['trashed = false'];
  if (options?.folderId) {
    queryParts.push(`'${options.folderId.replace(/'/g, "\\'")}' in parents`);
  }
  if (options?.searchQuery?.trim()) {
    const escaped = options.searchQuery.trim().replace(/'/g, "\\'");
    queryParts.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    pageSize: String(pageSize),
    q: queryParts.join(' and '),
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,thumbnailLink,owners(displayName,emailAddress))',
    orderBy: 'modifiedTime desc',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Google Drive API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { files?: DriveFile[]; nextPageToken?: string };
  const files: DriveFile[] = (data.files || []).map((f) => ({
    ...f,
    size: f.size ? formatBytes(f.size) : f.mimeType === 'application/vnd.google-apps.folder' ? 'Folder' : '—',
    category: classifyMimeType(f.mimeType, f.name),
  }));

  return { files, nextPageToken: data.nextPageToken };
}

export async function fetchGoogleDriveQuota(accessToken: string): Promise<DriveStorageQuota> {
  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=storageQuota', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch Drive storage quota (${res.status})`);
  }

  const data = (await res.json()) as {
    storageQuota?: {
      limit?: string;
      usage?: string;
      usageInDrive?: string;
      usageInDriveTrash?: string;
    };
  };
  const q = data.storageQuota || {};
  const limitNum = Number(q.limit || 0);
  const usageNum = Number(q.usage || 0);
  const pct = limitNum > 0 ? Math.min(100, Math.round((usageNum / limitNum) * 100)) : 0;

  return {
    limit: limitNum > 0 ? formatBytes(limitNum) : 'Unlimited',
    usage: formatBytes(usageNum),
    usageInDrive: formatBytes(q.usageInDrive),
    usageInTrash: formatBytes(q.usageInDriveTrash),
    usagePercentage: pct,
  };
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = {
    name: name.trim(),
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink,modifiedTime',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Failed to create Drive folder (${res.status}): ${errText}`);
  }

  const folder = (await res.json()) as DriveFile;
  return { ...folder, category: 'folder', size: 'Folder' };
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Failed to delete Drive file (${res.status}): ${errText}`);
  }
}
