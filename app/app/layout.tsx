'use client';

import React from 'react';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {children}
    </div>
  );
}