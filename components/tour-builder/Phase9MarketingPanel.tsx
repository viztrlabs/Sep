'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Code2, Globe, Plus, Trash2, X } from 'lucide-react';

interface ScriptPair {
  id: string;
  name: string;
  code: string;
}

export function Phase9MarketingPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'seo' | 'analytics' | 'scripts'>('seo');
  const [seoTitle, setSeoTitle] = useState('Azure Horizon Penthouse — 360° Virtual Tour');
  const [seoDesc, setSeoDesc] = useState(
    'Explore the 8K architectural virtual tour of Azure Horizon Penthouse with interactive floorplan and spatial hotspots.'
  );
  const [seoSlug, setSeoSlug] = useState('/experience/azure-horizon-tour');
  const [gaId, setGaId] = useState('G-VIZTR2026X');

  const [scripts, setScripts] = useState<ScriptPair[]>([
    { id: 'sc-1', name: 'Intercom Concierge', code: '<script src="https://widget.intercom.io/..." />' },
  ]);
  const [newScriptName, setNewScriptName] = useState('');
  const [newScriptCode, setNewScriptCode] = useState('');

  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [watermarkPos, setWatermarkPos] = useState<'Bottom Left' | 'Bottom Right'>('Bottom Right');

  const gaType = useMemo(() => {
    if (/^G-[A-Z0-9]{6,}$/i.test(gaId.trim())) return 'GA4 (G-XXXXXXXXXX)';
    if (/^UA-\d{4,}-\d+$/i.test(gaId.trim())) return 'Universal Analytics (UA-XXXXXXXXX-Y)';
    return 'Unrecognized format';
  }, [gaId]);

  const suggestions = [
    { label: 'Custom SEO Title configured', ok: seoTitle.trim().length >= 20 },
    { label: 'Unique copyright & meta description', ok: seoDesc.trim().length >= 60 },
    { label: 'Optimized canonical slug', ok: /^\/[a-z0-9-/]+$/i.test(seoSlug.trim()) },
  ];

  return (
    <div className="fixed inset-y-12 right-0 w-[440px] max-w-full z-50 bg-[#0d1424] border-l border-white/15 shadow-2xl flex flex-col text-[#F3F0E9]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <BarChart3 className="w-4 h-4 text-[#63D7E8]" />
          <span>Phase 9 · Marketing &amp; Analytics Suite</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 pt-3 flex gap-1.5 border-b border-white/10 pb-2.5 text-[11px] font-mono">
        {(
          [
            { id: 'seo', label: 'SEO Preview' },
            { id: 'analytics', label: 'Analytics' },
            { id: 'scripts', label: 'Scripts & Watermark' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
              tab === t.id
                ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                : 'bg-[#090d16] text-[#D5DDE3] border-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {tab === 'seo' && (
          <>
            <div className="p-3.5 rounded-xl bg-[#090d16] border border-white/10 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] text-[#929BA4]">
                <Globe className="w-3.5 h-3.5 text-[#63D7E8]" />
                <span>https://viztr.com{seoSlug}</span>
              </div>
              <div className="text-sm font-semibold text-[#8ab4f8]">{seoTitle}</div>
              <div className="text-[11px] text-[#bdc1c6] leading-relaxed">{seoDesc}</div>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="SEO Title"
                className="w-full px-2.5 py-1.5 rounded bg-[#090d16] border border-white/10 text-white"
              />
              <textarea
                rows={2}
                value={seoDesc}
                onChange={(e) => setSeoDesc(e.target.value)}
                placeholder="SEO Description"
                className="w-full px-2.5 py-1.5 rounded bg-[#090d16] border border-white/10 text-white"
              />
              <input
                type="text"
                value={seoSlug}
                onChange={(e) => setSeoSlug(e.target.value)}
                placeholder="/experience/..."
                className="w-full px-2.5 py-1.5 rounded bg-[#090d16] border border-white/10 text-[#63D7E8] font-mono"
              />
            </div>

            <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-1.5">
              <div className="font-mono text-[11px] text-[#63D7E8]">3 Optimization Suggestions</div>
              {suggestions.map((s) => (
                <div key={s.label} className="flex items-center gap-2 text-[11px]">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${s.ok ? 'text-emerald-400' : 'text-amber-400'}`} />
                  <span className={s.ok ? 'text-[#D5DDE3]' : 'text-amber-200'}>{s.label}</span>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#63D7E8]">Google Analytics ID</span>
                <span className="text-[10px] font-mono text-emerald-300">{gaType}</span>
              </div>
              <input
                type="text"
                value={gaId}
                onChange={(e) => setGaId(e.target.value)}
                placeholder="G-XXXXXXXXXX or UA-XXXXXXXXX-Y"
                className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
            </div>
          </>
        )}

        {tab === 'analytics' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Unique Visitors', val: '4,820' },
                { label: 'Total Visits', val: '7,140' },
                { label: 'Page Views', val: '18,920' },
                { label: 'Time on Page', val: '3m 42s' },
                { label: 'Visit Duration', val: '4m 18s' },
              ].map((m) => (
                <div key={m.label} className="p-2.5 rounded-xl bg-[#090d16] border border-white/10">
                  <div className="text-[10px] font-mono text-[#929BA4]">{m.label}</div>
                  <div className="text-base font-display font-bold text-white mt-0.5">{m.val}</div>
                </div>
              ))}
            </div>

            {/* Traffic Line Chart */}
            <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2">
              <div className="font-mono text-[11px] text-[#63D7E8]">Daily Traffic</div>
              <svg viewBox="0 0 280 70" className="w-full h-16">
                <polyline
                  fill="none"
                  stroke="#63D7E8"
                  strokeWidth="2.5"
                  points="0,58 45,48 90,52 135,32 180,36 225,18 280,12"
                />
              </svg>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                { title: 'Top Pages', rows: ['Penthouse Living (42%)', 'Rooftop Pool (28%)'] },
                { title: 'Top Sources', rows: ['Direct QR (48%)', 'LinkedIn (29%)'] },
                { title: 'Top Countries', rows: ['UAE (44%)', 'UK (26%)'] },
                { title: 'Top Devices', rows: ['Desktop (58%)', 'Mobile (42%)'] },
              ].map((tbl) => (
                <div key={tbl.title} className="p-2.5 rounded-xl bg-[#090d16] border border-white/10 space-y-1">
                  <div className="font-mono text-[#63D7E8]">{tbl.title}</div>
                  {tbl.rows.map((r) => (
                    <div key={r} className="text-[#D5DDE3] truncate">{r}</div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'scripts' && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
              <div className="font-mono text-[11px] text-[#63D7E8] flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5" />
                <span>Third-Party Script Injection</span>
              </div>
              {scripts.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#131314] border border-white/10">
                  <span className="truncate text-white">{s.name}</span>
                  <button
                    type="button"
                    onClick={() => setScripts((prev) => prev.filter((item) => item.id !== s.id))}
                    className="text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <input
                type="text"
                value={newScriptName}
                onChange={(e) => setNewScriptName(e.target.value)}
                placeholder="Script Name"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white"
              />
              <input
                type="text"
                value={newScriptCode}
                onChange={(e) => setNewScriptCode(e.target.value)}
                placeholder="<script>...</script>"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newScriptName.trim()) return;
                  setScripts((prev) => [
                    ...prev,
                    { id: `sc-${Date.now()}`, name: newScriptName.trim(), code: newScriptCode },
                  ]);
                  setNewScriptName('');
                  setNewScriptCode('');
                }}
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Script
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2">
              <label className="flex items-center justify-between text-white">
                <span>Snapshot Watermark</span>
                <input
                  type="checkbox"
                  checked={watermarkEnabled}
                  onChange={(e) => setWatermarkEnabled(e.target.checked)}
                  className="accent-[#63D7E8]"
                />
              </label>
              <select
                value={watermarkPos}
                onChange={(e) => setWatermarkPos(e.target.value as 'Bottom Left' | 'Bottom Right')}
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white"
              >
                <option value="Bottom Left">Bottom Left</option>
                <option value="Bottom Right">Bottom Right</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
