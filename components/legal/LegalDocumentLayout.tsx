import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

interface LegalDocumentLayoutProps {
  badge: string;
  title: string;
  updatedAt: string;
  summary: string;
  sections: LegalSection[];
}

const LEGAL_LINKS = [
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms-conditions', label: 'Terms' },
  { href: '/cookie-policy', label: 'Cookie Policy' },
  { href: '/dmca-policy', label: 'DMCA Policy' },
  { href: '/compliance', label: 'Compliance Disclosures' },
];

export default function LegalDocumentLayout({
  badge,
  title,
  updatedAt,
  summary,
  sections,
}: LegalDocumentLayoutProps) {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="space-y-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-[var(--vz-accent)]">
            <ShieldCheck className="w-4 h-4" />
            <span>{badge}</span>
            <span className="text-[var(--vz-text-tertiary)]">·</span>
            <span className="text-[var(--vz-text-tertiary)]">Updated {updatedAt}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            {title}
          </h1>

          <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed max-w-2xl">
            {summary}
          </p>
        </div>

        <nav
          aria-label="Legal and compliance pages"
          className="flex flex-wrap items-center gap-2 pb-6 border-b border-[var(--vz-border)]"
        >
          {LEGAL_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-3.5 py-2 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] text-xs font-medium text-[var(--vz-text-secondary)] hover:border-[var(--vz-accent)] hover:text-[var(--vz-text-primary)] transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="space-y-8">
          {sections.map((section) => (
            <section
              key={section.heading}
              className="p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-3"
            >
              <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                {section.heading}
              </h2>
              <div className="space-y-3 text-sm sm:text-base text-[var(--vz-text-secondary)] leading-relaxed">
                {section.paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
