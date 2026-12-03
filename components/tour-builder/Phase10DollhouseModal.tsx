'use client';

import React, { useMemo, useState } from 'react';
import { Box, Sparkles, X } from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';

export function Phase10DollhouseModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [transformMode, setTransformMode] = useState<'W' | 'E' | 'R'>('W');

  const [perspective, setPerspective] = useState('Isometric');
  const [renderStyle, setRenderStyle] = useState('Photoreal');
  const [colorScheme, setColorScheme] = useState('Warm Limestone & Obsidian');
  const [detailLevel, setDetailLevel] = useState('High');
  const [decor, setDecor] = useState(true);
  const [furniture, setFurniture] = useState(true);
  const [shadows, setShadows] = useState(true);

  const compiledPrompt = useMemo(() => {
    const extras = [
      decor ? 'luxury architectural decor' : '',
      furniture ? 'bespoke realistic furniture' : '',
      shadows ? 'natural global illumination shadows' : '',
    ]
      .filter(Boolean)
      .join(', ');
    return `3D Floorplan, ${perspective} view, ${renderStyle} architectural rendering, ${colorScheme} palette, ${detailLevel} detail level, ${extras}.`;
  }, [perspective, renderStyle, colorScheme, detailLevel, decor, furniture, shadows]);

  const [promptText, setPromptText] = useState('');
  const activePrompt = promptText || compiledPrompt;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#0d1424] text-[#F3F0E9] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Box className="w-4 h-4 text-[#63D7E8]" />
            <span>Phase 10 · 3D Dollhouse Reconstruction &amp; AI Floorplan Maker</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/10 overflow-y-auto p-5 gap-5 text-xs">
          {/* Dollhouse 4-Step Wizard & Multi-Room Assembly */}
          <div className="space-y-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
              Scene 3D Reconstruction Wizard (Step {step}/4)
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[
                { id: 1, label: '1. Vertical' },
                { id: 2, label: '2. Geometry' },
                { id: 3, label: '3. Bake' },
                { id: 4, label: '4. Saved' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id as 1 | 2 | 3 | 4)}
                  className={`py-1.5 rounded border text-[10px] font-mono cursor-pointer ${
                    step === s.id
                      ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                      : 'bg-[#090d16] text-[#D5DDE3] border-white/10'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="p-3.5 rounded-xl bg-[#090d16] border border-white/10 space-y-2">
              {step === 1 && <p>Double-click panorama to set floor &amp; ceiling baseline points.</p>}
              {step === 2 && <p>Draw boundary polygon with union/subtract &amp; rotation snapping.</p>}
              {step === 3 && (
                <div className="space-y-1 font-mono text-[#63D7E8]">
                  <div>Cyan Wireframe Projection Active</div>
                  <div className="text-[#929BA4]">Surfaces: 14 · Est. Texture: 2048×2048</div>
                </div>
              )}
              {step === 4 && (
                <div className="flex items-center justify-between">
                  <span className="text-emerald-300 font-mono">Scene mesh committed ✓</span>
                  <button
                    type="button"
                    onClick={() => toast.success('Dollhouse mesh saved.')}
                    className="px-2.5 py-1 rounded bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="font-mono text-[11px] text-[#63D7E8]">Multi-Room 3D Assembly</div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { k: 'W', label: 'Move (W)' },
                    { k: 'E', label: 'Rotate (E)' },
                    { k: 'R', label: 'Scale (R)' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.k}
                    type="button"
                    onClick={() => setTransformMode(m.k)}
                    className={`px-2.5 py-1 rounded border font-mono cursor-pointer ${
                      transformMode === m.k
                        ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                        : 'bg-[#090d16] text-[#D5DDE3] border-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => toast.info('Matched all room heights.')}
                  className="px-2.5 py-1 rounded bg-[#090d16] border border-white/10 text-white cursor-pointer"
                >
                  Match All Heights
                </button>
                <button
                  type="button"
                  onClick={() => toast.info('Aligned all floor planes.')}
                  className="px-2.5 py-1 rounded bg-[#090d16] border border-white/10 text-white cursor-pointer"
                >
                  Align Floors
                </button>
                <button
                  type="button"
                  onClick={() => toast.success('Dollhouse published to viewer.')}
                  className="px-2.5 py-1 rounded bg-emerald-400 text-[#090d16] font-bold cursor-pointer"
                >
                  Publish Dollhouse
                </button>
              </div>
            </div>
          </div>

          {/* AI Floorplan Prompt Engine */}
          <div className="lg:pl-5 space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Floorplan Prompt Engine</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={perspective}
                onChange={(e) => {
                  setPromptText('');
                  setPerspective(e.target.value);
                }}
                className="px-2 py-1.5 rounded bg-[#090d16] border border-white/10 text-white"
              >
                <option value="Isometric">Isometric</option>
                <option value="Top-Down">Top-Down</option>
              </select>
              <select
                value={renderStyle}
                onChange={(e) => {
                  setPromptText('');
                  setRenderStyle(e.target.value);
                }}
                className="px-2 py-1.5 rounded bg-[#090d16] border border-white/10 text-white"
              >
                <option value="Photoreal">Photoreal</option>
                <option value="Architectural Clay">Architectural Clay</option>
              </select>
              <input
                type="text"
                value={colorScheme}
                onChange={(e) => {
                  setPromptText('');
                  setColorScheme(e.target.value);
                }}
                className="px-2 py-1.5 rounded bg-[#090d16] border border-white/10 text-white"
              />
              <select
                value={detailLevel}
                onChange={(e) => {
                  setPromptText('');
                  setDetailLevel(e.target.value);
                }}
                className="px-2 py-1.5 rounded bg-[#090d16] border border-white/10 text-white"
              >
                <option value="High">High Detail</option>
                <option value="Ultra">Ultra Detail</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-3 text-[#D5DDE3]">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={decor} onChange={(e) => setDecor(e.target.checked)} className="accent-[#63D7E8]" />
                <span>Decor</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={furniture} onChange={(e) => setFurniture(e.target.checked)} className="accent-[#63D7E8]" />
                <span>Realistic Furniture</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={shadows} onChange={(e) => setShadows(e.target.checked)} className="accent-[#63D7E8]" />
                <span>Natural Shadows</span>
              </label>
            </div>
            <textarea
              rows={4}
              value={activePrompt}
              onChange={(e) => setPromptText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#090d16] border border-[#63D7E8]/40 text-[#D5DDE3] font-mono"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
