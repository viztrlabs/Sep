import https from 'https';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Duplex } from 'stream';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const WebSocket = require('../forks/editor/node_modules/ws');
const { WebSocketServer } = WebSocket;
const ShareDB = require('../forks/editor/node_modules/sharedb');
const otText = require('../forks/editor/node_modules/ot-text');

// Register ot-text on ShareDB
ShareDB.types.register(otText.type);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3487;
const DIST_DIR = path.resolve(__dirname, '../forks/editor/dist');
const ENGINE_DIR = path.resolve(__dirname, '../forks/editor/node_modules/playcanvas/build');
const IMAGES_DIR = path.resolve(__dirname, '../forks/editor/images');

// Initialize ShareDB backend
const shareDB = new ShareDB();
const shareConn = shareDB.connect();

// Default 3D Architectural Scene Document in ShareDB
const DEFAULT_SCENE_ID = '1001';
const defaultSceneData = {
  name: 'Main Architectural Scene',
  entities: {
    'root-entity': {
      resource_id: 'root-entity',
      name: 'Root',
      parent: null,
      children: ['camera-main', 'light-sun', 'light-ambient', 'floor-plane'],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      enabled: true,
      components: {}
    },
    'camera-main': {
      resource_id: 'camera-main',
      name: 'Architectural Camera',
      parent: 'root-entity',
      children: [],
      position: [6, 3.2, 8],
      rotation: [-14, 34, 0],
      scale: [1, 1, 1],
      enabled: true,
      components: {
        camera: {
          enabled: true,
          clearColor: [0.063, 0.075, 0.086, 1],
          fov: 52
        }
      }
    },
    'light-sun': {
      resource_id: 'light-sun',
      name: 'Architectural Daylight',
      parent: 'root-entity',
      children: [],
      position: [10, 20, 10],
      rotation: [45, 30, 0],
      scale: [1, 1, 1],
      enabled: true,
      components: {
        light: {
          enabled: true,
          type: 'directional',
          color: [1, 0.98, 0.95],
          intensity: 1.5,
          castShadows: true
        }
      }
    },
    'light-ambient': {
      resource_id: 'light-ambient',
      name: 'Ambient Light',
      parent: 'root-entity',
      children: [],
      position: [0, 5, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      enabled: true,
      components: {
        light: {
          enabled: true,
          type: 'directional',
          color: [0.4, 0.45, 0.5],
          intensity: 0.4
        }
      }
    },
    'floor-plane': {
      resource_id: 'floor-plane',
      name: 'Ground Floor',
      parent: 'root-entity',
      children: [],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [20, 1, 20],
      enabled: true,
      components: {
        render: {
          enabled: true,
          type: 'plane'
        }
      }
    }
  },
  settings: {
    cameraClearColor: [0.117, 0.117, 0.117, 1],
    fog: { type: 0, color: [0, 0, 0], density: 0 },
    ambientLight: [0.2, 0.2, 0.2],
    skybox: null,
    skyboxIntensity: 1,
    skyboxMip: 0,
    toneMapping: 0,
    exposure: 1,
    gsplat: { enabled: true }
  }
};

// Seed default scene doc into ShareDB
const sceneDoc = shareConn.get('scenes', DEFAULT_SCENE_ID);
sceneDoc.fetch((err) => {
  if (err) console.error('[ShareDB] fetch error:', err);
  if (!sceneDoc.type) {
    sceneDoc.create(defaultSceneData, (createErr) => {
      if (createErr) console.error('[ShareDB] Create default scene error:', createErr);
      else console.log(`[ShareDB] Initialized default scene: ${DEFAULT_SCENE_ID}`);
    });
  }
});

// Seed default settings into ShareDB
const defaultProjectUserSettings = {
  branch: 'main',
  favoriteBranches: ['main'],
  editor: {
    cameraClearColor: [0.063, 0.075, 0.086, 1],
    cameraNearClip: 0.1,
    cameraFarClip: 1000,
    cameraToneMapping: 0,
    cameraGammaCorrection: 1,
    showFog: true,
    gridDivisions: 1,
    gridDivisionSize: 1,
    snapIncrement: 1,
    renameDuplicatedEntities: true,
    iconSize: 1,
    gizmoPreset: 'classic',
    gizmoSize: 1,
    showSkeleton: false,
    showViewCube: true,
    viewCubeSize: 120,
    zoomSensitivity: 100,
    lightmapperAutoBake: true,
    vcAutoLoadDiffs: true
  }
};

const defaultUserSettings = {
  editor: {
    zoomSensitivity: 100,
    gizmoSize: 1,
    gizmoPreset: 'classic',
    lastSelectedFontId: null
  }
};

function seedShareDoc(collection, id, data) {
  const doc = shareConn.get(collection, id);
  doc.fetch((err) => {
    if (err) console.error(`[ShareDB] fetch ${collection}/${id} error:`, err);
    if (!doc.type) {
      doc.create(data, (createErr) => {
        if (createErr) console.error(`[ShareDB] Create ${collection}/${id} error:`, createErr);
        else console.log(`[ShareDB] Initialized ${collection}/${id}`);
      });
    }
  });
}

seedShareDoc('settings', 'project_1_1', defaultProjectUserSettings);
seedShareDoc('settings', 'user_1', defaultUserSettings);
seedShareDoc('settings', 'settings_1', { engineV2: true, antiAlias: true, useWebGl2: true });
seedShareDoc('settings', 'project-private_1', {});

// --- Projects & Scenes & Assets In-Memory Registry ---
const projectRegistry = new Map();
const sceneRegistry = new Map();
const assetRegistry = new Map();
let nextAssetId = 2001;

const ASSETS_DIR = path.join(process.cwd(), '.data', 'editor-assets');
if (!fs.existsSync(ASSETS_DIR)) {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
}

function detectAssetType(filename) {
  const ext = path.extname(filename || '').toLowerCase();
  switch (ext) {
    case '.png':
    case '.jpg':
    case '.jpeg':
    case '.webp':
    case '.gif':
    case '.hdr':
    case '.tga':
    case '.avif':
      return 'texture';
    case '.glb':
    case '.gltf':
    case '.fbx':
    case '.obj':
      return 'model';
    case '.ply':
    case '.splat':
      return 'gsplat';
    case '.js':
    case '.mjs':
    case '.ts':
      return 'script';
    case '.css':
      return 'css';
    case '.html':
    case '.htm':
      return 'html';
    case '.json':
      return 'json';
    case '.glsl':
    case '.vert':
    case '.frag':
      return 'shader';
    case '.txt':
      return 'text';
    case '.mp3':
    case '.wav':
    case '.ogg':
      return 'audio';
    case '.wasm':
      return 'wasm';
    case '.font':
    case '.ttf':
    case '.otf':
      return 'font';
    default:
      return 'binary';
  }
}

const messengerClients = new Set();
function broadcastMessenger(name, msg) {
  const payload = JSON.stringify({
    name,
    data: msg,
    msg: msg,
    ...msg
  });
  for (const client of messengerClients) {
    if (client.readyState === 1 /* WebSocket.OPEN */) {
      try {
        client.send(payload);
      } catch (e) {}
    }
  }
}

function ensureProject(projectId = '1', name = null) {
  const pId = String(projectId);
  if (!projectRegistry.has(pId)) {
    const projName = name || (pId === '1' ? 'Main Architectural Scene' : `VizTR Spatial Project (${pId})`);
    const numId = isNaN(Number(pId)) ? pId : Number(pId);
    const newProj = {
      id: numId,
      name: projName,
      description: 'Architectural Spatial 3D & WebXR Environment',
      permissions: { read: [1], admin: [1], write: [1] },
      private: false,
      master_branch: 'main',
      primaryApp: 0,
      playUrl: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      settings: {
        engineV2: true,
        antiAlias: true,
        useWebGl2: true,
      }
    };
    projectRegistry.set(pId, newProj);

    const sId = pId === '1' ? '1001' : `${pId}-scene`;
    const numSId = isNaN(Number(sId)) ? sId : Number(sId);
    if (!sceneRegistry.has(pId)) {
      sceneRegistry.set(pId, [
        { id: numSId, uniqueId: numSId, name: `${projName} - Main` }
      ]);
    }

    if (!assetRegistry.has(pId)) {
      assetRegistry.set(pId, []);
    }

    seedShareDoc('scenes', sId, defaultSceneData);
    seedShareDoc('settings', `project_${pId}_1`, defaultProjectUserSettings);
    seedShareDoc('settings', `user_${pId}`, defaultUserSettings);
  }
  return projectRegistry.get(pId);
}

// Pre-seed project 1
ensureProject('1', 'Main Architectural Scene');

// MIME Types mapping
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.spz': 'application/octet-stream',
  '.splat': 'application/octet-stream',
  '.ply': 'application/octet-stream',
  '.map': 'application/json',
  '.d.ts': 'text/plain; charset=utf-8',
};

