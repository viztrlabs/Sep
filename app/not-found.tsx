import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="min-h-[80vh] flex flex-col items-center justify-center text-center px-4 py-24 bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      <div className="max-w-md w-full space-y-6">
        <div className="w-14 h-14 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex items-center justify-center mx-auto text-[var(--vz-accent)]">
          <Compass className="w-7 h-7" />
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-mono text-[var(--vz-accent)] tabular-nums">
            Error 404
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Scene or Page Not Found
          </h1>
          <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
            The architectural visualization route, experience slug, or studio page you requested has been moved or is not currently published.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Home</span>
          </Link>
          <Link
            href="/xr-world"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] font-medium text-xs transition-colors whitespace-nowrap"
          >
            <span>Explore XR World</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
