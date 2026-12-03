'use client';

import React, { useState } from 'react';
import { Sliders, Save, RotateCcw, X, Image as ImageIcon } from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';

type PopupIntroMode =
  | {
      kind: 'Image';
      desktopUrl: string;
      mobileUrl: string;
      autoClose: boolean;
      delaySec: number;
      closeLabel: string;
    }
  | {
      kind: 'Video';
      desktopUrl: string;
      mobileUrl: string;
      muted: boolean;
      autoClose: boolean;
      delaySec: number;
    }
  | {
      kind: 'Description Tour';
      tourId: string;
      displayMode: 'Fullscreen' | 'Modal';
    };

export function Phase6ContentPanel({ onClose }: { onClose: () => void }) {
  const [topDeg, setTopDeg] = useState<number | null>(85);
  const [bottomDeg, setBottomDeg] = useState<number | null>(-85);
  const [leftDeg, setLeftDeg] = useState<number | null>(-180);
  const [rightDeg, setRightDeg] = useState<number | null>(180);

  const [zoomMin, setZoomMin] = useState(35);
  const [zoomMax, setZoomMax] = useState(110);

  const [logoEnabled, setLogoEnabled] = useState(true);
  const [logoUrl, setLogoUrl] = useState('/images/viztr-logo.svg');
  const [logoWidth, setLogoWidth] = useState(140);
  const [logoRedirectUrl, setLogoRedirectUrl] = useState('https://viztr.com');
  const [logoPosition, setLogoPosition] = useState<'Top Left' | 'Top Center' | 'Top Right'>(
    'Top Left'
  );

  const [intro, setIntro] = useState<PopupIntroMode>({
    kind: 'Image',
    desktopUrl: '/images/viztr/hero-pavilion.jpg',
    mobileUrl: '/images/viztr/hero-pavilion.jpg',
    autoClose: false,
    delaySec: 6,
    closeLabel: 'Enter Virtual Tour',
  });

  const handleSaveAllBoundaries = () => {
    toast.success('Viewport boundaries, zoom limits, and branding committed.');
  };

  return (
    <div className="fixed inset-y-12 right-0 w-[420px] max-w-full z-50 bg-[#0d1424] border-l border-white/15 shadow-2xl flex flex-col text-[#F3F0E9]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Sliders className="w-4 h-4 text-[#63D7E8]" />
          <span>Phase 6 · Content &amp; Viewport Boundaries</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Limit View */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-3">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
            Limit View (Degrees)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Top (°)', val: topDeg, set: setTopDeg },
              { label: 'Bottom (°)', val: bottomDeg, set: setBottomDeg },
              { label: 'Left (°)', val: leftDeg, set: setLeftDeg },
              { label: 'Right (°)', val: rightDeg, set: setRightDeg },
            ].map((b) => (
              <div key={b.label} className="space-y-1">
                <span className="text-[11px] text-[#929BA4]">{b.label}</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={b.val ?? ''}
                    placeholder="Unset"
                    onChange={(e) =>
                      b.set(e.target.value === '' ? null : Number(e.target.value))
                    }
                    className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => b.set(null)}
                    title={`Clear ${b.label}`}
                    className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[#929BA4] hover:text-white cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Zoom Limits */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#929BA4]">Zoom FOV Limits ({zoomMin}° – {zoomMax}°)</span>
              <button
                type="button"
                onClick={() => {
                  setZoomMin(35);
                  setZoomMax(110);
                }}
                className="inline-flex items-center gap-1 text-[10px] font-mono text-[#63D7E8] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={20}
                max={90}
                value={zoomMin}
                onChange={(e) => setZoomMin(Number(e.target.value))}
                className="px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <input
                type="number"
                min={60}
                max={140}
                value={zoomMax}
                onChange={(e) => setZoomMax(Number(e.target.value))}
                className="px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveAllBoundaries}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save All</span>
          </button>
        </div>

        {/* Branding Assets & Logo Watermark */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" />
              Logo Watermark
            </span>
            <input
              type="checkbox"
              checked={logoEnabled}
              onChange={(e) => setLogoEnabled(e.target.checked)}
              className="accent-[#63D7E8]"
            />
          </div>
          <input
            type="text"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="Logo asset URL"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-white font-mono"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={logoWidth}
              onChange={(e) => setLogoWidth(Number(e.target.value))}
              placeholder="Width (px)"
              className="px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
            />
            <input
              type="text"
              value={logoRedirectUrl}
              onChange={(e) => setLogoRedirectUrl(e.target.value)}
              placeholder="Redirect URL"
              className="px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
            />
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['Top Left', 'Top Center', 'Top Right'] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setLogoPosition(pos)}
                className={`py-1 rounded border text-[10px] font-mono cursor-pointer ${
                  logoPosition === pos
                    ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                    : 'bg-[#131314] text-[#D5DDE3] border-white/10'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        {/* Popup Intro Screen (Discriminated Union) */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
            Popup Intro Screen
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['Image', 'Video', 'Description Tour'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  if (kind === 'Image') {
                    setIntro({
                      kind: 'Image',
                      desktopUrl: '/images/viztr/hero-pavilion.jpg',
                      mobileUrl: '/images/viztr/hero-pavilion.jpg',
                      autoClose: false,
                      delaySec: 6,
                      closeLabel: 'Enter Virtual Tour',
                    });
                  } else if (kind === 'Video') {
                    setIntro({
                      kind: 'Video',
                      desktopUrl: '',
                      mobileUrl: '',
                      muted: true,
                      autoClose: false,
                      delaySec: 8,
                    });
                  } else {
                    setIntro({
                      kind: 'Description Tour',
                      tourId: 'azure-horizon',
                      displayMode: 'Modal',
                    });
                  }
                }}
                className={`py-1 rounded border text-[10px] font-mono cursor-pointer ${
                  intro.kind === kind
                    ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                    : 'bg-[#131314] text-[#D5DDE3] border-white/10'
                }`}
              >
                {kind}
              </button>
            ))}
          </div>

          {intro.kind === 'Image' && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={intro.desktopUrl}
                onChange={(e) => setIntro({ ...intro, desktopUrl: e.target.value })}
                placeholder="Desktop image URL"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <input
                type="text"
                value={intro.closeLabel}
                onChange={(e) => setIntro({ ...intro, closeLabel: e.target.value })}
                placeholder="Close button label"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white"
              />
            </div>
          )}

          {intro.kind === 'Video' && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={intro.desktopUrl}
                onChange={(e) => setIntro({ ...intro, desktopUrl: e.target.value })}
                placeholder="Desktop video URL"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <label className="flex items-center gap-2 text-[#D5DDE3]">
                <input
                  type="checkbox"
                  checked={intro.muted}
                  onChange={(e) => setIntro({ ...intro, muted: e.target.checked })}
                  className="accent-[#63D7E8]"
                />
                <span>Mute video by default</span>
              </label>
            </div>
          )}

          {intro.kind === 'Description Tour' && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <input
                type="text"
                value={intro.tourId}
                onChange={(e) => setIntro({ ...intro, tourId: e.target.value })}
                placeholder="Tour ID"
                className="px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <select
                value={intro.displayMode}
                onChange={(e) =>
                  setIntro({ ...intro, displayMode: e.target.value as 'Fullscreen' | 'Modal' })
                }
                className="px-2 py-1 rounded bg-[#131314] border border-white/10 text-white"
              >
                <option value="Modal">Modal</option>
                <option value="Fullscreen">Fullscreen</option>
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
