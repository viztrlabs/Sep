'use client';

import React, { use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowLeft, Compass, Box, CheckCircle2 } from 'lucide-react';
import { getProjectById, getRelatedProjects } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import ContactForm from '@/components/forms/ContactForm';

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const resolvedParams = use(params);
  const project = getProjectById(resolvedParams.id);

  if (!project) {
    notFound();
  }

  const related = getRelatedProjects(project.id, project.category, 3);
  const { openLightbox, openPanorama, openModelViewer } = useAppStore();

  const initialService =
    project.serviceId === 'still-renders'
      ? 'Still Renders'
      : project.serviceId === 'walkthrough-animation'
      ? 'Architectural Walkthrough & Animation'
      : project.serviceId === 'webar'
      ? 'WebAR'
      : project.serviceId === 'virtual-reality'
      ? 'Virtual Reality'
      : project.serviceId === 'virtual-tour'
      ? 'Virtual Tour'
      : project.serviceId === 'vizsplat'
      ? 'VizSplat'
      : 'WebXR';

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* FULL-BLEED CASE STUDY HERO */}
      <section className="relative min-h-[70vh] flex items-end bg-[#0A0D10] text-[#F3F0E9] overflow-hidden pb-16 pt-28 px-4 sm:px-6 lg:px-8">
        <Image
          src={project.featuredImage}
          alt={project.title}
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

        <div className="relative z-10 max-w-[1400px] mx-auto w-full space-y-5">
          <Link
            href="/portfolio"
            className="inline-flex items-center gap-2 text-xs font-mono text-[#D5DDE3] hover:text-[#63D7E8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portfolio</span>
          </Link>

          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">{project.categoryLabel}</span>
              <span className="text-white/35">·</span>
              <span>{project.location}</span>
              <span className="text-white/35">·</span>
              <span>{project.year}</span>
              <span className="text-white/35">·</span>
              <span>{project.area}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06]">
              {project.title}
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed">
              {project.shortDescription}
            </p>
          </div>
        </div>
      </section>

      {/* PROJECT METADATA BAR */}
      <section className="bg-[var(--vz-bg-surface)] border-b border-[var(--vz-border)] py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1400px] mx-auto grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Client / Developer
            </div>
            <div className="font-semibold text-[var(--vz-text-primary)] mt-1">{project.client}</div>
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Architecture
            </div>
            <div className="font-semibold text-[var(--vz-text-primary)] mt-1">{project.architect}</div>
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Commission Scope
            </div>
            <div className="font-semibold text-[var(--vz-text-primary)] mt-1">
              {project.services.join(' · ')}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Measured Outcome
            </div>
            <div className="font-semibold text-[var(--vz-accent)] mt-1">{project.impactMetric}</div>
          </div>
        </div>
      </section>

      {/* BODY */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto space-y-16">
        {/* INTERACTIVE LAUNCH BAR */}
        {(project.panorama || project.model3d) && (
          <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-accent)]/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                Interactive Spatial Media
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--vz-text-primary)]">
                Launch {project.title} in real time
              </h2>
              <p className="text-sm text-[var(--vz-text-secondary)]">
                Inspect the interactive browser viewer directly without installing external software.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {project.panorama && (
                <button
                  type="button"
                  onClick={() => openPanorama(project.panorama!, project.title)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  <span>Open 360° Tour</span>
                </button>
              )}
              {project.model3d && (
                <button
                  type="button"
                  onClick={() => openModelViewer('', project.title)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  <span>Open Interactive 3D</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* CHALLENGE & SOLUTION */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Architectural Challenge
            </p>
            <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
              Translating design intent prior to build
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{project.challenge}</p>
          </div>

          <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              VizTR Execution
            </p>
            <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
              Calibrated lighting, materials, and spatial delivery
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{project.solution}</p>
          </div>
        </div>

        {/* FULL-BLEED ANIMATED PRODUCTION GALLERY */}
        <div className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                Production Frames
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)] mt-1">
                Visual Gallery
              </h2>
            </div>
            <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
              {project.galleryImages.length} Frames
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {project.galleryImages.map((imgUrl, idx) => (
              <SpatialMediaCard
                key={`${imgUrl}-${idx}`}
                index={idx}
                image={imgUrl}
                title={`${project.title} · View 0${idx + 1}`}
                subtitle={project.location}
                kicker={project.categoryLabel}
                actionLabel="Expand Frame"
                aspectClass="aspect-[4/3]"
                onActionClick={() =>
                  openLightbox(
                    project.galleryImages.map((g, i) => ({
                      url: g,
                      title: `${project.title} · View 0${i + 1}`,
                      caption: project.shortDescription,
                      type: 'image' as const,
                    })),
                    idx
                  )
                }
              />
            ))}
          </div>
        </div>

        {/* DELIVERABLES */}
        <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-4">
          <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
            Delivered Assets
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {project.deliverables.map((del) => (
              <div
                key={del}
                className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)]"
              >
                <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0" />
                <span>{del}</span>
              </div>
            ))}
          </div>
        </div>

        {/* INQUIRE */}
        <div className="max-w-3xl mx-auto p-7 sm:p-10 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Commission Similar Scope
            </p>
            <h3 className="font-display text-2xl font-bold text-[var(--vz-text-primary)]">
              Discuss Your Project With VizTR
            </h3>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Reference <strong className="text-[var(--vz-text-primary)]">{project.title}</strong> to receive a tailored proposal and timeline.
            </p>
          </div>
          <ContactForm initialService={initialService} />
        </div>

        {/* RELATED CASE STUDIES */}
        {related.length > 0 && (
          <div className="space-y-6 pt-10 border-t border-[var(--vz-border)]">
            <h3 className="font-display text-2xl font-bold text-[var(--vz-text-primary)]">
              Related Case Studies
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((rel, idx) => (
                <SpatialMediaCard
                  key={rel.id}
                  index={idx}
                  href={`/portfolio/${rel.id}`}
                  image={rel.featuredImage}
                  title={rel.title}
                  subtitle={rel.shortDescription}
                  kicker={rel.categoryLabel}
                  meta={[rel.location, rel.year]}
                  actionLabel="View Case Study"
                  aspectClass="aspect-[4/3]"
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
