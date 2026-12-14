import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import {
  deleteSpatialPrefix,
  getLocalHostingRoot,
  getStorageProviderStatus,
  inferSpatialMimeType,
  listLocalSpatialPrefixFiles,
  resolveLocalSpatialFile,
  sanitizeObjectKey,
  uploadSpatialObject,
  validateSpatialRedirectTarget,
  verifySpatialEntryExists,
  type SpatialStorageProviderId,
} from '@/lib/storage/dual-storage';
import {
  classifyBundleManifest,
  detectPano2VrEntryFile,
  MAX_BUNDLE_BYTES,
  MAX_BUNDLE_FILES,
  parsePano2VrNodes,
  parsePano2VrXml,
} from '@/lib/spatial/pano-xml';
import {
  SPATIAL_BUNDLE_SERVICES,
  SPATIAL_BUNDLE_SERVICE_ORDER,
  SPATIAL_SERVICE_CATALOG,
  SPATIAL_SERVICE_ORDER,
  type AssetGroupCategory,
  type ManifestFileEntry,
  type Pano2VrParsedNode,
  type ReleaseFileManifestItem,
  type SpatialAssetMetadata,
  type SpatialAuditEvent,
  type SpatialBundleMetadata,
  type SpatialBundleServiceKey,
  type SpatialProjectRecord,
  type SpatialRelease,
  type SpatialReleaseFileEntry,
  type SpatialReleaseMetadata,
  type SpatialServiceTrack,
  type SpatialServiceType,
  type TrackVisibility,
  type ViewerMode,
} from '@/lib/spatial/types';

const REGISTRY_FILE = path.join(process.cwd(), '.data', 'spatial-projects.json');

interface RegistryStore {
  projects: SpatialProjectRecord[];
  updatedAt: string;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `project-${Date.now().toString(36)}`
  );
}

function makeEmptyTrack(
  serviceType: SpatialServiceType,
  canonicalSlug: string,
  enabled = true
): SpatialServiceTrack {
  return {
    serviceType,
    enabled,
    canonicalSlug,
    visibility: 'public',
    publishedReleaseId: null,
    releases: [],
    updatedAt: new Date().toISOString(),
  };
}