// Default Editor HTML Shell template
function getEditorHtml(projectId = '1', sceneId = null) {
  const pId = String(projectId);
  const proj = ensureProject(pId);
  const scenes = sceneRegistry.get(pId) || [];
  const activeSceneId = sceneId || (scenes[0] ? scenes[0].id : (pId === '1' ? '1001' : `${pId}-scene`));

  const editorConfig = {
    version: '2.37.0-beta.0',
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
          mainMenu: false, // BUG-04 fix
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
    accessToken: 'local-dev-token',
    project: {
      id: proj.id,
      name: proj.name,
      description: proj.description,
      privateAssets: false,
      hasPrivateSettings: false,
      thumbnails: {},
      settings: {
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
        vr: true,
        useKeyboard: true,
        useMouse: true,
        useTouch: true,
        useGamepads: false,
        maxAssetRetries: 0,
      },
      permissions: { read: [1], admin: [1], write: [1] },
      private: false,
      primaryApp: 0,
      playUrl: '',
      masterBranch: 'main',
      createdAt: proj.created_at || new Date().toISOString(),
      updatedAt: proj.updated_at || new Date().toISOString(),
    },
    aws: { s3Prefix: '' },
    store: { sketchfab: { clientId: '', cookieName: '', redirectUrl: '' } },
    scene: {
      id: isNaN(Number(activeSceneId)) ? activeSceneId : Number(activeSceneId),
      uniqueId: isNaN(Number(activeSceneId)) ? activeSceneId : Number(activeSceneId),
      name: scenes[0]?.name || proj.name,
      entities: defaultSceneData.entities,
      settings: defaultSceneData.settings,
    },
    url: {
      api: 'https://localhost:3487/api',
      launch: 'https://localhost:3487/launch/',
      home: 'https://localhost:3487',
      realtime: { http: 'wss://localhost:3487/ws/realtime' },
      messenger: { http: 'https://localhost:3487/ws/messenger', ws: 'wss://localhost:3487/ws/messenger' },
      relay: { http: 'https://localhost:3487/ws/relay', ws: 'wss://localhost:3487/ws/relay' },
      frontend: 'https://localhost:3487/',
      engine: 'https://localhost:3487/engine/playcanvas.js',
      useCustomEngine: false,
      store: 'https://localhost:3487/',
      howdoi: 'https://localhost:3487/',
      static: 'https://localhost:3487/',
      images: 'https://localhost:3487/',
    },
    engineVersions: {
      current: { version: '2.24.3', description: 'PlayCanvas Engine' },
      force: { version: '2.24.3', description: 'PlayCanvas Engine' },
    },
    sentry: { enabled: false, env: 'local', version: '1.0.0', send: false, service: 'editor', page: '', disable_breadcrumbs: true },
    metrics: { env: 'local', send: false },
    oneTrustDomainKey: '',
    schema: {
      version: 1,
      documents: {
        scene: { properties: { entities: { properties: {} }, settings: { properties: {} } } },
        asset: {
          properties: {
            type: {
              enum: ['animation', 'audio', 'binary', 'container', 'css', 'cubemap', 'font', 'html', 'json', 'material', 'model', 'render', 'script', 'shader', 'sprite', 'template', 'texture', 'wasm', 'gsplat']
            }
          }
        },
        settings: {
          type: 'object',
          properties: {
            editor: {
              type: 'object',
              properties: {
                cameraClearColor: { type: 'array', items: { type: 'number' }, default: [0.063, 0.075, 0.086, 1], 'x-scope': 'projectUser' },
                cameraNearClip: { type: 'number', default: 0.1, 'x-scope': 'projectUser' },
                cameraFarClip: { type: 'number', default: 1000, 'x-scope': 'projectUser' },
                cameraToneMapping: { type: 'number', default: 0, 'x-scope': 'projectUser' },
                cameraGammaCorrection: { type: 'number', default: 1, 'x-scope': 'projectUser' },
                showFog: { type: 'boolean', default: true, 'x-scope': 'projectUser' },
                gridDivisions: { type: 'number', default: 1, 'x-scope': 'projectUser' },
                gridDivisionSize: { type: 'number', default: 1, 'x-scope': 'projectUser' },
                snapIncrement: { type: 'number', default: 1, 'x-scope': 'projectUser' },
                renameDuplicatedEntities: { type: 'boolean', default: true, 'x-scope': 'projectUser' },
                iconSize: { type: 'number', default: 1, 'x-scope': 'projectUser' },
                gizmoPreset: { type: 'string', default: 'classic', 'x-scope': 'projectUser' },
                gizmoSize: { type: 'number', default: 1, 'x-scope': 'projectUser' },
                showSkeleton: { type: 'boolean', default: false, 'x-scope': 'projectUser' },
                showViewCube: { type: 'boolean', default: true, 'x-scope': 'projectUser' },
                viewCubeSize: { type: 'number', default: 120, 'x-scope': 'projectUser' },
                zoomSensitivity: { type: 'number', default: 1, 'x-scope': 'projectUser' },
                lightmapperAutoBake: { type: 'boolean', default: true, 'x-scope': 'projectUser' },
                vcAutoLoadDiffs: { type: 'boolean', default: true, 'x-scope': 'projectUser' },
                lastSelectedFontId: { type: 'number', default: null, 'x-scope': 'user' }
              }
            }
          }
        }
      },
      assetData: {}
    },
    wasmModules: [],
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>PlayCanvas Editor | VizTR Spatial Studio</title>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <link rel="stylesheet" href="/css/editor.css">
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: #1a1a2e;
    }
  </style>
</head>
<body>
  <div id="app"></div>
  <div id="viztr-nav" style="position:fixed;top:8px;right:16px;z-index:99999;display:flex;align-items:center;gap:8px;font-family:monospace;font-size:11px;">
    <a href="https://localhost:3000/admin/projects/${pId}/editor-dashboard" target="_top" style="display:flex;align-items:center;gap:4px;padding:4px 10px;background:#181824;color:#dbfcff;border:1px solid #353446;border-radius:4px;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,0.5);">
      <span>← VizTR Admin Dashboard</span>
    </a>
  </div>
  <script>
    window.config = ${JSON.stringify(editorConfig)};

    // Comprehensive runtime safety shim for editor.js
    (function() {
      const defaultEditor = {
        cameraClearColor: [0.063, 0.075, 0.086, 1],
        cameraNearClip: 0.1,
        cameraFarClip: 1000,
        cameraToneMapping: 0,
        cameraGammaCorrection: 1,
        showFog: true,
        gridDivisions: 1,
        gridDivisionSize: 1,
        snapIncrement: 1,
        renameDuplicatedEntities: true,
        iconSize: 1,
        gizmoPreset: 'classic',
        gizmoSize: 1,
        showSkeleton: false,
        showViewCube: true,
        viewCubeSize: 120,
        zoomSensitivity: 100,
        lightmapperAutoBake: true,
        vcAutoLoadDiffs: true
      };

      // 1. Ensure config.scene.settings exists
      var c = window.config;
      if (!c.scene) c.scene = {};
      if (!c.scene.settings) c.scene.settings = {};
      var defaults = {
        cameraClearColor: [0.063, 0.075, 0.086, 1],
        fog: { type: 0, color: [0, 0, 0], density: 0 },
        ambientLight: [0.2, 0.2, 0.2],
        skybox: null, skyboxIntensity: 1, skyboxMip: 0,
        toneMapping: 0, exposure: 1
      };
      for (var k in defaults) {
        if (!(k in c.scene.settings)) c.scene.settings[k] = defaults[k];
      }

      // 2. Intercept window.editor when initialized by editor.js
      let _editor = undefined;
      Object.defineProperty(window, 'editor', {
        configurable: true,
        enumerable: true,
        get: function() { return _editor; },
        set: function(val) {
          _editor = val;
          if (val && val.method) {
            const origMethod = val.method.bind(val);
            val.method = function(name, fn) {
              if (name === 'settings:projectUser' || name === 'settings:user') {
                return origMethod(name, function() {
                  const res = fn();
                  if (res && res._data) {
                    if (!res._data.editor) {
                      res._data.editor = { ...defaultEditor };
                    } else {
                      if (!res._data.editor.zoomSensitivity || isNaN(res._data.editor.zoomSensitivity)) {
                        res._data.editor.zoomSensitivity = 100;
                      }
                      if (!res._data.editor.cameraClearColor) {
                        res._data.editor.cameraClearColor = [0.063, 0.075, 0.086, 1];
                      }
                    }
                  }
                  return res;
                });
              }
              return origMethod(name, fn);
            };

            val.on('viewport:load', function(app) {
              if (app && (!app.editorSettings || !app.editorSettings.cameraClearColor)) {
                app.editorSettings = { ...defaultEditor };
              }
            });

            // Ensure viewport hover is active when cursor is over the 3D canvas for zoom in/out
            window.addEventListener('wheel', function(e) {
              if (window.editor && window.editor.emit) {
                window.editor.emit('viewport:hover', true);
              }
            }, { capture: true, passive: false });
          }
        }
      });
    })();
  </script>
  <script type="module" src="/js/editor.js"></script>
</body>
</html>`;
}

// Request body parser supporting JSON, multipart/form-data, and URL-encoded
function parseRequestBody(req) {
  return new Promise((resolve) => {
    const contentType = req.headers['content-type'] || '';
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      const buffer = Buffer.concat(chunks);
      if (contentType.includes('application/json')) {
        try {
          resolve({ fields: JSON.parse(buffer.toString('utf8')), files: {} });
        } catch {
          resolve({ fields: {}, files: {} });
        }
      } else if (contentType.includes('multipart/form-data')) {
        const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
        if (!boundaryMatch) {
          resolve({ fields: {}, files: {} });
          return;
        }
        const boundary = (boundaryMatch[1] || boundaryMatch[2]).trim();
        const boundaryBuffer = Buffer.from('--' + boundary);
        const fields = {};
        const files = {};
        
        let start = 0;
        while (start < buffer.length) {
          const bIdx = buffer.indexOf(boundaryBuffer, start);
          if (bIdx === -1) break;
          const nextBIdx = buffer.indexOf(boundaryBuffer, bIdx + boundaryBuffer.length);
          if (nextBIdx === -1) break;
          
          let part = buffer.subarray(bIdx + boundaryBuffer.length, nextBIdx);
          start = nextBIdx;
          
          if (part.length >= 2 && part[0] === 13 && part[1] === 10) part = part.subarray(2);
          if (part.length >= 2 && part[part.length - 2] === 13 && part[part.length - 1] === 10) {
            part = part.subarray(0, part.length - 2);
          }
          
          const headerEnd = part.indexOf('\r\n\r\n');
          if (headerEnd === -1) continue;
          
          const headerText = part.subarray(0, headerEnd).toString('utf8');
          const body = part.subarray(headerEnd + 4);
          
          const nameMatch = headerText.match(/name="([^"]+)"/i);
          if (!nameMatch) continue;
          const fieldName = nameMatch[1];
          const filenameMatch = headerText.match(/filename="([^"]+)"/i);
          
          if (filenameMatch) {
            files[fieldName] = {
              filename: filenameMatch[1],
              data: body,
              size: body.length
            };
          } else {
            fields[fieldName] = body.toString('utf8').trim();
          }
        }
        resolve({ fields, files });
      } else {
        const text = buffer.toString('utf8');
        try {
          const q = new URLSearchParams(text);
          const fields = Object.fromEntries(q.entries());
          resolve({ fields, files: {} });
        } catch {
          resolve({ fields: {}, files: {} });
        }
      }
    });
  });
}

// Create HTTPS Server
const TLS_DIR = path.resolve(__dirname, '../certificates');
const server = https.createServer({
  key: fs.readFileSync(path.join(TLS_DIR, 'localhost-key.pem')),
  cert: fs.readFileSync(path.join(TLS_DIR, 'localhost.pem')),
}, async (req, res) => {
  // CORS & Security headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, HEAD');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Normalize double slashes in incoming URLs (e.g., //editor/project/1/branch)
  let cleanUrl = req.url;
  if (cleanUrl.startsWith('//')) {
    cleanUrl = '/' + cleanUrl.replace(/^\/+/, '');
  }

  const url = new URL(cleanUrl, `http://${req.headers.host || 'localhost:3487'}`);
  const pathname = decodeURIComponent(url.pathname);

  // --- REST API Endpoints ---
  if (pathname.startsWith('/api/')) {
    res.setHeader('Content-Type', 'application/json');

    // GET /api/user
    if (pathname === '/api/user' || pathname === '/api/users') {
      res.writeHead(200);
      res.end(JSON.stringify({
        id: 1,
        username: 'viztr-user',
        email: 'user@viztr.local',
        plan: { id: 1, type: 'individual' }
      }));
      return;
    }

    // User avatar thumbnails
    if (pathname.startsWith('/api/users/') && pathname.includes('/thumbnail')) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" fill="#3b82f6"/><text x="50%" y="54%" font-family="monospace" font-size="28" fill="#fff" dominant-baseline="middle" text-anchor="middle">V</text></svg>`;
      res.setHeader('Content-Type', 'image/svg+xml');
      res.writeHead(200);
      res.end(svg);
      return;
    }

    // GET /api/store
    if (pathname.startsWith('/api/store')) {
      res.writeHead(200);
      res.end(JSON.stringify([]));
      return;
    }

    // GET /api/jobs
    if (pathname.startsWith('/api/jobs')) {
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'complete' }));
      return;
    }

    // GET /api/export
    if (pathname.startsWith('/api/export')) {
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    // Projects endpoints: GET /api/projects, POST /api/projects, GET /api/users/:userId/projects
    if (pathname === '/api/projects' || (pathname.startsWith('/api/users/') && pathname.endsWith('/projects'))) {
      if (req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          let data = {};
          try { data = JSON.parse(body); } catch (e) {}
          const newId = String(projectRegistry.size + 1);
          const newProject = ensureProject(newId, data.name || `Project ${newId}`);
          if (data.description) newProject.description = data.description;
          res.writeHead(201);
          res.end(JSON.stringify(newProject));
        });
        return;
      }
      res.writeHead(200);
      res.end(JSON.stringify(Array.from(projectRegistry.values())));
      return;
    }

    // POST /api/scenes
    if (pathname === '/api/scenes' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        let data = {};
        try { data = JSON.parse(body); } catch (e) {}
        const pId = String(data.project_id || data.projectId || '1');
        ensureProject(pId);
        const newSceneId = String(Date.now());
        const numSId = Number(newSceneId) || newSceneId;
        const newScene = {
          id: numSId,
          uniqueId: numSId,
          name: data.name || 'New Scene',
          entities: defaultSceneData.entities,
          settings: defaultSceneData.settings
        };
        const scenes = sceneRegistry.get(pId) || [];
        scenes.push(newScene);
        sceneRegistry.set(pId, scenes);
        seedShareDoc('scenes', newSceneId, defaultSceneData);
        res.writeHead(201);
        res.end(JSON.stringify(newScene));
      });
      return;
    }

    // Projects endpoints: /api/projects/:id
    const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)(\/(scenes|assets|branches|export))?$/);
    if (projectMatch) {
      const projectId = projectMatch[1];
      const sub = projectMatch[3];
      const proj = ensureProject(projectId);

      if (sub === 'scenes') {
        if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            let data = {};
            try { data = JSON.parse(body); } catch (e) {}
            const newSceneId = String(Date.now());
            const numSId = Number(newSceneId) || newSceneId;
            const newScene = {
              id: numSId,
              uniqueId: numSId,
              name: data.name || 'New Scene',
              entities: defaultSceneData.entities,
              settings: defaultSceneData.settings
            };
            const scenes = sceneRegistry.get(String(projectId)) || [];
            scenes.push(newScene);
            sceneRegistry.set(String(projectId), scenes);
            seedShareDoc('scenes', newSceneId, defaultSceneData);
            res.writeHead(201);
            res.end(JSON.stringify(newScene));
          });
          return;
        }

        const scenes = sceneRegistry.get(String(projectId)) || [
          { id: 1001, uniqueId: 1001, name: 'Main Architectural Scene' }
        ];
        res.writeHead(200);
        res.end(JSON.stringify(scenes));
        return;
      }

      if (sub === 'assets') {
        const assets = assetRegistry.get(String(projectId)) || [];
        res.writeHead(200);
        res.end(JSON.stringify(assets));
        return;
      }

      if (sub === 'branches') {
        res.writeHead(200);
        res.end(JSON.stringify([
          { id: 'main', name: 'main', current: true }
        ]));
        return;
      }

      if (sub === 'export') {
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true, downloadUrl: '' }));
        return;
      }

      // Root project
      res.writeHead(200);
      res.end(JSON.stringify(proj));
      return;
    }

    // Scenes endpoints: /api/scenes/:id
    const sceneMatch = pathname.match(/^\/api\/scenes\/([^/]+)$/);
    if (sceneMatch) {
      const sceneId = sceneMatch[1];

      if (req.method === 'PUT') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            if (sceneDoc && data.entities) {
              sceneDoc.submitOp([{ p: ['entities'], oi: data.entities }]);
            }
          } catch (e) {
            console.error('[PUT /api/scenes] parse error:', e);
          }
          res.writeHead(200);
          res.end(JSON.stringify({ ok: true }));
        });
        return;
      }

      // GET scene
      res.writeHead(200);
      res.end(JSON.stringify({
        id: Number(sceneId) || 1001,
        uniqueId: Number(sceneId) || 1001,
        name: 'Main Architectural Scene',
        entities: defaultSceneData.entities,
        settings: defaultSceneData.settings
      }));
      return;
    }

    // --- Asset Upload, Creation & Management Endpoints ---
    // POST /api/assets or POST /api/projects/:id/assets
    if ((pathname === '/api/assets' || (pathname.startsWith('/api/projects/') && pathname.endsWith('/assets'))) && req.method === 'POST') {
      const { fields, files } = await parseRequestBody(req);
      const urlProjectMatch = pathname.match(/\/projects\/([^/]+)/);
      const pId = String(fields.projectId || (urlProjectMatch ? urlProjectMatch[1] : '1'));
      ensureProject(pId);

      const uploadedFile = files.file || files.asset || null;
      const filename = uploadedFile?.filename || fields.filename || fields.name || 'asset';
      const assetType = fields.type || (uploadedFile ? detectAssetType(filename) : 'folder');
      const assetName = fields.name || filename;
      const assetId = nextAssetId++;
      const numPId = isNaN(Number(pId)) ? pId : Number(pId);
      const rawParent = fields.parent || fields.folderId || null;
      const parentId = rawParent ? (Number(rawParent) || rawParent) : null;

      let fileInfo = null;
      if (uploadedFile) {
        const projectAssetDir = path.join(ASSETS_DIR, String(assetId));
        fs.mkdirSync(projectAssetDir, { recursive: true });
        fs.writeFileSync(path.join(projectAssetDir, uploadedFile.filename), uploadedFile.data);
        const hash = crypto.createHash('md5').update(uploadedFile.data).digest('hex');
        fileInfo = {
          filename: uploadedFile.filename,
          size: uploadedFile.size,
          hash: hash,
          url: `/api/assets/${assetId}/file/${encodeURIComponent(uploadedFile.filename)}?branchId=main`,
          variants: {}
        };
      } else if (assetType === 'script') {
        const cleanFilename = filename.endsWith('.js') ? filename : `${filename}.js`;
        const projectAssetDir = path.join(ASSETS_DIR, String(assetId));
        fs.mkdirSync(projectAssetDir, { recursive: true });
        const scriptText = fields.text || `var ${assetName.replace(/\.js$/, '')} = pc.createScript('${assetName.replace(/\.js$/, '')}');\n\n${assetName.replace(/\.js$/, '')}.prototype.initialize = function() {};\n${assetName.replace(/\.js$/, '')}.prototype.update = function(dt) {};\n`;
        fs.writeFileSync(path.join(projectAssetDir, cleanFilename), scriptText, 'utf8');
        const hash = crypto.createHash('md5').update(scriptText).digest('hex');
        fileInfo = {
          filename: cleanFilename,
          size: Buffer.byteLength(scriptText),
          hash: hash,
          url: `/api/assets/${assetId}/file/${encodeURIComponent(cleanFilename)}?branchId=main`,
          variants: {}
        };
      }

      let dataObj = {};
      try {
        dataObj = typeof fields.data === 'string' ? JSON.parse(fields.data) : (fields.data || {});
      } catch (e) {}
      if (assetType === 'script' && !dataObj.scripts) {
        const sName = assetName.replace(/\.js$/, '');
        dataObj.scripts = { [sName]: { attributes: {} } };
      }

      const shareAssetDoc = {
        item_id: String(assetId),
        branch_id: 'main',
        name: assetName,
        type: assetType,
        scope: { type: 'project', id: numPId },
        parent: parentId,
        tags: fields.tags ? (Array.isArray(fields.tags) ? fields.tags : String(fields.tags).split('\n').filter(Boolean)) : [],
        source: false,
        source_asset_id: null,
        preload: fields.preload !== 'false' && fields.preload !== false,
        data: dataObj,
        meta: null,
        file: fileInfo
      };

      seedShareDoc('assets', String(assetId), shareAssetDoc);

      const apiAsset = {
        id: assetId,
        uniqueId: assetId,
        name: assetName,
        type: assetType,
        branch_id: 'main',
        project_id: numPId,
        created_at: new Date().toISOString(),
        preload: shareAssetDoc.preload,
        data: dataObj,
        file: fileInfo,
        parent: parentId,
        tags: shareAssetDoc.tags,
        source: false,
        source_asset_id: null
      };

      if (!assetRegistry.has(pId)) assetRegistry.set(pId, []);
      assetRegistry.get(pId).push(apiAsset);

      broadcastMessenger('asset.new', {
        asset: {
          id: String(assetId),
          branchId: 'main',
          source: false,
          status: 'complete',
          type: assetType,
          source_asset_id: null,
          createdAt: apiAsset.created_at
        }
      });

      res.writeHead(201);
      res.end(JSON.stringify(apiAsset));
      return;
    }

    // GET /api/assets/:id/file/*
    const fileMatch = pathname.match(/^\/api\/assets\/([^/]+)\/file(?:\/(.+))?$/);
    if (fileMatch && (req.method === 'GET' || req.method === 'HEAD')) {
      const assetId = fileMatch[1];
      let filename = fileMatch[2] ? decodeURIComponent(fileMatch[2]) : null;
      const assetDir = path.join(ASSETS_DIR, String(assetId));
      if (fs.existsSync(assetDir)) {
        if (!filename) {
          const files = fs.readdirSync(assetDir);
          if (files.length) filename = files[0];
        }
        if (filename) {
          const filePath = path.join(assetDir, filename);
          if (fs.existsSync(filePath)) {
            const ext = path.extname(filename).toLowerCase();
            res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
            res.writeHead(200);
            if (req.method === 'HEAD') {
              res.end();
            } else {
              fs.createReadStream(filePath).pipe(res);
            }
            return;
          }
        }
      }
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'File not found' }));
      return;
    }

    // GET /api/assets/:id/thumbnail/*
    const thumbMatch = pathname.match(/^\/api\/assets\/([^/]+)\/thumbnail\/(.+)$/);
    if (thumbMatch && (req.method === 'GET' || req.method === 'HEAD')) {
      const assetId = thumbMatch[1];
      const assetDir = path.join(ASSETS_DIR, String(assetId));
      if (fs.existsSync(assetDir)) {
        const files = fs.readdirSync(assetDir);
        const imageFile = files.find(f => /\.(png|jpe?g|webp|gif)$/i.test(f));
        if (imageFile) {
          const filePath = path.join(assetDir, imageFile);
          const ext = path.extname(imageFile).toLowerCase();
          res.setHeader('Content-Type', MIME_TYPES[ext] || 'image/png');
          res.writeHead(200);
          if (req.method === 'HEAD') {
            res.end();
          } else {
            fs.createReadStream(filePath).pipe(res);
          }
          return;
        }
      }
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" fill="#20202e" rx="4"/><text x="50%" y="54%" font-family="sans-serif" font-size="14" fill="#a1a1aa" dominant-baseline="middle" text-anchor="middle">ASSET</text></svg>`;
      res.setHeader('Content-Type', 'image/svg+xml');
      res.writeHead(200);
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(svg);
      }
      return;
    }

    // Single asset endpoints: /api/assets/:id
    const singleAssetMatch = pathname.match(/^\/api\/assets\/([^/]+)$/);
    if (singleAssetMatch) {
      const assetId = Number(singleAssetMatch[1]);

      if (req.method === 'GET') {
        for (const [pId, list] of assetRegistry.entries()) {
          const found = list.find(a => a.id === assetId || a.uniqueId === assetId);
          if (found) {
            res.writeHead(200);
            res.end(JSON.stringify(found));
            return;
          }
        }
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Asset not found' }));
        return;
      }

      if (req.method === 'PUT') {
        const { fields } = await parseRequestBody(req);
        let updated = null;
        for (const [pId, list] of assetRegistry.entries()) {
          const found = list.find(a => a.id === assetId || a.uniqueId === assetId);
          if (found) {
            if (fields.name) found.name = fields.name;
            if (fields.parent !== undefined) found.parent = fields.parent;
            updated = found;
            break;
          }
        }
        res.writeHead(200);
        res.end(JSON.stringify(updated || { id: assetId, ...fields }));
        return;
      }

      if (req.method === 'DELETE') {
        for (const [pId, list] of assetRegistry.entries()) {
          const idx = list.findIndex(a => a.id === assetId || a.uniqueId === assetId);
          if (idx !== -1) list.splice(idx, 1);
        }
        broadcastMessenger('asset.delete', {
          asset: { id: String(assetId) }
        });
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true }));
        return;
      }
    }

    // POST /api/assets/delete
    if (pathname === '/api/assets/delete' && req.method === 'POST') {
      const { fields } = await parseRequestBody(req);
      const deleteIds = (fields.assets || []).map(Number);
      for (const delId of deleteIds) {
        for (const [pId, list] of assetRegistry.entries()) {
          const idx = list.findIndex(a => a.id === delId || a.uniqueId === delId);
          if (idx !== -1) list.splice(idx, 1);
        }
        broadcastMessenger('asset.delete', {
          asset: { id: String(delId) }
        });
      }
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    // Fallback JSON 200 for other API endpoints
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // --- Engine Static Route: /engine/* ---
  if (pathname.startsWith('/engine')) {
    let sub = pathname.replace(/^\/engine\/?/, '');
    if (!sub || sub === 'playcanvas.js') {
      const enginePath = path.join(ENGINE_DIR, 'playcanvas.js');
      if (fs.existsSync(enginePath)) {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.writeHead(200);
        fs.createReadStream(enginePath).pipe(res);
        return;
      }
    } else if (sub === 'playcanvas.d.ts') {
      const dtsPath = path.join(ENGINE_DIR, 'playcanvas.d.ts');
      if (fs.existsSync(dtsPath)) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.writeHead(200);
        fs.createReadStream(dtsPath).pipe(res);
        return;
      }
    }
  }

  // --- Editor Branch Route (handles /editor/project/:id/branch and /project/:id/branch) ---
  const branchMatch = pathname.match(/\/(editor\/)?project\/([^/]+)\/branch/);
  if (branchMatch) {
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(200);
    res.end(JSON.stringify({ id: 'main', name: 'main', current: true }));
    return;
  }

  // --- Editor Scene Tracking (opened, events, tips) ---
  const sceneActionMatch = pathname.match(/\/(editor\/)?scene\/([^/]+)\/(opened|events|tips)/);
  if (sceneActionMatch) {
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // --- HTML Route for Editor Shell ---
  if (
    pathname === '/' ||
    pathname === '/index.html' ||
    pathname.startsWith('/editor')
  ) {
    const projectRegex = pathname.match(/\/editor\/project\/([^/?]+)/);
    const sceneRegex = pathname.match(/\/editor\/scene\/([^/?]+)/);
    const pId = projectRegex ? projectRegex[1] : '1';
    const sId = sceneRegex ? sceneRegex[1] : '1001';

    const html = getEditorHtml(pId, sId);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.writeHead(200);
    res.end(html);
    return;
  }

  // --- Launch Route ---
  if (pathname.startsWith('/launch')) {
    const launchHtml = `<!DOCTYPE html>
<html>
<head><title>VizTR Scene Launch Preview</title></head>
<body style="margin:0;background:#000;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
  <div><h2>VizTR Scene Device Preview</h2><p>Scene preview launched from PlayCanvas Editor.</p></div>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.writeHead(200);
    res.end(launchHtml);
    return;
  }

  // --- Static Files from dist/ ---
  let relPath = pathname.replace(/^\/+/, '');
  let filePath = path.join(DIST_DIR, relPath);

  // If not found in dist, check IMAGES_DIR
  if (!fs.existsSync(filePath) && fs.existsSync(path.join(IMAGES_DIR, relPath))) {
    filePath = path.join(IMAGES_DIR, relPath);
  }

  // Check if file exists
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    res.writeHead(200);
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  // 404 handler
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('404 Not Found: ' + pathname);
});

// --- WebSocket Stream Wrapper for ShareDB ---
class WebSocketJSONStream extends Duplex {
  constructor(ws) {
    super({ objectMode: true });
    this.ws = ws;

    ws.on('message', (msg) => {
      try {
        const str = msg.toString();
        // Handle auth handshake
        if (str.startsWith('auth')) {
          ws.send('auth{"id":1}');
          return;
        }
        if (str.startsWith('close:')) {
          return;
        }
        const data = JSON.parse(str);
        this.push(data);
      } catch (err) {
        // non-json or malformed
      }
    });

    ws.on('close', () => {
      this.push(null);
      this.end();
    });

    ws.on('error', (err) => {
      this.emit('error', err);
    });
  }

  _read() {}

  _write(msg, encoding, next) {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
    next();
  }
}

// WebSocket Servers
const wssRealtime = new WebSocketServer({ noServer: true });
const wssRelay = new WebSocketServer({ noServer: true });
const wssMessenger = new WebSocketServer({ noServer: true });

wssRealtime.on('connection', (ws) => {
  const stream = new WebSocketJSONStream(ws);
  shareDB.listen(stream);
});

wssRelay.on('connection', (ws) => {
  // PlayCanvas relay welcomes the user immediately
  ws.send(JSON.stringify({ m: 'welcome', d: { userId: 1 } }));

  ws.on('message', (msg) => {
    try {
      const data = JSON.parse(msg.toString());
      if (data.m === 'ping') {
        ws.send(JSON.stringify({ m: 'pong' }));
      }
    } catch (e) {
      // ignore
    }
  });
});

wssMessenger.on('connection', (ws) => {
  messengerClients.add(ws);
  ws.on('close', () => messengerClients.delete(ws));
  ws.on('error', () => messengerClients.delete(ws));
  ws.on('message', (msg) => {
    try {
      const data = JSON.parse(msg.toString());
      if (data.name === 'authenticate') {
        ws.send(JSON.stringify({
          name: 'welcome',
          data: { user: { id: 1, username: 'viztr-user' } }
        }));
      } else if (data.name === 'ping') {
        ws.send(JSON.stringify({ name: 'pong' }));
      }
    } catch (e) {
      // ignore
    }
  });
});

// Handle HTTP Server Upgrade
server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost:3487'}`);
  const pathname = url.pathname;

  if (pathname === '/ws/realtime') {
    wssRealtime.handleUpgrade(request, socket, head, (ws) => {
      wssRealtime.emit('connection', ws, request);
    });
  } else if (pathname === '/ws/relay') {
    wssRelay.handleUpgrade(request, socket, head, (ws) => {
      wssRelay.emit('connection', ws, request);
    });
  } else if (pathname === '/ws/messenger') {
    wssMessenger.handleUpgrade(request, socket, head, (ws) => {
      wssMessenger.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

// Start listening on 3487
server.listen(PORT, '0.0.0.0', () => {
  console.log(`=======================================================`);
  console.log(` PlayCanvas Editor Server running on https://localhost:${PORT}/`);
  console.log(` Serving bundles from: ${DIST_DIR}`);
  console.log(` WebSockets active: /ws/realtime, /ws/relay, /ws/messenger`);
  console.log(`=======================================================`);
});
