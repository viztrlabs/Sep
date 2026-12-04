import UniversalSpatialDashboard from '@/components/spatial/UniversalSpatialDashboard';

export const metadata = {
  title: 'VizTR XR World — Universal Five-Engine Spatial Studio',
  description:
    'Unifying WebXR 3D Orbit, Tabletop WebAR, 1:1 VR, 16K Virtual Tours, and SparkJS 2.0 Gaussian Splats into one real-time spatial hub.',
};

export default function XRWorldPage() {
  return (
    <main className="h-dvh min-h-[640px] bg-[#07090e] text-white pt-[72px] flex flex-col overflow-hidden">
      <UniversalSpatialDashboard
        projectTitle="Nordic Cliffside Pavilion"
        projectSlug="nordic-pavilion-webxr"
        initialService="WEBXR"
        fleetMode
        viewportClassName="flex-1 min-h-0 w-full"
        models={{
          panoramaTourSlug: 'obsidian-pavilion-tour',
        }}
      />
    </main>
  );
}
