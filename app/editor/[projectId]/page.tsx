import { loadEditorProjectAndScene } from '@/lib/frontend/editor-loader';
import { getEditorSchema } from '@/lib/editor/schema-stub';
import EditorClient from './EditorClient';

export default async function EditorPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { project, scenes } = await loadEditorProjectAndScene(projectId);

  if (!project) {
    return (
      <div className="flex justify-center items-center h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] font-mono">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-display font-semibold">Project Not Found</h1>
          <p className="text-sm text-[var(--vz-text-secondary)]">
            Project {projectId} could not be resolved in the workspace catalog.
          </p>
        </div>
      </div>
    );
  }

  const scene = scenes[0] || null;

  const config = {
    version: '2.31.4',
    self: {
      id: 1,
      username: 'viztr-user',
      flags: {
        openedEditor: true,
        superUser: false,
        tips: {
          hierarchy: true,
          assets: true,
          store: true,
          dashboard: true,
          entityInspector: true,
          soundComponent: true,
          mainMenu: false,
          controls: true,
          launch: true,
          howdoi: true,
        },
      },
      branch: {
        id: 'main',
        name: 'main',
        createdAt: new Date().toISOString(),
        latestCheckpointId: null,
      },
      plan: { id: 1, type: 'individual' },
      locale: 'en',
    },
    owner: {
      id: 1,
      username: 'viztr-user',
      plan: { id: 1, type: 'individual' },
      size: 0,
      diskAllowance: 10737418240,
    },
    accessToken: '',
    project: {
      id: project.id,
      name: project.name,
      description: project.description || '',
      privateAssets: false,
      hasPrivateSettings: false,
      thumbnails: {},
      settings: {
        id: `settings_${project.id}`,
        engineV2: true,
        antiAlias: true,
        fillMode: 'KEEP_CASPECT',
        resolutionMode: 'AUTO',
        width: 800,
        height: 600,
        use3dPhysics: false,
        enableWebGpu: false,
        enableWebGl2: true,
        powerPreference: 'default',
        preserveDrawingBuffer: false,
        transparentCanvas: false,
        useDevicePixelRatio: true,
        useLegacyScripts: false,
        loadingScreenScript: null,
        importMap: null,
        externalScripts: [],
        scripts: [],
        batchGroups: {},
        layers: {
          '0': { name: 'Default', opaqueSortMode: 0, transparentSortMode: 0 },
          '1': { name: 'Depth', opaqueSortMode: 0, transparentSortMode: 0 },
          '2': { name: 'Skybox', opaqueSortMode: 0, transparentSortMode: 0 },
          '3': { name: 'UI', opaqueSortMode: 0, transparentSortMode: 0 },
        },
        layerOrder: [
          { layer: 0, transparent: false, enabled: true },
          { layer: 1, transparent: false, enabled: true },
          { layer: 2, transparent: false, enabled: true },
          { layer: 3, transparent: true, enabled: true },
        ],
        i18nAssets: [],
        useLegacyAmmoPhysics: false,
        enableSharedArrayBuffer: false,
        vr: false,
        useKeyboard: true,
        useMouse: true,
        useTouch: true,
        useGamepads: false,
        maxAssetRetries: 0,
        ...(project.settings || {}),
      },
      fork_from: project.fork_from,
      permissions: project.permissions || { read: [1], admin: [1], write: [1] },
      private: project.private ?? true,
      primaryApp: 0,
      playUrl: '',
      masterBranch: project.master_branch || 'main',
      createdAt: project.created_at,
      updatedAt: project.updated_at,
    },
    aws: { s3Prefix: '' },
    store: { sketchfab: { clientId: '', cookieName: '', redirectUrl: '' } },
    scene: scene
      ? {
          id: scene.id,
          uniqueId: scene.unique_id || scene.id,
          name: scene.name,
          entities: scene.entities || {},
          settings: {
            cameraClearColor: [0.117, 0.117, 0.117, 1],
            fog: { type: 0, color: [0, 0, 0], density: 0 },
            ambientLight: [0.2, 0.2, 0.2],
            skybox: null,
            skyboxIntensity: 1,
            skyboxMip: 0,
            toneMapping: 0,
            exposure: 1,
            gsplat: { enabled: true },
            ...(scene.settings || {}),
          },
        }
      : null,
    url: {
      api: 'http://localhost:3487/api',
      launch: 'http://localhost:3487/launch/',
      home: 'http://localhost:3487/',
      realtime: { http: 'ws://localhost:3487/ws/realtime' },
      messenger: { http: 'http://localhost:3487/ws/messenger', ws: 'ws://localhost:3487/ws/messenger' },
      relay: { http: 'http://localhost:3487/ws/relay', ws: 'ws://localhost:3487/ws/relay' },
      frontend: 'http://localhost:3487/',
      engine: 'http://localhost:3487/engine',
      useCustomEngine: true,
      store: 'http://localhost:3487/',
      howdoi: 'http://localhost:3487/',
      static: 'http://localhost:3487/',
      images: 'http://localhost:3487/',
    },
    engineVersions: {
      current: { version: '2.23.0-beta.0', description: 'VizTR Custom Engine' },
      force: { version: '2.23.0-beta.0', description: 'VizTR Custom Engine' },
    },
    sentry: { enabled: false, env: 'local', version: '1.0.0', send: false, service: 'editor', page: '', disable_breadcrumbs: true },
    metrics: { env: 'local', send: false },
    oneTrustDomainKey: '',
    schema: getEditorSchema(),
    wasmModules: [],
  };

  // --- Configuration Validation ---
  const configErrors: string[] = [];
  if (!config.project?.id) configErrors.push('project.id is missing');
  if (!config.project?.name) configErrors.push('project.name is missing');
  if (!config.url?.api) configErrors.push('url.api is missing');
  if (!config.scene) configErrors.push('scene data is null — no scene found for this project');

  if (configErrors.length > 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#1a1a2e', color: '#fff', fontFamily: 'monospace' }}>
        <div style={{ textAlign: 'center', maxWidth: 520, padding: '2rem' }}>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#f87171' }}>Editor Configuration Error</h1>
          <p style={{ color: '#a1a1aa', marginBottom: '1.5rem' }}>
            The editor cannot start because the configuration is incomplete for project <strong>{projectId}</strong>.
          </p>
          <ul style={{ textAlign: 'left', color: '#fbbf24', listStyleType: 'disc', paddingLeft: '1.5rem', lineHeight: '1.8' }}>
            {configErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return <EditorClient config={config} />;
}