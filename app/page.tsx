'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Box,
  Eye,
  QrCode,
  Layers,
  ShieldCheck,
  CheckCircle2,
  Star,
  Search,
} from 'lucide-react';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import CMSBuilderBlocks from '@/components/site/CMSBuilderBlocks';
import { STUDIO_SERVICES, XR_WORLD_SERVICES, PROCESS_STAGES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import { useCMSStore, sanitizeSafeUrl } from '@/lib/cms-store';

export default function HomePage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [portfolioFilter, setPortfolioFilter] = useState<'all' | 'studio' | 'xr-world'>('all');
  const [trackCode, setTrackCode] = useState('');
  const { openLightbox, openPanorama, openModelViewer } = useAppStore();

  const sectionOrder = useCMSStore((s) => s.themeCustomization.sectionOrder);
  const cmsPackages = useCMSStore((s) => s.packages);
  const cmsTestimonials = useCMSStore((s) => s.testimonials);
  const builderElements = useCMSStore((s) => s.builderElements);

  useEffect(() => {
    setMounted(true);
  }, []);

  const visiblePackages = cmsPackages.filter((pkg) => pkg.status === 'published');
  const visibleTestimonials = cmsTestimonials.filter((t) => t.isVisible);
  const hasVisibleBuilderBlocks = builderElements.some(
    (el) => el.pageId === 'home' && el.isVisible
  );

  const visiblePortfolio = portfolioProjects
    .filter((p) => (portfolioFilter === 'all' ? true : p.division === portfolioFilter))
    .slice(0, 6);

  const orderedSections = sectionOrder.filter((sec) => sec.isVisible);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackCode.trim();
    router.push(cleaned ? `/track-project?id=${encodeURIComponent(cleaned)}` : '/track-project');
  };

  const renderSection = (id: string) => {
    switch (id) {
      case 'hero':
        return (
          <section
            key="hero"
            className="relative min-h-[88vh] flex items-end pt-28 pb-16 sm:pb-24 overflow-hidden bg-[#101316] text-[#F3F0E9]"
          >
            <div className="absolute inset-0 z-0">
              <Image
                src="/images/viztr/hero-pavilion.jpg"
                alt="VizTR Monolithic Concrete & Glass Architectural Pavilion at Blue Hour"
                fill
                priority
                sizes="100vw"
                referrerPolicy="no-referrer"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101316] via-[#101316]/55 to-[#101316]/35" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#101316]/85 via-[#101316]/35 to-transparent" />
            </div>

            <div className="vz-container relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-3xl space-y-6"
              >
                <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#D6DADF]">
                  <span className="text-[#63D7E8] font-semibold">VizTR Studio &amp; XR World</span>
                  <span className="text-white/40" aria-hidden="true">
                    ·
                  </span>
                  <span>Visual · Tech · Reality</span>
                </div>

                <h1 className="font-display vz-hero-title font-bold text-[#F3F0E9]">
                  Architectural Visualization &amp; Spatial Reality, Engineered for Unbuilt Spaces
                </h1>

                <p className="text-base sm:text-lg text-[#D6DADF] max-w-2xl leading-relaxed">
                  We deliver 7 specialized services across 2 divisions—combining Still Renders and
                  Architectural Walkthrough &amp; Animation with browser-native WebXR, WebAR,
                  Virtual Reality, Virtual Tour, and VizSplat.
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
                    href="/portfolio"
                    prefetch={false}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-white/10 backdrop-blur-md text-[#F3F0E9] font-display font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    <span>Explore Selected Works</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </motion.div>
            </div>
          </section>
        );

      case 'proof-strip':
        return (
          <section
            key="proof-strip"
            className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-surface)]"
          >
            <div className="vz-container py-8 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              <div>
                <div className="font-mono text-2xl font-semibold text-[var(--vz-text-primary)] tabular-nums">
                  02 Studio Services
                </div>
                <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)] mt-1">
                  Still Renders (Exterior &amp; Interior) &amp; Walkthrough &amp; Animation
                </p>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-[var(--vz-text-primary)] tabular-nums">
                  05 XR Formats
                </div>
                <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)] mt-1">
                  WebXR, WebAR, Virtual Reality, Virtual Tour &amp; VizSplat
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
          </section>
        );

      case 'studio':
        return (
          <section key="studio" className="py-20 sm:py-28">
            <div className="vz-container space-y-12">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-sm font-semibold text-[var(--vz-accent)]">
                    01. VizTR Studio · 2 Services
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                    Still Renders &amp; Architectural Walkthrough &amp; Animation
                  </h2>
                  <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                    Exterior &amp; Interior Still Renders alongside continuous eye-level
                    walkthroughs and 4K cinema films—crafted for architects, interior studios, and
                    flagship developments.
                  </p>
                </div>

                <Link
                  href="/studio"
                  prefetch={false}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>View Studio Division</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {STUDIO_SERVICES.map((svc, idx) => (
                  <SpatialMediaCard
                    key={svc.id}
                    index={idx}
                    kicker={`${svc.number} · ${svc.divisionLabel}`}
                    meta={[svc.deliveryFormat, svc.turnaround]}
                    title={svc.title}
                    subtitle={svc.subtitle}
                    description={svc.engineOrTool}
                    image={svc.image}
                    href={svc.href}
                    actionLabel="Explore Service"
                    aspectClass="aspect-[16/10]"
                  />
                ))}
              </div>
            </div>
          </section>
        );

      case 'xr-world':
        return (
          <section
            key="xr-world"
            className="py-20 sm:py-28 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)]"
          >
            <div className="vz-container space-y-12">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-sm font-semibold text-[var(--vz-accent)]">
                    02. VizTR XR World · 5 Services
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                    Five Browser-Native Spatial Computing Formats
                  </h2>
                  <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                    Zero app downloads, instant QR distribution, and isolated lightweight
                    viewers—built on PlayCanvas, Marzipano, and the SuperSplat ecosystem.
                  </p>
                </div>

                <Link
                  href="/xr-world"
                  prefetch={false}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Explore XR World</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">
                {XR_WORLD_SERVICES.map((svc, idx) => {
                  const spanClass = idx < 2 ? 'lg:col-span-3' : 'lg:col-span-2';
                  const aspectClass = idx < 2 ? 'aspect-[16/10]' : 'aspect-[4/3]';
                  return (
                    <div key={svc.id} className={spanClass}>
                      <SpatialMediaCard
                        index={idx}
                        kicker={`${svc.number} · ${svc.divisionLabel}`}
                        meta={[svc.deliveryFormat]}
                        title={svc.title}
                        subtitle={svc.subtitle}
                        description={svc.engineOrTool}
                        image={svc.image}
                        href={svc.href}
                        actionLabel="View Format"
                        aspectClass={aspectClass}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'packages':
        if (visiblePackages.length === 0) return null;
        return (
          <section key="packages" className="py-20 sm:py-28">
            <div className="vz-container space-y-12">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-sm font-semibold text-[var(--vz-accent)]">
                    Studio &amp; XR Packages
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                    Fixed-Milestone Visualization Packages
                  </h2>
                  <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                    Transparent deliverables for competition entries, pre-sale launches, and
                    flagship real estate campaigns.
                  </p>
                </div>
                <Link
                  href="/request-quote"
                  prefetch={false}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Build Custom Scope</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {visiblePackages.map((pkg) => {
                  const safeHref = sanitizeSafeUrl(
                    pkg.ctaUrl,
                    `/request-quote?package=${encodeURIComponent(pkg.slug)}`
                  );
                  return (
                    <div
                      key={pkg.id}
                      className={`p-7 rounded-2xl border flex flex-col justify-between gap-6 transition-colors ${
                        pkg.featured
                          ? 'bg-[var(--vz-bg-surface)] border-[var(--vz-accent)]'
                          : 'bg-[var(--vz-bg-surface)] border-[var(--vz-border)]'
                      }`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono">
                          <span className="text-[var(--vz-accent)] font-semibold uppercase tracking-wider">
                            {pkg.division === 'combined' ? 'Studio + XR' : pkg.division}
                          </span>
                          <span className="text-[var(--vz-text-tertiary)]">{pkg.turnaround}</span>
                        </div>
                        <div>
                          <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                            {pkg.name}
                          </h3>
                          <p className="text-xs text-[var(--vz-text-secondary)] mt-1">
                            {pkg.audience}
                          </p>
                          <div className="font-mono text-2xl font-bold text-[var(--vz-text-primary)] mt-3 tabular-nums">
                            {pkg.price}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                            {pkg.billingCadence}
                          </div>
                        </div>
                        <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                          {pkg.summary}
                        </p>
                        <ul className="space-y-2.5 pt-2 border-t border-[var(--vz-border)]">
                          {pkg.deliverables.map((item) => (
                            <li
                              key={item}
                              className="flex items-start gap-2.5 text-sm text-[var(--vz-text-secondary)]"
                            >
                              <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        href={safeHref}
                        prefetch={false}
                        className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-colors ${
                          pkg.featured
                            ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] hover:opacity-90'
                            : 'border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)]'
                        }`}
                      >
                        <span>{pkg.ctaLabel || 'Inquire About Package'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'portfolio':
        return (
          <section
            key="portfolio"
            className="py-20 sm:py-28 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)]"
          >
            <div className="vz-container space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-sm font-semibold text-[var(--vz-accent)]">
                    Selected Portfolio
                  </div>
                  <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                    Recent Architectural &amp; Spatial Commissions
                  </h2>
                  <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
                    Hover any commission for details, launch interactive galleries or 360° previews
                    directly, or open the full architectural case study.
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
                    <span>All {portfolioProjects.length} Projects</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visiblePortfolio.map((project, idx) => (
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
                      project.panorama
                        ? {
                            label: '360° View',
                            icon: <Compass className="w-3.5 h-3.5" />,
                            onClick: () => openPanorama(project.panorama!, project.title),
                          }
                        : project.model3d
                        ? {
                            label: '3D Orbit',
                            icon: <Box className="w-3.5 h-3.5" />,
                            onClick: () => openModelViewer('', project.title),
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
                ))}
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
            className="py-20 sm:py-28 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)]"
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
                          Switch seamlessly between published WebXR, WebAR, Virtual Reality, Virtual
                          Tour, and VizSplat modules from one URL.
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
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] text-sm font-semibold transition-colors"
                    >
                      <span>Open Client Portal</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href="/technology"
                      prefetch={false}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-sm font-semibold text-[var(--vz-text-primary)] transition-colors"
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
                    subtitle="Launch WebXR, WebAR, Virtual Reality, Marzipano Virtual Tours, and VizSplat captures directly from any browser with automatic device fallbacks."
                    image="/images/viztr/xr-webar.jpg"
                    href="/xr-world"
                    actionLabel="Explore Spatial Delivery"
                    aspectClass="aspect-[16/11] lg:aspect-auto lg:min-h-[460px]"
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
                        <span className="text-[var(--vz-accent)] font-semibold">{stage.step}</span>
                        <span>{stage.duration}</span>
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

      case 'testimonials':
        if (visibleTestimonials.length === 0) return null;
        return (
          <section key="testimonials" className="py-20 sm:py-24">
            <div className="vz-container space-y-10">
              <div className="max-w-2xl space-y-2.5">
                <div className="text-sm font-semibold text-[var(--vz-accent)]">
                  Client Perspectives
                </div>
                <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
                  Trusted by Architects &amp; Real Estate Developers
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {visibleTestimonials.map((item) => (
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

                    <footer className="pt-4 border-t border-[var(--vz-border)]">
                      <div className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
                        {item.clientName}
                      </div>
                      <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">
                        {item.role}, {item.company}
                      </div>
                      {item.project && (
                        <div className="text-[11px] font-mono text-[var(--vz-accent)] mt-1">
                          {item.project}
                        </div>
                      )}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>
        );

      case 'track-project':
        return (
          <section
            key="track-project"
            className="py-16 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)]"
          >
            <div className="vz-container">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6 space-y-2.5">
                  <div className="text-xs font-mono uppercase tracking-[0.14em] text-[var(--vz-accent)] font-semibold">
                    Live Commission Tracking
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
                    Track Your Active Visualization Milestones
                  </h2>
                  <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                    Enter your VizTR Project ID to inspect 7-stage progress, clay previews, revision
                    sign-offs, and final 8K or WebXR deliverables.
                  </p>
                </div>

                <div className="lg:col-span-6 space-y-3">
                  <form
                    onSubmit={handleTrackSubmit}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                  >
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={trackCode}
                        onChange={(e) => setTrackCode(e.target.value)}
                        placeholder="Enter Project ID (e.g. VIZTR-DEMO)"
                        aria-label="Project Tracking ID"
                        className="w-full pl-10 pr-4 py-3 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm font-mono text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-display font-bold text-sm hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                    >
                      <span>Track Project</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
                    <span>Interactive samples:</span>
                    <Link
                      href="/track-project?id=OBS-2026"
                      prefetch={false}
                      className="text-[var(--vz-accent)] hover:underline font-semibold"
                    >
                      OBS-2026
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link
                      href="/track-project?id=SOL-2026"
                      prefetch={false}
                      className="text-[var(--vz-accent)] hover:underline font-semibold"
                    >
                      SOL-2026
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link
                      href="/track-project?id=VIZTR-DEMO"
                      prefetch={false}
                      className="text-[var(--vz-accent)] hover:underline font-semibold"
                    >
                      VIZTR-DEMO
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link
                      href="/client-access"
                      prefetch={false}
                      className="text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:underline"
                    >
                      Client Portal →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );

      case 'final-cta':
        return (
          <section key="final-cta" className="py-20 sm:py-24">
            <div className="vz-container">
              <div className="relative overflow-hidden rounded-2xl border border-[var(--vz-border)] bg-[#101316] text-[#F3F0E9] p-10 sm:p-16">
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
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#101316] font-display font-bold text-sm transition-colors"
                    >
                      <span>Request a Quote</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href="/book-consultation"
                      prefetch={false}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-[#F3F0E9] font-display font-semibold text-sm transition-colors"
                    >
                      <span>Book Consultation</span>
                    </Link>
                    <Link
                      href="/pricing"
                      prefetch={false}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D6DADF] hover:text-[#63D7E8] transition-colors px-2 py-2"
                    >
                      <span>View Pricing Tiers</span>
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
    'studio',
    'xr-world',
    'packages',
    'portfolio',
    'platform-process',
    'testimonials',
    'track-project',
    'final-cta',
  ];

  const activeSectionIds = mounted ? orderedSections.map((sec) => sec.id) : defaultSectionIds;

  return (
    <main
      id="viztr-homepage"
      className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]"
    >
      {activeSectionIds.map((id) => renderSection(id))}
    </main>
  );
}
