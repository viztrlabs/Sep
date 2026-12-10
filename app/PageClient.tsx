'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Compass,
  Eye,
  FileText,
  Layers,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  SunMedium,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import FullScreenMediaHero, { HERO_SLIDES } from '@/components/landing/FullScreenMediaHero';
import ServiceTickerStrip, { type UnifiedServiceMode } from '@/components/landing/ServiceTickerStrip';
import FeaturedSpatialShowcaseCard from '@/components/landing/FeaturedSpatialShowcaseCard';
import MilestoneTrackerPreview from '@/components/landing/MilestoneTrackerPreview';
import type { SpatialQRTarget } from '@/components/landing/SpatialQRPopover';
import IndustrySolutionsSection from '@/components/landing/IndustrySolutionsSection';
import SynchronizedServiceShowcase from '@/components/landing/SynchronizedServiceShowcase';
import { PROCESS_STAGES } from '@/data/viztr-catalog';
import { portfolioProjects, type PortfolioProject } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import { useCMSStore } from '@/lib/cms-store';
import { ProfessionalServiceJsonLd } from '@/components/seo';
import ArchitecturalSpatialCanvas from '@/components/landing/LazyArchitecturalSpatialCanvas';

const LiveXRWorldDashboard = dynamic(
  () => import('@/components/landing/LiveXRWorldDashboard'),
  {
    ssr: false,
    loading: () => (
      <section
        id="xr-world-dashboard"
        className="py-12 sm:py-16 bg-[var(--vz-bg-canvas)] border-b border-[var(--vz-border)]"
      >
        <div className="vz-container">
          <div className="w-full min-h-[520px] rounded-2xl border border-[var(--vz-border)] bg-[#090d16] animate-pulse" />
        </div>
      </section>
    ),
  }
);

const SpatialQRPopover = dynamic(
  () => import('@/components/landing/SpatialQRPopover'),
  { ssr: false }
);

const KINETIC_METRICS = [
  {
    title: 'Photoreal Studio',
    detail: 'Exterior & interior still renders and guided architectural walkthroughs.',
  },
  {
    title: 'Interactive 3D & AR',
    detail: 'WebXR models, tabletop AR, virtual reality, 360° tours, and captured sites.',
  },
  {
    title: 'Runs in Any Browser',
    detail: 'Share a clean link or QR code that opens instantly on phones and desktops.',
  },
  {
    title: 'Print & Cinema Grade',
    detail: 'High-resolution visuals paired with clear, step-by-step client approvals.',
  },
];

