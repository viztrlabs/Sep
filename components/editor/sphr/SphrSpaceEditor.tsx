'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Box,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  type SphrSpaceConfig,
  type SphrSplatItem,
  type SphrNodeItem,
  type SphrTagItem,
  CANONICAL_SPHR_SPACES,
  parseSphrBootstrapJson,
} from '@/lib/bootstrap';
import SphrApp from '@/components/SphrApp';
import { createClient } from '@/lib/supabase/client';

export interface SphrSpaceEditorProps {
  initialConfig?: SphrSpaceConfig;
  experienceId?: string;
  slug?: string;
}

export default function SphrSpaceEditor({
  initialConfig = CANONICAL_SPHR_SPACES['nordic-pavilion'],
  experienceId,
  slug = 'nordic-pavilion',
}: SphrSpaceEditorProps) {
  const [config, setConfig] = useState<SphrSpaceConfig>(initialConfig);
  const [activeTab, setActiveTab] = useState<'meta' | 'mesh' | 'splats' | 'nodes' | 'tags' | 'json'>('meta');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [previewKey, setPreviewKey] = useState(0);

  // Quick form state helpers
  const space = config.space;
  const spaceData = space.space_data;

  const handleUpdateMeta = (field: string, value: any) => {
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        [field]: value,
      },
    }));
  };

  const handleUpdateMesh = (meshUrl: string) => {
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        mesh: meshUrl,
        space_data: {
          ...prev.space.space_data,
          sceneGraph: meshUrl
            ? [
                {
                  id: 'architecture-core',
                  type: 'mesh',
                  file: meshUrl,
                  raycast: true,
                  visible: true,
                },
              ]
            : [],
        },
      },
    }));
  };

  const handleAddSplat = () => {
    const newSplat: SphrSplatItem = {
      id: `splat-${Date.now().toString(36)}`,
      url: '/splats/pavilion-site.spz',
      fileType: 'spz',
      scale: 1.0,
      lod: true,
    };
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        space_data: {
          ...prev.space.space_data,
          splats: [...(prev.space.space_data.splats || []), newSplat],
        },
      },
    }));
  };

  const handleRemoveSplat = (idx: number) => {
    setConfig((prev) => {
      const copy = [...(prev.space.space_data.splats || [])];
      copy.splice(idx, 1);
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            splats: copy,
          },
        },
      };
    });
  };

  const handleAddNode = () => {
    const newNode: SphrNodeItem = {
      uuid: `node-${Date.now().toString(36)}`,
      image: '/images/viztr/hero-pavilion.jpg',
      title: 'New Viewpoint',
      position: { x: 0, y: 1.6, z: 0 },
      lookAt: { x: 0, y: 1.6, z: -2 },
      floorY: 0,
    };
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        space_data: {
          ...prev.space.space_data,
          nodes: [...(prev.space.space_data.nodes || []), newNode],
        },
      },
    }));
  };

  const handleRemoveNode = (idx: number) => {
    setConfig((prev) => {
      const copy = [...(prev.space.space_data.nodes || [])];
      copy.splice(idx, 1);
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            nodes: copy,
          },
        },
      };
    });
  };

  const handleAddTag = () => {
    const newTag: SphrTagItem = {
      id: `tag-${Date.now().toString(36)}`,
      position: [0, 1.5, -2],
      title: 'Architectural Hotspot',
      text: 'Description of architectural specification or finish detail.',
      discipline: 'webxr',
    };
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        space_data: {
          ...prev.space.space_data,
          tags: [...(prev.space.space_data.tags || []), newTag],
        },
      },
    }));
  };

  const handleRemoveTag = (idx: number) => {
    setConfig((prev) => {
      const copy = [...(prev.space.space_data.tags || [])];
      copy.splice(idx, 1);
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            tags: copy,
          },
        },
      };
    });
  };

  // Save to Supabase
  const handleSaveToSupabase = async () => {
    try {
      setSaveStatus('saving');
      setStatusMessage('Saving SPHR Space to Supabase…');
      const supabase = createClient();
      if (!supabase) {
        throw new Error('Supabase client not configured.');
      }

      // Upsert into experiences table
      const targetSlug = slug || config.space.id;
      const { data: exp, error: expErr } = await supabase
        .from('experiences')
        .upsert(
          {
            slug: targetSlug,
            title: config.space.title,
            status: 'published',
            service_slug: 'webxr',
            metadata: {
              sphr: config,
              title: config.space.title,
            },
          },
          { onConflict: 'slug' }
        )
        .select('id')
        .single();

      if (expErr) throw expErr;

      // Upsert into experience_configs table
      if (exp?.id) {
        await supabase.from('experience_configs').upsert(
          {
            experience_id: exp.id,
            config: config,
          },
          { onConflict: 'experience_id' }
        );
      }

      setSaveStatus('saved');
      setStatusMessage('Space configuration published to Supabase!');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (err: any) {
      setSaveStatus('error');
      setStatusMessage(err?.message || 'Failed to sync with Supabase.');
    }
  };

  // Export bootstrap.json
  const handleExportJson = () => {
    const jsonStr = JSON.stringify(config, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.space.id}.bootstrap.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0A0D10] text-[#F3F0E9] flex flex-col overflow-hidden">
      {/* Top Navbar */}
      <header className="h-14 border-b border-white/10 bg-[#10141A] px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-1.5 text-xs font-mono text-neutral-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <div className="h-4 w-px bg-white/20" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-[#63D7E8] font-bold">SPHR /admin · Space Editor</span>
            <span className="text-xs text-neutral-400">({config.space.id})</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {statusMessage && (
            <span className={`text-xs font-mono px-2 py-1 rounded ${saveStatus === 'error' ? 'text-rose-400' : 'text-emerald-400'}`}>
              {statusMessage}
            </span>
          )}

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-mono text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>bootstrap.json</span>
          </button>

          <button
            type="button"
            onClick={handleSaveToSupabase}
            disabled={saveStatus === 'saving'}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#0A0D10] text-xs font-mono font-bold transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saveStatus === 'saving' ? 'Publishing…' : 'Publish Space'}</span>
          </button>

          <Link
            href={`/experience/${slug || config.space.id}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#63D7E8]/40 bg-[#63D7E8]/10 hover:bg-[#63D7E8]/20 text-[#63D7E8] text-xs font-mono transition-colors"
          >
            <span>Preview Client</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Editor Main Content: Split Pane */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Form Sidebar */}
        <aside className="w-96 border-r border-white/10 bg-[#0C1016] flex flex-col shrink-0 overflow-hidden">
          {/* Layer Sub-Navigation Tabs */}
          <div className="flex items-center border-b border-white/10 bg-[#10141A] px-2 overflow-x-auto shrink-0">
            {[
              { id: 'meta', label: 'Space', icon: Box },
              { id: 'mesh', label: 'Mesh', icon: Layers },
              { id: 'splats', label: 'Splats', icon: Sparkles },
              { id: 'nodes', label: 'Nodes', icon: Compass },
              { id: 'tags', label: 'Tags', icon: Tag },
              { id: 'json', label: 'JSON', icon: Download },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-mono border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'border-[#63D7E8] text-[#63D7E8] font-bold bg-white/[0.03]'
                      : 'border-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {/* 1. Space Meta */}
            {activeTab === 'meta' && (
              <div className="space-y-4 text-xs font-mono">
                <div>
                  <label className="text-neutral-400 block mb-1">Space ID</label>
                  <input
                    type="text"
                    value={space.id}
                    onChange={(e) => handleUpdateMeta('id', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Title</label>
                  <input
                    type="text"
                    value={space.title}
                    onChange={(e) => handleUpdateMeta('title', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Discipline Type</label>
                  <select
                    value={space.type}
                    onChange={(e) => handleUpdateMeta('type', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#141922] border border-white/15 text-white"
                  >
                    <option value="hybrid">hybrid (Splat + Mesh + 360 Nodes)</option>
                    <option value="splat">splat (Gaussian Splat field)</option>
                    <option value="model">model (WebXR 3D Architecture)</option>
                    <option value="spaces">spaces (360 Equirectangular Tour)</option>
                  </select>
                </div>
              </div>
            )}

            {/* 2. Mesh & Dollhouse Layer */}
            {activeTab === 'mesh' && (
              <div className="space-y-4 text-xs font-mono">
                <p className="text-neutral-400">Dollhouse geometry and 1:1 metric floor locomotion collider (.glb/.gltf).</p>
                <div>
                  <label className="text-neutral-400 block mb-1">Primary Mesh URL</label>
                  <input
                    type="text"
                    value={space.mesh || ''}
                    onChange={(e) => handleUpdateMesh(e.target.value)}
                    placeholder="/models/nordic-pavilion.glb"
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
                  />
                </div>
                <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-white font-semibold">Mesh Presets</div>
                  <button
                    type="button"
                    onClick={() => handleUpdateMesh('/models/nordic-pavilion.glb')}
                    className="text-[#63D7E8] text-[11px] block hover:underline"
                  >
                    Load Nordic Architectural Pavilion (.glb)
                  </button>
                </div>
              </div>
            )}

            {/* 3. Splats Layer */}
            {activeTab === 'splats' && (
              <div className="space-y-4 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Gaussian Radiance Fields</span>
                  <button
                    type="button"
                    onClick={handleAddSplat}
                    className="inline-flex items-center gap-1 text-[11px] text-[#63D7E8] hover:underline"
                  >
                    <Plus className="w-3 h-3" /> Add Splat
                  </button>
                </div>

                {spaceData.splats?.map((splat, idx) => (
                  <div key={splat.id || idx} className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-white font-semibold text-[11px]">Splat #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSplat(idx)}
                        className="text-neutral-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="text-[10px] text-neutral-400 block">URL (.spz, .splat, .ply)</label>
                      <input
                        type="text"
                        value={splat.url}
                        onChange={(e) => {
                          const copy = [...(spaceData.splats || [])];
                          copy[idx] = { ...copy[idx], url: e.target.value };
                          setConfig((prev) => ({
                            ...prev,
                            space: { ...prev.space, space_data: { ...prev.space.space_data, splats: copy } },
                          }));
                        }}
                        className="w-full px-2 py-1 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 4. 360 Nodes Layer */}
            {activeTab === 'nodes' && (
              <div className="space-y-4 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Panoramic Viewpoints</span>
                  <button
                    type="button"
                    onClick={handleAddNode}
                    className="inline-flex items-center gap-1 text-[11px] text-[#63D7E8] hover:underline"
                  >
                    <Plus className="w-3 h-3" /> Add Node
                  </button>
                </div>

                {spaceData.nodes?.map((node, idx) => (
                  <div key={node.uuid || idx} className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-white font-semibold text-[11px]">{node.title || node.uuid}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveNode(idx)}
                        className="text-neutral-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="text-[10px] text-neutral-400 block">Title</label>
                      <input
                        type="text"
                        value={node.title || ''}
                        onChange={(e) => {
                          const copy = [...(spaceData.nodes || [])];
                          copy[idx] = { ...copy[idx], title: e.target.value };
                          setConfig((prev) => ({
                            ...prev,
                            space: { ...prev.space, space_data: { ...prev.space.space_data, nodes: copy } },
                          }));
                        }}
                        className="w-full px-2 py-1 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-neutral-400 block">Panorama Image URL</label>
                      <input
                        type="text"
                        value={node.image || ''}
                        onChange={(e) => {
                          const copy = [...(spaceData.nodes || [])];
                          copy[idx] = { ...copy[idx], image: e.target.value };
                          setConfig((prev) => ({
                            ...prev,
                            space: { ...prev.space, space_data: { ...prev.space.space_data, nodes: copy } },
                          }));
                        }}
                        className="w-full px-2 py-1 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 5. Tags Layer */}
            {activeTab === 'tags' && (
              <div className="space-y-4 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">3D Spatial Tags / Hotspots</span>
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="inline-flex items-center gap-1 text-[11px] text-[#63D7E8] hover:underline"
                  >
                    <Plus className="w-3 h-3" /> Add Tag
                  </button>
                </div>

                {spaceData.tags?.map((tag, idx) => (
                  <div key={tag.id || idx} className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-white font-semibold text-[11px]">{tag.title}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(idx)}
                        className="text-neutral-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="text-[10px] text-neutral-400 block">Title</label>
                      <input
                        type="text"
                        value={tag.title}
                        onChange={(e) => {
                          const copy = [...(spaceData.tags || [])];
                          copy[idx] = { ...copy[idx], title: e.target.value };
                          setConfig((prev) => ({
                            ...prev,
                            space: { ...prev.space, space_data: { ...prev.space.space_data, tags: copy } },
                          }));
                        }}
                        className="w-full px-2 py-1 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-neutral-400 block">Text / Description</label>
                      <textarea
                        value={tag.text}
                        rows={2}
                        onChange={(e) => {
                          const copy = [...(spaceData.tags || [])];
                          copy[idx] = { ...copy[idx], text: e.target.value };
                          setConfig((prev) => ({
                            ...prev,
                            space: { ...prev.space, space_data: { ...prev.space.space_data, tags: copy } },
                          }));
                        }}
                        className="w-full px-2 py-1 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 6. Raw JSON */}
            {activeTab === 'json' && (
              <div className="space-y-2">
                <textarea
                  readOnly
                  rows={20}
                  value={JSON.stringify(config, null, 2)}
                  className="w-full p-2.5 rounded-lg bg-black/60 border border-white/10 font-mono text-[10px] text-cyan-300"
                />
              </div>
            )}
          </div>
        </aside>

        {/* Right Interactive Preview: Mounted SPHR Viewer */}
        <section className="flex-1 relative bg-black flex flex-col">
          <div className="absolute top-3 left-3 z-10 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 text-[11px] font-mono text-[#63D7E8]">
            Live SPHR Viewport Preview
          </div>
          <div className="flex-1 w-full h-full relative">
            <SphrApp key={previewKey} config={config} />
          </div>
        </section>
      </div>
    </div>
  );
}
