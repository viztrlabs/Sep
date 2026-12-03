'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Compass,
  Home,
  Megaphone,
  Hotel,
  AlertCircle,
  Sparkles,
  TrendingUp,
  ArrowRight,
  Layers,
} from 'lucide-react';

interface IndustrySpec {
  id: string;
  label: string;
  icon: React.ElementType;
  title: string;
  challenge: string;
  solution: string;
  commercialImpact: string;
  ctaLabel: string;
  ctaHref: string;
  xrWorldAnchor: string;
}

const INDUSTRIES: IndustrySpec[] = [
  {
    id: 'real-estate',
    label: 'REAL ESTATE DEVELOPERS',
    icon: Building2,
    title: 'Real Estate Developers',
    challenge: 'Struggling to sell off-plan luxury residences before physical construction begins.',
    solution: 'Hyper-realistic interactive walkthroughs and 360° virtual tours for sales centers.',
    commercialImpact: 'Accelerate pre-sales cycles and secure early high-yield deposits.',
    ctaLabel: 'Launch 360° Virtual Tour Showcase',
    ctaHref: '/virtual-tour/obsidian-pavilion-tour',
    xrWorldAnchor: '/xr-world#virtual-tour',
  },
  {
    id: 'architects',
    label: 'ARCHITECTS & DESIGN STUDIOS',
    icon: Compass,
    title: 'Architects & Design Studios',
    challenge: 'Miscommunicating complex spatial designs and lighting intent through static 2D drawings.',
    solution: 'Physically accurate 8K spectral lighting passes, clay models, and interactive WebXR spatial review.',
    commercialImpact: 'Shorten design revision rounds by up to 60% and secure immediate client consensus.',
    ctaLabel: 'Launch Interactive WebXR 3D Orbit',
    ctaHref: '/xr-world/webxr',
    xrWorldAnchor: '/xr-world#webxr',
  },
  {
    id: 'interior',
    label: 'INTERIOR DESIGNERS',
    icon: Home,
    title: 'Interior Designers',
    challenge: 'Difficulties conveying custom millwork details, material palettes, and twilight illumination.',
    solution: 'Staged cinematic walkthroughs paired with interactive material and finishes switchers.',
    commercialImpact: 'Increase FF&E package approvals and eliminate client procurement doubts.',
    ctaLabel: 'Explore 4K Cinema & Stills',
    ctaHref: '/studio',
    xrWorldAnchor: '/xr-world#cinema',
  },
  {
    id: 'marketers',
    label: 'PROPERTY MARKETERS',
    icon: Megaphone,
    title: 'Property Marketers & Brokers',
    challenge: 'Low conversion rates and buyer engagement on static listings and generic PDF brochures.',
    solution: 'Branded experience URLs with zero-install WebAR tabletop models and interactive 360° tours.',
    commercialImpact: 'Generate up to 4x longer session engagement and 42% higher qualified reservations.',
    ctaLabel: 'Test Tabletop WebAR Simulator',
    ctaHref: '/xr-world/webar',
    xrWorldAnchor: '/xr-world#webar',
  },
  {
    id: 'hospitality',
    label: 'ENTERPRISE & HOSPITALITY',
    icon: Hotel,
    title: 'Enterprise & Hospitality Brands',
    challenge: 'Securing multi-million dollar capital investment and corporate brand licensing off blueprints.',
    solution: 'Human-scale 1:1 VR headset simulations and photorealistic Gaussian Splat captures.',
    commercialImpact: 'De-risk massive capital expenditures and expedite sovereign wealth board approvals.',
    ctaLabel: 'Launch SparkJS 2.0 VizSplat Twin',
    ctaHref: '/xr-world/vizsplat/obsidian-pavilion',
    xrWorldAnchor: '/xr-world#vizsplat',
  },
];

export default function IndustrySolutionsSection() {
  const [activeTab, setActiveTab] = useState<string>(INDUSTRIES[0].id);
  const current = INDUSTRIES.find((ind) => ind.id === activeTab) || INDUSTRIES[0];
  const IconComponent = current.icon;

  return (
    <section
      id="industry-solutions"
      className="relative w-full py-24 px-6 md:px-12 bg-neutral-950 border-t border-white/5 overflow-hidden select-none"
    >
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              VERTICAL SPECIALIZATION
            </div>
            <h2 className="text-3xl md:text-5xl font-light text-white tracking-tight">
              Built For Your Industry
            </h2>
          </div>
          <p className="text-neutral-400 text-sm md:text-base max-w-md font-light leading-relaxed">
            Solving key commercialization and presentation hurdles across the built environment spectrum.
          </p>
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {INDUSTRIES.map((ind) => {
            const TabIcon = ind.icon;
            const isActive = ind.id === activeTab;
            return (
              <button
                key={ind.id}
                type="button"
                onClick={() => setActiveTab(ind.id)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all duration-200 border cursor-pointer ${
                  isActive
                    ? 'bg-cyan-500/15 border-cyan-400/80 text-cyan-300 shadow-[0_0_20px_rgba(38,208,206,0.2)]'
                    : 'bg-neutral-900/60 border-white/5 text-neutral-400 hover:text-white hover:border-white/20'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5" />
                <span>{ind.label}</span>
              </button>
            );
          })}
        </div>

        {/* Detailed Industry Specification Card */}
        <div className="rounded-2xl border border-white/10 bg-neutral-900/40 backdrop-blur-xl p-8 md:p-12 space-y-8">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <IconComponent className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-mono text-cyan-400 tracking-wider uppercase block">
                INDUSTRY SPECIFICATION
              </span>
              <h3 className="text-xl md:text-2xl font-normal text-white">
                {current.title}
              </h3>
            </div>
          </div>

          {/* Three-Column Breakdown Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
            {/* The Challenge */}
            <div className="p-6 rounded-xl bg-black/40 border border-white/5 space-y-3">
              <div className="flex items-center gap-2 text-rose-400/90 text-xs font-mono tracking-wider uppercase">
                <AlertCircle className="w-4 h-4" />
                THE CHALLENGE
              </div>
              <p className="text-sm font-light text-neutral-300 leading-relaxed">
                {current.challenge}
              </p>
            </div>

            {/* VizTR Solution */}
            <div className="p-6 rounded-xl bg-cyan-950/20 border border-cyan-500/20 space-y-3">
              <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono tracking-wider uppercase">
                <Sparkles className="w-4 h-4" />
                VIZTR SOLUTION
              </div>
              <p className="text-sm font-light text-neutral-200 leading-relaxed">
                {current.solution}
              </p>
            </div>

            {/* Commercial Impact */}
            <div className="p-6 rounded-xl bg-emerald-950/20 border border-emerald-500/20 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono tracking-wider uppercase">
                <TrendingUp className="w-4 h-4" />
                COMMERCIAL IMPACT
              </div>
              <p className="text-sm font-light text-neutral-200 leading-relaxed">
                {current.commercialImpact}
              </p>
            </div>
          </div>

          {/* Direct Showcase & XR World Dashboard CTAs */}
          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
            <Link
              href={current.ctaHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-neutral-950 font-mono text-xs font-bold uppercase tracking-wider transition-colors"
            >
              <span>{current.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href={current.xrWorldAnchor}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 hover:text-white font-mono text-xs uppercase tracking-wider transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>Preview in XR World Dashboard</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
