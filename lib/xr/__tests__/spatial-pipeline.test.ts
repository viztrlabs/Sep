import * as THREE from 'three';
import {
  classifySpatialFile,
  parseVirtualTourXmlManifest,
  REMOTE_DEMO_PRESETS,
  SERVICE_IMPORT_FORMATS,
} from '@/lib/spatial-assets';
import { populateArchitecturalSplats } from '@/lib/xr/gaussian-splat-engine';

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
});
