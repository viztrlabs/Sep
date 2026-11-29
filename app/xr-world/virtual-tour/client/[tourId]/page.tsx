'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

// Legacy /xr-world/virtual-tour/client/[tourId] -> /virtual-tour/[tourId]
export default function ClientSharePage() {
  const params = useParams();
  const router = useRouter();
  const tourId = Array.isArray(params.tourId) ? params.tourId[0] : params.tourId;

  useEffect(() => {
    if (tourId) {
      router.replace(`/virtual-tour/${encodeURIComponent(tourId)}`);
    }
  }, [tourId, router]);

  return (
    <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex items-center justify-center px-4">
      <div className="flex items-center gap-2.5 text-xs font-mono text-[var(--vz-text-secondary)]">
        <Loader2 className="w-4 h-4 text-[var(--vz-accent)] animate-spin" />
        <span>Opening 360° tour...</span>
      </div>
    </main>
  );
}
