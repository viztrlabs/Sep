'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { MessagingAgent } from '@/components/ui/MessagingAgent';
import FrontendLiveEditBar from '@/components/admin/live-editor/FrontendLiveEditBar';

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isEditor = pathname.startsWith('/editor/');
  const isDashboard =
    pathname.startsWith('/app/') ||
    pathname.startsWith('/dashboard/') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/client-dashboard');
  const isTourBuilder = pathname.startsWith('/xr-world/virtual-tour/tour-builder');
  const isTourEditor = pathname.startsWith('/xr-world/virtual-tour/editor');
  const isVirtualTour = pathname.startsWith('/virtual-tour/');
  const isUniversalHubFullscreen = pathname === '/xr-world/dashboard';
  const isAuthShowcase =
    pathname === '/signup' ||
    pathname.startsWith('/signup/') ||
    pathname === '/client-access' ||
    pathname.startsWith('/client-access/');
  const isExperience =
    pathname === '/explore' ||
    pathname.startsWith('/explore/') ||
    pathname === '/experience' ||
    pathname.startsWith('/experience/');
  const isPublicPage =
    !isEditor &&
    !isDashboard &&
    !isTourBuilder &&
    !isTourEditor &&
    !isExperience &&
    !isVirtualTour &&
    !isUniversalHubFullscreen &&
    !isAuthShowcase;

  if (
    isEditor ||
    isDashboard ||
    isTourBuilder ||
    isTourEditor ||
    isExperience ||
    isVirtualTour ||
    isUniversalHubFullscreen ||
    isAuthShowcase
  ) {
    return <>{children}</>;
  }

  return (
    <>
      <a
        href="#public-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-4 focus:py-2 focus:rounded-[var(--vz-radius-sm)] focus:bg-[var(--vz-accent)] focus:text-[var(--vz-accent-fg)] focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>
      <Header />
      <div id="public-main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
        {children}
      </div>
      <Footer />
      {isPublicPage && <MessagingAgent />}
      {isPublicPage && <FrontendLiveEditBar />}
    </>
  );
}
