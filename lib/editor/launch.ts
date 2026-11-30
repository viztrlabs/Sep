/**
 * Launches the 3D Spatial Editor for a project.
 * Navigates or opens the VizTR embedded editor or standalone PlayCanvas editor tab.
 */
export async function openEditorProject(
  projectId: number | string,
  serviceSlug?: string
): Promise<{ ok: boolean; url: string }> {
  const id = String(projectId).trim();
  if (!id || id === 'undefined' || id === 'null') {
    throw new Error('A valid project ID is required to launch the editor.');
  }

  let editorUrl = `/editor/${encodeURIComponent(id)}`;
  if (serviceSlug === 'virtual-tour') {
    editorUrl = `/xr-world/virtual-tour/editor?projectId=${encodeURIComponent(id)}`;
  } else if (serviceSlug === 'gaussian-splat') {
    editorUrl = `/xr-world/vizsplat/editor?projectId=${encodeURIComponent(id)}`;
  }

  if (typeof window !== 'undefined') {
    window.open(editorUrl, '_blank', 'noopener,noreferrer');
  }

  return { ok: true, url: editorUrl };
}
