'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Crown, ExternalLink, Globe, X } from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';

export function Phase12EnterprisePanel({ onClose }: { onClose: () => void }) {
  const [studioTitle, setStudioTitle] = useState('Vance Architectural Spatial Studio');
  const [brandColor, setBrandColor] = useState('#63D7E8');
  const [customDomain, setCustomDomain] = useState('tours.vancecapital.ae');
  const [dnsVerified, setDnsVerified] = useState(false);
  const [plan, setPlan] = useState<'Pro Studio' | 'Enterprise Spatial'>('Enterprise Spatial');
  const [storageGb, setStorageGb] = useState(250);

  return (
    <div className="fixed inset-y-12 right-0 w-[420px] max-w-full z-50 bg-[#0d1424] border-l border-white/15 shadow-2xl flex flex-col text-[#F3F0E9]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Crown className="w-4 h-4 text-[#63D7E8]" />
          <span>Phase 12 · Enterprise &amp; White-Label</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* White-Label Branding & Custom Domain */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8] flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>White-Label Custom Domain</span>
          </div>
          <input
            type="text"
            value={studioTitle}
            onChange={(e) => setStudioTitle(e.target.value)}
            placeholder="Studio Title"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
          />
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#929BA4]">Brand Color</span>
            <input
              type="color"
              value={brandColor}
              onChange={(e) => setBrandColor(e.target.value)}
              className="h-7 w-12 rounded bg-transparent cursor-pointer"
            />
          </div>
          <input
            type="text"
            value={customDomain}
            onChange={(e) => {
              setCustomDomain(e.target.value);
              setDnsVerified(false);
            }}
            placeholder="tours.yourdomain.com"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-[#63D7E8] font-mono"
          />
          <div className="text-[11px] font-mono text-[#929BA4]">
            A-Record: Point to <span className="text-white">18.142.178.243</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setDnsVerified(true);
                toast.success(`DNS verified for ${customDomain}`);
              }}
              className="px-3 py-1.5 rounded bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
            >
              Verify Domain
            </button>
            {dnsVerified && (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified
              </span>
            )}
          </div>
        </div>

        {/* Global Cross-Project Media Library */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 flex items-center justify-between">
          <div>
            <div className="font-semibold text-white">Global Media Library</div>
            <div className="text-[11px] text-[#929BA4]">Panoramas, Flat Assets &amp; Albums</div>
          </div>
          <Link
            href="/admin/media"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-[#63D7E8] font-mono"
          >
            <span>Open</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {/* Subscription & Tier Gating */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
            Commercial Subscription Tier
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['Pro Studio', 'Enterprise Spatial'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setPlan(tier)}
                className={`py-1.5 rounded border font-mono cursor-pointer ${
                  plan === tier
                    ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                    : 'bg-[#131314] text-[#D5DDE3] border-white/10'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] text-[#929BA4]">Storage Quota ({storageGb} GB)</span>
            <input
              type="range"
              min={50}
              max={1000}
              step={50}
              value={storageGb}
              onChange={(e) => setStorageGb(Number(e.target.value))}
              className="w-full accent-[#63D7E8]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
