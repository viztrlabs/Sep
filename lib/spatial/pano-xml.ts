import {
  SPATIAL_BUNDLE_ALLOWED_EXTENSIONS,
  SPATIAL_SERVICE_CATALOG,
  type AssetGroupCategory,
  type ManifestFileEntry,
  type Pano2VrHotspotLink,
  type Pano2VrParsedMetadata,
  type Pano2VrParsedNode,
  type SpatialAssetMetadata,
  type SpatialServiceType,
} from '@/lib/spatial/types';

export const MAX_BUNDLE_FILES = 5000;
export const MAX_BUNDLE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

export interface BundleInputEntry {
  relativePath: string;
  sizeBytes: number;
}

export interface NormalizedBundleEntry {
  originalPath: string;
  relativePath: string;
  sizeBytes: number;
}

export interface BundleValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  entries: NormalizedBundleEntry[];
  entryFile: string | null;
  htmlCandidates: string[];
  totalBytes: number;
  metadata: SpatialAssetMetadata;
}

/**
 * Strips macOS metadata junk, normalizes path slashes, removes a shared top-level
 * export folder (e.g. `output/index.html` -> `index.html`), and blocks path traversal.
 */
export function normalizeBundlePaths(rawEntries: BundleInputEntry[]): {
  entries: NormalizedBundleEntry[];
  rejected: string[];
} {
  const cleaned: Array<{ originalPath: string; parts: string[]; sizeBytes: number }> = [];
  const rejected: string[] = [];

  for (const item of rawEntries) {
    const normalized = item.relativePath.replace(/\\/g, '/').trim().replace(/^\/+/, '');
    if (!normalized) continue;

    // Ignore OS artifact files silently
    if (
      normalized.startsWith('__MACOSX/') ||
      normalized.includes('/__MACOSX/') ||
      normalized.endsWith('/.DS_Store') ||
      normalized === '.DS_Store' ||
      normalized.endsWith('/Thumbs.db') ||
      normalized === 'Thumbs.db'
    ) {
      continue;
    }

    if (normalized.includes('\0') || normalized.includes('..')) {
      rejected.push(`Blocked unsafe path: ${item.relativePath}`);
      continue;
    }

    const parts = normalized.split('/').filter(Boolean);
    if (parts.length === 0) continue;

    const unsafePart = parts.find((p) => p === '.' || p === '..' || !/^[a-zA-Z0-9._@()\- ]+$/.test(p));
    if (unsafePart) {
      rejected.push(`Unsupported characters in path: ${item.relativePath}`);
      continue;
    }

    cleaned.push({
      originalPath: item.relativePath,
      parts,
      sizeBytes: item.sizeBytes,
    });
  }

  // If every single file lives inside the exact same top-level folder (common with Pano2VR `output/`), strip it
  let stripRoot = false;
  if (cleaned.length > 0 && cleaned.every((c) => c.parts.length > 1)) {
    const firstRoot = cleaned[0].parts[0];
    if (cleaned.every((c) => c.parts[0] === firstRoot)) {
      stripRoot = true;
    }
  }

  const entries: NormalizedBundleEntry[] = cleaned.map((c) => ({
    originalPath: c.originalPath,
    relativePath: (stripRoot ? c.parts.slice(1) : c.parts).join('/'),
    sizeBytes: c.sizeBytes,
  }));

  return { entries, rejected };
}

/**
 * Pure regex-based XML metadata extractor for Pano2VR `pano.xml` files.
 * Works identically in browser (pre-flight inspection) and Node.js server ingestion.
 */
