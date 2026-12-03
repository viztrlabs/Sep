import { tourToast as toast } from '@/lib/tourToast';

export async function uploadPanoramaFile(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/media', { method: 'POST', body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Panorama upload failed');
  }
  const data = await res.json();
  const url = data?.media?.url || data?.storage?.url;
  if (!url || typeof url !== 'string') {
    throw new Error('Upload succeeded without returning asset URL');
  }
  return url;
}

export function isBase64ImageUrl(value: string): boolean {
  return typeof value === 'string' && value.trim().startsWith('data:image/');
}

export async function interceptBase64AndUpload(
  value: string,
  filenamePrefix = 'panorama'
): Promise<string> {
  if (!isBase64ImageUrl(value)) return value;
  const response = await fetch(value);
  const blob = await response.blob();
  const mime = blob.type || 'image/jpeg';
  const ext = mime.split('/')[1]?.split('+')[0] || 'jpg';
  const file = new File([blob], `${filenamePrefix}_${Date.now()}.${ext}`, { type: mime });
  return uploadPanoramaFile(file);
}

async function writeToIndexedDbFallback(key: string, value: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve) => {
    try {
      const req = indexedDB.open('viztr-tour-cache', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('kv')) {
          req.result.createObjectStore('kv');
        }
      };
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(value, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function safeLocalStorageSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch (err: unknown) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22);

    if (isQuota) {
      toast.info(
        'Image payload exceeds local cache — save uploaded assets to media library'
      );
      const stripped = value.replace(/"data:image\/[^"]+"/g, '""');
      try {
        window.localStorage.setItem(key, stripped);
      } catch {
        // Ignore if still over quota
      }
      void writeToIndexedDbFallback(key, stripped);
    }
  }
}
