'use client';

import React, { useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  Globe,
  Headset,
  HelpCircle,
  Home,
  Info,
  Layers,
  Map,
  Maximize2,
  MessageSquare,
  Music,
  Palette,
  Play,
  RotateCw,
  Share2,
  Sliders,
  Sparkles,
  Camera,
  Box,
  ZoomIn,
  X,
} from 'lucide-react';

export interface ControlBarItemConfig {
  id: string;
  label: string;
  source: 'lucide' | 'fontawesome';
  visible: boolean;
}

const INITIAL_24_CONTROLS: ControlBarItemConfig[] = [
  { id: 'floorplan', label: 'Floorplan', source: 'lucide', visible: true },
  { id: 'sound', label: 'Sound On/Off', source: 'lucide', visible: true },
  { id: 'autorotate', label: 'Auto-Rotate', source: 'lucide', visible: true },
  { id: 'home', label: 'Home', source: 'lucide', visible: true },
  { id: 'autoscene', label: 'Auto-Change Scene', source: 'lucide', visible: false },
  { id: 'viewmode', label: 'View Mode', source: 'lucide', visible: true },
  { id: 'multistaging', label: 'Multi-Staging', source: 'lucide', visible: true },
  { id: 'gyro', label: 'Gyro', source: 'lucide', visible: true },
  { id: 'vr', label: 'VR', source: 'lucide', visible: true },
  { id: 'fullscreen', label: 'Fullscreen', source: 'lucide', visible: true },
  { id: 'map', label: 'Map', source: 'lucide', visible: true },
  { id: 'sceneinfo', label: 'Scene Info', source: 'lucide', visible: true },
  { id: 'tourinfo', label: 'Tour Info', source: 'lucide', visible: true },
  { id: 'groupplay', label: 'Group Auto-Play', source: 'lucide', visible: false },
  { id: 'snapshot', label: 'Snapshot', source: 'lucide', visible: true },
  { id: 'language', label: 'Multi-Language', source: 'lucide', visible: false },
  { id: 'dollhouse', label: 'Dollhouse', source: 'lucide', visible: true },
  { id: 'compass', label: 'Compass', source: 'lucide', visible: true },
  { id: 'share', label: 'Share', source: 'lucide', visible: true },
  { id: 'leadform', label: 'Lead Form', source: 'lucide', visible: true },
  { id: 'help', label: 'Help', source: 'lucide', visible: false },
  { id: 'zoom', label: 'Zoom In/Out', source: 'lucide', visible: true },
  { id: 'quality', label: 'Quality', source: 'lucide', visible: true },
  { id: 'branding', label: 'Branding', source: 'lucide', visible: true },
];

const CONTROL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  floorplan: Layers,
  sound: Music,
  autorotate: RotateCw,
  home: Home,
  autoscene: Play,
  viewmode: Eye,
  multistaging: Sparkles,
  gyro: Compass,
  vr: Headset,
  fullscreen: Maximize2,
  map: Map,
  sceneinfo: Info,
  tourinfo: Info,
  groupplay: Play,
  snapshot: Camera,
  language: Globe,
  dollhouse: Box,
  compass: Compass,
  share: Share2,
  leadform: MessageSquare,
  help: HelpCircle,
  zoom: ZoomIn,
  quality: Sliders,
  branding: Palette,
};

const THEME_PRESETS = ['Default', 'Default 2.0', 'Solid', 'Wall', 'Base', 'Folio', 'Blank'] as const;

