'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search, ArrowRight } from 'lucide-react';
import { FAQ_ITEMS } from '@/data/viztr-catalog';

export default function FAQPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [query, setQuery] = useState<string>('');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(FAQ_ITEMS.map((item) => item.category)))],
    []
  );

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory;
      const textMatch =
        !q ||
        item.q.toLowerCase().includes(q) ||
        item.a.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [selectedCategory, query]);

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* HEADER */}
        <div className="space-y-4">
          <div className="flex items-center gap-x-2.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span className="text-[var(--vz-accent)] font-semibold">Knowledge Base</span>
            <span>·</span>
            <span>Frequently Asked Questions</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            Answers on Services, XR Delivery, and Security
          </h1>

          <p className="text-base text-[var(--vz-text-secondary)] max-w-2xl leading-relaxed">
            Everything architects, developers, and marketing directors ask before commissioning VizTR Studio imagery or XR World experiences.
          </p>
        </div>

        {/* SEARCH & CATEGORY FILTER */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setOpenIndex(0);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] border-[var(--vz-accent)]'
                    : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-[var(--vz-border)] hover:border-[var(--vz-accent)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search questions..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
            />
          </div>
        </div>

        {/* ACCORDION LIST */}
        <div className="divide-y divide-[var(--vz-border)] rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
          {filteredFaqs.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--vz-text-secondary)]">
              No matching answers found. Try a broader term or contact our team directly.
            </div>
          ) : (
            filteredFaqs.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.q} className="transition-colors">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--vz-bg-elevated)]/60 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                        {item.category}
                      </div>
                      <div className="font-display text-base sm:text-lg font-bold text-[var(--vz-text-primary)]">
                        {item.q}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[var(--vz-text-secondary)] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[var(--vz-accent)]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-6 text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* CTA FOOTER CARD */}
        <div className="p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
              Have a project-specific technical question?
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Share your CAD format, target deadline, or XR requirement for a direct response.
            </p>
          </div>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
          >
            <span>Request a Quote</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
