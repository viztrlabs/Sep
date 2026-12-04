'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Eye,
  QrCode,
  Layers,
  ShieldCheck,
  Star,
} from 'lucide-react';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import CMSBuilderBlocks from '@/components/site/CMSBuilderBlocks';
import FullScreenMediaHero from '@/components/landing/FullScreenMediaHero';
import ServiceTickerStrip, { type UnifiedServiceMode } from '@/components/landing/ServiceTickerStrip';
import LiveXRWorldDashboard from '@/components/landing/LiveXRWorldDashboard';
import FeaturedSpatialShowcaseCard from '@/components/landing/FeaturedSpatialShowcaseCard';
import ClayVsFinalSlider from '@/components/landing/ClayVsFinalSlider';
import MilestoneTrackerPreview from '@/components/landing/MilestoneTrackerPreview';
import SpatialQRPopover, { type SpatialQRTarget } from '@/components/landing/SpatialQRPopover';
import IndustrySolutionsSection from '@/components/landing/IndustrySolutionsSection';
import { PROCESS_STAGES } from '@/data/viztr-catalog';
import { portfolioProjects, type PortfolioProject } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import { useCMSStore } from '@/lib/cms-store';
import { ProfessionalServiceJsonLd } from '@/components/seo';

const PRODUCTION_STANDARDS = [
  { name: '8K Spectral Stills', role: 'Print & Monograph Mastering' },
  { name: '4K 60fps Cinema', role: 'Walkthrough Storytelling' },
  { name: 'Interactive Web 3D', role: 'Zero-Install Browser Viewing' },
  { name: 'Tabletop AR', role: 'Instant QR Projection' },
  { name: '1:1 Virtual Reality', role: 'Human-Scale Immersion' },
  { name: 'Radiance Site Capture', role: 'Photorealistic Spatial Twins' },
];

interface DeliverableLinkMeta {
  label: string;
  format: string;
  href: string;
  thumbnail: string;
  qrPath?: string;
}

function resolveTestimonialDeliverable(
  clientName: string,
  projectName?: string
): DeliverableLinkMeta {
  const key = `${clientName} ${projectName || ''}`.toLowerCase();
  if (key.includes('amira') || key.includes('azure') || key.includes('webar')) {
    return {
      label: 'Azure Horizon — Tabletop AR Walkthrough',
      format: 'Tabletop AR · Instant QR',
      href: '/experience/monolith-facade-webar',
      thumbnail: '/images/viztr/xr-webar.jpg',
      qrPath: '/experience/monolith-facade-webar',
    };
  }
  if (key.includes('henrik') || key.includes('nordic')) {
    return {
      label: 'Nordic Cliffside Pavilion — Interactive Web 3D',
      format: '8K Stills + Interactive Web 3D',
      href: '/experience/nordic-pavilion-webxr',
      thumbnail: '/images/viztr/hero-pavilion.jpg',
      qrPath: '/experience/nordic-pavilion-webxr',
    };
  }
  if (key.includes('marcus') || key.includes('harbor')) {
    return {
      label: 'Harbor Cultural Tower — 4K Cinema Film',
      format: '4K 60fps Walkthrough + Portal',
      href: '/portfolio/harbor-beacon-film',
      thumbnail: '/images/viztr/studio-animation.jpg',
    };
  }
  return {
    label: projectName ? `${projectName} — Live Case Study` : 'Featured Architectural Showcase',
    format: 'VizTR Studio + XR World',
    href: '/portfolio',
    thumbnail: '/images/viztr/studio-interior.jpg',
  };
}

function resolveProjectExperiencePath(project: PortfolioProject): string {
  switch (project.serviceId) {
    case 'webar':
      return '/experience/monolith-facade-webar';
    case 'virtual-tour':
      return '/experience/solarium-penthouse-tour';
    case 'virtual-reality':
      return '/experience/alpine-gallery-vr';
    case 'vizsplat':
      return '/experience/heritage-conservatory-vizsplat';
    default:
      return '/experience/nordic-pavilion-webxr';
  }
}

