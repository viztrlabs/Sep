'use client';

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Database,
  Loader2,
  Palette,
  RotateCcw,
  Sparkles,
  Type,
} from 'lucide-react';
import { persistCMSCustomizationToServer, useCMSStore } from '@/lib/cms-store';
import { useAppStore } from '@/lib/store';

interface ThemePreset {
  id: string;
  name: string;
  primary: string;
  accent: string;
  background: string;
}

const STUDIO_THEME_PRESETS: ThemePreset[] = [
  {
    id: 'obsidian-cyan',
    name: 'Obsidian Cyan',
    primary: '#63D7E8',
    accent: '#0B7A8C',
    background: '#101316',
  },
  {
    id: 'warm-brass',
    name: 'Architectural Brass',
    primary: '#E2C391',
    accent: '#B58A4A',
    background: '#121110',
  },
  {
    id: 'alpine-emerald',
    name: 'Alpine Emerald',
    primary: '#34D399',
    accent: '#059669',
    background: '#0D1514',
  },
  {
    id: 'cobalt-blueprint',
    name: 'Cobalt Blueprint',
    primary: '#60A5FA',
    accent: '#2563EB',
    background: '#0C1220',
  },
  {
    id: 'terracotta-studio',
    name: 'Terracotta Clay',
    primary: '#F59E6C',
    accent: '#C25934',
    background: '#161211',
  },
];

interface ThemeTokensPanelProps {
  compact?: boolean;
  onTokensChanged?: () => void;
}

export default function ThemeTokensPanel({
  compact = false,
  onTokensChanged,
}: ThemeTokensPanelProps) {
  const { showToast } = useAppStore();
  const themeCustomization = useCMSStore((s) => s.themeCustomization);
  const updateThemeCustomization = useCMSStore((s) => s.updateThemeCustomization);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const palette = themeCustomization.colorPalette;
  const typography = themeCustomization.typography;

  const updateColor = (key: 'primary' | 'accent' | 'background', value: string) => {
    updateThemeCustomization({
      colorPalette: {
        ...palette,
        [key]: value,
      },
    });
    setSavedNotice(null);
    onTokensChanged?.();
  };

  const applyPreset = (preset: ThemePreset) => {
    updateThemeCustomization({
      colorPalette: {
        primary: preset.primary,
        accent: preset.accent,
        background: preset.background,
      },
    });
    setSavedNotice(null);
    onTokensChanged?.();
    showToast(`Applied ${preset.name} theme tokens`, 'success');
  };

  const handleSaveTokens = async () => {
    setSaving(true);
    const res = await persistCMSCustomizationToServer();
    setSaving(false);
    if (res.ok) {
      setSavedNotice('Tokens persisted to database');
      showToast('Theme tokens saved to database.', 'success');
    } else {
      setSavedNotice('Applied live locally');
      showToast(res.error || 'Applied locally. Sign in as Super Admin to sync DB.', 'info');
    }
  };

  const handleResetPalette = () => {
    applyPreset(STUDIO_THEME_PRESETS[0]);
  };

  return (
    <div
      className={`rounded-lg border border-white/10 bg-[#161A1E] ${
        compact ? 'p-3.5 space-y-4' : 'p-5 space-y-5'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#63D7E8]" />
          <h3 className="font-bold text-sm text-white font-display">
            Theme Tokens &amp; Accents
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetPalette}
            title="Reset to Obsidian Cyan default"
            className="p-1.5 rounded-lg bg-[#101316] border border-white/10 text-zinc-400 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveTokens()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#63D7E8] hover:opacity-90 text-[#101316] text-[11px] font-mono font-bold cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Database className="w-3 h-3" />
            )}
            <span>{saving ? 'Saving...' : 'Save Tokens'}</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Curated Architectural Presets */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-[#63D7E8]" />
          <span>Studio Palette Presets</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {STUDIO_THEME_PRESETS.map((preset) => {
            const isSelected =
              palette.primary.toLowerCase() === preset.primary.toLowerCase() &&
              palette.accent.toLowerCase() === preset.accent.toLowerCase() &&
              palette.background.toLowerCase() === preset.background.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#101316] border-[#63D7E8] text-white'
                    : 'bg-[#101316]/70 border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex items-center -space-x-1 shrink-0">
                    <span
                      className="w-3.5 h-3.5 rounded-md border border-black/40"
                      style={{ backgroundColor: preset.background }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-md border border-black/40"
                      style={{ backgroundColor: preset.primary }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-md border border-black/40"
                      style={{ backgroundColor: preset.accent }}
                    />
                  </span>
                  <span className="text-xs font-medium truncate">{preset.name}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Individual Color Token Pickers */}
      <div className="space-y-3 font-mono text-xs">
        {(
          [
            {
              key: 'primary' as const,
              label: 'Primary Accent Token (--vz-accent)',
              hint: 'Buttons, active links, telemetry highlights',
            },
            {
              key: 'accent' as const,
              label: 'Secondary / Hover Accent (--vz-accent-hover)',
              hint: 'Hover states, secondary badges, gradients',
            },
            {
              key: 'background' as const,
              label: 'Canvas Base Surface (--vz-bg-canvas)',
              hint: 'Primary page backdrop surface',
            },
          ] as const
        ).map((token) => (
          <div key={token.key} className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-300 font-semibold">{token.label}</span>
              <span className="text-[#63D7E8]">{palette[token.key]}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={token.label}
                value={/^#[0-9a-fA-F]{6}$/.test(palette[token.key]) ? palette[token.key] : '#63D7E8'}
                onChange={(e) => updateColor(token.key, e.target.value)}
                className="w-9 h-9 rounded-lg border border-white/15 bg-transparent cursor-pointer shrink-0"
              />
              <input
                type="text"
                aria-label={`${token.label} hex value`}
                value={palette[token.key] ?? ''}
                onChange={(e) => updateColor(token.key, e.target.value)}
                className="flex-1 bg-[#101316] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
              />
            </div>
            {!compact && <p className="text-[10px] text-zinc-500">{token.hint}</p>}
          </div>
        ))}
      </div>

      {/* Typography Tokens */}
      <div className="pt-3 border-t border-white/10 space-y-2.5 font-mono text-xs">
        <div className="text-[11px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-[#63D7E8]" />
          <span>Typography Tokens</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 block">
            <span className="text-[11px] text-zinc-400">Heading Font</span>
            <select
              value={typography.headingFont ?? 'Manrope'}
              onChange={(e) => {
                updateThemeCustomization({
                  typography: { ...typography, headingFont: e.target.value },
                });
                onTokensChanged?.();
              }}
              className="w-full bg-[#101316] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
            >
              <option value="Manrope">Manrope</option>
              <option value="Space Grotesk">Space Grotesk</option>
              <option value="Playfair Display">Playfair Display</option>
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="Outfit">Outfit</option>
              <option value="Syne">Syne</option>
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-[11px] text-zinc-400">Body Font</span>
            <select
              value={typography.bodyFont ?? 'Plus Jakarta Sans'}
              onChange={(e) => {
                updateThemeCustomization({
                  typography: { ...typography, bodyFont: e.target.value },
                });
                onTokensChanged?.();
              }}
              className="w-full bg-[#101316] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
            >
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="Inter">Inter</option>
              <option value="DM Sans">DM Sans</option>
              <option value="Space Mono">Space Mono</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