function buildSamplePano2VrHtml(title: string, versionLabel: string, startNode: string, nodes: string[]): string {
  const nodesJson = JSON.stringify(nodes);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${title} — Pano2VR Direct Product Page (${versionLabel})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #0d0e10; color: #e5e2e3; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    #viewport { position: fixed; inset: 0; background: radial-gradient(circle at 50% 42%, #1d2b30 0%, #131314 68%, #09090a 100%); cursor: grab; display: flex; align-items: center; justify-content: center; }
    #viewport:active { cursor: grabbing; }
    .grid-sphere { position: absolute; inset: 0; background-image: linear-gradient(rgba(219,252,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(219,252,255,0.06) 1px, transparent 1px); background-size: 64px 64px; transform-origin: center; transition: transform 0.15s ease-out; }
    .hud-top { position: fixed; top: 18px; left: 20px; right: 20px; display: flex; justify-content: space-between; align-items: center; z-index: 20; pointer-events: none; }
    .hud-card { pointer-events: auto; background: rgba(19, 19, 20, 0.86); border: 1px solid #353436; padding: 10px 16px; border-radius: 10px; backdrop-filter: blur(12px); }
    .hud-title { font-size: 15px; font-weight: 700; letter-spacing: 0.01em; color: #ffffff; }
    .hud-meta { font-size: 11px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #a1a1aa; margin-top: 3px; }
    .hud-meta strong { color: #dbfcff; }
    .hud-btn { pointer-events: auto; background: #201f20; border: 1px solid #353436; color: #dbfcff; text-decoration: none; font-size: 12px; font-family: ui-monospace, monospace; padding: 9px 14px; border-radius: 8px; }
    .hud-btn:hover { background: #dbfcff; color: #131314; }
    .node-dock { position: fixed; bottom: 22px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; z-index: 20; background: rgba(19,19,20,0.88); border: 1px solid #353436; padding: 8px; border-radius: 10px; }
    .node-btn { background: #201f20; color: #e5e2e3; border: 1px solid #353436; padding: 7px 12px; border-radius: 7px; font-size: 12px; font-family: ui-monospace, monospace; cursor: pointer; }
    .node-btn.active { background: #dbfcff; color: #131314; border-color: #dbfcff; font-weight: 700; }
    .center-callout { position: relative; z-index: 10; text-align: center; max-width: 520px; padding: 28px; background: rgba(19,19,20,0.78); border: 1px solid #353436; border-radius: 14px; }
    .center-callout h1 { font-size: 24px; font-weight: 700; margin-bottom: 8px; color: #ffffff; }
    .center-callout p { font-size: 13px; color: #a1a1aa; line-height: 1.55; }
    .telemetry { margin-top: 14px; font-size: 11px; font-family: ui-monospace, monospace; color: #dbfcff; }
  </style>
</head>
<body>
  <div id="viewport">
    <div id="grid" class="grid-sphere"></div>
    <div class="center-callout">
      <h1 id="sceneTitle">${title}</h1>
      <p>Direct Full-Screen Pano2VR HTML5 Product Delivery (Zero Iframe). Drag to pan the spherical stage or switch panorama nodes below. Upload any desktop Pano2VR .zip or folder export in the VizTR Dashboard to replace this release.</p>
      <div class="telemetry" id="telemetry">Release ${versionLabel} · Active Node: ${startNode} · Yaw 0.0° · Pitch 0.0°</div>
    </div>
  </div>
  <div class="hud-top">
    <div class="hud-card">
      <div class="hud-title">${title}</div>
      <div class="hud-meta">Direct Hosted Pano2VR · <strong>${versionLabel}</strong> · Zero Iframe</div>
    </div>
    <a class="hud-btn" href="/admin/dashboard?section=spatial-pipeline">← VizTR Studio Dashboard</a>
  </div>
  <div class="node-dock" id="nodeDock"></div>
  <script>
    (function () {
      var nodes = ${nodesJson};
      var active = nodes[0] || "${startNode}";
      var yaw = 0, pitch = 0, dragging = false, lx = 0, ly = 0;
      var vp = document.getElementById("viewport");
      var grid = document.getElementById("grid");
      var tel = document.getElementById("telemetry");
      var dock = document.getElementById("nodeDock");
      function render() {
        grid.style.transform = "translate(" + (yaw * 1.4) + "px, " + (pitch * 1.4) + "px)";
        tel.textContent = "Release ${versionLabel} · Active Node: " + active + " · Yaw " + yaw.toFixed(1) + "° · Pitch " + pitch.toFixed(1) + "°";
      }
      function renderDock() {
        dock.innerHTML = "";
        nodes.forEach(function (n) {
          var btn = document.createElement("button");
          btn.className = "node-btn" + (n === active ? " active" : "");
          btn.textContent = n;
          btn.onclick = function () { active = n; yaw = 0; pitch = 0; renderDock(); render(); };
          dock.appendChild(btn);
        });
      }
      vp.addEventListener("pointerdown", function (e) { dragging = true; lx = e.clientX; ly = e.clientY; });
      window.addEventListener("pointerup", function () { dragging = false; });
      window.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        yaw += (e.clientX - lx) * 0.25;
        pitch = Math.max(-45, Math.min(45, pitch + (e.clientY - ly) * 0.25));
        lx = e.clientX; ly = e.clientY;
        render();
      });
      renderDock();
      render();
    })();
  </script>
</body>
</html>`;
}

function buildSamplePanoXml(title: string, nodes: string[]): string {
  const panoramas = nodes
    .map(
      (n, idx) =>
        `  <panorama id="node${idx + 1}"><userdata title="${n}" /><input leveltilesize="512" /></panorama>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<tour start="node1" appversion="7.1.2">
  <userdata title="${title}" />
  <floorplans><floorplan id="fp1" title="Ground Level" /></floorplans>
  <webxr enabled="1" />
  <gyro enabled="1" />
${panoramas}
</tour>`;
}

async function ensureSeedHostedBundles(): Promise<void> {
  const root = getLocalHostingRoot();
  const v1Dir = path.join(root, 'azure-sky-villa', 'virtual_tour', 'v1');
  const v2Dir = path.join(root, 'azure-sky-villa', 'virtual_tour', 'v2');

  try {
    await fs.access(path.join(v2Dir, 'index.html'));
    return;
  } catch {
    // Seed runnable Pano2VR direct product pages for v1 and v2
  }

  const v1Nodes = ['01 Arrival Courtyard', '02 Double-Height Atrium', '03 Infinity Terrace'];
  const v2Nodes = ['01 Arrival Courtyard', '02 Double-Height Atrium', '03 Infinity Terrace', '04 Master Sky Suite'];

  await fs.mkdir(v1Dir, { recursive: true });
  await fs.mkdir(v2Dir, { recursive: true });

  await Promise.all([
    fs.writeFile(
      path.join(v1Dir, 'index.html'),
      buildSamplePano2VrHtml('Azure Sky Villa — Twilight Draft', 'v1', v1Nodes[0], v1Nodes),
      'utf8'
    ),
    fs.writeFile(path.join(v1Dir, 'pano.xml'), buildSamplePanoXml('Azure Sky Villa', v1Nodes), 'utf8'),
    fs.writeFile(
      path.join(v2Dir, 'index.html'),
      buildSamplePano2VrHtml('Azure Sky Villa — Architectural Showcase', 'v2', v2Nodes[0], v2Nodes),
      'utf8'
    ),
    fs.writeFile(path.join(v2Dir, 'pano.xml'), buildSamplePanoXml('Azure Sky Villa', v2Nodes), 'utf8'),
  ]);
}

function buildSeedProjects(): SpatialProjectRecord[] {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString();

  const azureV1: SpatialRelease = {
    id: 'rel-azure-vt-v1',
    version: 1,
    status: 'archived',
    storageProvider: 'local',
    storagePrefix: 'azure-sky-villa/virtual_tour/v1',
    entryFile: 'index.html',
    publicEntryUrl: '/hosted-spatial/azure-sky-villa/virtual_tour/v1/index.html',
    fileCount: 2,
    totalBytes: 4920,
    checksumSha256: 'a4c9f8e12b74d31f92a6f09e8c31b2d4789c1e55f0b3a2d4e8c9102f3a4b5c6d',
    releaseNotes: 'Initial 3-node Pano2VR twilight lighting study.',
    uploadedBy: 'SuperAdmin Master',
    createdAt: earlier,
    promotedAt: earlier,
    parsedMetadata: {
      pano2vr: {
        xmlFound: true,
        entryFile: 'index.html',
        htmlCandidates: ['index.html'],
        tourTitle: 'Azure Sky Villa',
        nodeCount: 3,
        startNodeId: 'node1',
        hasFloorplan: true,
        hasSkin: true,
        hasWebXr: true,
        hasGyro: true,
        tileFileCount: 0,
      },
    },
    files: [
      { relativePath: 'index.html', sizeBytes: 4410, contentType: 'text/html; charset=utf-8' },
      { relativePath: 'pano.xml', sizeBytes: 510, contentType: 'application/xml; charset=utf-8' },
    ],
  };

  const azureV2: SpatialRelease = {
    id: 'rel-azure-vt-v2',
    version: 2,
    status: 'live',
    storageProvider: 'local',
    storagePrefix: 'azure-sky-villa/virtual_tour/v2',
    entryFile: 'index.html',
    publicEntryUrl: '/hosted-spatial/azure-sky-villa/virtual_tour/v2/index.html',
    fileCount: 2,
    totalBytes: 5180,
    checksumSha256: 'e7b2d490f18a63c4850a1e2f9b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e',
    releaseNotes: 'Added Master Sky Suite node, floorplan radar, and WebXR gyro calibration.',
    uploadedBy: 'SuperAdmin Master',
    createdAt: now,
    promotedAt: now,
    parsedMetadata: {
      pano2vr: {
        xmlFound: true,
        entryFile: 'index.html',
        htmlCandidates: ['index.html'],
        tourTitle: 'Azure Sky Villa',
        nodeCount: 4,
        startNodeId: 'node1',
        hasFloorplan: true,
        hasSkin: true,
        hasWebXr: true,
        hasGyro: true,
        tileFileCount: 0,
      },
    },
    files: [
      { relativePath: 'index.html', sizeBytes: 4590, contentType: 'text/html; charset=utf-8' },
      { relativePath: 'pano.xml', sizeBytes: 590, contentType: 'application/xml; charset=utf-8' },
    ],
  };

  const azureProject: SpatialProjectRecord = {
    id: 'sp-azure-sky-villa',
    slug: 'azure-sky-villa',
    title: 'Azure Sky Villa — Coastal Residence',
    clientName: 'Eleanor Vance',
    clientCompany: 'Vance Architectural Group',
    defaultStorageProvider: getStorageProviderStatus().recommendedProvider,
    tracks: {
      virtual_tour: {
        serviceType: 'virtual_tour',
        enabled: true,
        canonicalSlug: 'azure-sky-villa',
        visibility: 'public',
        publishedReleaseId: azureV2.id,
        releases: [azureV2, azureV1],
        updatedAt: now,
      },
      virtual_reality: makeEmptyTrack('virtual_reality', 'azure-sky-villa', true),
      webxr_3d: makeEmptyTrack('webxr_3d', 'azure-sky-villa', true),
      vizsplat: makeEmptyTrack('vizsplat', 'azure-sky-villa', true),
      tabletop_ar: makeEmptyTrack('tabletop_ar', 'azure-sky-villa', true),
    },
    milestones: [
      {
        id: 'ms-azure-1',
        label: 'Phase 2 Client Presentation',
        createdAt: now,
        versions: { virtual_tour: 2 },
      },
    ],
    auditLog: [
      {
        id: 'aud-azure-2',
        timestamp: now,
        actor: 'SuperAdmin Master',
        action: 'promoted',
        serviceType: 'virtual_tour',
        version: 2,
        detail: 'Promoted Virtual Tour (Pano2VR) v2 to live canonical route /virtual-tour/azure-sky-villa.',
      },
      {
        id: 'aud-azure-1',
        timestamp: earlier,
        actor: 'SuperAdmin Master',
        action: 'uploaded',
        serviceType: 'virtual_tour',
        version: 1,
        detail: 'Uploaded initial Pano2VR Web Output package (v1, 3 nodes).',
      },
    ],
    createdAt: earlier,
    updatedAt: now,
  };

  const obsidianProject: SpatialProjectRecord = {
    id: 'sp-obsidian-pavilion',
    slug: 'obsidian-pavilion-tour',
    title: 'Obsidian Pavilion — Flagship Gallery',
    clientName: 'Marcus Sterling',
    clientCompany: 'Sterling Sovereign Developments',
    defaultStorageProvider: getStorageProviderStatus().recommendedProvider,
    tracks: {
      virtual_tour: makeEmptyTrack('virtual_tour', 'obsidian-pavilion-tour', true),
      virtual_reality: makeEmptyTrack('virtual_reality', 'obsidian-pavilion-tour', true),
      webxr_3d: makeEmptyTrack('webxr_3d', 'obsidian-pavilion-tour', true),
      vizsplat: makeEmptyTrack('vizsplat', 'obsidian-pavilion-tour', true),
      tabletop_ar: makeEmptyTrack('tabletop_ar', 'obsidian-pavilion-tour', true),
    },
    milestones: [],
    auditLog: [
      {
        id: 'aud-obs-1',
        timestamp: earlier,
        actor: 'SuperAdmin Master',
        action: 'project_created',
        detail: 'Initialized multi-service spatial workspace for Obsidian Pavilion.',
      },
    ],
    createdAt: earlier,
    updatedAt: earlier,
  };

  return [azureProject, obsidianProject];
}

function ensureAllProjectTracks(project: SpatialProjectRecord): SpatialProjectRecord {
  if (!project.tracks) {
    project.tracks = {} as Record<SpatialServiceType, SpatialServiceTrack>;
  }
  const activeBundle = project.activeBundle;

  for (const svc of SPATIAL_SERVICE_ORDER) {
    const bundleKey = TRACK_TO_BUNDLE_KEY[svc];
    const bundleIncludesSvc = Boolean(
      activeBundle && activeBundle.enabledServices.includes(bundleKey)
    );

    if (!project.tracks[svc]) {
      project.tracks[svc] = makeEmptyTrack(svc, project.slug, bundleIncludesSvc || !activeBundle);
    }

    const track = project.tracks[svc];
    if (
      bundleIncludesSvc &&
      activeBundle &&
      !track.publishedReleaseId &&
      track.releases.length === 0
    ) {
      const relId = `rel-bnd-${svc}-${activeBundle.version}`;
      track.enabled = true;
      track.publishedReleaseId = relId;
      track.releases.unshift({
        id: relId,
        version: activeBundle.version,
        status: 'live',
        storageProvider: activeBundle.storageProvider,
        storagePrefix: activeBundle.storagePrefix,
        entryFile: activeBundle.entryFile,
        publicEntryUrl: activeBundle.bundleReleaseUrl,
        mirrorEntryUrl: activeBundle.mirrorEntryUrl,
        fileCount: activeBundle.fileCount,
        totalBytes: activeBundle.totalBytes,
        checksumSha256: activeBundle.checksumSha256,
        releaseNotes:
          activeBundle.releaseNotes || `Bundle "${activeBundle.bundleName}"`,
        uploadedBy: activeBundle.activatedBy,
        createdAt: activeBundle.activatedAt,
        promotedAt: activeBundle.activatedAt,
        parsedMetadata: {
          detectedModelFiles: activeBundle.detectedModelFiles,
        },
        files: [],
        bundleId: activeBundle.id,
        bundleName: activeBundle.bundleName,
        bundleServices: activeBundle.enabledServices,
        isBundleRelease: true,
      });
    }
  }
  return project;
}

async function readStore(): Promise<RegistryStore> {
  await ensureSeedHostedBundles();
  try {
    const raw = await fs.readFile(REGISTRY_FILE, 'utf8');
    const parsed = JSON.parse(raw) as RegistryStore;
    if (Array.isArray(parsed.projects)) {
      parsed.projects = parsed.projects.map(ensureAllProjectTracks);
      return parsed;
    }
  } catch {
    // Seed initial registry
  }
  const initial: RegistryStore = {
    projects: buildSeedProjects(),
    updatedAt: new Date().toISOString(),
  };
  await writeStore(initial);
  return initial;
}

async function writeStore(store: RegistryStore): Promise<void> {
  await fs.mkdir(path.dirname(REGISTRY_FILE), { recursive: true });
  store.updatedAt = new Date().toISOString();
  await fs.writeFile(REGISTRY_FILE, JSON.stringify(store, null, 2), 'utf8');
}

export async function listSpatialProjects(): Promise<SpatialProjectRecord[]> {
  const store = await readStore();
  return store.projects;
}

export async function getSpatialProjectById(projectId: string): Promise<SpatialProjectRecord | null> {
  const store = await readStore();
  return store.projects.find((p) => p.id === projectId || p.slug === projectId) || null;
}

export async function createSpatialProject(input: {
  title: string;
  slug?: string;
  clientName?: string;
  clientCompany?: string;
  defaultStorageProvider?: SpatialStorageProviderId;
  enabledServices?: SpatialServiceType[];
  actor?: string;
}): Promise<SpatialProjectRecord> {
  const store = await readStore();
  const baseSlug = slugify(input.slug || input.title);
  let uniqueSlug = baseSlug;
  let suffix = 2;
  while (store.projects.some((p) => p.slug === uniqueSlug)) {
    uniqueSlug = `${baseSlug}-${suffix++}`;
  }

  const now = new Date().toISOString();
  const enabledSet = new Set<SpatialServiceType>(
    input.enabledServices && input.enabledServices.length > 0
      ? input.enabledServices
      : SPATIAL_SERVICE_ORDER
  );

  const tracks = {} as Record<SpatialServiceType, SpatialServiceTrack>;
  for (const svc of SPATIAL_SERVICE_ORDER) {
    tracks[svc] = makeEmptyTrack(svc, uniqueSlug, enabledSet.has(svc));
  }

  const record: SpatialProjectRecord = {
    id: `sp-${crypto.randomBytes(4).toString('hex')}`,
    slug: uniqueSlug,
    title: input.title.trim(),
    clientName: (input.clientName || '').trim() || 'Studio Client',
    clientCompany: (input.clientCompany || '').trim() || 'VizTR Commission',
    defaultStorageProvider: input.defaultStorageProvider || getStorageProviderStatus().recommendedProvider,
    tracks,
    milestones: [],
    auditLog: [
      {
        id: `aud-${crypto.randomBytes(4).toString('hex')}`,
        timestamp: now,
        actor: input.actor || 'Studio Admin',
        action: 'project_created',
        detail: `Created multi-service project "${input.title.trim()}" (/${uniqueSlug}).`,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  store.projects.unshift(record);
  await writeStore(store);
  return record;
}

export interface CreateReleasePayload {
  projectId: string;
  serviceType: SpatialServiceType;
  storageProvider: SpatialStorageProviderId;
  entryFile: string;
  files: Array<{
    relativePath: string;
    body: Buffer;
    contentType: string;
  }>;
  parsedMetadata: SpatialAssetMetadata;
  releaseNotes?: string;
  uploadedBy?: string;
  autoPromote?: boolean;
}

export async function createSpatialRelease(payload: CreateReleasePayload): Promise<{
  project: SpatialProjectRecord;
  release: SpatialRelease;
  warnings: string[];
}> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === payload.projectId || p.slug === payload.projectId
  );
  if (!project) {
    throw new Error(`Project "${payload.projectId}" not found.`);
  }

  const track = project.tracks[payload.serviceType] || makeEmptyTrack(payload.serviceType, project.slug, true);
  track.enabled = true;
  project.tracks[payload.serviceType] = track;

  const nextVersion =
    track.releases.reduce((max, r) => Math.max(max, r.version), 0) + 1;

  const storagePrefix = `${project.slug}/${payload.serviceType}/v${nextVersion}`;
  const allWarnings = new Set<string>(payload.parsedMetadata.warnings || []);

  // Upload every file preserving exact relative path structure (throttled in batches of 12)
  let primaryEntryUrl = '';
  let mirrorEntryUrl: string | undefined;
  let actualProvider: SpatialStorageProviderId = payload.storageProvider;
  const manifest: ReleaseFileManifestItem[] = [];
  const hash = crypto.createHash('sha256');

  const sortedFiles = [...payload.files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  const CONCURRENCY = 12;

  for (let i = 0; i < sortedFiles.length; i += CONCURRENCY) {
    const batch = sortedFiles.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (f) => {
        const key = `${storagePrefix}/${f.relativePath}`;
        const res = await uploadSpatialObject(payload.storageProvider, {
          key,
          body: f.body,
          contentType: f.contentType,
        });
        return { file: f, res };
      })
    );

    for (const { file, res } of results) {
      actualProvider = res.providerUsed;
      if (res.warnings) {
        for (const w of res.warnings) allWarnings.add(w);
      }
      manifest.push({
        relativePath: file.relativePath,
        sizeBytes: file.body.length,
        contentType: file.contentType,
      });
      hash.update(`${file.relativePath}:${file.body.length}|`);
      if (file.relativePath === payload.entryFile) {
        primaryEntryUrl = res.primaryUrl;
        mirrorEntryUrl = res.mirrorUrl;
      }
    }
  }

  if (!primaryEntryUrl) {
    throw new Error(`Entry file "${payload.entryFile}" was not uploaded.`);
  }

  const now = new Date().toISOString();
  const totalBytes = manifest.reduce((acc, f) => acc + f.sizeBytes, 0);
  const checksumSha256 = hash.digest('hex');

  const release: SpatialRelease = {
    id: `rel-${crypto.randomBytes(5).toString('hex')}`,
    version: nextVersion,
    status: payload.autoPromote ? 'live' : 'ready',
    storageProvider: actualProvider,
    storagePrefix,
    entryFile: payload.entryFile,
    publicEntryUrl: primaryEntryUrl,
    mirrorEntryUrl,
    fileCount: manifest.length,
    totalBytes,
    checksumSha256,
    releaseNotes: (payload.releaseNotes || '').trim() || `Uploaded ${SPATIAL_SERVICE_CATALOG[payload.serviceType].shortLabel} v${nextVersion}`,
    uploadedBy: payload.uploadedBy || 'Studio Admin',
    createdAt: now,
    promotedAt: payload.autoPromote ? now : undefined,
    parsedMetadata: {
      ...payload.parsedMetadata,
      warnings: Array.from(allWarnings),
    },
    files: manifest,
  };

  if (payload.autoPromote) {
    for (const existing of track.releases) {
      if (existing.status === 'live') existing.status = 'archived';
    }
    track.publishedReleaseId = release.id;
  }

  track.releases.unshift(release);
  track.updatedAt = now;
  project.updatedAt = now;

  const event: SpatialAuditEvent = {
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: release.uploadedBy,
    action: payload.autoPromote ? 'promoted' : 'uploaded',
    serviceType: payload.serviceType,
    version: nextVersion,
    detail: payload.autoPromote
      ? `Uploaded & promoted ${SPATIAL_SERVICE_CATALOG[payload.serviceType].shortLabel} v${nextVersion} (${manifest.length} files, ${actualProvider}).`
      : `Staged ${SPATIAL_SERVICE_CATALOG[payload.serviceType].shortLabel} v${nextVersion} (${manifest.length} files, ${actualProvider}).`,
  };
  project.auditLog.unshift(event);
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);

  // Best-effort sync to Supabase `tour_packages` when configured (non-blocking)
  if (payload.serviceType === 'virtual_tour' && isSupabaseAdminConfigured()) {
    try {
      const admin = getSupabaseAdmin();
      await admin.from('tour_packages').insert({
        experience_id: project.id,
        version: nextVersion,
        storage_prefix: storagePrefix,
        entry_file: payload.entryFile,
        status: payload.autoPromote ? 'published' : 'ready',
        file_count: manifest.length,
        total_bytes: totalBytes,
        checksum_sha256: checksumSha256,
        metadata: {
          storage_provider: actualProvider,
          public_entry_url: primaryEntryUrl,
          mirror_entry_url: mirrorEntryUrl || null,
          pano2vr: payload.parsedMetadata.pano2vr || null,
        },
      });
    } catch {
      // Optional mirror — local registry already persisted authoritatively
    }
  }

  return {
    project,
    release,
    warnings: Array.from(allWarnings),
  };
}

export async function switchActiveRelease(input: {
  projectId: string;
  serviceType: SpatialServiceType;
  releaseId: string;
  mode: 'promote' | 'rollback';
  actor?: string;
}): Promise<{ project: SpatialProjectRecord; release: SpatialRelease }> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === input.projectId || p.slug === input.projectId
  );
  if (!project) throw new Error('Project not found.');

  const track = project.tracks[input.serviceType];
  if (!track) throw new Error('Service track not found.');

  const target = track.releases.find((r) => r.id === input.releaseId);
  if (!target) throw new Error('Target release version not found.');

  // Verify entry URL exists/reachable before making live
  const health = await verifySpatialEntryExists(
    target.storageProvider,
    target.storagePrefix,
    target.entryFile,
    target.publicEntryUrl
  );
  if (!health.reachable) {
    throw new Error(`Cannot activate v${target.version}: ${health.detail || 'entry file unreachable.'}`);
  }

  const now = new Date().toISOString();
  const previousLive = track.releases.find((r) => r.id === track.publishedReleaseId);

  for (const rel of track.releases) {
    if (rel.id === target.id) {
      rel.status = 'live';
      rel.promotedAt = now;
    } else if (rel.status === 'live') {
      rel.status = 'archived';
    }
  }

  track.publishedReleaseId = target.id;
  track.updatedAt = now;
  project.updatedAt = now;

  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: input.actor || 'Studio Admin',
    action: input.mode === 'rollback' ? 'rolled_back' : 'promoted',
    serviceType: input.serviceType,
    version: target.version,
    detail:
      input.mode === 'rollback'
        ? `Rolled back ${SPATIAL_SERVICE_CATALOG[input.serviceType].shortLabel} from v${previousLive?.version ?? '?'} to v${target.version}.`
        : `Promoted ${SPATIAL_SERVICE_CATALOG[input.serviceType].shortLabel} v${target.version} to live.`,
  });
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);
  return { project, release: target };
}

export async function updateReleaseEntryOrNotes(input: {
  projectId: string;
  serviceType: SpatialServiceType;
  releaseId: string;
  entryFile?: string;
  releaseNotes?: string;
  visibility?: TrackVisibility;
  actor?: string;
}): Promise<{ project: SpatialProjectRecord; release: SpatialRelease }> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === input.projectId || p.slug === input.projectId
  );
  if (!project) throw new Error('Project not found.');

  const track = project.tracks[input.serviceType];
  if (!track) throw new Error('Service track not found.');

  const target = track.releases.find((r) => r.id === input.releaseId);
  if (!target) throw new Error('Release not found.');

  if (input.visibility) {
    track.visibility = input.visibility;
  }

  if (input.releaseNotes !== undefined) {
    target.releaseNotes = input.releaseNotes.trim();
  }

  if (input.entryFile && input.entryFile !== target.entryFile) {
    const existsInManifest = target.files.some((f) => f.relativePath === input.entryFile);
    if (!existsInManifest) {
      throw new Error(`Entry file "${input.entryFile}" is not part of v${target.version}.`);
    }
    const oldSuffix = `/${encodeURIComponent(target.entryFile).replace(/%2F/g, '/')}`;
    const newSuffix = `/${encodeURIComponent(input.entryFile).replace(/%2F/g, '/')}`;
    if (target.publicEntryUrl.endsWith(oldSuffix)) {
      target.publicEntryUrl = target.publicEntryUrl.slice(0, -oldSuffix.length) + newSuffix;
    } else {
      target.publicEntryUrl = target.publicEntryUrl.replace(/[^/]+$/, input.entryFile);
    }
    target.entryFile = input.entryFile;
  }

  const now = new Date().toISOString();
  track.updatedAt = now;
  project.updatedAt = now;

  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: input.actor || 'Studio Admin',
    action: 'updated',
    serviceType: input.serviceType,
    version: target.version,
    detail: `Updated metadata for ${SPATIAL_SERVICE_CATALOG[input.serviceType].shortLabel} v${target.version}.`,
  });

  await writeStore(store);
  return { project, release: target };
}

export async function deleteSpatialRelease(input: {
  projectId: string;
  serviceType: SpatialServiceType;
  releaseId: string;
  actor?: string;
}): Promise<{ project: SpatialProjectRecord }> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === input.projectId || p.slug === input.projectId
  );
  if (!project) throw new Error('Project not found.');

  const track = project.tracks[input.serviceType];
  if (!track) throw new Error('Service track not found.');

  const idx = track.releases.findIndex((r) => r.id === input.releaseId);
  if (idx === -1) throw new Error('Release not found.');

  const target = track.releases[idx];
  if (track.publishedReleaseId === target.id || target.status === 'live') {
    throw new Error('Cannot delete the currently live release. Promote or roll back to another version first.');
  }

  await deleteSpatialPrefix(
    target.storageProvider,
    target.storagePrefix,
    target.files.map((f) => f.relativePath)
  );

  track.releases.splice(idx, 1);
  const now = new Date().toISOString();
  track.updatedAt = now;
  project.updatedAt = now;

  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: input.actor || 'Studio Admin',
    action: 'archived',
    serviceType: input.serviceType,
    version: target.version,
    detail: `Deleted archived release v${target.version} (${target.fileCount} files removed from ${target.storageProvider}).`,
  });

  await writeStore(store);
  return { project };
}

export async function updateTrackSettings(input: {
  projectId: string;
  serviceType: SpatialServiceType;
  visibility?: TrackVisibility;
  accessCode?: string;
  enabled?: boolean;
  canonicalSlug?: string;
  actor?: string;
}): Promise<SpatialProjectRecord> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === input.projectId || p.slug === input.projectId
  );
  if (!project) throw new Error('Project not found.');

  const track = project.tracks[input.serviceType];
  if (!track) throw new Error('Service track not found.');

  if (input.visibility) track.visibility = input.visibility;
  if (typeof input.enabled === 'boolean') track.enabled = input.enabled;
  if (typeof input.accessCode === 'string') {
    track.accessCode = input.accessCode.trim() || undefined;
  }
  if (typeof input.canonicalSlug === 'string' && input.canonicalSlug.trim()) {
    track.canonicalSlug = slugify(input.canonicalSlug);
  }

  const now = new Date().toISOString();
  track.updatedAt = now;
  project.updatedAt = now;

  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: input.actor || 'Studio Admin',
    action: 'updated',
    serviceType: input.serviceType,
    detail: `Updated ${SPATIAL_SERVICE_CATALOG[input.serviceType].shortLabel} track visibility (${track.visibility})${track.accessCode ? ' with client access code' : ''}.`,
  });
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);
  return project;
}

const BUNDLE_KEY_TO_TRACK_MAP: Record<SpatialBundleServiceKey, SpatialServiceType> = {
  virtual_tour: 'virtual_tour',
  virtual_reality: 'virtual_reality',
  webxr: 'webxr_3d',
  webar: 'tabletop_ar',
  vizsplat: 'vizsplat',
};

export async function updateBundlePublicSettings(input: {
  projectId: string;
  canonicalSlug?: string;
  visibility?: TrackVisibility;
  accessCode?: string;
  bundleReleaseUrl?: string;
  enabledServices?: SpatialBundleServiceKey[];
  actor?: string;
}): Promise<SpatialProjectRecord> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === input.projectId || p.slug === input.projectId
  );
  if (!project) throw new Error('Project not found.');

  const now = new Date().toISOString();
  const nextSlug =
    typeof input.canonicalSlug === 'string' && input.canonicalSlug.trim()
      ? slugify(input.canonicalSlug)
      : undefined;

  if (nextSlug) {
    project.slug = nextSlug;
  }

  if (project.activeBundle) {
    if (typeof input.bundleReleaseUrl === 'string' && input.bundleReleaseUrl.trim()) {
      project.activeBundle.bundleReleaseUrl = input.bundleReleaseUrl.trim();
    }
    if (Array.isArray(input.enabledServices)) {
      project.activeBundle.enabledServices = input.enabledServices;
    }
  }

  for (const bundleKey of SPATIAL_BUNDLE_SERVICE_ORDER) {
    const trackKey = BUNDLE_KEY_TO_TRACK_MAP[bundleKey];
    const track = project.tracks[trackKey];
    if (!track) continue;
    if (nextSlug) track.canonicalSlug = nextSlug;
    if (input.visibility) track.visibility = input.visibility;
    if (typeof input.accessCode === 'string') {
      track.accessCode = input.accessCode.trim() || undefined;
    }
    if (Array.isArray(input.enabledServices)) {
      track.enabled = input.enabledServices.includes(bundleKey);
    }
    track.updatedAt = now;
  }

  project.updatedAt = now;
  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: input.actor || 'Studio Admin',
    action: 'updated',
    serviceType: 'virtual_tour',
    detail: `Updated bundle public URL settings (slug: ${project.slug}, visibility: ${input.visibility || 'unchanged'}).`,
  });
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);
  return project;
}

export async function createProjectMilestone(input: {
  projectId: string;
  label: string;
  actor?: string;
}): Promise<SpatialProjectRecord> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === input.projectId || p.slug === input.projectId
  );
  if (!project) throw new Error('Project not found.');

  const versions: Partial<Record<SpatialServiceType, number>> = {};
  for (const svc of SPATIAL_SERVICE_ORDER) {
    const track = project.tracks[svc];
    const live = track?.releases.find((r) => r.id === track.publishedReleaseId);
    if (live) {
      versions[svc] = live.version;
    }
  }

  const now = new Date().toISOString();
  project.milestones.unshift({
    id: `ms-${crypto.randomBytes(4).toString('hex')}`,
    label: input.label.trim(),
    createdAt: now,
    versions,
  });
  project.updatedAt = now;

  const taggedSummary = Object.entries(versions)
    .map(([k, v]) => `${SPATIAL_SERVICE_CATALOG[k as SpatialServiceType].shortLabel} v${v}`)
    .join(', ');

  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: input.actor || 'Studio Admin',
    action: 'updated',
    detail: `Tagged cross-service milestone "${input.label.trim()}" (${taggedSummary || 'no live versions yet'}).`,
  });
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);
  return project;
}

export async function deleteProjectMilestone(input: {
  projectId: string;
  milestoneId: string;
  actor?: string;
}): Promise<SpatialProjectRecord> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === input.projectId || p.slug === input.projectId
  );
  if (!project) throw new Error('Project not found.');

  project.milestones = project.milestones.filter((m) => m.id !== input.milestoneId);
  project.updatedAt = new Date().toISOString();
  await writeStore(store);
  return project;
}

export interface ResolvedLiveService {
  project: SpatialProjectRecord;
  track: SpatialServiceTrack;
  release: SpatialRelease;
  entryUrl: string;
  locked?: boolean;
}

/**
 * Resolves the active live release for ANY of the 5 spatial services by canonical slug.
 * Enforces visibility (`private` blocked; `client_only` with accessCode verified) and
 * validates destination URLs against allowlisted hosting domains.
 */
export async function resolveLiveServiceBySlug(
  serviceType: SpatialServiceType,
  slug: string,
  providedAccessCode?: string | null
): Promise<ResolvedLiveService | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const store = await readStore();
  for (const project of store.projects) {
    const track = project.tracks[serviceType];
    if (!track || !track.enabled || !track.publishedReleaseId) continue;

    const matchesSlug =
      track.canonicalSlug.toLowerCase() === normalized ||
      project.slug.toLowerCase() === normalized ||
      project.id.toLowerCase() === normalized;

    if (!matchesSlug) continue;
    if (track.visibility === 'private') return null;

    const live = track.releases.find((r) => r.id === track.publishedReleaseId);
    if (!live) continue;

    let entryUrl: string | null = null;
    if (validateSpatialRedirectTarget(live.publicEntryUrl)) {
      entryUrl = live.publicEntryUrl;
    } else if (live.mirrorEntryUrl && validateSpatialRedirectTarget(live.mirrorEntryUrl)) {
      entryUrl = live.mirrorEntryUrl;
    }
    if (!entryUrl) continue;

    const requiresCode = track.visibility === 'client_only' && Boolean(track.accessCode);
    const codeValid =
      !requiresCode ||
      (typeof providedAccessCode === 'string' &&
        providedAccessCode.trim() === track.accessCode);

    return {
      project,
      track,
      release: live,
      entryUrl,
      locked: !codeValid,
    };
  }

  return null;
}

/**
 * Resolves the active live Pano2VR release for a canonical `/virtual-tour/[slug]` URL.
 * Validates the destination URL against allowlisted hosting domains before returning.
 */
export async function resolveLiveVirtualTourBySlug(
  slug: string,
  providedAccessCode?: string | null
): Promise<{
  project: SpatialProjectRecord;
  release: SpatialRelease;
  redirectUrl: string;
  locked?: boolean;
} | null> {
  const resolved = await resolveLiveServiceBySlug('virtual_tour', slug, providedAccessCode);
  if (!resolved) return null;
  return {
    project: resolved.project,
    release: resolved.release,
    redirectUrl: resolved.entryUrl,
    locked: resolved.locked,
  };
}

export interface FinalizePresignedReleaseInput {
  projectId: string;
  serviceType: SpatialServiceType;
  version: number;
  storageProvider: SpatialStorageProviderId;
  storagePrefix: string;
  entryFile: string;
  publicEntryUrl: string;
  mirrorEntryUrl?: string;
  files: SpatialReleaseFileEntry[];
  parsedMetadata: SpatialReleaseMetadata;
  checksumSha256?: string;
  releaseNotes?: string;
  uploadedBy?: string;
  autoPromote?: boolean;
}

/**
 * Finalizes a direct browser-to-cloud presigned upload batch into an immutable
 * release record after validating the redirect host and probing the entry URL.
 */
export async function finalizePresignedSpatialRelease(
  payload: FinalizePresignedReleaseInput
): Promise<{ project: SpatialProjectRecord; release: SpatialRelease; warnings: string[] }> {
  const store = await readStore();
  const project = store.projects.find((p) => p.id === payload.projectId);
  if (!project) {
    throw new Error('Spatial project not found.');
  }

  const track = project.tracks[payload.serviceType];
  if (!track) {
    throw new Error(`Unsupported service track: ${payload.serviceType}`);
  }

  if (!validateSpatialRedirectTarget(payload.publicEntryUrl)) {
    throw new Error('Uploaded entry URL does not match an allowlisted spatial storage host.');
  }

  const warnings: string[] = [];
  const health = await verifySpatialEntryExists(
    payload.storageProvider,
    payload.storagePrefix,
    payload.entryFile,
    payload.publicEntryUrl
  );
  if (!health.reachable) {
    warnings.push(`Entry verification note: ${health.detail}`);
  }

  const normalizedVersion =
    Number.isFinite(payload.version) && payload.version > 0
      ? Math.floor(payload.version)
      : track.releases.reduce((m, r) => Math.max(m, r.version), 0) + 1;

  const totalBytes = payload.files.reduce((acc, f) => acc + Math.max(0, f.sizeBytes || 0), 0);
  const checksumSha256 =
    payload.checksumSha256 && /^[a-f0-9]{64}$/i.test(payload.checksumSha256)
      ? payload.checksumSha256.toLowerCase()
      : crypto
          .createHash('sha256')
          .update(
            payload.files
              .map((f) => `${f.relativePath}:${f.sizeBytes}`)
              .sort()
              .join('\n')
          )
          .digest('hex');

  const now = new Date().toISOString();
  const release: SpatialRelease = {
    id: `rel-${crypto.randomBytes(5).toString('hex')}`,
    version: normalizedVersion,
    status: payload.autoPromote ? 'live' : 'ready',
    storageProvider: payload.storageProvider,
    storagePrefix: payload.storagePrefix,
    entryFile: payload.entryFile,
    publicEntryUrl: payload.publicEntryUrl,
    mirrorEntryUrl: payload.mirrorEntryUrl,
    fileCount: payload.files.length,
    totalBytes,
    checksumSha256,
    releaseNotes:
      (payload.releaseNotes || '').trim() ||
      `Direct presigned ${SPATIAL_SERVICE_CATALOG[payload.serviceType].shortLabel} v${normalizedVersion}`,
    uploadedBy: payload.uploadedBy || 'Studio Admin',
    createdAt: now,
    promotedAt: payload.autoPromote ? now : undefined,
    parsedMetadata: {
      ...payload.parsedMetadata,
      warnings,
    },
    files: payload.files,
  };

  if (payload.autoPromote) {
    for (const existing of track.releases) {
      if (existing.status === 'live') existing.status = 'archived';
    }
    track.publishedReleaseId = release.id;
  }

  track.releases.unshift(release);
  track.updatedAt = now;
  project.updatedAt = now;

  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor: release.uploadedBy,
    action: payload.autoPromote ? 'promoted' : 'uploaded',
    serviceType: payload.serviceType,
    version: normalizedVersion,
    detail: payload.autoPromote
      ? `Direct-uploaded & promoted ${SPATIAL_SERVICE_CATALOG[payload.serviceType].shortLabel} v${normalizedVersion} (${payload.files.length} files, ${payload.storageProvider}).`
      : `Direct-uploaded & staged ${SPATIAL_SERVICE_CATALOG[payload.serviceType].shortLabel} v${normalizedVersion} (${payload.files.length} files, ${payload.storageProvider}).`,
  });
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);

  if (payload.serviceType === 'virtual_tour' && isSupabaseAdminConfigured()) {
    try {
      const admin = getSupabaseAdmin();
      await admin.from('tour_packages').insert({
        experience_id: project.id,
        version: normalizedVersion,
        storage_prefix: payload.storagePrefix,
        entry_file: payload.entryFile,
        status: payload.autoPromote ? 'published' : 'ready',
        file_count: payload.files.length,
        total_bytes: totalBytes,
        checksum_sha256: checksumSha256,
        metadata: {
          storage_provider: payload.storageProvider,
          public_entry_url: payload.publicEntryUrl,
          mirror_entry_url: payload.mirrorEntryUrl || null,
          pano2vr: payload.parsedMetadata.pano2vr || null,
        },
      });
    } catch {
      // Optional mirror — local registry persisted authoritatively
    }
  }

  return { project, release, warnings };
}

export interface CreateSpatialBundleInput {
  projectId: string;
  bundleName: string;
  enabledServices: SpatialBundleServiceKey[];
  storageProvider: SpatialStorageProviderId;
  entryFile: string;
  files: Array<{
    relativePath: string;
    body: Buffer;
    contentType: string;
  }>;
  parsedMetadata: SpatialAssetMetadata;
  releaseNotes?: string;
  uploadedBy?: string;
}

const TRACK_TO_BUNDLE_KEY: Record<SpatialServiceType, SpatialBundleServiceKey> = {
  virtual_tour: 'virtual_tour',
  virtual_reality: 'virtual_reality',
  webxr_3d: 'webxr',
  vizsplat: 'vizsplat',
  tabletop_ar: 'webar',
};

/**
 * Uploads a single unified Pano2VR Spatial Bundle once, saves bundle metadata
 * on the project, automatically activates every ticked service track as Live
 * bound directly to the hosted index.html, and leaves unticked services Inactive.
 */
export async function createAndActivateSpatialBundle(
  payload: CreateSpatialBundleInput
): Promise<{
  project: SpatialProjectRecord;
  bundle: SpatialBundleMetadata;
  warnings: string[];
}> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === payload.projectId || p.slug === payload.projectId
  );
  if (!project) {
    throw new Error(`Project "${payload.projectId}" not found.`);
  }

  const cleanBundleName = payload.bundleName.trim();
  if (!cleanBundleName) {
    throw new Error('Bundle Name is required.');
  }

  const enabledServices = SPATIAL_BUNDLE_SERVICE_ORDER.filter((key) =>
    payload.enabledServices.includes(key)
  );
  if (enabledServices.length === 0) {
    throw new Error('Select at least one spatial service to activate with this bundle.');
  }

  const existingHistory = Array.isArray(project.bundleHistory) ? project.bundleHistory : [];
  const nextBundleVersion =
    existingHistory.reduce((max, b) => Math.max(max, b.version), project.activeBundle?.version || 0) + 1;

  const storagePrefix = `${project.slug}/spatial_bundle/v${nextBundleVersion}`;
  const allWarnings = new Set<string>(payload.parsedMetadata.warnings || []);

  let primaryEntryUrl = '';
  let mirrorEntryUrl: string | undefined;
  let actualProvider: SpatialStorageProviderId = payload.storageProvider;
  const manifest: ReleaseFileManifestItem[] = [];
  const hash = crypto.createHash('sha256');

  const sortedFiles = [...payload.files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  const CONCURRENCY = 12;

  for (let i = 0; i < sortedFiles.length; i += CONCURRENCY) {
    const batch = sortedFiles.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (f) => {
        const key = `${storagePrefix}/${f.relativePath}`;
        const res = await uploadSpatialObject(payload.storageProvider, {
          key,
          body: f.body,
          contentType: f.contentType,
        });
        return { file: f, res };
      })
    );

    for (const { file, res } of results) {
      actualProvider = res.providerUsed;
      if (res.warnings) {
        for (const w of res.warnings) allWarnings.add(w);
      }
      manifest.push({
        relativePath: file.relativePath,
        sizeBytes: file.body.length,
        contentType: file.contentType,
      });
      hash.update(`${file.relativePath}:${file.body.length}|`);
      if (file.relativePath === payload.entryFile) {
        primaryEntryUrl = res.primaryUrl;
        mirrorEntryUrl = res.mirrorUrl;
      }
    }
  }

  if (!primaryEntryUrl) {
    throw new Error(`Entry file "${payload.entryFile}" was not uploaded.`);
  }

  const now = new Date().toISOString();
  const totalBytes = manifest.reduce((acc, f) => acc + f.sizeBytes, 0);
  const checksumSha256 = hash.digest('hex');
  const bundleId = `bnd-${crypto.randomBytes(5).toString('hex')}`;
  const actor = payload.uploadedBy || 'Studio Admin';
  const serviceTagsText = enabledServices
    .map((k) => SPATIAL_BUNDLE_SERVICES[k].shortLabel)
    .join(' · ');

  const bundle: SpatialBundleMetadata = {
    id: bundleId,
    bundleName: cleanBundleName,
    enabledServices,
    bundleReleaseUrl: primaryEntryUrl,
    mirrorEntryUrl,
    version: nextBundleVersion,
    storageProvider: actualProvider,
    storagePrefix,
    entryFile: payload.entryFile,
    fileCount: manifest.length,
    totalBytes,
    checksumSha256,
    releaseNotes:
      (payload.releaseNotes || '').trim() ||
      `Spatial Bundle "${cleanBundleName}" (${serviceTagsText})`,
    activatedBy: actor,
    activatedAt: now,
    detectedModelFiles: payload.parsedMetadata.detectedModelFiles || [],
  };

  project.activeBundle = bundle;
  project.bundleHistory = [bundle, ...existingHistory].slice(0, 40);

  const enabledSet = new Set<SpatialBundleServiceKey>(enabledServices);

  // Activate ticked service tracks and deactivate unticked tracks
  for (const serviceType of SPATIAL_SERVICE_ORDER) {
    const track = project.tracks[serviceType] || makeEmptyTrack(serviceType, project.slug, false);
    project.tracks[serviceType] = track;

    const bundleKey = TRACK_TO_BUNDLE_KEY[serviceType];
    const shouldActivate = enabledSet.has(bundleKey);

    if (shouldActivate) {
      const nextTrackVersion =
        track.releases.reduce((max, r) => Math.max(max, r.version), 0) + 1;

      for (const existing of track.releases) {
        if (existing.status === 'live') existing.status = 'archived';
      }

      const release: SpatialRelease = {
        id: `rel-${crypto.randomBytes(5).toString('hex')}`,
        version: nextTrackVersion,
        status: 'live',
        storageProvider: actualProvider,
        storagePrefix,
        entryFile: payload.entryFile,
        publicEntryUrl: primaryEntryUrl,
        mirrorEntryUrl,
        fileCount: manifest.length,
        totalBytes,
        checksumSha256,
        releaseNotes:
          (payload.releaseNotes || '').trim() ||
          `Bundle "${cleanBundleName}" · ${serviceTagsText}`,
        uploadedBy: actor,
        createdAt: now,
        promotedAt: now,
        parsedMetadata: {
          ...payload.parsedMetadata,
          warnings: Array.from(allWarnings),
        },
        files: manifest,
        bundleId,
        bundleName: cleanBundleName,
        bundleServices: enabledServices,
        isBundleRelease: true,
      };

      track.enabled = true;
      track.publishedReleaseId = release.id;
      track.releases.unshift(release);
      track.updatedAt = now;
    } else {
      for (const existing of track.releases) {
        if (existing.status === 'live') existing.status = 'archived';
      }
      track.enabled = false;
      track.publishedReleaseId = null;
      track.updatedAt = now;
    }
  }

  project.updatedAt = now;
  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor,
    action: 'promoted',
    version: nextBundleVersion,
    detail: `Activated Spatial Bundle "${cleanBundleName}" v${nextBundleVersion} (${manifest.length} files, ${actualProvider}) across: ${serviceTagsText}.`,
  });
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);

  return {
    project,
    bundle,
    warnings: Array.from(allWarnings),
  };
}

/**
 * Reserves the next sequential version number and immutable storage prefix
 * for a chunked/batched Spatial Bundle upload.
 */
export async function reserveNextSpatialBundleVersion(projectIdOrSlug: string): Promise<{
  projectId: string;
  projectSlug: string;
  version: number;
  storagePrefix: string;
}> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === projectIdOrSlug || p.slug === projectIdOrSlug
  );
  if (!project) {
    throw new Error(`Project "${projectIdOrSlug}" not found.`);
  }
  const existingHistory = Array.isArray(project.bundleHistory) ? project.bundleHistory : [];
  const nextVersion =
    existingHistory.reduce((max, b) => Math.max(max, b.version), project.activeBundle?.version || 0) +
    1;

  return {
    projectId: project.id,
    projectSlug: project.slug,
    version: nextVersion,
    storagePrefix: `${project.slug}/spatial_bundle/v${nextVersion}`,
  };
}

export interface FinalizeBatchedSpatialBundleInput {
  projectId: string;
  version: number;
  bundleName: string;
  enabledServices: SpatialBundleServiceKey[];
  storageProvider: SpatialStorageProviderId;
  entryFile?: string;
  entryPublicUrl?: string;
  entryMirrorUrl?: string;
  uploadedFiles?: Array<{ relativePath: string; sizeBytes: number; contentType?: string }>;
  releaseNotes?: string;
  uploadedBy?: string;
  warnings?: string[];
  driveFileId?: string;
  driveFileName?: string;
}

/**
 * Finalizes a chunked/batched Spatial Bundle upload after all file batches
 * have been written to storage, activating every ticked service track across
 * the project dashboard and client portal.
 */
export async function finalizeBatchedSpatialBundle(
  payload: FinalizeBatchedSpatialBundleInput
): Promise<{
  project: SpatialProjectRecord;
  bundle: SpatialBundleMetadata;
  warnings: string[];
}> {
  const store = await readStore();
  const project = store.projects.find(
    (p) => p.id === payload.projectId || p.slug === payload.projectId
  );
  if (!project) {
    throw new Error(`Project "${payload.projectId}" not found.`);
  }

  const cleanBundleName = payload.bundleName.trim();
  if (!cleanBundleName) {
    throw new Error('Bundle Name is required.');
  }

  const enabledServices = SPATIAL_BUNDLE_SERVICE_ORDER.filter((key) =>
    payload.enabledServices.includes(key)
  );
  if (enabledServices.length === 0) {
    throw new Error('Select at least one spatial service to activate with this bundle.');
  }

  const version = Math.floor(Number(payload.version));
  if (!Number.isFinite(version) || version < 1 || version > 9999) {
    throw new Error('Invalid bundle version number.');
  }

  const storagePrefix = `${project.slug}/spatial_bundle/v${version}`;
  const allWarnings = new Set<string>(payload.warnings || []);

  // Build authoritative file manifest (scanning local disk when stored locally)
  const localFiles = await listLocalSpatialPrefixFiles(storagePrefix);
  let manifest: ReleaseFileManifestItem[] = [];
  if (localFiles.length > 0) {
    manifest = localFiles;
  } else if (Array.isArray(payload.uploadedFiles) && payload.uploadedFiles.length > 0) {
    manifest = payload.uploadedFiles
      .map((f) => {
        const clean = sanitizeObjectKey(f.relativePath);
        if (!clean) return null;
        return {
          relativePath: clean,
          sizeBytes: Math.max(0, Math.floor(Number(f.sizeBytes) || 0)),
          contentType: f.contentType || inferSpatialMimeType(clean),
        };
      })
      .filter((x): x is ReleaseFileManifestItem => Boolean(x))
      .sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  }

  if (manifest.length === 0) {
    throw new Error('No uploaded bundle files were found for this version. Please upload files first.');
  }
  if (manifest.length > MAX_BUNDLE_FILES) {
    throw new Error(`Bundle contains ${manifest.length} files, exceeding the ${MAX_BUNDLE_FILES}-file cap.`);
  }

  const totalBytes = manifest.reduce((acc, f) => acc + f.sizeBytes, 0);
  if (totalBytes > MAX_BUNDLE_BYTES) {
    throw new Error('Bundle exceeds the 2 GB maximum size limit.');
  }

  // Detect entry HTML file
  const detected = detectPano2VrEntryFile(
    manifest.map((f) => ({
      relativePath: f.relativePath,
      originalPath: f.relativePath,
      sizeBytes: f.sizeBytes,
    }))
  );
  const preferredClean = payload.entryFile ? sanitizeObjectKey(payload.entryFile) : null;
  const entryFile =
    preferredClean &&
    manifest.some((f) => f.relativePath === preferredClean) &&
    /\.(html|htm)$/i.test(preferredClean)
      ? preferredClean
      : detected.entryFile;

  if (!entryFile) {
    throw new Error(
      'Missing entry HTML file (expected index.html, pano.html, or tour.html at bundle root).'
    );
  }

  // Read pano.xml from local storage if present to extract Pano2VR tour metadata
  let panoXmlContent: string | null = null;
  const panoXmlEntry = manifest.find((f) => {
    const lower = f.relativePath.toLowerCase();
    return lower === 'pano.xml' || lower.endsWith('/pano.xml');
  });
  if (panoXmlEntry && localFiles.length > 0) {
    const resolvedPano = await resolveLocalSpatialFile(`${storagePrefix}/${panoXmlEntry.relativePath}`);
    if (resolvedPano) {
      panoXmlContent = await fs.readFile(resolvedPano.absolutePath, 'utf8').catch(() => null);
    }
  }

  const parsedPano = parsePano2VrXml(
    panoXmlContent,
    manifest.map((f) => ({
      relativePath: f.relativePath,
      originalPath: f.relativePath,
      sizeBytes: f.sizeBytes,
    })),
    entryFile,
    detected.htmlCandidates
  );
  if (!parsedPano.xmlFound) {
    allWarnings.push('pano.xml not detected at bundle root — bundle will launch directly via entry HTML.');
  }

  const modelFiles = manifest
    .map((f) => f.relativePath)
    .filter((p) => /\.(sog|glb|gltf|usdz|ply|splat|spz|ksplat)$/i.test(p));
  const splatFile = manifest.find((f) => /\.(sog|spz|splat|ply|ksplat)$/i.test(f.relativePath));

  const parsedMetadata: SpatialAssetMetadata = {
    pano2vr: parsedPano,
    primaryAssetFile: entryFile,
    hasUsdz: manifest.some((f) => f.relativePath.toLowerCase().endsWith('.usdz')),
    hasGlb: manifest.some((f) => /\.(glb|gltf)$/i.test(f.relativePath)),
    splatFormat: splatFile
      ? path.extname(splatFile.relativePath).replace('.', '').toUpperCase()
      : undefined,
    detectedModelFiles: modelFiles,
    warnings: Array.from(allWarnings),
  };

  // Resolve and verify primary entry URL
  const encodedEntryPath = `${storagePrefix}/${entryFile}`
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const primaryEntryUrl =
    payload.entryPublicUrl && validateSpatialRedirectTarget(payload.entryPublicUrl)
      ? payload.entryPublicUrl
      : `/hosted-spatial/${encodedEntryPath}`;
  const mirrorEntryUrl =
    payload.entryMirrorUrl && validateSpatialRedirectTarget(payload.entryMirrorUrl)
      ? payload.entryMirrorUrl
      : undefined;

  if (!validateSpatialRedirectTarget(primaryEntryUrl)) {
    throw new Error('Bundle entry URL is not on an allowlisted spatial storage host.');
  }

  const actualProvider: SpatialStorageProviderId =
    payload.storageProvider === 'google_drive'
      ? 'google_drive'
      : primaryEntryUrl.startsWith('/hosted-spatial/')
        ? 'local'
        : payload.storageProvider;

  const health = await verifySpatialEntryExists(
    actualProvider === 'google_drive' ? 'local' : actualProvider,
    storagePrefix,
    entryFile,
    primaryEntryUrl
  );
  if (!health.reachable) {
    throw new Error(health.detail || `Uploaded entry file "${entryFile}" could not be verified.`);
  }

  const hash = crypto.createHash('sha256');
  for (const f of manifest) {
    hash.update(`${f.relativePath}:${f.sizeBytes}|`);
  }
  const checksumSha256 = hash.digest('hex');

  const now = new Date().toISOString();
  const bundleId = `bnd-${crypto.randomBytes(5).toString('hex')}`;
  const actor = payload.uploadedBy || 'Studio Admin';
  const serviceTagsText = enabledServices
    .map((k) => SPATIAL_BUNDLE_SERVICES[k].shortLabel)
    .join(' · ');

  const bundle: SpatialBundleMetadata = {
    id: bundleId,
    bundleName: cleanBundleName,
    enabledServices,
    bundleReleaseUrl: primaryEntryUrl,
    mirrorEntryUrl,
    version,
    storageProvider: actualProvider,
    storagePrefix,
    entryFile,
    fileCount: manifest.length,
    totalBytes,
    checksumSha256,
    releaseNotes:
      (payload.releaseNotes || '').trim() ||
      `Spatial Bundle "${cleanBundleName}" (${serviceTagsText})`,
    activatedBy: actor,
    activatedAt: now,
    detectedModelFiles: modelFiles,
    ...(payload.driveFileId ? { driveFileId: payload.driveFileId } : {}),
    ...(payload.driveFileName ? { driveFileName: payload.driveFileName } : {}),
  };

  const existingHistory = Array.isArray(project.bundleHistory) ? project.bundleHistory : [];
  project.activeBundle = bundle;
  project.bundleHistory = [bundle, ...existingHistory].slice(0, 40);

  const enabledSet = new Set<SpatialBundleServiceKey>(enabledServices);

  // Activate ticked service tracks and deactivate unticked tracks
  for (const serviceType of SPATIAL_SERVICE_ORDER) {
    const track = project.tracks[serviceType] || makeEmptyTrack(serviceType, project.slug, false);
    project.tracks[serviceType] = track;

    const bundleKey = TRACK_TO_BUNDLE_KEY[serviceType];
    const shouldActivate = enabledSet.has(bundleKey);

    if (shouldActivate) {
      const nextTrackVersion =
        track.releases.reduce((max, r) => Math.max(max, r.version), 0) + 1;

      for (const existing of track.releases) {
        if (existing.status === 'live') existing.status = 'archived';
      }

      const release: SpatialRelease = {
        id: `rel-${crypto.randomBytes(5).toString('hex')}`,
        version: nextTrackVersion,
        status: 'live',
        storageProvider: actualProvider,
        storagePrefix,
        entryFile,
        publicEntryUrl: primaryEntryUrl,
        mirrorEntryUrl,
        fileCount: manifest.length,
        totalBytes,
        checksumSha256,
        releaseNotes:
          (payload.releaseNotes || '').trim() ||
          `Bundle "${cleanBundleName}" · ${serviceTagsText}`,
        uploadedBy: actor,
        createdAt: now,
        promotedAt: now,
        parsedMetadata,
        files: manifest,
        bundleId,
        bundleName: cleanBundleName,
        bundleServices: enabledServices,
        isBundleRelease: true,
        ...(payload.driveFileId ? { driveFileId: payload.driveFileId } : {}),
        ...(payload.driveFileName ? { driveFileName: payload.driveFileName } : {}),
      };

      track.enabled = true;
      track.publishedReleaseId = release.id;
      track.releases.unshift(release);
      track.updatedAt = now;
    } else {
      for (const existing of track.releases) {
        if (existing.status === 'live') existing.status = 'archived';
      }
      track.enabled = false;
      track.publishedReleaseId = null;
      track.updatedAt = now;
    }
  }

  project.updatedAt = now;
  project.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: now,
    actor,
    action: 'promoted',
    version,
    detail: `Activated Spatial Bundle "${cleanBundleName}" v${version} (${manifest.length} files, ${actualProvider}) across: ${serviceTagsText}.`,
  });
  project.auditLog = project.auditLog.slice(0, 80);

  await writeStore(store);

  return {
    project,
    bundle,
    warnings: Array.from(allWarnings),
  };
}

/**
 * Resolves any of the 5 Spatial Bundle service keys (including `vizsplat`) by slug
 * for instant HTTP 307 direct launch straight to the hosted Pano2VR `index.html`.
 */
export async function resolveLiveBundleServiceBySlug(
  serviceKey: SpatialBundleServiceKey,
  slug: string,
  providedAccessCode?: string | null
): Promise<{
  project: SpatialProjectRecord;
  redirectUrl: string;
  bundleName?: string;
  locked?: boolean;
} | null> {
  const mappedTrack = SPATIAL_BUNDLE_SERVICES[serviceKey]?.mappedTrack;
  if (mappedTrack) {
    const resolved = await resolveLiveServiceBySlug(mappedTrack, slug, providedAccessCode);
    if (resolved) {
      return {
        project: resolved.project,
        redirectUrl: resolved.entryUrl,
        bundleName: resolved.release.bundleName || resolved.project.activeBundle?.bundleName,
        locked: resolved.locked,
      };
    }
  }

  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const store = await readStore();
  for (const project of store.projects) {
    const activeBundle = project.activeBundle;
    if (!activeBundle || !activeBundle.enabledServices.includes(serviceKey)) continue;

    const matchesSlug =
      project.slug.toLowerCase() === normalized ||
      project.id.toLowerCase() === normalized ||
      project.tracks.virtual_tour?.canonicalSlug.toLowerCase() === normalized;

    if (!matchesSlug) continue;

    const vtTrack = project.tracks.virtual_tour;
    if (vtTrack?.visibility === 'private') return null;

    let entryUrl: string | null = null;
    if (validateSpatialRedirectTarget(activeBundle.bundleReleaseUrl)) {
      entryUrl = activeBundle.bundleReleaseUrl;
    } else if (
      activeBundle.mirrorEntryUrl &&
      validateSpatialRedirectTarget(activeBundle.mirrorEntryUrl)
    ) {
      entryUrl = activeBundle.mirrorEntryUrl;
    }
    if (!entryUrl) continue;

    const requiresCode = vtTrack?.visibility === 'client_only' && Boolean(vtTrack?.accessCode);
    const codeValid =
      !requiresCode ||
      (typeof providedAccessCode === 'string' &&
        providedAccessCode.trim() === vtTrack?.accessCode);

    return {
      project,
      redirectUrl: entryUrl,
      bundleName: activeBundle.bundleName,
      locked: !codeValid,
    };
  }

  return null;
}

export interface ClientActiveBundlePayload {
  projectId: string;
  projectTitle: string;
  clientCompany: string;
  slug: string;
  bundleName: string;
  version: number;
  enabledServices: SpatialBundleServiceKey[];
  bundleReleaseUrl: string;
  activatedAt: string;
  fileCount: number;
  totalBytes: number;
  services: Array<{
    key: SpatialBundleServiceKey;
    label: string;
    shortLabel: string;
    description: string;
    launchUrl: string;
    directUrl: string;
  }>;
}

/**
 * Looks up the active Spatial Bundle for the Client Portal (`/client-view/[accessCode]`),
 * matching by access code, slug, project ID, or falling back to the latest active bundle
 * for demo preview codes (e.g. `VIZTR-882`, `OBS-2026`).
 */
export async function getClientActiveBundle(query: {
  code?: string | null;
  slug?: string | null;
}): Promise<ClientActiveBundlePayload | null> {
  const store = await readStore();
  const cleanCode = (query.code || '').trim().toLowerCase();
  const cleanSlug = (query.slug || '').trim().toLowerCase();

  let matched: SpatialProjectRecord | undefined;

  if (cleanSlug) {
    matched = store.projects.find(
      (p) =>
        p.activeBundle &&
        (p.slug.toLowerCase() === cleanSlug || p.id.toLowerCase() === cleanSlug)
    );
  }

  if (!matched && cleanCode) {
    matched = store.projects.find((p) => {
      if (!p.activeBundle) return false;
      const trackCodes = SPATIAL_SERVICE_ORDER.map((s) =>
        (p.tracks[s]?.accessCode || '').trim().toLowerCase()
      ).filter(Boolean);
      return (
        trackCodes.includes(cleanCode) ||
        p.slug.toLowerCase() === cleanCode ||
        p.id.toLowerCase() === cleanCode
      );
    });
  }

  if (!matched) {
    const withBundles = store.projects
      .filter((p) => Boolean(p.activeBundle))
      .sort((a, b) =>
        (b.activeBundle?.activatedAt || '').localeCompare(a.activeBundle?.activatedAt || '')
      );
    matched = withBundles[0] || store.projects[0];
  }

  if (!matched) return null;

  // Gather active services from both the active Spatial Bundle AND individually promoted live tracks
  const liveTrackByKey = new Map<
    SpatialBundleServiceKey,
    { url: string; version: number; promotedAt: string; fileCount: number; totalBytes: number }
  >();
  for (const svc of SPATIAL_SERVICE_ORDER) {
    const track = matched.tracks[svc];
    if (!track || !track.enabled || !track.publishedReleaseId) continue;
    const liveRel = track.releases.find((r) => r.id === track.publishedReleaseId);
    if (!liveRel) continue;
    liveTrackByKey.set(TRACK_TO_BUNDLE_KEY[svc], {
      url: liveRel.publicEntryUrl,
      version: liveRel.version,
      promotedAt: liveRel.promotedAt || liveRel.createdAt,
      fileCount: liveRel.fileCount,
      totalBytes: liveRel.totalBytes,
    });
  }

  const bundle = matched.activeBundle || null;
  const enabledKeySet = new Set<SpatialBundleServiceKey>(bundle?.enabledServices || []);
  for (const k of liveTrackByKey.keys()) {
    enabledKeySet.add(k);
  }
  const enabledServices = SPATIAL_BUNDLE_SERVICE_ORDER.filter((k) => enabledKeySet.has(k));

  if (enabledServices.length === 0) return null;

  const firstLiveTrack = Array.from(liveTrackByKey.values())[0];
  const bundleReleaseUrl =
    bundle?.bundleReleaseUrl || firstLiveTrack?.url || `/virtual-tour/${encodeURIComponent(matched.slug)}`;

  return {
    projectId: matched.id,
    projectTitle: matched.title,
    clientCompany: matched.clientCompany,
    slug: matched.slug,
    bundleName: bundle?.bundleName || `${matched.title} — Spatial Suite`,
    version: bundle?.version || firstLiveTrack?.version || 1,
    enabledServices,
    bundleReleaseUrl,
    activatedAt: bundle?.activatedAt || firstLiveTrack?.promotedAt || matched.updatedAt,
    fileCount: bundle?.fileCount || firstLiveTrack?.fileCount || 0,
    totalBytes: bundle?.totalBytes || firstLiveTrack?.totalBytes || 0,
    services: enabledServices.map((key) => {
      const def = SPATIAL_BUNDLE_SERVICES[key];
      const liveTrack = liveTrackByKey.get(key);
      return {
        key,
        label: def.label,
        shortLabel: def.shortLabel,
        description: def.description,
        launchUrl: def.canonicalRoute(matched!.slug),
        directUrl: liveTrack?.url || bundleReleaseUrl,
      };
    }),
  };
}

export interface BundleManifestResult {
  project: SpatialProjectRecord;
  bundle: SpatialBundleMetadata;
  files: ManifestFileEntry[];
  summary: Record<AssetGroupCategory, { count: number; totalBytes: number }>;
  panoNodes: Pano2VrParsedNode[];
  viewerMode: ViewerMode;
  allowRawHtmlToggle: boolean;
  disabledNodeIds: string[];
}

function findProjectInStore(
  store: RegistryStore,
  projectIdOrSlug: string
): SpatialProjectRecord | undefined {
  const key = projectIdOrSlug.trim().toLowerCase();
  return store.projects.find(
    (p) => p.id.toLowerCase() === key || p.slug.toLowerCase() === key
  );
}

function resolveBundleForVersion(
  project: SpatialProjectRecord,
  version?: number
): SpatialBundleMetadata | null {
  if (typeof version === 'number' && Number.isFinite(version)) {
    if (project.activeBundle?.version === version) return project.activeBundle;
    const fromHistory = (project.bundleHistory || []).find((b) => b.version === version);
    if (fromHistory) return fromHistory;
  }
  return project.activeBundle || null;
}

export async function getBundleManifest(
  projectIdOrSlug: string,
  version?: number
): Promise<BundleManifestResult | null> {
  const store = await readStore();
  const project = findProjectInStore(store, projectIdOrSlug);
  if (!project) return null;

  const bundle = resolveBundleForVersion(project, version);
  if (!bundle) return null;

  const cleanPrefix = sanitizeObjectKey(bundle.storagePrefix);
  const localFiles = cleanPrefix ? await listLocalSpatialPrefixFiles(cleanPrefix) : [];

  let panoNodes: Pano2VrParsedNode[] = bundle.panoNodes || [];
  if (panoNodes.length === 0 && cleanPrefix) {
    const xmlEntry = localFiles.find((f) => f.relativePath.toLowerCase() === 'pano.xml');
    if (xmlEntry) {
      const xmlFile = await resolveLocalSpatialFile(`${cleanPrefix}/${xmlEntry.relativePath}`);
      if (xmlFile?.absolutePath) {
        try {
          const xmlText = await fs.readFile(xmlFile.absolutePath, 'utf8');
          panoNodes = parsePano2VrNodes(xmlText);
        } catch {
          // Ignore unreadable pano.xml
        }
      }
    }
  }

  const lowerFileByPath = new Map<string, string>();
  for (const f of localFiles) {
    lowerFileByPath.set(f.relativePath.toLowerCase(), f.relativePath);
  }

  panoNodes = panoNodes.map((node) => {
    const idLower = node.nodeId.toLowerCase();
    const candidates = [
      `thumbnails/${idLower}.jpg`,
      `thumbnails/${idLower}.jpeg`,
      `thumbnails/${idLower}.webp`,
      `thumbnails/${idLower}.png`,
      `tiles/${idLower}/preview.jpg`,
      `tiles/${idLower}/preview.webp`,
      `tiles/${idLower}/preview.png`,
      (node.tileUrlTemplate || `tiles/${node.nodeId}/cf_%c/l_%l/c_%x/tile_%y.jpg`)
        .replace(/%c/g, '0')
        .replace(/%l/g, '0')
        .replace(/%x/g, '0')
        .replace(/%y/g, '0')
        .toLowerCase(),
      `tiles/${idLower}/cf_0/l_0/c_0/tile_0.webp`,
      `tiles/${idLower}/cf_0/l_0/c_0/tile_0.jpg`,
    ];
    const matched = candidates.map((c) => lowerFileByPath.get(c)).find(Boolean);
    return matched ? { ...node, thumbnailUrl: matched } : node;
  });

  const classified = classifyBundleManifest(
    localFiles.map((f) => ({ relativePath: f.relativePath, sizeBytes: f.sizeBytes })),
    panoNodes
  );

  return {
    project,
    bundle,
    files: classified.files,
    summary: classified.summary,
    panoNodes,
    viewerMode: bundle.viewerMode || 'headless',
    allowRawHtmlToggle: bundle.allowRawHtmlToggle !== false,
    disabledNodeIds: bundle.disabledNodeIds || [],
  };
}

export async function pruneBundleFiles(input: {
  projectId: string;
  version?: number;
  relativePaths: string[];
  actorEmail?: string;
}): Promise<{
  deletedCount: number;
  freedBytes: number;
  remainingFileCount: number;
  remainingTotalBytes: number;
  rejectedPaths: string[];
}> {
  const store = await readStore();
  const project = findProjectInStore(store, input.projectId);
  if (!project) throw new Error('Spatial project not found.');

  const bundle = resolveBundleForVersion(project, input.version);
  if (!bundle) throw new Error('Spatial bundle not found.');

  const cleanPrefix = sanitizeObjectKey(bundle.storagePrefix);
  if (!cleanPrefix) throw new Error('Invalid bundle storage prefix.');

  const hostingRoot = path.resolve(getLocalHostingRoot());
  const prefixRoot = path.resolve(hostingRoot, ...cleanPrefix.split('/'));

  let deletedCount = 0;
  let freedBytes = 0;
  const rejectedPaths: string[] = [];

  for (const rawRel of input.relativePaths) {
    if (!rawRel || rawRel.includes('\0') || rawRel.includes('..')) {
      rejectedPaths.push(rawRel);
      continue;
    }
    const cleanRel = sanitizeObjectKey(rawRel);
    if (!cleanRel) {
      rejectedPaths.push(rawRel);
      continue;
    }
    const targetPath = path.resolve(prefixRoot, ...cleanRel.split('/'));
    if (!targetPath.startsWith(prefixRoot + path.sep)) {
      rejectedPaths.push(rawRel);
      continue;
    }

    try {
      const st = await fs.lstat(targetPath);
      if (st.isSymbolicLink() || !st.isFile()) {
        rejectedPaths.push(rawRel);
        continue;
      }
      await fs.unlink(targetPath);
      deletedCount += 1;
      freedBytes += st.size;
    } catch {
      rejectedPaths.push(rawRel);
    }
  }

  const remaining = await listLocalSpatialPrefixFiles(cleanPrefix);
  const remainingFileCount = remaining.length;
  const remainingTotalBytes = remaining.reduce((acc, f) => acc + f.sizeBytes, 0);
  const checksumSha256 = crypto
    .createHash('sha256')
    .update(
      remaining
        .map((f) => `${f.relativePath}:${f.sizeBytes}`)
        .sort()
        .join('\n')
    )
    .digest('hex');

  bundle.fileCount = remainingFileCount;
  bundle.totalBytes = remainingTotalBytes;
  bundle.checksumSha256 = checksumSha256;
  if (project.activeBundle && project.activeBundle.id === bundle.id) {
    project.activeBundle.fileCount = remainingFileCount;
    project.activeBundle.totalBytes = remainingTotalBytes;
    project.activeBundle.checksumSha256 = checksumSha256;
  }
  for (const hist of project.bundleHistory || []) {
    if (hist.id === bundle.id) {
      hist.fileCount = remainingFileCount;
      hist.totalBytes = remainingTotalBytes;
      hist.checksumSha256 = checksumSha256;
    }
  }

  const now = new Date().toISOString();
  project.updatedAt = now;
  project.auditLog.unshift({
    id: `evt-${Date.now()}`,
    timestamp: now,
    actor: input.actorEmail || 'admin@viztr.com',
    action: 'updated',
    detail: `Pruned ${deletedCount} redundant file(s) from ${bundle.bundleName} (${(freedBytes / (1024 * 1024)).toFixed(2)} MB freed).`,
  });

  await writeStore(store);

  return {
    deletedCount,
    freedBytes,
    remainingFileCount,
    remainingTotalBytes,
    rejectedPaths,
  };
}

export async function updateBundleManifestSettings(input: {
  projectId: string;
  version?: number;
  viewerMode?: ViewerMode;
  allowRawHtmlToggle?: boolean;
  disabledNodeIds?: string[];
  actorEmail?: string;
}): Promise<SpatialBundleMetadata> {
  const store = await readStore();
  const project = findProjectInStore(store, input.projectId);
  if (!project) throw new Error('Spatial project not found.');

  const bundle = resolveBundleForVersion(project, input.version);
  if (!bundle) throw new Error('Spatial bundle not found.');

  const applyPatch = (target: SpatialBundleMetadata) => {
    if (input.viewerMode === 'headless' || input.viewerMode === 'raw_html') {
      target.viewerMode = input.viewerMode;
    }
    if (typeof input.allowRawHtmlToggle === 'boolean') {
      target.allowRawHtmlToggle = input.allowRawHtmlToggle;
    }
    if (Array.isArray(input.disabledNodeIds)) {
      target.disabledNodeIds = Array.from(new Set(input.disabledNodeIds.map((id) => id.trim()).filter(Boolean)));
    }
  };

  applyPatch(bundle);
  if (project.activeBundle && project.activeBundle.id === bundle.id) {
    applyPatch(project.activeBundle);
  }
  for (const hist of project.bundleHistory || []) {
    if (hist.id === bundle.id) applyPatch(hist);
  }

  const now = new Date().toISOString();
  project.updatedAt = now;
  project.auditLog.unshift({
    id: `evt-${Date.now()}`,
    timestamp: now,
    actor: input.actorEmail || 'admin@viztr.com',
    action: 'updated',
    detail: `Updated viewerMode=${bundle.viewerMode || 'headless'}, disabledNodes=${(bundle.disabledNodeIds || []).length}.`,
  });

  await writeStore(store);
  return bundle;
}

export async function syncTourStateWithProject(input: {
  projectId: string;
  tourState?: Record<string, unknown>;
  enabledServices?: SpatialBundleServiceKey[];
  actorEmail?: string;
}): Promise<{
  project: SpatialProjectRecord;
  activeBundle: SpatialBundleMetadata | null;
  panoNodes: Pano2VrParsedNode[];
  disabledNodeIds: string[];
  viewerMode: ViewerMode;
  syncedTourState: Record<string, unknown> | null;
}> {
  const store = await readStore();
  const project = findProjectInStore(store, input.projectId);
  if (!project) throw new Error('Spatial project not found.');

  let mutated = false;
  if (input.tourState) {
    project.syncedTourState = input.tourState;
    mutated = true;
  }

  if (Array.isArray(input.enabledServices) && input.enabledServices.length > 0) {
    const validServices = input.enabledServices.filter((s): s is SpatialBundleServiceKey =>
      SPATIAL_BUNDLE_SERVICE_ORDER.includes(s)
    );
    if (validServices.length > 0 && project.activeBundle) {
      project.activeBundle.enabledServices = validServices;
      for (const hist of project.bundleHistory || []) {
        if (hist.id === project.activeBundle.id) {
          hist.enabledServices = validServices;
        }
      }
      mutated = true;
    }
  }

  if (mutated) {
    const now = new Date().toISOString();
    project.updatedAt = now;
    project.auditLog.unshift({
      id: `evt-${Date.now()}`,
      timestamp: now,
      actor: input.actorEmail || 'admin@viztr.com',
      action: 'updated',
      detail: `Synchronized Tour Builder state with ${project.title}.`,
    });
    await writeStore(store);
  }

  const manifest = await getBundleManifest(project.id);
  return {
    project,
    activeBundle: project.activeBundle || null,
    panoNodes: manifest?.panoNodes || project.activeBundle?.panoNodes || [],
    disabledNodeIds: project.activeBundle?.disabledNodeIds || [],
    viewerMode: project.activeBundle?.viewerMode || 'headless',
    syncedTourState: project.syncedTourState || null,
  };
}
