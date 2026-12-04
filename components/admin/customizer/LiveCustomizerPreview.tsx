'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ExternalLink,
  Eye,
  Layers,
  Monitor,
  RefreshCw,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
} from 'lucide-react';
import { useCMSStore } from '@/lib/cms-store';
import { useSiteContentDraftStore } from '@/lib/site-content-store';

type DeviceMode = 'desktop' | 'tablet' | 'mobile';
type PreviewMode = 'instant' | 'live-iframe';

const DEVICE_WIDTH: Record<DeviceMode, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

interface LiveCustomizerPreviewProps {
  refreshNonce?: number;
}

export default function LiveCustomizerPreview({
  refreshNonce = 0,
}: LiveCustomizerPreviewProps) {
  const themeCustomization = useCMSStore((s) => s.themeCustomization);
  const content = useSiteContentDraftStore((s) => s.content);
  const updateTextField = useSiteContentDraftStore((s) => s.updateTextField);

  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('instant');
  const [iframeTick, setIframeTick] = useState(0);

  const palette = themeCustomization.colorPalette;
  const visibleSections = themeCustomization.sectionOrder.filter((s) => s.isVisible);
  const hiddenCount = themeCustomization.sectionOrder.length - visibleSections.length;

  const homePage = content.pages.find((p) => p.id === 'home') || content.pages[0];
  const heroSection = homePage?.sections.find((s) => s.id === 'hero') || homePage?.sections[0];
  const textFields = (heroSection?.fields || []).filter((f) => f.kind === 'text');
  const headlineField = textFields[0];
  const subtitleField = textFields[1];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#161A1E] p-4 space-y-4 min-w-0">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-white">
            Immediate Live Preview
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Instant Canvas vs Live Route Iframe */}
          <div className="flex items-center rounded-lg border border-white/10 overflow-hidden bg-[#101316]">
            <button
              type="button"
              onClick={() => setPreviewMode('instant')}
              className={`px-2.5 py-1.5 text-[11px] font-mono cursor-pointer transition-colors ${
                previewMode === 'instant'
                  ? 'bg-[#63D7E8]/20 text-[#63D7E8]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Instant Canvas
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('live-iframe')}
              className={`px-2.5 py-1.5 text-[11px] font-mono cursor-pointer transition-colors ${
                previewMode === 'live-iframe'
                  ? 'bg-[#63D7E8]/20 text-[#63D7E8]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Live Homepage
            </button>
          </div>

          {/* Device Breakpoints */}
          <div className="flex items-center rounded-lg border border-white/10 overflow-hidden bg-[#101316]">
            {(
              [
                ['desktop', Monitor],
                ['tablet', Tablet],
                ['mobile', Smartphone],
              ] as const
            ).map(([mode, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDevice(mode)}
                aria-label={`${mode} preview`}
                title={`${mode} preview`}
                className={`p-1.5 cursor-pointer ${
                  device === mode
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          {previewMode === 'live-iframe' && (
            <button
              type="button"
              onClick={() => setIframeTick((n) => n + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#101316] border border-white/10 text-[11px] font-mono text-[#63D7E8] hover:border-[#63D7E8]/50 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reload</span>
            </button>
          )}

          <a
            href="/?cms-preview=1"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#101316] border border-white/10 text-[11px] font-mono text-zinc-300 hover:text-white"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Open</span>
          </a>
        </div>
      </div>

      {/* Quick Inline Content Editor */}
      {homePage && heroSection && headlineField && headlineField.kind === 'text' && (
        <div className="rounded-xl border border-white/10 bg-[#101316] p-3 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5 text-[#63D7E8]">
              <Type className="w-3.5 h-3.5" />
              <span>Live Content Quick-Edit ({heroSection.name})</span>
            </span>
            <span>Updates preview immediately</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[10px] font-mono text-zinc-500">{headlineField.label}</span>
              <input
                type="text"
                value={headlineField.value}
                onChange={(e) =>
                  updateTextField(homePage.id, heroSection.id, headlineField.id, e.target.value)
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#161A1E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
              />
            </label>
            {subtitleField && subtitleField.kind === 'text' && (
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-zinc-500">{subtitleField.label}</span>
                <input
                  type="text"
                  value={subtitleField.value}
                  onChange={(e) =>
                    updateTextField(homePage.id, heroSection.id, subtitleField.id, e.target.value)
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#161A1E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
                />
              </label>
            )}
          </div>
        </div>
      )}

      {/* Responsive Preview Viewport */}
      <div
        className="mx-auto transition-all duration-300"
        style={{ width: DEVICE_WIDTH[device], maxWidth: '100%' }}
      >
        {previewMode === 'instant' ? (
          <div
            className="rounded-xl border overflow-hidden transition-colors duration-200"
            style={{
              backgroundColor: palette.background,
              borderColor: `${palette.primary}38`,
              fontFamily: themeCustomization.typography.bodyFont,
            }}
          >
            {/* Preview Top Navigation Bar */}
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
              style={{ borderColor: `${palette.primary}24` }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: palette.primary }}
                />
                <span
                  className="text-sm font-bold tracking-tight text-white"
                  style={{ fontFamily: themeCustomization.typography.headingFont }}
                >
                  VizTR Studio
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold"
                  style={{
                    backgroundColor: palette.primary,
                    color: '#101316',
                  }}
                >
                  Request a Quote
                </span>
              </div>
            </div>

            {/* Live Hero & Token Specimen */}
            <div className="p-6 space-y-5">
              <div className="space-y-3">
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border"
                  style={{
                    color: palette.primary,
                    borderColor: `${palette.primary}45`,
                    backgroundColor: `${palette.primary}15`,
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{themeCustomization.layoutMode}</span>
                </div>

                <h2
                  className="text-xl sm:text-2xl font-bold text-[#F3F0E9] leading-tight"
                  style={{ fontFamily: themeCustomization.typography.headingFont }}
                >
                  {headlineField && headlineField.kind === 'text' && headlineField.value
                    ? headlineField.value
                    : 'Architectural Visualization & Interactive Spatial Worlds'}
                </h2>

                <p className="text-xs sm:text-sm text-[#B8C2CC] leading-relaxed max-w-xl">
                  {subtitleField && subtitleField.kind === 'text' && subtitleField.value
                    ? subtitleField.value
                    : 'Real-time token and layout preview reflecting your exact palette, typography, and active homepage modules.'}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <span
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors"
                    style={{
                      backgroundColor: palette.primary,
                      color: '#101316',
                    }}
                  >
                    <span>Primary CTA</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border"
                    style={{
                      borderColor: palette.accent,
                      color: palette.primary,
                      backgroundColor: `${palette.accent}24`,
                    }}
                  >
                    Secondary Accent Action
                  </span>
                </div>
              </div>

              {/* Dynamic Homepage Section Flow Preview */}
              <div
                className="pt-4 border-t space-y-2.5"
                style={{ borderColor: `${palette.primary}24` }}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span
                    className="inline-flex items-center gap-1.5 font-semibold"
                    style={{ color: palette.primary }}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Live Homepage Section Flow ({visibleSections.length} active)</span>
                  </span>
                  {hiddenCount > 0 && (
                    <span className="text-zinc-400">{hiddenCount} hidden from layout</span>
                  )}
                </div>

                {visibleSections.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-white/15 text-center text-xs text-zinc-400">
                    All sections are currently hidden. Toggle any section visible to render it here.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {visibleSections.map((section, idx) => (
                      <motion.div
                        key={section.id}
                        layout
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.03)',
                          borderColor: idx === 0 ? `${palette.primary}55` : 'rgba(255,255,255,0.08)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${palette.primary}20`,
                              color: palette.primary,
                            }}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div
                              className="text-xs font-semibold text-white truncate"
                              style={{ fontFamily: themeCustomization.typography.headingFont }}
                            >
                              {section.name}
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {section.description}
                            </div>
                          </div>
                        </div>
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-mono shrink-0"
                          style={{ color: palette.primary }}
                        >
                          <Eye className="w-3 h-3" />
                          <span>Live</span>
                        </span>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <iframe
            key={`customizer-iframe-${refreshNonce}-${iframeTick}`}
            src="/?cms-preview=1"
            title="Live Homepage Customizer Preview"
            className="w-full h-[640px] rounded-xl border border-white/10 bg-[#101316]"
          />
        )}
      </div>
    </div>
  );
}
