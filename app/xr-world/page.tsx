import React from 'react';
import XRWorldHubClient from '@/components/xr-world/XRWorldHubClient';

export const metadata = {
  title: 'VizTR XR World — Interactive 3D, Tabletop AR, VR, Virtual Tour & VizSplat',
  description:
    'Explore all 5 browser-native interactive spatial formats: WebXR, Tabletop AR, Virtual Reality, 360° Virtual Tours, and photorealistic VizSplat captures.',
};

export default function XRWorldPage() {
  return <XRWorldHubClient />;
}