export function ControlBarItemRow({
  item,
  onChange,
}: {
  item: ControlBarItemConfig;
  onChange: (next: ControlBarItemConfig) => void;
}) {
  const Icon = CONTROL_ICONS[item.id] || Sliders;
  return (
    <div className="grid grid-cols-12 items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#090d16] border border-white/10 text-xs">
      <div className="col-span-5 flex items-center gap-2 truncate text-white">
        <Icon className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />
        <span className="truncate">{item.label}</span>
      </div>
      <div className="col-span-5">
        <select
          value={item.source}
          onChange={(e) =>
            onChange({ ...item, source: e.target.value as 'lucide' | 'fontawesome' })
          }
          className="w-full px-1.5 py-1 rounded bg-[#131314] border border-white/10 text-[11px] font-mono text-[#D5DDE3]"
        >
          <option value="lucide">Lucide</option>
          <option value="fontawesome">FontAwesome</option>
        </select>
      </div>
      <div className="col-span-2 flex justify-end">
        <button
          type="button"
          onClick={() => onChange({ ...item, visible: !item.visible })}
          className={`p-1 rounded cursor-pointer ${
            item.visible ? 'text-[#63D7E8]' : 'text-[#52525B]'
          }`}
          title={item.visible ? 'Hide control' : 'Show control'}
        >
          {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}

export function Phase5ThemePanel({ onClose }: { onClose: () => void }) {
  const [controls, setControls] = useState<ControlBarItemConfig[]>(INITIAL_24_CONTROLS);
  const [preset, setPreset] = useState<string>('Default 2.0');
  const [accentColor, setAccentColor] = useState('#63D7E8');
  const [accentOpacity, setAccentOpacity] = useState(90);
  const [secondaryColor, setSecondaryColor] = useState('#0B7A8C');
  const [fontFamily, setFontFamily] = useState('Inter');
  const [blurPx, setBlurPx] = useState(12);

  const [formLayout, setFormLayout] = useState<'Dialog' | 'Panel'>('Dialog');
  const [formPanelSide, setFormPanelSide] = useState<'Left' | 'Right'>('Right');

  const [ctaLayout, setCtaLayout] = useState<'Bubble' | 'List'>('Bubble');
  const [ctaOffset, setCtaOffset] = useState<{
    side: 'left' | 'right';
    offsetX: number;
    offsetBottom: number;
  }>({ side: 'right', offsetX: 24, offsetBottom: 24 });

  return (
    <div className="fixed inset-y-12 right-0 w-[420px] max-w-full z-50 bg-[#0d1424] border-l border-white/15 shadow-2xl flex flex-col text-[#F3F0E9]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Palette className="w-4 h-4 text-[#63D7E8]" />
          <span>Phase 5 · Design &amp; Theming Engine</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Theme Presets */}
        <div className="space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
            Theme Presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {THEME_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPreset(p)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer ${
                  preset === p
                    ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                    : 'bg-[#090d16] text-[#D5DDE3] border-white/10 hover:border-white/30'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Global Tokens */}
        <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#090d16] border border-white/10">
          <label className="space-y-1">
            <span className="text-[11px] text-[#929BA4]">Primary Accent</span>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-full h-8 rounded bg-transparent cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#929BA4]">Secondary Color</span>
            <input
              type="color"
              value={secondaryColor}
              onChange={(e) => setSecondaryColor(e.target.value)}
              className="w-full h-8 rounded bg-transparent cursor-pointer"
            />
          </label>
          <label className="space-y-1 col-span-2">
            <span className="text-[11px] text-[#929BA4]">Accent Opacity ({accentOpacity}%)</span>
            <input
              type="range"
              min={10}
              max={100}
              value={accentOpacity}
              onChange={(e) => setAccentOpacity(Number(e.target.value))}
              className="w-full accent-[#63D7E8]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#929BA4]">Font Family</span>
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
              className="w-full px-2 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
            >
              <option value="Inter">Inter</option>
              <option value="Space Grotesk">Space Grotesk</option>
              <option value="Playfair Display">Playfair Display</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#929BA4]">Overlay Blur ({blurPx}px)</span>
            <input
              type="range"
              min={0}
              max={32}
              value={blurPx}
              onChange={(e) => setBlurPx(Number(e.target.value))}
              className="w-full accent-[#63D7E8]"
            />
          </label>
        </div>

        {/* Form & CTA Setup */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-3">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
            Form &amp; CTA Setup
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[#929BA4]">Form Layout</span>
              <select
                value={formLayout}
                onChange={(e) => setFormLayout(e.target.value as 'Dialog' | 'Panel')}
                className="w-full px-2 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
              >
                <option value="Dialog">Dialog</option>
                <option value="Panel">Panel</option>
              </select>
            </label>
            {formLayout === 'Panel' && (
              <label className="space-y-1">
                <span className="text-[11px] text-[#929BA4]">Panel Position</span>
                <select
                  value={formPanelSide}
                  onChange={(e) => setFormPanelSide(e.target.value as 'Left' | 'Right')}
                  className="w-full px-2 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
                >
                  <option value="Left">Left</option>
                  <option value="Right">Right</option>
                </select>
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
            <label className="space-y-1">
              <span className="text-[11px] text-[#929BA4]">CTA Layout</span>
              <select
                value={ctaLayout}
                onChange={(e) => setCtaLayout(e.target.value as 'Bubble' | 'List')}
                className="w-full px-2 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
              >
                <option value="Bubble">Bubble</option>
                <option value="List">List</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#929BA4]">CTA Side</span>
              <select
                value={ctaOffset.side}
                onChange={(e) =>
                  setCtaOffset((prev) => ({ ...prev, side: e.target.value as 'left' | 'right' }))
                }
                className="w-full px-2 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
              >
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#929BA4]">
                {ctaOffset.side === 'left' ? 'Offset Left (px)' : 'Offset Right (px)'}
              </span>
              <input
                type="number"
                value={ctaOffset.offsetX}
                onChange={(e) =>
                  setCtaOffset((prev) => ({ ...prev, offsetX: Number(e.target.value) }))
                }
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
            </label>
            {ctaOffset.side === 'right' && (
              <label className="space-y-1">
                <span className="text-[11px] text-[#929BA4]">Offset Bottom (px)</span>
                <input
                  type="number"
                  value={ctaOffset.offsetBottom}
                  onChange={(e) =>
                    setCtaOffset((prev) => ({ ...prev, offsetBottom: Number(e.target.value) }))
                  }
                  className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
                />
              </label>
            )}
          </div>
        </div>

        {/* 24-Item Control Bar Matrix */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
              Control Bar Matrix ({controls.length} items)
            </span>
            <span className="text-[10px] font-mono text-[#929BA4]">Category | Source | Show</span>
          </div>
          <div className="space-y-1.5">
            {controls.map((item) => (
              <ControlBarItemRow
                key={item.id}
                item={item}
                onChange={(next) =>
                  setControls((prev) => prev.map((c) => (c.id === next.id ? next : c)))
                }
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
