export interface SpatialServiceItem {
  id: string;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  metrics: string;
  features: string[];
  hardwareSupport: string[];
  thumbnailUrl: string;
  demoRoute: string;
}

export const SPATIAL_SERVICES: SpatialServiceItem[] = [
  {
    id: 'vizsplat',
    name: 'VizSplat — 3D Gaussian Splatting',
    badge: 'SparkJS 2.0 Engine',
    tagline: 'Photorealistic volumetric radiance fields streamed natively in browser.',
    description:
      'Capture real-world heritage structures, showrooms, and landscaped sites as 60fps 3D Gaussian Splats with true specular reflections and foliage density.',
    metrics: '60 FPS WebGL2 · Progressive .SPZ Streaming · Sub-2s First Frame',
    features: ['SparkJS 2.0 LoD', 'Collision Hull Snapping', 'SuperSplat Cleanup', 'Zero-Install URL'],
    hardwareSupport: ['Desktop WebGL2', 'iOS Safari', 'Android Chrome', 'Quest 3'],
    thumbnailUrl: '/images/viztr/xr-vizsplat.jpg',
    demoRoute: '/xr-world/vizsplat/obsidian-pavilion',
  },
  {
    id: 'virtual-tour',
    name: '16K 360° Virtual Tour',
    badge: 'Matterport-Grade Tour',
    tagline: 'Multi-resolution spherical panoramas with floorplan radar and Mattertags.',
    description:
      'Guide buyers smoothly across interior rooms and exterior terraces with tiled 16K spherical rendering, interactive measurement tools, and white-label embeds.',
    metrics: '16K Tiled Pyramids · Instant Node Morph · Synchronized 2D Floorplan',
    features: ['Mattertag Callouts', 'Floorplan Radar', 'Day/Dusk Compare', 'Offline Kiosk Mode'],
    hardwareSupport: ['Desktop', 'Mobile Gyroscope', 'Tablets', 'VR Browser'],
    thumbnailUrl: '/images/viztr/xr-virtual-tour.jpg',
    demoRoute: '/virtual-tour/obsidian-pavilion-tour',
  },
  {
    id: 'webxr',
    name: 'Interactive WebXR 3D Orbit',
    badge: 'Browser-Native 3D',
    tagline: 'Real-time architectural inspection, camera presets, and live PBR finishes.',
    description:
      'Deliver interactive architectural massing and interior configurators over standard web URLs using Draco-compressed GLB geometry and baked global illumination.',
    metrics: 'Draco GLB + KTX2 · Real-Time Sun Path · Material Switcher',
    features: ['Camera Presets', 'Finish Variants', 'Sun Azimuth Slider', 'Guided Annotations'],
    hardwareSupport: ['Desktop', 'iOS & Android', 'Apple Vision Pro', 'Meta Quest'],
    thumbnailUrl: '/images/viztr/xr-webxr.jpg',
    demoRoute: '/experience/nordic-pavilion-webxr',
  },
  {
    id: 'webar',
    name: 'Tabletop & 1:1 WebAR',
    badge: 'QuickLook + ARCore',
    tagline: 'Instant QR-launched architectural models anchored to boardroom tables.',
    description:
      'Bridge print brochures and live spatial models with dual USDZ and GLB pipelines that launch Apple AR QuickLook on iOS and Google Scene Viewer on Android.',
    metrics: 'Dual USDZ + GLB · 1:100 Tabletop & 1:1 Site Scale · Print Vector QR',
    features: ['Zero App Download', 'Tabletop & 1:1 Scale', 'Vector QR Generator', 'Desktop 3D Fallback'],
    hardwareSupport: ['iOS AR QuickLook', 'Android ARCore', 'Desktop Orbit Fallback'],
    thumbnailUrl: '/images/viztr/xr-webar.jpg',
    demoRoute: '/ar-launch',
  },
  {
    id: 'vr',
    name: '1:1 Immersive Virtual Reality',
    badge: 'WebXR 90Hz Headset',
    tagline: 'Human-scale stereoscopic walkthroughs with comfort teleport locomotion.',
    description:
      'Step inside unbuilt residences and cultural venues at 1:1 architectural scale with headset browser delivery requiring zero sideloading or app store approvals.',
    metrics: '72–90 FPS Comfort Pipeline · Hand & Controller Tracking · Teleport Arc',
    features: ['Teleport Locomotion', 'Standing & Seated Modes', 'Baked GI Lightmaps', 'Desktop Fallback'],
    hardwareSupport: ['Meta Quest 3', 'Apple Vision Pro', 'PCVR WebXR', 'Desktop'],
    thumbnailUrl: '/images/viztr/xr-vr.jpg',
    demoRoute: '/xr/view?mode=vr',
  },
  {
    id: 'cinema',
    name: '4K Architectural Cinema & Stills',
    badge: 'VizTR Studio Pipeline',
    tagline: 'ACES color-managed 8K still renders and 4K 60fps walkthrough films.',
    description:
      'Museum-grade exterior elevations, bespoke interior FF&E staging, and continuous steadicam walkthrough animations crafted from the same master BIM geometry.',
    metrics: '8K 16-bit ACES Stills · 4K 60fps Films · Shared CAD Master',
    features: ['8K Print Masters', '4K 60fps Walkthroughs', 'IES Lighting', 'Clay-to-Final Sign-Off'],
    hardwareSupport: ['4K/8K Displays', 'Sales Gallery LED Walls', 'Print & Monograph'],
    thumbnailUrl: '/images/viztr/studio-animation.jpg',
    demoRoute: '/studio',
  },
];