const STAGE_ICONS = [FileText, Compass, SunMedium, Send];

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
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [activeServiceMode, setActiveServiceMode] = useState<UnifiedServiceMode>(
    HERO_SLIDES[0].targetService
  );
  const [autoPlayPaused, setAutoPlayPaused] = useState(false);
  const [portfolioFilter, setPortfolioFilter] = useState<'all' | 'studio' | 'xr-world'>('all');
  const [qrTarget, setQrTarget] = useState<SpatialQRTarget | null>(null);
  const [orbitModalProject, setOrbitModalProject] = useState<PortfolioProject | null>(null);
  const { openLightbox, openPanorama } = useAppStore();

  const sectionOrder = useCMSStore((s) => s.themeCustomization.sectionOrder);

  // Synchronized Hero slide <-> Service Ticker <-> Experience Dashboard auto-rotation
  useEffect(() => {
    if (autoPlayPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => {
        const next = (prev + 1) % HERO_SLIDES.length;
        setActiveServiceMode(HERO_SLIDES[next].targetService);
        return next;
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, [autoPlayPaused]);

  // Escape closes 3D orbit popup dialog
  useEffect(() => {
    if (!orbitModalProject) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOrbitModalProject(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [orbitModalProject]);

  const handlePauseAutoPlay = useCallback(() => {
    setAutoPlayPaused(true);
  }, []);

  const handleSelectHeroSlide = useCallback((idx: number) => {
    const normalized = ((idx % HERO_SLIDES.length) + HERO_SLIDES.length) % HERO_SLIDES.length;
    setAutoPlayPaused(true);
    setActiveSlideIdx(normalized);
    setActiveServiceMode(HERO_SLIDES[normalized].targetService);
  }, []);

  const syncServiceAndHero = useCallback((serviceId: UnifiedServiceMode) => {
    setActiveServiceMode(serviceId);
    const matchingSlide = HERO_SLIDES.findIndex((slide) => slide.targetService === serviceId);
    if (matchingSlide >= 0) {
      setActiveSlideIdx(matchingSlide);
    }
  }, []);

  const handleSelectTickerService = useCallback(
    (serviceId: UnifiedServiceMode) => {
      setAutoPlayPaused(true);
      syncServiceAndHero(serviceId);
      const dashboardEl = document.getElementById('xr-world-dashboard');
      if (dashboardEl) {
        dashboardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [syncServiceAndHero]
  );

  const handleDashboardSelectService = useCallback(
    (serviceId: UnifiedServiceMode) => {
      setAutoPlayPaused(true);
      syncServiceAndHero(serviceId);
    },
    [syncServiceAndHero]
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

  const renderSection = (id: string) => {
    switch (id) {
      case 'hero':
        return (
          <React.Fragment key="hero">
            <FullScreenMediaHero
              activeSlideIdx={activeSlideIdx}
              onSelectSlideIdx={handleSelectHeroSlide}
              paused={autoPlayPaused}
              onTogglePause={() => setAutoPlayPaused((p) => !p)}
              onLaunchXRDashboard={(targetService) =>
                handleSelectTickerService(targetService || activeServiceMode)
              }
            />
            <ServiceTickerStrip
              activeService={activeServiceMode}
              onSelectService={handleSelectTickerService}
            />
            <LiveXRWorldDashboard
              activeService={activeServiceMode}
              onSelectService={handleDashboardSelectService}
              onOpenQR={setQrTarget}
              onUserInteract={handlePauseAutoPlay}
            />
          </React.Fragment>
        );

      case 'proof-strip':
        return (
          <section
            key="proof-strip"
            className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-surface)]"
          >
            {/* Section 4: Kinetic Text Capability Metrics (Section 5 secondary ticker bar removed) */}
            <div className="vz-container py-10 sm:py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              {KINETIC_METRICS.map((metric, idx) => (
                <motion.div
                  key={metric.title}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: 0.55,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="space-y-1.5"
                >
                  <div className="font-display text-xl sm:text-2xl font-bold text-[var(--vz-text-primary)] tracking-tight">
                    {metric.title}
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                    {metric.detail}
                  </p>
                </motion.div>
              ))}
            </div>
          </section>
        );

      case 'service-showcase':
        return <SynchronizedServiceShowcase key="service-showcase" />;

      case 'portfolio':
        return (
          <section
            key="portfolio"
            id="portfolio-section"
            className="py-20 sm:py-28 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)] scroll-mt-24"
          >
            <div className="vz-container space-y-12">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-sm font-semibold text-[var(--vz-accent)]">
                    Selected Work
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                    Recent Architectural &amp; Interactive Projects
                  </h2>
                  <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                    Explore our latest residential, hospitality, and landmark commissions—complete
                    with live 3D previews and instant phone QR links.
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

              {/* Balanced Portfolio Grid with Clean Card 1 + Interactive 3D Pop-Up Hook */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {primaryShowcaseProject && (
                  <FeaturedSpatialShowcaseCard
                    project={primaryShowcaseProject}
                    experiencePath={resolveProjectExperiencePath(primaryShowcaseProject)}
                    onOpenQR={setQrTarget}
                    onLaunchOrbitPopup={(project) => setOrbitModalProject(project)}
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
                                  subtitle: `Scan on your phone to preview ${project.title} directly in your browser without downloading an app.`,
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

              {/* Section 7: Full-Bleed Architectural Showreel Video Player */}
              <div className="pt-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                      Studio &amp; Walkthrough Showreel
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--vz-text-primary)] mt-1">
                      Light, Motion &amp; Spatial Depth in Action
                    </h3>
                  </div>
                  <Link
                    href="/studio/walkthrough-animation"
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap"
                  >
                    <span>Explore Architectural Walkthroughs</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div
                  id="home-showreel-player"
                  className="relative w-full aspect-video rounded-2xl overflow-hidden bg-[#090d16]"
                >
                  <iframe
                    src="https://www.youtube-nocookie.com/embed/p7Dk96h7irM?enablejsapi=1&rel=0&modestbranding=1&playsinline=1"
                    title="VizTR Studio Architectural Walkthrough Showreel"
                    className="w-full h-full aspect-video rounded-2xl border border-white/10"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          </section>
        );

      case 'platform-process':
        return (
          <section
            key="platform-process"
            id="process-section"
            className="py-20 sm:py-28 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)] scroll-mt-24"
          >
            <div className="vz-container space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="text-sm font-semibold text-[var(--vz-accent)]">
                      One Clear Workflow
                    </div>
                    <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                      From Private Reviews to Your Shareable Project Link
                    </h2>
                    <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                      Every project moves through one easy-to-follow workspace: clear timelines,
                      visual review rounds, approved 3D publishing, and instant QR sharing.
                    </p>
                  </div>

                  <div className="space-y-4 pt-2">
                    <div className="flex items-start gap-3.5">
                      <QrCode className="w-5 h-5 text-[var(--vz-accent)] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                          Branded Project Link &amp; Print QR
                        </h3>
                        <p className="text-sm text-[var(--vz-text-secondary)] mt-0.5">
                          Let buyers switch cleanly between 3D models, tabletop AR, virtual reality,
                          and 360° room tours from one web address.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5">
                      <Layers className="w-5 h-5 text-[var(--vz-accent)] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                          Dedicated Team &amp; Client Portals
                        </h3>
                        <p className="text-sm text-[var(--vz-text-secondary)] mt-0.5">
                          Keep architects, marketers, and stakeholders aligned with organized review
                          links and fast file downloads.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5">
                      <ShieldCheck className="w-5 h-5 text-[var(--vz-accent)] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                          Private Drafts Until You Sign Off
                        </h3>
                        <p className="text-sm text-[var(--vz-text-secondary)] mt-0.5">
                          Work-in-progress stays completely private until your team approves the
                          final version for public launch.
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
                      <span>Explore Technology</span>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <SpatialMediaCard
                    kicker="Share Interactive Spaces"
                    meta={['Branded Link', 'Print QR', 'Instant Switching']}
                    title="Share Unbuilt Spaces in One Click"
                    subtitle="Let clients explore interactive 3D models, tabletop AR, virtual reality, and 360° room tours right inside any browser."
                    image="/images/viztr/xr-webar.jpg"
                    href="/xr-world"
                    actionLabel="Explore XR World"
                    aspectClass="aspect-[16/11] lg:aspect-auto lg:min-h-[460px]"
                    secondaryAction={{
                      label: 'Test Mobile QR',
                      icon: <QrCode className="w-3.5 h-3.5" />,
                      onClick: () =>
                        setQrTarget({
                          title: 'Monolith Cultural Tower — Mobile AR',
                          subtitle:
                            'Scan with any phone camera to project a scale architectural model onto your table.',
                          experiencePath: '/experience/monolith-facade-webar',
                          formatLabel: 'Mobile AR Quick Look',
                        }),
                    }}
                  />
                </div>
              </div>

              {/* Section 10: Upgraded 4-Step Process Cards */}
              <div className="pt-10 border-t border-[var(--vz-border)]">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                      Step-by-Step Delivery
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
                      How We Deliver Every Commission
                    </h3>
                  </div>
                  <Link
                    href="/process"
                    prefetch={false}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap"
                  >
                    <span>See Full Process</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {PROCESS_STAGES.map((stage, idx) => {
                    const StageIcon = STAGE_ICONS[idx % STAGE_ICONS.length];
                    return (
                      <div
                        key={stage.step}
                        className="group p-6 rounded-2xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)]/60 transition-colors flex flex-col justify-between gap-5"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-[var(--vz-accent)]">
                              <StageIcon className="w-4 h-4" />
                            </span>
                            <div className="text-right">
                              <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                                Step {stage.step}
                              </div>
                              <div className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                                {stage.duration}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <h4 className="font-display text-base font-bold text-[var(--vz-text-primary)] leading-snug">
                              {stage.title}
                            </h4>
                            <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                              {stage.summary}
                            </p>
                          </div>
                        </div>

                        <ul className="pt-3 border-t border-[var(--vz-border)] space-y-1.5 text-xs text-[var(--vz-text-tertiary)]">
                          {stage.outputs.map((output) => (
                            <li key={output} className="flex items-center gap-2">
                              <Sparkles className="w-3 h-3 text-[var(--vz-accent)] shrink-0" />
                              <span>{output}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        );

      case 'industry-solutions':
        return <IndustrySolutionsSection key="industry-solutions" />;

      case 'testimonials':
        // Section 8 intentionally hidden on homepage
        return null;

      case 'track-project':
        return <MilestoneTrackerPreview key="track-project" />;

      case 'final-cta':
        return (
          /* Section 13: Full-bleed edge-to-edge architectural CTA band */
          <section
            key="final-cta"
            id="quote-brief"
            className="relative w-full overflow-hidden bg-[#101316] text-[#F3F0E9] py-24 sm:py-32 scroll-mt-24"
          >
            <div className="absolute inset-0 z-0">
              <Image
                src="/images/viztr/studio-animation.jpg"
                alt="Architectural twilight tower commission"
                fill
                sizes="100vw"
                referrerPolicy="no-referrer"
                className="object-cover object-center opacity-45"
              />
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#090d16]/95 via-[#090d16]/80 to-[#090d16]/50"
                aria-hidden="true"
              />
            </div>

            <div className="vz-container relative z-10">
              <div className="max-w-2xl space-y-5">
                <div className="text-sm font-semibold text-[#63D7E8]">
                  Start Your Next Project
                </div>
                <h2 className="font-display vz-section-title font-bold text-[#F3F0E9]">
                  Bring Your Architecture to Life Before Construction Begins
                </h2>
                <p className="text-base sm:text-lg text-[#D6DADF] leading-relaxed">
                  Send your floor plans, schedule, or desired interactive format for a clear quote
                  within 24 hours, or book a quick call with our creative directors.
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
                    href="/contact"
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D6DADF] hover:text-[#63D7E8] transition-colors px-2 py-2 whitespace-nowrap"
                  >
                    <span>Contact Team</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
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
    'service-showcase',
    'portfolio',
    'industry-solutions',
    'platform-process',
    'track-project',
    'final-cta',
  ];

  const orderedFromCMS = (sectionOrder || [])
    .filter((s) => defaultSectionIds.includes(s.id))
    .filter((s) => s.isVisible)
    .map((s) => s.id);

  const configuredIds = new Set((sectionOrder || []).map((s) => s.id));
  const missingDefaults = defaultSectionIds.filter((id) => !configuredIds.has(id));
  let mergedSectionIds: string[];
  if (orderedFromCMS.length > 0 || (sectionOrder && sectionOrder.length > 0)) {
    mergedSectionIds = [...orderedFromCMS];
    for (const id of missingDefaults) {
      if (id === 'service-showcase') {
        const portfolioIdx = mergedSectionIds.indexOf('portfolio');
        if (portfolioIdx >= 0) {
          mergedSectionIds.splice(portfolioIdx, 0, id);
          continue;
        }
      }
      mergedSectionIds.push(id);
    }
  } else {
    mergedSectionIds = defaultSectionIds;
  }

  return (
    <main
      id="viztr-homepage"
      className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]"
    >
      <ProfessionalServiceJsonLd />
      {mergedSectionIds.map((id) => renderSection(id))}
      {qrTarget ? <SpatialQRPopover target={qrTarget} onClose={() => setQrTarget(null)} /> : null}

      {/* Interactive Pop-up 3D Experience Dashboard Modal for Card 1 */}
      {orbitModalProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${orbitModalProject.title} Interactive 3D Orbit`}
          onClick={() => setOrbitModalProject(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-2xl border border-white/15 bg-[#090d16] text-[#F3F0E9] shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-5 py-4 border-b border-white/10 bg-[#0c1220] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-mono text-[#63D7E8] font-semibold">
                  Interactive 3D Orbit · {orbitModalProject.categoryLabel}
                </div>
                <h3 className="font-display text-lg font-bold text-[#F3F0E9] truncate">
                  {orbitModalProject.title}
                </h3>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <Link
                  href={resolveProjectExperiencePath(orbitModalProject)}
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#63D7E8] text-[#090d16] text-xs font-bold hover:bg-[#83E3F1] transition-colors whitespace-nowrap"
                >
                  <span>Full-Screen View</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setOrbitModalProject(null)}
                  aria-label="Close 3D orbit popup"
                  className="w-9 h-9 rounded-lg border border-white/15 bg-white/5 hover:border-[#63D7E8] text-[#D6DADF] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] min-h-[360px] max-h-[75vh] bg-[#090d16]">
              <ArchitecturalSpatialCanvas
                initialMode="twilight"
                renderMode="architectural"
                fallbackImage={orbitModalProject.featuredImage}
                title={orbitModalProject.title}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