export function parsePano2VrXml(
  xmlText: string | null | undefined,
  files: Array<{ relativePath: string }>,
  detectedEntryFile: string,
  htmlCandidates: string[]
): Pano2VrParsedMetadata {
  const lowerPaths = files.map((f) => f.relativePath.toLowerCase());
  const hasSkin = lowerPaths.some((p) => p.endsWith('skin.js') || p.includes('skin'));
  const tileFileCount = lowerPaths.filter((p) => p.startsWith('tiles/') || p.includes('/tiles/')).length;

  if (!xmlText || !xmlText.trim()) {
    return {
      xmlFound: false,
      entryFile: detectedEntryFile,
      htmlCandidates,
      nodeCount: 0,
      hasFloorplan: lowerPaths.some((p) => p.includes('floorplan') || p.includes('map')),
      hasSkin,
      hasWebXr: lowerPaths.some((p) => p.includes('webxr') || p.includes('vr')),
      hasGyro: false,
      tileFileCount,
    };
  }

  // Match <panorama ... id="node1"> tags (Pano2VR tour format)
  const panoramaMatches = xmlText.match(/<panorama\b[^>]*>/gi) || [];
  const startMatch = xmlText.match(/<tour\b[^>]*\bstart=["']([^"']+)["']/i);
  const firstNodeIdMatch = xmlText.match(/<panorama\b[^>]*\bid=["']([^"']+)["']/i);
  const titleMatch =
    xmlText.match(/<userdata\b[^>]*\btitle=["']([^"']+)["']/i) ||
    xmlText.match(/<title>([^<]+)<\/title>/i);

  const hasFloorplan =
    /<floorplans\b/i.test(xmlText) ||
    /<map\b[^>]*type=["']file["']/i.test(xmlText) ||
    lowerPaths.some((p) => p.includes('floorplan'));

  const hasWebXr =
    /\bwebxr\b/i.test(xmlText) ||
    /<vr\b/i.test(xmlText) ||
    /vr_enabled=["']1["']/i.test(xmlText);

  const hasGyro =
    /\bgyro\b/i.test(xmlText) ||
    /gyroscope=["']1["']/i.test(xmlText);

  return {
    xmlFound: true,
    entryFile: detectedEntryFile,
    htmlCandidates,
    tourTitle: titleMatch?.[1]?.trim() || undefined,
    nodeCount: panoramaMatches.length > 0 ? panoramaMatches.length : 1,
    startNodeId: startMatch?.[1]?.trim() || firstNodeIdMatch?.[1]?.trim() || 'node1',
    hasFloorplan,
    hasSkin,
    hasWebXr,
    hasGyro,
    tileFileCount,
  };
}

export function detectPano2VrEntryFile(files: Array<{ relativePath: string }>): {
  entryFile: string | null;
  htmlCandidates: string[];
} {
  const htmlCandidates = files
    .map((f) => f.relativePath)
    .filter((p) => /\.(html|htm)$/i.test(p))
    .sort((a, b) => {
      const depthA = a.split('/').length;
      const depthB = b.split('/').length;
      if (depthA !== depthB) return depthA - depthB;
      return a.localeCompare(b);
    });

  const preferred = ['index.html', 'pano.html', 'tour.html', 'index.htm'];
  for (const candidate of preferred) {
    const exact = htmlCandidates.find((p) => p.toLowerCase() === candidate);
    if (exact) return { entryFile: exact, htmlCandidates };
  }

  return {
    entryFile: htmlCandidates[0] || null,
    htmlCandidates,
  };
}

function getExtension(relPath: string): string {
  const idx = relPath.lastIndexOf('.');
  return idx >= 0 ? relPath.slice(idx).toLowerCase() : '';
}

export function validateServiceBundle(
  serviceType: SpatialServiceType,
  rawEntries: BundleInputEntry[],
  panoXmlContent?: string | null,
  preferredEntryFile?: string
): BundleValidationResult {
  const spec = SPATIAL_SERVICE_CATALOG[serviceType];
  const errors: string[] = [];
  const warnings: string[] = [];

  const { entries, rejected } = normalizeBundlePaths(rawEntries);
  if (rejected.length > 0) {
    errors.push(...rejected.slice(0, 5));
  }

  if (entries.length === 0) {
    return {
      valid: false,
      errors: ['No valid files found in upload bundle.'],
      warnings,
      entries: [],
      entryFile: null,
      htmlCandidates: [],
      totalBytes: 0,
      metadata: {},
    };
  }

  if (entries.length > MAX_BUNDLE_FILES) {
    errors.push(`Bundle contains ${entries.length.toLocaleString()} files, exceeding the ${MAX_BUNDLE_FILES.toLocaleString()}-file limit.`);
  }

  const totalBytes = entries.reduce((sum, e) => sum + e.sizeBytes, 0);
  if (totalBytes > MAX_BUNDLE_BYTES) {
    errors.push('Bundle exceeds the 2 GB upload limit.');
  }

  // Enforce extension allowlist per service
  const disallowed = entries.filter((e) => {
    const ext = getExtension(e.relativePath);
    return !spec.allowedExtensions.includes(ext);
  });

  if (disallowed.length > 0) {
    const sample = disallowed
      .slice(0, 4)
      .map((d) => d.relativePath)
      .join(', ');
    errors.push(
      `Disallowed file type(s) for ${spec.shortLabel}: ${sample}${disallowed.length > 4 ? ` (+${disallowed.length - 4} more)` : ''}`
    );
  }

  let entryFile: string | null = null;
  let htmlCandidates: string[] = [];
  const metadata: SpatialAssetMetadata = {};

  if (serviceType === 'virtual_tour') {
    const detected = detectPano2VrEntryFile(entries);
    htmlCandidates = detected.htmlCandidates;
    if (
      preferredEntryFile &&
      entries.some((e) => e.relativePath === preferredEntryFile) &&
      /\.(html|htm)$/i.test(preferredEntryFile)
    ) {
      entryFile = preferredEntryFile;
    } else {
      entryFile = detected.entryFile;
    }

    if (!entryFile) {
      errors.push('Missing entry HTML file (expected index.html, pano.html, or tour.html at bundle root).');
    }

    const parsedPano = parsePano2VrXml(panoXmlContent, entries, entryFile || 'index.html', htmlCandidates);
    metadata.pano2vr = parsedPano;
    if (!parsedPano.xmlFound) {
      warnings.push('pano.xml not detected at bundle root — tour will still launch directly via entry HTML.');
    }
  } else if (serviceType === 'tabletop_ar') {
    const usdz = entries.find((e) => e.relativePath.toLowerCase().endsWith('.usdz'));
    const glb = entries.find((e) => /\.(glb|gltf)$/i.test(e.relativePath));
    metadata.hasUsdz = Boolean(usdz);
    metadata.hasGlb = Boolean(glb);
    entryFile = glb?.relativePath || usdz?.relativePath || entries[0].relativePath;
    metadata.primaryAssetFile = entryFile;
    if (!usdz && !glb) {
      errors.push('Tabletop AR requires at least a .glb (Android) or .usdz (iOS) model.');
    } else if (!usdz) {
      warnings.push('Missing .usdz companion file — iOS Quick Look will fall back to web preview.');
    } else if (!glb) {
      warnings.push('Missing .glb companion file — Android Scene Viewer & desktop preview need a .glb.');
    }
  } else if (serviceType === 'vizsplat') {
    const detected = detectPano2VrEntryFile(entries);
    htmlCandidates = detected.htmlCandidates;
    const splatFile = entries.find((e) => /\.(sog|spz|ply|splat|ksplat)$/i.test(e.relativePath));
    const modelFiles = entries
      .map((e) => e.relativePath)
      .filter((p) => /\.(sog|spz|ply|splat|ksplat|glb|gltf)$/i.test(p));

    if (
      preferredEntryFile &&
      entries.some((e) => e.relativePath === preferredEntryFile) &&
      /\.(html|htm)$/i.test(preferredEntryFile)
    ) {
      entryFile = preferredEntryFile;
    } else if (detected.entryFile) {
      entryFile = detected.entryFile;
    } else if (splatFile) {
      entryFile = splatFile.relativePath;
    } else {
      entryFile = entries[0]?.relativePath || null;
    }

    if (detected.entryFile) {
      const parsedPano = parsePano2VrXml(
        panoXmlContent,
        entries,
        entryFile || detected.entryFile,
        htmlCandidates
      );
      metadata.pano2vr = parsedPano;
    }

    if (splatFile) {
      metadata.splatFormat = getExtension(splatFile.relativePath).replace('.', '').toUpperCase();
    }
    metadata.primaryAssetFile = entryFile || undefined;
    metadata.detectedModelFiles = modelFiles;

    if (!detected.entryFile && !splatFile) {
      errors.push(
        'VizSplat requires either a Pano2VR HTML5 package (index.html) or a Gaussian Splat asset (.sog, .spz, .ply, .splat, .ksplat).'
      );
    }
  } else {
    // virtual_reality & webxr_3d
    const model = entries.find((e) => /\.(glb|gltf)$/i.test(e.relativePath));
    entryFile = model?.relativePath || entries[0].relativePath;
    metadata.primaryAssetFile = entryFile;
    if (!model) {
      warnings.push('No .glb or .gltf primary geometry file detected in this bundle.');
    }
  }

  return {
    valid: errors.length === 0 && Boolean(entryFile),
    errors,
    warnings,
    entries,
    entryFile,
    htmlCandidates,
    totalBytes,
    metadata,
  };
}

/**
 * Validates a unified Spatial Bundle (Pano2VR HTML5 export + optional bundled
 * models/ .sog, .glb, .gltf, .usdz, .ply, .splat, .spz, .bin assets).
 */
export function validateUnifiedSpatialBundle(
  rawEntries: BundleInputEntry[],
  panoXmlContent?: string | null,
  preferredEntryFile?: string
): BundleValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const { entries, rejected } = normalizeBundlePaths(rawEntries);
  if (rejected.length > 0) {
    errors.push(...rejected.slice(0, 5));
  }

  if (entries.length === 0) {
    return {
      valid: false,
      errors: ['No valid files found in Spatial Bundle upload.'],
      warnings,
      entries: [],
      entryFile: null,
      htmlCandidates: [],
      totalBytes: 0,
      metadata: {},
    };
  }

  if (entries.length > MAX_BUNDLE_FILES) {
    errors.push(`Bundle contains ${entries.length.toLocaleString()} files, exceeding the ${MAX_BUNDLE_FILES.toLocaleString()}-file limit.`);
  }

  const totalBytes = entries.reduce((sum, e) => sum + e.sizeBytes, 0);
  if (totalBytes > MAX_BUNDLE_BYTES) {
    errors.push('Spatial Bundle exceeds the 2 GB upload limit.');
  }

  const disallowed = entries.filter((e) => {
    const ext = getExtension(e.relativePath);
    return !SPATIAL_BUNDLE_ALLOWED_EXTENSIONS.includes(ext);
  });

  if (disallowed.length > 0) {
    const sample = disallowed
      .slice(0, 4)
      .map((d) => d.relativePath)
      .join(', ');
    errors.push(
      `Disallowed file type(s) in Spatial Bundle: ${sample}${disallowed.length > 4 ? ` (+${disallowed.length - 4} more)` : ''}`
    );
  }

  const detected = detectPano2VrEntryFile(entries);
  const htmlCandidates = detected.htmlCandidates;
  let entryFile: string | null = null;
  if (
    preferredEntryFile &&
    entries.some((e) => e.relativePath === preferredEntryFile) &&
    /\.(html|htm)$/i.test(preferredEntryFile)
  ) {
    entryFile = preferredEntryFile;
  } else {
    entryFile = detected.entryFile;
  }

  if (!entryFile) {
    errors.push('Missing entry HTML file (expected index.html, pano.html, or tour.html at bundle root).');
  }

  const parsedPano = parsePano2VrXml(panoXmlContent, entries, entryFile || 'index.html', htmlCandidates);
  if (!parsedPano.xmlFound) {
    warnings.push('pano.xml not detected at bundle root — bundle will still launch directly via entry HTML.');
  }

  const modelFiles = entries
    .map((e) => e.relativePath)
    .filter((p) => /\.(sog|glb|gltf|usdz|ply|splat|spz|ksplat)$/i.test(p));
  const splatFile = entries.find((e) => /\.(sog|spz|splat|ply|ksplat)$/i.test(e.relativePath));

  const metadata: SpatialAssetMetadata = {
    pano2vr: parsedPano,
    hasUsdz: entries.some((e) => e.relativePath.toLowerCase().endsWith('.usdz')),
    hasGlb: entries.some((e) => /\.(glb|gltf)$/i.test(e.relativePath)),
    splatFormat: splatFile ? getExtension(splatFile.relativePath).replace('.', '').toUpperCase() : undefined,
    primaryAssetFile: entryFile || undefined,
    detectedModelFiles: modelFiles.slice(0, 24),
  };

  return {
    valid: errors.length === 0 && Boolean(entryFile),
    errors,
    warnings,
    entries,
    entryFile,
    htmlCandidates,
    totalBytes,
    metadata,
  };
}

function readXmlAttr(tag: string, attr: string): string | undefined {
  const re = new RegExp(`\\b${attr}=["']([^"']*)["']`, 'i');
  const match = tag.match(re);
  return match?.[1];
}

function toFiniteNumber(val: string | undefined, fallback: number): number {
  if (val === undefined) return fallback;
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Parses Pano2VR `pano.xml` into structured per-node metadata, tile pyramid
 * templates, camera defaults, and hotspot links.
 */
export function parsePano2VrNodes(xmlText: string | null | undefined): Pano2VrParsedNode[] {
  if (!xmlText || !xmlText.trim()) return [];

  const nodes: Pano2VrParsedNode[] = [];
  const nodeModelMap = new Map<string, { file: string; format: string; service: 'webxr' | 'vizsplat' }>();
  const panoramaBlocks = [...xmlText.matchAll(/<panorama\b([^>]*)>([\s\S]*?)<\/panorama>/gi)];

  const blocksToParse =
    panoramaBlocks.length > 0
      ? panoramaBlocks.map((m, idx) => ({
          attrs: m[1] || '',
          body: m[2] || '',
          fallbackId: `node${idx + 1}`,
        }))
      : [{ attrs: '', body: xmlText, fallbackId: 'node1' }];

  for (const block of blocksToParse) {
    const nodeId = readXmlAttr(block.attrs, 'id')?.trim() || block.fallbackId;
    const userdataTag = block.body.match(/<userdata\b[^>]*>/i)?.[0] || '';
    const title =
      readXmlAttr(userdataTag, 'title')?.trim() ||
      block.body.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() ||
      nodeId;
    const northOffset = toFiniteNumber(
      readXmlAttr(userdataTag, 'heading') ?? readXmlAttr(userdataTag, 'north'),
      0
    );

    const startViewTag =
      block.body.match(/<view\b[^>]*>[\s\S]*?<start\b([^>]*)>/i)?.[1] ||
      block.body.match(/<view\b([^>]*)>/i)?.[1] ||
      '';
    const yaw = toFiniteNumber(readXmlAttr(startViewTag, 'pan'), 0);
    const pitch = toFiniteNumber(readXmlAttr(startViewTag, 'tilt'), 0);
    const fov = toFiniteNumber(readXmlAttr(startViewTag, 'fov'), 75);
    const minViewTag = block.body.match(/<view\b[^>]*>[\s\S]*?<min\b([^>]*)>/i)?.[1] || '';
    const maxViewTag = block.body.match(/<view\b[^>]*>[\s\S]*?<max\b([^>]*)>/i)?.[1] || '';
    const fovMin = toFiniteNumber(readXmlAttr(minViewTag, 'fov'), 30);
    const fovMax = toFiniteNumber(readXmlAttr(maxViewTag, 'fov'), 120);

    const inputTag = block.body.match(/<input\b([^>]*)>/i)?.[0] || '';
    const rawTileTemplate = readXmlAttr(inputTag, 'leveltileurl')?.trim();
    const tileUrlTemplate = rawTileTemplate
      ? rawTileTemplate.replace(/\$n/g, nodeId)
      : `tiles/${nodeId}/cf_%c/l_%l/c_%x/tile_%y.jpg`;
    const previewUrl =
      readXmlAttr(inputTag, 'previewurl')?.replace(/\$n/g, nodeId) ||
      `tiles/${nodeId}/preview.jpg`;
    const tileSize = toFiniteNumber(readXmlAttr(inputTag, 'tilesize'), 512);

    const levelMatches = [...block.body.matchAll(/<level\b([^>]*)>/gi)];
    let levelSize = 2048;
    if (levelMatches.length > 0) {
      const widths = levelMatches.map((lm) => toFiniteNumber(readXmlAttr(lm[1], 'width'), 0));
      const maxW = Math.max(...widths);
      if (maxW > 0) levelSize = maxW;
    }
    const maxLevel = levelMatches.length > 0 ? levelMatches.length - 1 : 2;

    const hotspots: Pano2VrHotspotLink[] = [];
    const hotspotMatches = [...block.body.matchAll(/<hotspot\b([^>]*)>/gi)];
    for (let i = 0; i < hotspotMatches.length; i++) {
      const attrs = hotspotMatches[i][1] || '';
      const rawUrl = readXmlAttr(attrs, 'url')?.trim() || '';
      const targetMatch = rawUrl.match(/^\{?([^}]+)\}?$/);
      const targetNodeId = targetMatch?.[1]?.trim() || '';
      const skinId = readXmlAttr(attrs, 'skinid')?.trim() || undefined;
      const isInfoPin =
        !rawUrl ||
        skinId?.toLowerCase().includes('info') ||
        readXmlAttr(attrs, 'id')?.toLowerCase().includes('info') ||
        false;

      const targetAttr = readXmlAttr(attrs, 'target')?.trim() || '';
      let targetView: { yaw: number; pitch: number; fov?: number } | undefined;
      if (targetAttr && targetAttr.includes('/')) {
        const parts = targetAttr.split('/').map((p) => Number(p.trim()));
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          targetView = {
            yaw: parts[0],
            pitch: parts[1],
            fov: parts.length >= 3 && Number.isFinite(parts[2]) ? parts[2] : undefined,
          };
        }
      }

      hotspots.push({
        id: readXmlAttr(attrs, 'id')?.trim() || `${nodeId}-hs-${i + 1}`,
        targetNodeId,
        yaw: toFiniteNumber(readXmlAttr(attrs, 'pan'), 0),
        pitch: toFiniteNumber(readXmlAttr(attrs, 'tilt'), 0),
        targetView,
        title: readXmlAttr(attrs, 'title')?.trim() || undefined,
        description: readXmlAttr(attrs, 'description')?.trim() || undefined,
        skinId,
        isInfoPin,
      });
    }

    const polyHotspots: Array<{
      id: string;
      title?: string;
      description?: string;
      targetNodeId?: string;
      vertices: Array<{ yaw: number; pitch: number }>;
    }> = [];
    const polyMatches = [...block.body.matchAll(/<polyhotspot\b([^>]*)>([\s\S]*?)<\/polyhotspot>/gi)];
    for (let pi = 0; pi < polyMatches.length; pi++) {
      const pAttrs = polyMatches[pi][1] || '';
      const pBody = polyMatches[pi][2] || '';
      const rawUrl = readXmlAttr(pAttrs, 'url')?.trim() || '';
      const tMatch = rawUrl.match(/^\{?([^}]+)\}?$/);
      const vertices = [...pBody.matchAll(/<vertex\b([^>]*)>/gi)].map((vm) => ({
        yaw: toFiniteNumber(readXmlAttr(vm[1] || '', 'pan'), 0),
        pitch: toFiniteNumber(readXmlAttr(vm[1] || '', 'tilt'), 0),
      }));
      if (vertices.length > 0) {
        polyHotspots.push({
          id: readXmlAttr(pAttrs, 'id')?.trim() || `${nodeId}-poly-${pi + 1}`,
          title: readXmlAttr(pAttrs, 'title')?.trim() || undefined,
          description: readXmlAttr(pAttrs, 'description')?.trim() || undefined,
          targetNodeId: tMatch?.[1]?.trim() || undefined,
          vertices,
        });
      }
    }

    const modelTag = block.body.match(/<model\b([^>]*)>/i)?.[1] || '';
    const modelFile = readXmlAttr(modelTag, 'file')?.trim() || '';
    if (modelFile) {
      const extMatch = modelFile.match(/\.([a-z0-9]+)$/i);
      const format = (extMatch?.[1] || readXmlAttr(modelTag, 'type') || 'glb').toLowerCase();
      const service = format === 'glb' || format === 'gltf' ? 'webxr' : 'vizsplat';
      nodeModelMap.set(nodeId, { file: modelFile, format, service });
    }

    nodes.push({
      nodeId,
      title,
      yaw,
      pitch,
      fov,
      fovMin,
      fovMax,
      northOffset,
      tileUrlTemplate,
      previewUrl,
      levelSize,
      tileSize,
      maxLevel,
      hotspots,
      polyHotspots: polyHotspots.length > 0 ? polyHotspots : undefined,
    });
  }

  if (nodeModelMap.size > 0) {
    for (const n of nodes) {
      for (const h of n.hotspots) {
        const modelInfo = h.targetNodeId ? nodeModelMap.get(h.targetNodeId) : undefined;
        if (modelInfo) {
          h.targetService = modelInfo.service;
          h.targetAssetUrl = modelInfo.file;
          h.modelUrl = modelInfo.file;
          h.modelFormat = modelInfo.format;
          h.isInfoPin = false;
        }
      }
    }
  }

  return nodes;
}

