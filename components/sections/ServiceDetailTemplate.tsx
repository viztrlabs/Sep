'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Eye, Layers } from 'lucide-react';
import { CatalogService, PROCESS_STAGES } from '@/data/viztr-catalog';
import { PortfolioProject } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import ContactForm from '@/components/forms/ContactForm';
import AdaptiveCinemaPlayer, { type CinemaTrack } from '@/components/media/AdaptiveCinemaPlayer';

export interface DisciplineTabOption {
  id: string;
  label: string;
  summary?: string;
}

export interface ServiceHeroAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface ServiceDetailTemplateProps {
  service: CatalogService;
  gallery: {
    image: string;
    title: string;
    caption: string;
    discipline?: string;
  }[];
  disciplineTabs?: DisciplineTabOption[];
  technicalSpecs: {
    label: string;
    detail: string;
  }[];
  budgetGuidelines: {
    label: string;
    value: string;
  }[];
  relatedProjects: PortfolioProject[];
  primaryAction?: ServiceHeroAction;
  secondaryAction?: ServiceHeroAction;
  cinemaShowcaseTracks?: CinemaTrack[];
  cinemaSectionKicker?: string;
  cinemaSectionTitle?: string;
  cinemaSectionSubtitle?: string;
}

export default function ServiceDetailTemplate({
  service,
  gallery,
  disciplineTabs,
  technicalSpecs,
  budgetGuidelines,
  relatedProjects,
  primaryAction,
  secondaryAction,
  cinemaShowcaseTracks,
  cinemaSectionKicker,
  cinemaSectionTitle,
  cinemaSectionSubtitle,
}: ServiceDetailTemplateProps) {
  const { openLightbox } = useAppStore();
  const [activeDiscipline, setActiveDiscipline] = useState<string>('all');

  useEffect(() => {
    if (!disciplineTabs || disciplineTabs.length === 0) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam && disciplineTabs.some((t) => t.id === tabParam)) {
        setActiveDiscipline(tabParam);
      }
    } catch {
      // Ignore query parsing errors in non-browser contexts
    }
  }, [disciplineTabs]);

  const visibleGallery = useMemo(() => {
    if (!disciplineTabs || activeDiscipline === 'all') return gallery;
    const filtered = gallery.filter((item) => item.discipline === activeDiscipline);
    return filtered.length > 0 ? filtered : gallery;
  }, [gallery, disciplineTabs, activeDiscipline]);

  const activeTabMeta = useMemo(() => {
    if (!disciplineTabs || activeDiscipline === 'all') return null;
    return disciplineTabs.find((t) => t.id === activeDiscipline) ?? null;
  }, [disciplineTabs, activeDiscipline]);

  const openGalleryAt = (index: number) => {
    openLightbox(
      visibleGallery.map((item) => ({
        url: item.image,
        title: item.title,
        caption: item.caption,
        type: 'image' as const,
      })),
      index
    );
  };

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* FULL-BLEED ARCHITECTURAL HERO */}
      <section className="relative w-full min-h-[100dvh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16 sm:pb-20">
        <div className="absolute inset-0 z-0">
          <Image
            src={service.image}
            alt={service.title}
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
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-5"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-[#D5DDE3]">
              <Link
                href={service.division === 'xr-world' ? '/xr-world' : '/studio'}
                className="text-[#63D7E8] hover:text-white transition-colors"
              >
                {service.divisionLabel}
              </Link>
              <span className="text-white/35">·</span>
              <span>Service {service.number}</span>
              <span className="text-white/35">·</span>
              <span>{service.turnaround}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9] text-balance">
              {service.title}
            </h1>

            <p className="text-lg sm:text-xl text-[#D9E0E5] font-medium leading-relaxed">
              {service.subtitle}
            </p>

            <p className="text-sm sm:text-base text-[#B7C0C8] leading-relaxed max-w-2xl">
              {service.description}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              {primaryAction?.onClick ? (
                <button
                  type="button"
                  onClick={primaryAction.onClick}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{primaryAction.label}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : primaryAction?.href ? (
                <Link
                  href={primaryAction.href}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{primaryAction.label}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <a
                  href="#service-quote"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Commission {service.shortTitle}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              )}

              {secondaryAction?.onClick ? (
                <button
                  type="button"
                  onClick={secondaryAction.onClick}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Eye className="w-4 h-4 text-[#63D7E8]" />
                  <span>{secondaryAction.label}</span>
                </button>
              ) : secondaryAction?.href ? (
                <Link
                  href={secondaryAction.href}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="w-4 h-4 text-[#63D7E8]" />
                  <span>{secondaryAction.label}</span>
                </Link>
              ) : (
                <Link
                  href="/portfolio"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="w-4 h-4 text-[#63D7E8]" />
                  <span>View Portfolio</span>
                </Link>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* METADATA STRIP */}
      <section className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Production Pipeline
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--vz-text-primary)]">
              {service.engineOrTool}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Master Delivery Format
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--vz-text-primary)]">
              {service.deliveryFormat}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Typical Turnaround
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--vz-accent)]">
              {service.turnaround}
            </div>
          </div>
        </div>
      </section>

      {/* CAPABILITIES & TECHNICAL STANDARD */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                Capabilities &amp; Craft
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
                Built for architectural clarity and commercial impact
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {service.capabilities.map((cap, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex items-start gap-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                  <span className="text-sm text-[var(--vz-text-primary)] leading-relaxed">{cap}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)] mb-3">
                Ideal Applications
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[var(--vz-text-secondary)]">
                {service.useCases.map((uc, idx) => (
                  <React.Fragment key={uc}>
                    {idx > 0 && <span className="text-[var(--vz-text-tertiary)]">·</span>}
                    <span>{uc}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--vz-border)]">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-[var(--vz-accent)]" />
                <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                  Technical Standard
                </h3>
              </div>
              <span className="text-xs font-mono text-[var(--vz-accent)]">{service.deliveryFormat}</span>
            </div>

            <div className="space-y-4">
              {technicalSpecs.map((spec) => (
                <div
                  key={spec.label}
                  className="pb-4 last:pb-0 border-b last:border-b-0 border-[var(--vz-border)]"
                >
                  <div className="text-sm font-semibold text-[var(--vz-text-primary)]">{spec.label}</div>
                  <div className="text-xs text-[var(--vz-text-secondary)] mt-1 leading-relaxed">
                    {spec.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: ADAPTIVE CINEMA PLAYER OR VISUAL STUDY GALLERY */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)]">
        {cinemaShowcaseTracks && cinemaShowcaseTracks.length > 0 ? (
          <div className="space-y-8">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                {cinemaSectionKicker || 'Architectural Cinema Showcase'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vz-text-primary)]">
                {cinemaSectionTitle || 'Walkthrough Films & Motion Sequences'}
              </h2>
              <p className="text-sm text-[var(--vz-text-secondary)]">
                {cinemaSectionSubtitle ||
                  'Use Play, Pause, Previous, Next, Volume, or Mute controls below to preview our motion chapters.'}
              </p>
            </div>

            <AdaptiveCinemaPlayer
              variant="cinema"
              tracks={cinemaShowcaseTracks}
              autoPlay
              initialMuted
              ariaLabel={`${service.title} cinema reel`}
            />
          </div>
        ) : (
          <>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                  Visual Study Gallery
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vz-text-primary)]">
                  Inspect lighting, materiality, and composition
                </h2>
                {activeTabMeta?.summary ? (
                  <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed pt-1">
                    {activeTabMeta.summary}
                  </p>
                ) : (
                  <p className="text-sm text-[var(--vz-text-secondary)]">
                    Select any frame to open the full-screen viewer.
                  </p>
                )}
              </div>

              {disciplineTabs && disciplineTabs.length > 0 && (
                <div
                  role="tablist"
                  aria-label={`Filter ${service.title} gallery`}
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] self-start lg:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeDiscipline === 'all'}
                    onClick={() => setActiveDiscipline('all')}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      activeDiscipline === 'all'
                        ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                        : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                    }`}
                  >
                    All {service.shortTitle}
                  </button>
                  {disciplineTabs.map((tab) => {
                    const active = activeDiscipline === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveDiscipline(tab.id)}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                            : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {visibleGallery.map((item, idx) => {
                const disciplineLabel =
                  disciplineTabs?.find((t) => t.id === item.discipline)?.label ?? service.shortTitle;
                return (
                  <SpatialMediaCard
                    key={`${item.title}-${idx}`}
                    index={idx}
                    image={item.image}
                    title={item.title}
                    subtitle={item.caption}
                    kicker={disciplineLabel}
                    meta={[`Frame 0${idx + 1}`]}
                    actionLabel="Inspect Fullscreen"
                    aspectClass="aspect-[4/3]"
                    onActionClick={() => openGalleryAt(idx)}
                  />
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* DELIVERABLES & BUDGET GUIDELINES */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-5">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                Included Outputs
              </p>
              <h3 className="font-display text-2xl font-bold text-[var(--vz-text-primary)] mt-1">
                Commission Deliverables
              </h3>
            </div>
            <ul className="space-y-3">
              {service.deliverables.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-[var(--vz-text-secondary)]">
                  <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-5">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                Scope Planning
              </p>
              <h3 className="font-display text-2xl font-bold text-[var(--vz-text-primary)] mt-1">
                Indicative Investment &amp; Schedule
              </h3>
            </div>
            <div className="divide-y divide-[var(--vz-border)]">
              {budgetGuidelines.map((row) => (
                <div key={row.label} className="py-3.5 flex items-center justify-between gap-4 text-sm">
                  <span className="text-[var(--vz-text-secondary)]">{row.label}</span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--vz-text-primary)] text-right">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCTION WORKFLOW */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)]">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
            Studio Workflow
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vz-text-primary)] mt-1">
            Four milestone stages tracked in your client portal
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PROCESS_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="p-6 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-3"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[var(--vz-accent)] font-bold">{stage.step}</span>
                <span className="text-[var(--vz-text-tertiary)]">{stage.duration}</span>
              </div>
              <h3 className="font-display text-base font-bold text-[var(--vz-text-primary)]">
                {stage.title}
              </h3>
              <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">{stage.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {/* RELATED CASE STUDIES */}
      {relatedProjects.length > 0 && (
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)]">
          <div className="flex items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                Selected Work
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vz-text-primary)] mt-1">
                Related Case Studies
              </h2>
            </div>
            <Link
              href="/portfolio"
              className="text-sm font-semibold text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1"
            >
              <span>All Projects</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedProjects.map((project, idx) => (
              <SpatialMediaCard
                key={project.id}
                index={idx}
                href={`/portfolio/${project.id}`}
                image={project.featuredImage}
                title={project.title}
                subtitle={project.shortDescription}
                kicker={project.categoryLabel}
                meta={[project.location, project.year]}
                actionLabel="View Case Study"
                aspectClass="aspect-[4/3]"
              />
            ))}
          </div>
        </section>
      )}

      {/* COMMISSION FORM */}
      <section id="service-quote" className="py-20 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto border-t border-[var(--vz-border)]">
        <div className="p-7 sm:p-10 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Start Your Commission
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Request a {service.title} Proposal
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Share your architectural drawings, camera count, or target milestone date for an itemized quote within 24 hours.
            </p>
          </div>
          <ContactForm initialService={service.title} />
        </div>
      </section>
    </main>
  );
}