export default function HomePage() {
  const [activeServiceMode, setActiveServiceMode] = useState<UnifiedServiceMode>('webxr');
  const [portfolioFilter, setPortfolioFilter] = useState<'all' | 'studio' | 'xr-world'>('all');
  const [qrTarget, setQrTarget] = useState<SpatialQRTarget | null>(null);
  const { openLightbox, openPanorama } = useAppStore();

  const cmsTestimonials = useCMSStore((s) => s.testimonials);
  const builderElements = useCMSStore((s) => s.builderElements);
  const sectionOrder = useCMSStore((s) => s.themeCustomization.sectionOrder);

  const visibleTestimonials = cmsTestimonials.filter((t) => t.isVisible);
  const hasVisibleBuilderBlocks = builderElements.some(
    (el) => el.pageId === 'home' && el.isVisible
  );

  // Select 1 featured interactive spatial project + complementary commissions for balanced 3-col layout
  const filteredPortfolio = portfolioProjects.filter((p) =>
    portfolioFilter === 'all' ? true : p.division === portfolioFilter
  );
  const primaryShowcaseProject =
    portfolioFilter === 'all'
      ? filteredPortfolio.find((p) => p.id === 'apex-pavilion-webxr') || filteredPortfolio[0]
      : filteredPortfolio[0];
  const secondarySource =
    portfolioFilter === 'all'
      ? [
          ...filteredPortfolio.filter((p) => p.division === 'xr-world'),
          ...filteredPortfolio.filter((p) => p.division !== 'xr-world'),
        ]
      : filteredPortfolio;
  const secondaryPortfolio = secondarySource
    .filter((p) => p.id !== primaryShowcaseProject?.id)
    .slice(0, 4);

  const handleSelectTickerService = (serviceId: UnifiedServiceMode) => {
    setActiveServiceMode(serviceId);
    const dashboardEl = document.getElementById('xr-world-dashboard');
    if (dashboardEl) {
      dashboardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderSection = (id: string) => {
    switch (id) {
      case 'hero':
        return (
          <React.Fragment key="hero">
            <FullScreenMediaHero
              onLaunchXRDashboard={(targetService) =>
                handleSelectTickerService(targetService || 'webxr')
              }
            />
            <ServiceTickerStrip
              activeService={activeServiceMode}
              onSelectService={handleSelectTickerService}
            />
            <LiveXRWorldDashboard
              activeService={activeServiceMode}
              onSelectService={setActiveServiceMode}
              onOpenQR={setQrTarget}
            />
          </React.Fragment>
        );

      case 'proof-strip':
        return (
          <section
            key="proof-strip"
            className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-surface)]"
          >
            {/* 4-Column Capability Metrics */}
            <div className="vz-container py-8 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              <div>
                <div className="font-mono text-2xl font-semibold text-[var(--vz-text-primary)] tabular-nums">
                  VizTR Studio
                </div>
                <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)] mt-1">
                  Exterior &amp; Interior Stills and Architectural Cinema Walkthroughs
                </p>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-[var(--vz-text-primary)] tabular-nums">
                  Spatial Formats
                </div>
                <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)] mt-1">
                  WebXR, Tabletop AR, Virtual Reality, Virtual Tour &amp; VizSplat
                </p>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-[var(--vz-text-primary)] tabular-nums">
                  Zero Install
                </div>
                <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)] mt-1">
                  Instant browser &amp; QR launch across mobile &amp; desktop
                </p>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-[var(--vz-text-primary)] tabular-nums">
                  8K · 4K 60fps
                </div>
                <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)] mt-1">
                  Physically calibrated studio mastering &amp; client portal
                </p>
              </div>
            </div>

            {/* Subtle Monochrome Industry & Deliverable Standards Bar */}
            <div className="border-t border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]/55">
              <div className="vz-container py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="text-xs font-mono text-[var(--vz-text-tertiary)] whitespace-nowrap shrink-0">
                  Studio &amp; Spatial Deliverables
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-x-7 gap-y-2.5">
                  {PRODUCTION_STANDARDS.map((std, idx) => (
                    <div key={std.name} className="flex items-center gap-2.5">
                      {idx > 0 && (
                        <span
                          className="hidden lg:inline text-[var(--vz-border-strong)] select-none"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                      )}
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-display text-xs sm:text-[13px] font-bold tracking-tight text-[var(--vz-text-secondary)]">
                          {std.name}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)] hidden xl:inline">
                          / {std.role}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );

      case 'portfolio':
        return (
          <section
            key="portfolio"
            id="portfolio-section"
            className="py-20 sm:py-28 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)] scroll-mt-32 sm:scroll-mt-36"
          >
            <div className="vz-container space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-sm font-semibold text-[var(--vz-accent)]">
                    Selected Portfolio &amp; Live Spatial Hooks
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                    Recent Architectural &amp; Spatial Commissions
                  </h2>
                  <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                    Orbit interactive 3D architecture directly in-card, scan desktop-to-mobile WebAR
                    QR codes without app downloads, or inspect our clay-to-final 8K lighting craft.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="tablist"
                    aria-label="Filter portfolio by division"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)]"
                  >
                    {[
                      { id: 'all', label: 'All Works' },
                      { id: 'studio', label: 'VizTR Studio' },
                      { id: 'xr-world', label: 'XR World' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={portfolioFilter === tab.id}
                        onClick={() => setPortfolioFilter(tab.id as 'all' | 'studio' | 'xr-world')}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          portfolioFilter === tab.id
                            ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                            : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <Link
                    href="/portfolio"
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-semibold text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
                  >
                    <span>View All Projects</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Balanced Portfolio Grid with Embedded 3D Showcase + Desktop-to-Mobile QR Hooks */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {primaryShowcaseProject && (
                  <FeaturedSpatialShowcaseCard
                    project={primaryShowcaseProject}
                    experiencePath={resolveProjectExperiencePath(primaryShowcaseProject)}
                    onOpenQR={setQrTarget}
                  />
                )}

                {secondaryPortfolio.map((project, idx) => {
                  const expPath = resolveProjectExperiencePath(project);
                  const isSpatial = project.division === 'xr-world';
                  return (
                    <SpatialMediaCard
                      key={project.id}
                      index={idx}
                      kicker={project.categoryLabel}
                      meta={[project.location, project.year]}
                      title={project.title}
                      subtitle={project.shortDescription}
                      description={project.impactMetric}
                      image={project.featuredImage}
                      href={`/portfolio/${project.id}`}
                      actionLabel="Case Study"
                      aspectClass="aspect-[4/3]"
                      secondaryAction={
                        isSpatial
                          ? {
                              label: 'Mobile AR QR',
                              icon: <QrCode className="w-3.5 h-3.5" />,
                              onClick: () =>
                                setQrTarget({
                                  title: `${project.title} — Mobile ${project.categoryLabel}`,
                                  subtitle: `Scan on iOS or Android to launch ${project.title} in your browser without app downloads.`,
                                  experiencePath: expPath,
                                  formatLabel: project.categoryLabel,
                                }),
                            }
                          : project.panorama
                          ? {
                              label: '360° View',
                              icon: <Compass className="w-3.5 h-3.5" />,
                              onClick: () => openPanorama(project.panorama!, project.title),
                            }
                          : {
                              label: 'Gallery',
                              icon: <Eye className="w-3.5 h-3.5" />,
                              onClick: () =>
                                openLightbox(
                                  project.galleryImages.map((url) => ({
                                    url,
                                    title: project.title,
                                    type: 'image',
                                    caption: project.shortDescription,
                                  }))
                                ),
                            }
                      }
                    />
                  );
                })}
              </div>

              {/* Interactive Clay vs Final 8K Ray-Traced Lighting Slider */}
              <div className="pt-4">
                <ClayVsFinalSlider />
              </div>
            </div>
          </section>
        );

      case 'custom-blocks':
        if (!hasVisibleBuilderBlocks) return null;
        return (
          <section key="custom-blocks" id="custom-blocks" className="py-16 sm:py-24">
            <div className="vz-container">
              <div className="rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-8 sm:p-12">
                <CMSBuilderBlocks pageId="home" />
              </div>
            </div>
          </section>
        );

      case 'platform-process':
        return (
          <section
            key="platform-process"
            id="process-section"
            className="py-20 sm:py-28 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)] scroll-mt-32 sm:scroll-mt-36"
          >
            <div className="vz-container space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="text-sm font-semibold text-[var(--vz-accent)]">
                      One Platform, End-to-End Delivery
                    </div>
                    <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                      From Private Client Review to Branded Public Experience URL
                    </h2>
                    <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                      Every VizTR commission runs through our centralized platform: private
                      milestone tracking, revision approvals, versioned spatial publishing, and
                      instant QR distribution.
                    </p>
                  </div>

                  <div className="space-y-4 pt-2">
                    <div className="flex items-start gap-3.5">
                      <QrCode className="w-5 h-5 text-[var(--vz-accent)] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                          Branded Experience Hub &amp; Print QR
                        </h3>
                        <p className="text-sm text-[var(--vz-text-secondary)] mt-0.5">
                          Switch seamlessly between published Interactive 3D, Tabletop AR, Virtual
                          Reality, Virtual Tour, and Radiance Capture modules from one URL.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5">
                      <Layers className="w-5 h-5 text-[var(--vz-accent)] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                          Role-Scoped Client &amp; Production Workspaces
                        </h3>
                        <p className="text-sm text-[var(--vz-text-secondary)] mt-0.5">
                          Dedicated portals for clients, creators, and project managers with signed
                          private asset delivery.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5">
                      <ShieldCheck className="w-5 h-5 text-[var(--vz-accent)] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                          Private Drafts, Verified Public Publishing
                        </h3>
                        <p className="text-sm text-[var(--vz-text-secondary)] mt-0.5">
                          Unapproved work stays private until your team signs off and publishes a
                          versioned snapshot.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      href="/client-access"
                      prefetch={false}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Open Client Portal</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href="/technology"
                      prefetch={false}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-sm font-semibold text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
                    >
                      <span>Platform Architecture</span>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <SpatialMediaCard
                    kicker="Public Experience Delivery"
                    meta={['Branded URL', 'QR Code', 'Multi-Service Switcher']}
                    title="Share Unbuilt Spaces in One Click"
                    subtitle="Launch Interactive 3D, Tabletop AR, Virtual Reality, 360° Virtual Tours, and Radiance Captures directly from any browser with automatic device fallbacks."
                    image="/images/viztr/xr-webar.jpg"
                    href="/xr-world"
                    actionLabel="Explore Spatial Delivery"
                    aspectClass="aspect-[16/11] lg:aspect-auto lg:min-h-[460px]"
                    secondaryAction={{
                      label: 'Test Mobile QR',
                      icon: <QrCode className="w-3.5 h-3.5" />,
                      onClick: () =>
                        setQrTarget({
                          title: 'Monolith Cultural Tower — Scale WebAR',
                          subtitle:
                            'Scan with any mobile camera to launch surface-anchored WebAR tabletop placement.',
                          experiencePath: '/experience/monolith-facade-webar',
                          formatLabel: 'WebAR Quick Look',
                        }),
                    }}
                  />
                </div>
              </div>

              <div className="pt-8 border-t border-[var(--vz-border)]">
                <div className="flex items-center justify-between gap-4 mb-8">
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--vz-text-primary)]">
                    How We Deliver Every Commission
                  </h3>
                  <Link
                    href="/process"
                    prefetch={false}
                    className="text-sm font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap"
                  >
                    Full Process →
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {PROCESS_STAGES.map((stage) => (
                    <div
                      key={stage.step}
                      className="p-6 rounded-xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-secondary)]">
                        <span className="text-[var(--vz-accent)] font-semibold">{stage.duration}</span>
                      </div>
                      <h4 className="font-display text-base font-bold text-[var(--vz-text-primary)]">
                        {stage.title}
                      </h4>
                      <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                        {stage.summary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );

      case 'industry-solutions':
        return <IndustrySolutionsSection key="industry-solutions" />;

      case 'testimonials':
        if (visibleTestimonials.length === 0) return null;
        return (
          <section key="testimonials" className="py-20 sm:py-24">
            <div className="vz-container space-y-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="max-w-2xl space-y-2.5">
                  <div className="text-sm font-semibold text-[var(--vz-accent)]">
                    Client Perspectives &amp; Verified Deliverables
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                    Trusted by Architects &amp; Real Estate Developers
                  </h2>
                </div>
                <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                  Click any linked deliverable to inspect the live build
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {visibleTestimonials.map((item) => {
                  const deliverable = resolveTestimonialDeliverable(item.clientName, item.project);
                  return (
                    <blockquote
                      key={item.id}
                      className="p-7 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex flex-col justify-between gap-6"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center gap-1 text-[var(--vz-accent)]">
                          {Array.from({ length: Math.max(1, Math.min(5, item.rating)) }).map(
                            (_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                            )
                          )}
                        </div>
                        <p className="text-sm sm:text-[15px] text-[var(--vz-text-primary)] leading-relaxed">
                          &ldquo;{item.quote}&rdquo;
                        </p>
                      </div>

                      <div className="space-y-4">
                        {/* Deliverable Micro-Preview Link */}
                        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] transition-colors group">
                          <Link
                            href={deliverable.href}
                            prefetch={false}
                            className="flex items-center gap-3 flex-1 min-w-0"
                          >
                            <div className="relative w-14 h-11 rounded-lg overflow-hidden shrink-0 bg-[#101316]">
                              <Image
                                src={deliverable.thumbnail}
                                alt={deliverable.label}
                                fill
                                sizes="64px"
                                referrerPolicy="no-referrer"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors truncate">
                                {deliverable.label}
                              </div>
                              <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] truncate">
                                {deliverable.format}
                              </div>
                            </div>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
                          </Link>
                        </div>

                        <footer className="pt-3 border-t border-[var(--vz-border)] flex items-end justify-between gap-2">
                          <div>
                            <div className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                              {item.clientName}
                            </div>
                            <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">
                              {item.role}, {item.company}
                            </div>
                          </div>
                          {deliverable.qrPath && (
                            <button
                              type="button"
                              onClick={() =>
                                setQrTarget({
                                  title: deliverable.label,
                                  subtitle: `Scan on mobile to experience the deliverable commissioned by ${item.company}.`,
                                  experiencePath: deliverable.qrPath!,
                                  formatLabel: deliverable.format,
                                })
                              }
                              aria-label={`Open mobile QR code for ${deliverable.label}`}
                              title="Scan Mobile AR/XR QR"
                              className="p-2 rounded-lg border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] transition-colors cursor-pointer shrink-0"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </footer>
                      </div>
                    </blockquote>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'track-project':
        return <MilestoneTrackerPreview key="track-project" />;

      case 'final-cta':
        return (
          <section key="final-cta" id="quote-brief" className="py-20 sm:py-24 scroll-mt-32 sm:scroll-mt-36">
            <div className="vz-container">
              <div
                className="relative overflow-hidden rounded-2xl border bg-[#101316] text-[#F3F0E9] p-10 sm:p-16 transition-all duration-500"
              >
                <div className="absolute inset-0 z-0">
                  <Image
                    src="/images/viztr/studio-animation.jpg"
                    alt="Architectural twilight tower commission"
                    fill
                    sizes="100vw"
                    referrerPolicy="no-referrer"
                    className="object-cover object-center opacity-35"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#101316]/95 via-[#101316]/80 to-[#101316]/60" />
                </div>

                <div className="relative z-10 max-w-2xl space-y-5">
                  <div className="text-sm font-semibold text-[#63D7E8]">
                    Start Your Next Commission
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[#F3F0E9]">
                    Bring Your Architecture to Visual &amp; Spatial Life
                  </h2>
                  <p className="text-base text-[#D6DADF] leading-relaxed">
                    Send your CAD drawings, project schedule, or target XR format for an itemized
                    proposal within 24 hours, or schedule a live architectural strategy call.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <Link
                      href="/request-quote"
                      prefetch={false}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap"
                    >
                      <span>Request a Quote</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href="/book-consultation"
                      prefetch={false}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-[#F3F0E9] font-display font-semibold text-sm transition-colors whitespace-nowrap"
                    >
                      <span>Book Consultation</span>
                    </Link>
                    <Link
                      href="#custom-scope"
                      prefetch={false}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D6DADF] hover:text-[#63D7E8] transition-colors px-2 py-2 whitespace-nowrap"
                    >
                      <span>Estimate Scope</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  const defaultSectionIds = [
    'hero',
    'proof-strip',
    'portfolio',
    'industry-solutions',
    'testimonials',
    'platform-process',
    'track-project',
    'custom-blocks',
    'final-cta',
  ];

  const orderedFromCMS = (sectionOrder || [])
    .filter((s) => defaultSectionIds.includes(s.id))
    .filter((s) => s.isVisible)
    .map((s) => s.id);

  const configuredIds = new Set((sectionOrder || []).map((s) => s.id));
  const missingDefaults = defaultSectionIds.filter((id) => !configuredIds.has(id));
  const mergedSectionIds =
    orderedFromCMS.length > 0 || (sectionOrder && sectionOrder.length > 0)
      ? [...orderedFromCMS, ...missingDefaults]
      : defaultSectionIds;

  // Ensure industry-solutions sits immediately above testimonials only when not explicitly ordered in CMS
  const activeSectionIds = (() => {
    if (configuredIds.has('industry-solutions')) return mergedSectionIds;
    const without = mergedSectionIds.filter((id) => id !== 'industry-solutions');
    const testimonialsIdx = without.indexOf('testimonials');
    if (testimonialsIdx >= 0) {
      without.splice(testimonialsIdx, 0, 'industry-solutions');
    } else {
      without.push('industry-solutions');
    }
    return without;
  })();

  return (
    <main
      id="viztr-homepage"
      className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]"
    >
      <ProfessionalServiceJsonLd />
      {activeSectionIds.map((id) => renderSection(id))}
      <SpatialQRPopover target={qrTarget} onClose={() => setQrTarget(null)} />
    </main>
  );
}