/**
 * Classifies bundle files into asset groups and flags Pano2VR legacy HTML/skin
 * boilerplate that can be safely pruned when using the Headless Viewer.
 */
export function classifyBundleManifest(
  entries: Array<{ relativePath: string; sizeBytes: number }>,
  _parsedNodes?: Pano2VrParsedNode[]
): {
  files: ManifestFileEntry[];
  summary: Record<AssetGroupCategory, { count: number; totalBytes: number }>;
} {
  const summary: Record<AssetGroupCategory, { count: number; totalBytes: number }> = {
    panorama_tiles: { count: 0, totalBytes: 0 },
    pano_manifest: { count: 0, totalBytes: 0 },
    splat_models: { count: 0, totalBytes: 0 },
    glb_models: { count: 0, totalBytes: 0 },
    usdz_models: { count: 0, totalBytes: 0 },
    webxr_html_bloat: { count: 0, totalBytes: 0 },
    other: { count: 0, totalBytes: 0 },
  };

  const files: ManifestFileEntry[] = entries.map((entry) => {
    const rel = entry.relativePath.replace(/\\/g, '/');
    const lower = rel.toLowerCase();
    const base = lower.split('/').pop() || lower;

    let category: AssetGroupCategory = 'other';
    let safeToRemove = false;
    let optionalFallback = false;
    let defaultSelected = false;
    let reason: string | undefined;

    if (lower === 'pano.xml' || lower.endsWith('/pano.xml')) {
      category = 'pano_manifest';
    } else if (lower.startsWith('tiles/') || lower.includes('/tiles/')) {
      category = 'panorama_tiles';
    } else if (/\.(spz|splat|ply|ksplat|sog)$/i.test(lower)) {
      category = 'splat_models';
    } else if (/\.(glb|gltf)$/i.test(lower)) {
      category = 'glb_models';
    } else if (/\.usdz$/i.test(lower)) {
      category = 'usdz_models';
    } else if (
      base === 'skin.js' ||
      base === 'vrskin.js' ||
      base === 'pano2vr_player.js' ||
      base === 'three.min.js' ||
      lower.startsWith('images/')
    ) {
      category = 'webxr_html_bloat';
      safeToRemove = true;
      defaultSelected = true;
      reason = 'Superseded by VizTR Headless Three.js Viewer';
    } else if (/\.(html|htm)$/i.test(base)) {
      category = 'webxr_html_bloat';
      safeToRemove = true;
      optionalFallback = true;
      defaultSelected = false;
      reason = 'Optional fallback for Raw Pano2VR HTML mode (unticked by default)';
    }

    summary[category].count += 1;
    summary[category].totalBytes += entry.sizeBytes;

    return {
      relativePath: rel,
      sizeBytes: entry.sizeBytes,
      category,
      safeToRemove,
      optionalFallback,
      defaultSelected,
      reason,
    };
  });

  return { files, summary };
}
