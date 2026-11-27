export const SERVICE_META: Record<
  string,
  {
    title: string;
    description: string;
    icon: string;
    category: string;
    showDeviceCompatibility?: boolean;
    showTimeline?: boolean;
    wrapPermissions?: boolean;
  }
> = {
  'virtual-tour': {
    title: '360° Virtual Tour',
    description: 'Interactive 360 panoramic rooms, floorplans, and hotspots.',
    icon: '🧭',
    category: 'XR World',
    showDeviceCompatibility: true,
    showTimeline: true,
    wrapPermissions: true,
  },
  webxr: {
    title: 'WebXR Experience',
    description: 'Browser-native real-time 3D architectural exploration.',
    icon: '🧊',
    category: 'XR World',
    showDeviceCompatibility: true,
    wrapPermissions: true,
  },
  webar: {
    title: 'WebAR Projection',
    description: 'Augmented reality scale projection for mobile devices.',
    icon: '📱',
    category: 'XR World',
    showDeviceCompatibility: true,
    wrapPermissions: true,
  },
  'virtual-reality': {
    title: 'Virtual Reality',
    description: 'Immersive VR headset walkthrough experience.',
    icon: '🥽',
    category: 'XR World',
    showDeviceCompatibility: true,
    wrapPermissions: true,
  },
  'gaussian-splat': {
    title: 'VizSplat (Gaussian Splat)',
    description: 'Photorealistic 3D Gaussian Splat scene editor and viewer.',
    icon: '✨',
    category: 'XR World',
    showDeviceCompatibility: true,
    wrapPermissions: true,
  },
};
