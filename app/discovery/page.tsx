'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Compass, Loader2 } from 'lucide-react';

function DiscoveryRedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const qs = searchParams.toString();
    const target = qs ? `/app/admin?${qs}` : '/app/admin';
    router.replace(target);
  }, [router, searchParams]);

  return (
    <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex items-center justify-center px-4 py-24">
      <div className="max-w-md w-full text-center space-y-5 p-8 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)]">
        <div className="w-12 h-12 rounded-xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-accent)] flex items-center justify-center mx-auto">
          <Compass className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
            Redirecting to Admin Workspace
          </h1>
          <p className="text-sm text-[var(--vz-text-secondary)]">
            Client discovery intake and lead triage now live inside the unified VizTR Admin &amp; Project Management dashboard.
          </p>
        </div>
        <Link
          href="/app/admin"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity whitespace-nowrap"
        >
          <span>Open Admin Workspace</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </main>
  );
}

function DiscoveryLoading() {
  return (
    <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex items-center justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-[var(--vz-accent)]" />
    </main>
  );
}

export default function DiscoveryRedirectPage() {
  return (
    <Suspense fallback={<DiscoveryLoading />}>
      <DiscoveryRedirectContent />
    </Suspense>
  );
}
