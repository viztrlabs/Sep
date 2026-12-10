'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useCMSStore } from '@/lib/cms-store';
import PricingComparisonMatrix from '@/components/landing/PricingComparisonMatrix';
import { OfferCatalogJsonLd } from '@/components/seo';

export default function PackagesPage() {
  const cmsPackages = useCMSStore((s) => s.packages);
  const visiblePackages = useMemo(
    () => (Array.isArray(cmsPackages) ? cmsPackages : []).filter((pkg) => pkg?.status === 'published'),
    [cmsPackages]
  );

  const catalogOffers = useMemo(() => {
    if (visiblePackages.length > 0) {
      return visiblePackages.map((pkg) => ({
        name: pkg.name,
        description: pkg.tagline || pkg.summary || `${pkg.name} fixed-milestone visualization package`,
        price: String(pkg.price || '').replace(/[^0-9.]/g, '') || '4800',
        priceCurrency: 'USD',
        url: `https://viztr.com/packages#${pkg.id}`,
      }));
    }
    return [
      {
        name: 'Studio Launch',
        description: 'Fixed-milestone 8K still renders and architectural competition package',
        price: '4800',
        priceCurrency: 'USD',
        url: 'https://viztr.com/packages',
      },
      {
        name: 'Spatial Showcase',
        description: '4K cinema walkthrough, Interactive WebXR, and Tabletop AR launch suite',
        price: '14500',
        priceCurrency: 'USD',
        url: 'https://viztr.com/packages',
      },
      {
        name: 'Flagship Masterplan',
        description: 'Full-scale masterplan WebXR, Virtual Reality, Virtual Tour, and VizSplat suite',
        price: '26000',
        priceCurrency: 'USD',
        url: 'https://viztr.com/packages',
      },
    ];
  }, [visiblePackages]);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      <OfferCatalogJsonLd offers={catalogOffers} />
      <section className="relative w-full min-h-[60vh] flex items-end overflow-hidden bg-[#101316] text-[#F3F0E9] pt-28 pb-16">
        <div className="absolute inset-0 z-0">
          <Link
            href="/request-quote"
            prefetch={false}
            className="absolute top-8 right-8 px-5 py-2.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <span>Build Custom Scope</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#101316] via-[#101316]/60 to-[#101316]/35"
            aria-hidden="true"
          />
        </div>

        <div className="vz-container relative z-10 max-w-5xl space-y-6">
          <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
            <span className="text-[#63D7E8] font-semibold">Fixed-Milestone Visualization Packages</span>
            <span className="text-white/35" aria-hidden="true">·</span>
            <span>Studio &amp; XR World</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
            Fixed-Milestone Visualization Packages
          </h1>

          <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
            Transparent deliverables for architectural competitions, luxury pre-sale
            launches, and flagship masterplan sales galleries.
          </p>
        </div>
      </section>

      <section className="vz-container py-20 space-y-12">
        <PricingComparisonMatrix packages={visiblePackages} />
      </section>
    </main>
  );
}
