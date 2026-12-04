export function isBase64ImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  return /^data:image\/[a-z0-9.+-]+;base64,/i.test(url.trim());
}

export function safeLocalStorageSet(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export async function uploadPanoramaFile(
  file: File,
  options?: { tourId?: string; folder?: string }
): Promise<{ url: string; filename?: string; error?: string }> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    if (options?.tourId) formData.append('tourId', options.tourId);
    if (options?.folder) formData.append('folder', options.folder);

    const res = await fetch('/api/tour/upload', {
      method: 'POST',
      body: formData,
    });
    if (res.ok) {
      const json = await res.json();
      const url = json?.url || json?.data?.url || json?.publicUrl;
      if (url) return { url, filename: file.name };
    }
  } catch {
    // Fall back to object URL / data URL for offline local authoring
  }

  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return { url: URL.createObjectURL(file), filename: file.name };
  }

  return { url: '', error: 'Upload failed' };
}

export async function interceptBase64AndUpload(
  url: string,
  filename = 'panorama.jpg'
): Promise<string> {
  if (!isBase64ImageUrl(url)) return url;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });
    const uploaded = await uploadPanoramaFile(file);
    return uploaded.url || url;
  } catch {
    return url;
  }
}
