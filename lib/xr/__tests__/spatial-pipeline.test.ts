import * as THREE from 'three';
import {
  classifySpatialFile,
  parseVirtualTourXmlManifest,
  REMOTE_DEMO_PRESETS,
  SERVICE_IMPORT_FORMATS,
} from '@/lib/spatial-assets';
import { populateArchitecturalSplats } from '@/lib/xr/gaussian-splat-engine';
import {
  isCacheableSplatUrl,
  SPLAT_CACHE_NAME,
  SPLAT_SW_PATH,
} from '@/lib/xr/splat-asset-cache';
import {
  parseSphrBootstrapJson,
  extractSphrDisciplineLayers,
  resolvePrimaryDisciplineFromSphr,
  buildSphrBootstrapConfig,
  CANONICAL_SPHR_SPACES,
  type SphrSpaceConfig,
} from '@/lib/xr/bootstrap';

describe('Universal Spatial Asset Matrix & Gaussian Splat Pipeline', () => {
  test('classifies all VizSplat formats (.spz, .splat, .ply, .sog, .ksplat)', () => {
    expect(classifySpatialFile('pavilion-site.spz', 'vizsplat')).toBe('spz');
    expect(classifySpatialFile('https://cdn.example.com/kitchen.splat?dl=1', 'vizsplat')).toBe('splat');
    expect(classifySpatialFile('capture.PLY', 'vizsplat')).toBe('ply');
    expect(classifySpatialFile('archive.sog', 'vizsplat')).toBe('sog');
    expect(classifySpatialFile('scene.ksplat', 'vizsplat')).toBe('ksplat');
  });

  test('classifies WebXR, VR, Virtual Tour, Studio Still, and Studio Animation formats', () => {
    expect(classifySpatialFile('nordic-pavilion.glb', 'webxr')).toBe('glb');
    expect(classifySpatialFile('villa.gltf', 'webxr')).toBe('gltf');
    expect(classifySpatialFile('chair.usdz', 'webar')).toBe('usdz');
    expect(classifySpatialFile('facade.obj', 'virtual-reality')).toBe('obj');
    expect(classifySpatialFile('tower.fbx', 'virtual-reality')).toBe('fbx');
    expect(classifySpatialFile('tour.xml', 'virtual-tour')).toBe('xml-manifest');
    expect(classifySpatialFile('salon.webp', 'virtual-tour')).toBe('panorama');
    expect(classifySpatialFile('pass.exr', 'still-renders')).toBe('exr');
    expect(classifySpatialFile('sky.hdr', 'still-renders')).toBe('hdr');
    expect(classifySpatialFile('master-8k.png', 'still-renders')).toBe('still-image');
    expect(classifySpatialFile('walkthrough-4k.mp4', 'walkthrough-animation')).toBe('video');
    expect(classifySpatialFile('walkthrough-4k.webm', 'walkthrough-animation')).toBe('video');
    expect(classifySpatialFile('unknown.exe', 'webxr')).toBeNull();
  });

  test('exposes dynamic accept lists and required demo presets', () => {
    expect(SERVICE_IMPORT_FORMATS.vizsplat.extensions).toEqual([
      '.spz',
      '.splat',
      '.ply',
      '.sog',
      '.ksplat',
    ]);
    expect(SERVICE_IMPORT_FORMATS['walkthrough-animation'].extensions).toEqual(['.mp4', '.webm']);
    expect(REMOTE_DEMO_PRESETS.map((p) => p.label)).toEqual([
      'Kitchen Demo (.splat)',
      'Pavilion Site (.spz)',
      'Nordic Pavilion (.glb)',
      'Salon 360° Panorama',
    ]);
  });

  test('parses krpano-style Virtual Tour XML manifests with relative URLs', () => {
    const xml = `
      <krpano title="Solarium Tour">
        <scene name="salon" title="Main Salon">
          <image><sphere url="panos/salon.jpg" /></image>
        </scene>
        <scene name="terrace" title="Twilight Terrace">
          <image><sphere url="panos/terrace.webp" /></image>
        </scene>
      </krpano>
    `;
    const parsed = parseVirtualTourXmlManifest(xml, 'https://viztr.example/tours/tour.xml');
    expect(parsed.title).toBe('Solarium Tour');
    expect(parsed.scenes).toEqual([
      { id: 'salon', title: 'Main Salon', panoramaUrl: 'https://viztr.example/tours/panos/salon.jpg' },
      { id: 'terrace', title: 'Twilight Terrace', panoramaUrl: 'https://viztr.example/tours/panos/terrace.webp' },
    ]);
  });

  test('populates deterministic anisotropic 3D Gaussian splats (non-uniform scales)', () => {
    const collected: Array<{ scales: THREE.Vector3; opacity: number }> = [];
    populateArchitecturalSplats(200, (_c, scales, _q, opacity) => {
      collected.push({ scales: scales.clone(), opacity });
    });
    expect(collected).toHaveLength(200);
    const hasAnisotropic = collected.some(
      (s) => Math.abs(s.scales.x - s.scales.y) > 0.01 || Math.abs(s.scales.z - s.scales.y) > 0.01
    );
    expect(hasAnisotropic).toBe(true);
    expect(collected.every((s) => s.opacity > 0 && s.opacity <= 1)).toBe(true);
  });

  describe('SPHR Space Schema & SensAI WebXR World Model Adapter', () => {
    test('parses and validates standard SPHR bootstrap.json schema', () => {
      const rawBootstrap = {
        space: {
          id: 'test-space',
          title: 'Testing Pavilion',
          type: 'hybrid',
          mesh: '/models/pavilion.glb',
          space_data: {
            initialPosition: { x: 1, y: 2, z: 3 },
            initialRotation: { azimuth: 0.5, polar: 1.2 },
            splats: [{ id: 's1', url: 'https://example.com/site.spz', fileType: 'spz', scale: 1.0 }],
            nodes: [{ uuid: 'node-1', image: '/panos/salon.jpg', position: { x: 0, y: 1.6, z: 0 } }],
            sceneGraph: [{ id: 'mesh-1', type: 'mesh', file: '/models/pavilion.glb' }],
            tags: [{ id: 'tag-1', position: [0, 1.5, -2], title: 'Facade', text: 'Curtain wall' }],
          },
        },
      };

      const result = parseSphrBootstrapJson(rawBootstrap);
      expect(result.valid).toBe(true);
      expect(result.config?.space.id).toBe('test-space');
      expect(result.config?.space.type).toBe('hybrid');
      expect(result.config?.space.mesh).toBe('/models/pavilion.glb');
      expect(result.config?.space.space_data.splats).toHaveLength(1);
      expect(result.config?.space.space_data.nodes).toHaveLength(1);
      expect(result.config?.space.space_data.sceneGraph).toHaveLength(1);
      expect(result.config?.space.space_data.tags).toHaveLength(1);
    });

    test('extracts layer metadata across all 5 disciplines from SPHR Space', () => {
      const canonical = CANONICAL_SPHR_SPACES['nordic-pavilion'];
      const layers = extractSphrDisciplineLayers(canonical);

      // 1. VizSplat
      expect(layers.vizsplat.hasLayer).toBe(true);
      expect(layers.vizsplat.primarySplatUrl).toBe('/splats/pavilion-site.spz');
      expect(layers.vizsplat.primaryFormat).toBe('spz');

      // 2. WebXR
      expect(layers.webxr.hasLayer).toBe(true);
      expect(layers.webxr.meshUrl).toBe('/models/nordic-pavilion.glb');

      // 3. WebAR
      expect(layers.webar.hasLayer).toBe(true);
      expect(layers.webar.modelUrl).toBe('/models/nordic-pavilion.glb');

      // 4. VR
      expect(layers.virtualReality.hasLayer).toBe(true);
      expect(layers.virtualReality.teleportNodes).toHaveLength(2);

      // 5. Virtual Tour
      expect(layers.virtualTour.hasLayer).toBe(true);
      expect(layers.virtualTour.entryPanoramaUrl).toBe('/images/viztr/hero-pavilion.jpg');

      // Tags
      expect(layers.tags.length).toBeGreaterThanOrEqual(3);
    });

    test('resolves primary discipline based on SPHR space configuration', () => {
      const splatOnly: SphrSpaceConfig = {
        space: {
          id: 'splat-world',
          title: 'Splat World',
          type: 'splat',
          space_data: {
            splats: [{ id: 's1', url: '/splats/site.spz', fileType: 'spz' }],
          },
        },
      };
      expect(resolvePrimaryDisciplineFromSphr(splatOnly)).toBe('vizsplat');

      const tourOnly: SphrSpaceConfig = {
        space: {
          id: 'tour-world',
          title: 'Tour World',
          type: 'spaces',
          space_data: {
            nodes: [{ uuid: 'p1', image: '/panos/1.jpg', position: { x: 0, y: 1.6, z: 0 } }],
          },
        },
      };
      expect(resolvePrimaryDisciplineFromSphr(tourOnly)).toBe('virtual-tour');
    });

    test('builds SPHR space config from runtime parameters', () => {
      const built = buildSphrBootstrapConfig({
        id: 'runtime-space',
        title: 'Runtime Architecture',
        meshUrl: '/models/villa.glb',
        splatUrl: '/splats/villa.spz',
        panoramaUrl: '/panos/terrace.jpg',
        initialPos: [2, 1.8, 5],
        tags: [{ id: 't1', pos: [1, 2, 3], title: 'Timber', text: 'Cedar' }],
      });

      expect(built.space.id).toBe('runtime-space');
      expect(built.space.type).toBe('hybrid');
      expect(built.space.mesh).toBe('/models/villa.glb');
      expect(built.space.space_data.splats?.[0]?.url).toBe('/splats/villa.spz');
      expect(built.space.space_data.nodes?.[0]?.image).toBe('/panos/terrace.jpg');
      expect(built.space.space_data.initialPosition).toEqual({ x: 2, y: 1.8, z: 5 });
      expect(built.space.space_data.tags?.[0]?.title).toBe('Timber');
    });

    test('classifies .json bootstrap manifest files as sphr-bootstrap', () => {
      expect(classifySpatialFile('bootstrap.json')).toBe('sphr-bootstrap');
      expect(classifySpatialFile('/api/spaces/pavilion.bootstrap.json')).toBe('sphr-bootstrap');
    });

    test('identifies persistent cacheable Gaussian Splat URLs and Service Worker config', () => {
      expect(SPLAT_SW_PATH).toBe('/splat-sw.js');
      expect(SPLAT_CACHE_NAME).toBe('viztr-splat-lod-v1');
      expect(isCacheableSplatUrl('/splats/pavilion-site.spz')).toBe(true);
      expect(isCacheableSplatUrl('https://cdn.example.com/scans/SITE.PLY?v=2')).toBe(true);
      expect(isCacheableSplatUrl('/assets/room.ksplat')).toBe(true);
      expect(isCacheableSplatUrl('blob:https://viztr.app/local-upload')).toBe(false);
      expect(isCacheableSplatUrl('/index.html')).toBe(false);
    });
  });
});
