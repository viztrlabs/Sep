'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { Search, Compass, Box, Eye, ArrowRight } from 'lucide-react';
import { CanonicalServiceId, portfolioProjects } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';

const CATEGORY_TABS = [
  { id: 'all', label: 'All Works' },
  { id: 'studio', label: 'Studio' },
  { id: 'xr-world', label: 'XR World' },
  { id: 'still-renders', label: 'Still Renders' },
  { id: 'walkthrough-animation', label: 'Walkthrough & Animation' },
  { id: 'webxr', label: 'WebXR' },
  { id: 'webar', label: 'WebAR' },
  { id: 'virtual-reality', label: 'Virtual Reality' },
  { id: 'virtual-tour', label: 'Virtual Tour' },
  { id: 'vizsplat', label: 'VizSplat' },
];

export default function PortfolioPage() {
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { openLightbox, openPanorama, openModelViewer } = useAppStore();

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return portfolioProjects.filter((p) => {
      const matchesFilter =
        activeFilter === 'all' ||
        p.division === activeFilter ||
        p.serviceId === activeFilter ||
        Boolean(p.secondaryServiceIds?.includes(activeFilter as CanonicalServiceId));

      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.client.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.services.some((s) => s.toLowerCase().includes(q)) ||
        p.tags.some((t) => t.toLowerCase().includes(q));

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, searchQuery]);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* FULL-BLEED PORTFOLIO HERO */}
      <section className="relative w-full min-h-[68vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16">
        <div className="absolute inset-0 z-0">
          <Image
            src={portfolioProjects[0]?.featuredImage || '/images/viztr/hero-pavilion.jpg'}
            alt="VizTR Selected Architectural Portfolio"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0A0D10] via-[#0A0D10]/55 to-[#0A0D10]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 max-w-[1400px] mx-auto w-full px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-4"
          >
            <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">Portfolio Archive</span>
              <span className="text-white/35">·</span>
              <span>{portfolioProjects.length} Curated Commissions</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Selected Architecture &amp; Spatial Case Studies
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Explore museum-grade Still Renders, Architectural Walkthrough &amp; Animation films, PlayCanvas WebXR &amp; WebAR, Virtual Reality, 16K Marzipano Virtual Tours, and VizSplat captures.
            </p>
          </motion.div>
        </div>
      </section>

      {/* FILTER & SEARCH BAR */}
      <section className="sticky top-[72px] z-30 border-b border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]/92 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
            {CATEGORY_TABS.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] border-[var(--vz-accent)]'
                      : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-[var(--vz-border)] hover:border-[var(--vz-accent)] hover:text-[var(--vz-text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search project, city, material..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors"
            />
          </div>
        </div>
      </section>

      {/* FULL-BLEED ANIMATED PORTFOLIO GRID */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        {filteredProjects.length === 0 ? (
          <div className="py-20 text-center rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] space-y-4">
            <p className="text-base text-[var(--vz-text-secondary)]">
              No commissions match your current filter or search term.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setSearchQuery('');
              }}
              className="px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-sm font-bold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {filteredProjects.map((project, idx) => (
              <SpatialMediaCard
                key={project.id}
                index={idx}
                href={`/portfolio/${project.id}`}
                image={project.featuredImage}
                title={project.title}
                subtitle={project.shortDescription}
                description={project.impactMetric}
                kicker={project.categoryLabel}
                meta={[project.location, project.year]}
                actionLabel="Case Study"
                aspectClass="aspect-[4/3]"
                secondaryAction={
                  project.panorama
                    ? {
                        label: '360° Tour',
                        icon: <Compass className="w-3.5 h-3.5" />,
                        onClick: () => openPanorama(project.panorama!, project.title),
                      }
                    : project.model3d
                    ? {
                        label: '3D View',
                        icon: <Box className="w-3.5 h-3.5" />,
                        onClick: () => openModelViewer('', project.title),
                      }
                    : {
                        label: `Gallery (${project.galleryImages.length})`,
                        icon: <Eye className="w-3.5 h-3.5" />,
                        onClick: () =>
                          openLightbox(
                            project.galleryImages.map((url, i) => ({
                              url,
                              title: `${project.title} · View 0${i + 1}`,
                              caption: project.shortDescription,
                              type: 'image' as const,
                            }))
                          ),
                      }
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* BOTTOM CTA */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        <div className="p-8 sm:p-12 rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Commission Work
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Planning an upcoming architectural launch?
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Combine 8K Studio imagery with browser-ready XR World experiences under one streamlined schedule.
            </p>
          </div>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
          >
            <span>Request a Proposal</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
