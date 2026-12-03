import UnifiedSpatialDashboard from '@/components/xr-world/UnifiedSpatialDashboard';

export const metadata = {
  title: 'VizTR XR World — Unified Spatial Architecture & Interactive Engine Fleet',
  description:
    'Experience WebXR 3D Orbit, SparkJS 2.0 VizSplat, 16K Virtual Tours, Tabletop AR, and 1:1 VR.',
};

export default function XRWorldPage() {
  return (
    <main className="min-h-screen bg-black text-white">
      <UnifiedSpatialDashboard />
    </main>
  );
}
