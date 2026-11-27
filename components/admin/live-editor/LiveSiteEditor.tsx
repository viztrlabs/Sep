'use client';

import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Monitor,
  Tablet,
  Smartphone,
  RefreshCw,
  Save,
  RotateCcw,
  MonitorPlay,
  Type,
  Film,
  Image as ImageIcon,
  ExternalLink,
  Plus,
  X,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link2,
  Sparkles,
  Copy,
  Trash2,
  MousePointerClick,
  Layers,
  Play,
  Heading,
  AlignJustify,
} from 'lucide-react';
import {
  useSiteContentDraftStore,
  publishSiteContent,
  resetSiteContentDraft,
} from '@/lib/site-content-store';
import { SiteSection, SiteField, SiteListField } from '@/lib/site-content';
import {
  useCMSStore,
  sanitizeSafeUrl,
  type BuilderElementKind,
  type BuilderAnimationPreset,
} from '@/lib/cms-store';
import { useAppStore } from '@/lib/store';
import MediaPickerModal from '@/components/admin/live-editor/MediaPickerModal';
import CMSBuilderBlocks from '@/components/site/CMSBuilderBlocks';

type DeviceMode = 'desktop' | 'tablet' | 'mobile';
type EditorWorkspaceTab = 'builder' | 'sections' | 'layout';
type PreviewSurface = 'canvas' | 'iframe';

const DEVICE_WIDTH: Record<DeviceMode, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

const FONT_OPTIONS = [
  'Manrope',
  'Plus Jakarta Sans',
  'Playfair Display',
  'DM Sans',
  'Outfit',
  'JetBrains Mono',
] as const;

const ANIMATION_OPTIONS: Array<{ value: BuilderAnimationPreset; label: string }> = [
  { value: 'none', label: 'None (Static)' },
  { value: 'fade-up', label: 'Fade Up' },
  { value: 'slide-left', label: 'Slide Left' },
  { value: 'zoom-in', label: 'Zoom In' },
  { value: 'hover-lift', label: 'Hover Lift' },
  { value: 'ken-burns', label: 'Ken Burns (Media)' },
];

const COLOR_SWATCHES = ['#F4F6F8', '#63D7E8', '#0B7A8C', '#E2C391', '#9BA6B2', '#14171A'] as const;

export default function LiveSiteEditor() {
  const { showToast } = useAppStore();
  const content = useSiteContentDraftStore((s) => s.content);
  const draftStore = useSiteContentDraftStore;

  const cms = useCMSStore();
  const [workspaceTab, setWorkspaceTab] = useState<EditorWorkspaceTab>('builder');
  const [pageId, setPageId] = useState(content.pages[0]?.id ?? 'home');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    () => useCMSStore.getState().builderElements[0]?.id ?? null
  );
  const [previewOn, setPreviewOn] = useState(true);
  const [previewSurface, setPreviewSurface] = useState<PreviewSurface>('canvas');
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [publishing, setPublishing] = useState(false);

  const [mediaPicker, setMediaPicker] = useState<{
    target: 'section' | 'builder';
    sectionId?: string;
    fieldId?: string;
    elementId?: string;
    mediaType: 'image' | 'video';
  } | null>(null);

  const page = content.pages.find((p) => p.id === pageId) ?? content.pages[0];
  const selectedSection = page?.sections.find((s) => s.id === selectedSectionId) ?? null;

  const activeBuilderPageId = page?.id || 'home';
  const pageElements = cms.builderElements.filter((el) => el.pageId === activeBuilderPageId);
  const selectedElement =
    pageElements.find((el) => el.id === selectedElementId) ?? pageElements[0] ?? null;

  const sortedSections = cms.themeCustomization.sectionOrder;

  const setPage = (id: string) => {
    setPageId(id);
    setSelectedSectionId(null);
  };

  const openSectionPicker = (sectionId: string, field: SiteField) => {
    if (field.kind !== 'media') return;
    setMediaPicker({
      target: 'section',
      sectionId,
      fieldId: field.id,
      mediaType: field.mediaType,
    });
  };

  const handleAddElement = (kind: BuilderElementKind) => {
    const defaults: Record<
      BuilderElementKind,
      {
        label: string;
        content: string;
        fontSizePx: number;
        bold: boolean;
        animation: BuilderAnimationPreset;
        linkUrl?: string;
        backgroundColor?: string;
        buttonStyle?: 'primary' | 'outline' | 'ghost';
        mediaUrl?: string;
        mediaAlt?: string;
      }
    > = {
      heading: {
        label: 'Section Heading',
        content: 'Architectural Clarity Before Groundbreaking',
        fontSizePx: 32,
        bold: true,
        animation: 'fade-up',
      },
      text: {
        label: 'Editorial Paragraph',
        content:
          'Deliver calibrated exterior stills, daylight studies, and browser-native spatial walkthroughs from a single BIM pipeline.',
        fontSizePx: 16,
        bold: false,
        animation: 'fade-up',
      },
      button: {
        label: 'Action Button',
        content: 'Schedule a Scope Review',
        fontSizePx: 14,
        bold: true,
        animation: 'hover-lift',
        linkUrl: '/request-quote',
        backgroundColor: '#63D7E8',
        buttonStyle: 'primary',
      },
      image: {
        label: 'Architectural Render',
        content: 'Golden-hour facade study rendered in 8K ACEScg.',
        fontSizePx: 13,
        bold: false,
        animation: 'ken-burns',
        mediaUrl: '/images/viztr/studio-exterior.jpg',
        mediaAlt: 'Architectural facade study',
      },
      video: {
        label: 'Walkthrough Reel',
        content: 'Architectural Walkthrough Showreel',
        fontSizePx: 14,
        bold: false,
        animation: 'zoom-in',
        mediaUrl: '/studio/walkthrough',
        mediaAlt: 'Architectural walkthrough video',
      },
    };

    const preset = defaults[kind];
    const id = cms.addBuilderElement({
      pageId: activeBuilderPageId,
      kind,
      label: preset.label,
      content: preset.content,
      fontFamily: kind === 'heading' || kind === 'button' ? 'Manrope' : 'Plus Jakarta Sans',
      fontSizePx: preset.fontSizePx,
      color: kind === 'button' ? '#101316' : '#F4F6F8',
      backgroundColor: preset.backgroundColor,
      bold: preset.bold,
      italic: false,
      underline: false,
      align: 'left',
      linkUrl: preset.linkUrl,
      openInNewTab: false,
      buttonStyle: preset.buttonStyle,
      mediaUrl: preset.mediaUrl,
      mediaAlt: preset.mediaAlt,
      animation: preset.animation,
      isVisible: true,
    });
    setSelectedElementId(id);
    setReplayKey((k) => k + 1);
    showToast(`Added ${kind} element to ${page?.name || 'Home'}.`, 'success');
  };

  const handlePublishAll = async () => {
    setPublishing(true);
    try {
      publishSiteContent();
      const state = useCMSStore.getState();
      const res = await fetch('/api/cms/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          themeCustomization: state.themeCustomization,
          navigationMenu: state.navigationMenu,
          socialLinks: state.socialLinks,
          packages: state.packages,
          testimonials: state.testimonials,
          formSettings: state.formSettings,
          builderElements: state.builderElements,
        }),
      });
      setPreviewNonce((n) => n + 1);
      if (res.ok) {
        showToast('Published! Live website & server configuration updated.', 'success');
      } else {
        showToast('Published locally. Sign in as Admin to sync to server.', 'info');
      }
    } catch {
      showToast('Published to local preview store.', 'info');
    } finally {
      setPublishing(false);
    }
  };

  if (!page) {
    return (
      <div className="rounded-xl bg-[#161A1E] border border-white/10 p-6 text-sm text-zinc-400">
        No site pages are available to edit yet.
      </div>
    );
  }

  return (
    <div className="space-y-4" id="live-site-editor">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#161A1E] border border-white/10">
        <div className="flex items-center gap-2.5">
          <MonitorPlay className="w-5 h-5 text-[#63D7E8]" />
          <div>
            <h2 className="text-sm font-semibold text-white">Real-Time Visual Site Builder</h2>
            <p className="text-[11px] font-mono text-zinc-400">
              Live typography, hyperlinks, button URLs, animations &amp; section ordering
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setPreviewOn((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 cursor-pointer border ${
              previewOn
                ? 'bg-[#63D7E8]/15 border-[#63D7E8]/40 text-[#63D7E8]'
                : 'bg-[#101316] border-white/10 text-zinc-400'
            }`}
          >
            {previewOn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Preview {previewOn ? 'ON' : 'OFF'}</span>
          </button>

          {previewOn && (
            <>
              <div className="flex items-center rounded-lg border border-white/10 overflow-hidden bg-[#101316]">
                <button
                  type="button"
                  onClick={() => setPreviewSurface('canvas')}
                  className={`px-2.5 py-1.5 text-[11px] font-mono cursor-pointer ${
                    previewSurface === 'canvas'
                      ? 'bg-[#63D7E8]/20 text-[#63D7E8]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Interactive Canvas
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSurface('iframe')}
                  className={`px-2.5 py-1.5 text-[11px] font-mono cursor-pointer ${
                    previewSurface === 'iframe'
                      ? 'bg-[#63D7E8]/20 text-[#63D7E8]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Live Site
                </button>
              </div>

              <div className="flex items-center rounded-lg border border-white/10 overflow-hidden">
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
                    className={`px-2 py-1.5 cursor-pointer ${
                      device === mode
                        ? 'bg-white/15 text-white'
                        : 'bg-[#101316] text-zinc-500 hover:text-zinc-300'
                    }`}
                    title={mode}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setReplayKey((k) => k + 1);
                  setPreviewNonce((n) => n + 1);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#101316] border border-white/10 text-zinc-300 hover:text-white text-xs font-mono flex items-center gap-1 cursor-pointer"
                title="Replay animations & refresh preview"
              >
                <Play className="w-3.5 h-3.5 text-[#63D7E8]" />
                <span>Replay</span>
              </button>
            </>
          )}

          <a
            href={`${page.route}?cms-preview=1`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-[#101316] border border-white/10 text-zinc-300 hover:text-white text-xs font-mono flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Site</span>
          </a>

          <button
            type="button"
            onClick={() => {
              resetSiteContentDraft();
              setPreviewNonce((n) => n + 1);
              showToast('Draft reset to site defaults.', 'info');
            }}
            className="px-3 py-1.5 rounded-lg bg-[#101316] border border-white/10 text-zinc-300 hover:text-white text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={handlePublishAll}
            disabled={publishing}
            className="px-3.5 py-1.5 rounded-lg bg-[#63D7E8] hover:opacity-90 disabled:opacity-60 text-[#091114] text-xs font-bold font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              ['builder', 'Live Element & Text Builder', Sparkles],
              ['layout', 'Homepage Sections & Order', Layers],
              ['sections', 'Structured Page Fields', Type],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setWorkspaceTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                workspaceTab === id
                  ? 'bg-[#63D7E8] text-[#091114] border-[#63D7E8]'
                  : 'bg-[#161A1E] text-zinc-400 hover:text-white border-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {content.pages.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPage(p.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer border ${
                p.id === pageId
                  ? 'bg-white/12 text-white border-[#63D7E8]/60'
                  : 'bg-[#101316] text-zinc-400 hover:text-white border-white/10'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Split Workspace */}
      <div
        className={`grid gap-4 ${previewOn ? 'grid-cols-1 xl:grid-cols-[420px_1fr]' : 'grid-cols-1'}`}
      >
        {/* Left Controls */}
        <div className="space-y-4 min-w-0">
          {workspaceTab === 'builder' && (
            <>
              {/* Add Element Palette */}
              <div className="rounded-xl bg-[#161A1E] border border-white/10 p-3.5 space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Add Animated Element
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      ['heading', 'Heading', Heading],
                      ['text', 'Text', AlignJustify],
                      ['button', 'Button', MousePointerClick],
                      ['image', 'Image', ImageIcon],
                      ['video', 'Video', Film],
                    ] as const
                  ).map(([kind, label, Icon]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => handleAddElement(kind)}
                      className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg bg-[#101316] border border-white/10 hover:border-[#63D7E8]/60 text-zinc-200 hover:text-[#63D7E8] text-[10px] font-mono cursor-pointer transition-colors"
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Element Order Stack */}
              <div className="rounded-xl bg-[#161A1E] border border-white/10 overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    Page Elements ({pageElements.length})
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">
                    Click to edit · Arrows reorder
                  </span>
                </div>
                <div className="divide-y divide-white/8 max-h-[240px] overflow-y-auto">
                  {pageElements.length === 0 ? (
                    <div className="p-4 text-xs text-zinc-500">
                      No custom blocks on this page yet. Add a Heading, Text, Button, Image, or
                      Video above.
                    </div>
                  ) : (
                    pageElements.map((el, idx) => (
                      <div
                        key={el.id}
                        onClick={() => setSelectedElementId(el.id)}
                        className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer transition-colors ${
                          selectedElement?.id === el.id
                            ? 'bg-[#63D7E8]/12 border-l-2 border-[#63D7E8]'
                            : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/8 text-[#63D7E8]">
                              {el.kind}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">
                              {el.animation}
                            </span>
                          </div>
                          <div
                            className={`text-xs truncate mt-0.5 ${
                              el.isVisible ? 'text-white' : 'text-zinc-500 line-through'
                            }`}
                          >
                            {el.content || el.label || el.mediaUrl || 'Untitled block'}
                          </div>
                        </div>
                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => cms.moveBuilderElement(el.id, 'up')}
                            disabled={idx === 0}
                            aria-label="Move element up"
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cms.moveBuilderElement(el.id, 'down')}
                            disabled={idx === pageElements.length - 1}
                            aria-label="Move element down"
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              cms.updateBuilderElement(el.id, { isVisible: !el.isVisible })
                            }
                            aria-label={el.isVisible ? 'Hide element' : 'Show element'}
                            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            {el.isVisible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const copyId = cms.duplicateBuilderElement(el.id);
                              if (copyId) setSelectedElementId(copyId);
                            }}
                            aria-label="Duplicate element"
                            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cms.deleteBuilderElement(el.id)}
                            aria-label="Delete element"
                            className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Live Text, Typography, Hyperlink & Animation Inspector */}
              {selectedElement && (
                <div className="rounded-xl bg-[#161A1E] border border-white/10 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#63D7E8]">
                      Live Text &amp; Element Inspector
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase">
                      {selectedElement.kind}
                    </span>
                  </div>

                  {/* Text / Label / Caption */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-zinc-400">
                      {selectedElement.kind === 'button'
                        ? 'Button Label'
                        : selectedElement.kind === 'image' || selectedElement.kind === 'video'
                        ? 'Caption / Title'
                        : 'Live Text Content'}
                    </label>
                    <textarea
                      rows={selectedElement.kind === 'text' ? 3 : 2}
                      value={selectedElement.content}
                      onChange={(e) =>
                        cms.updateBuilderElement(selectedElement.id, { content: e.target.value })
                      }
                      className="w-full rounded-lg bg-[#101316] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
                    />
                  </div>

                  {/* Font Type + Size */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Font Type</label>
                      <select
                        value={selectedElement.fontFamily}
                        onChange={(e) =>
                          cms.updateBuilderElement(selectedElement.id, {
                            fontFamily: e.target.value,
                          })
                        }
                        className="w-full rounded-lg bg-[#101316] border border-white/10 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">
                        Font Size ({selectedElement.fontSizePx}px)
                      </label>
                      <input
                        type="range"
                        min={12}
                        max={64}
                        value={selectedElement.fontSizePx}
                        onChange={(e) =>
                          cms.updateBuilderElement(selectedElement.id, {
                            fontSizePx: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#63D7E8] mt-2"
                      />
                    </div>
                  </div>

                  {/* Bold / Italic / Underline + Alignment */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          cms.updateBuilderElement(selectedElement.id, {
                            bold: !selectedElement.bold,
                          })
                        }
                        aria-label="Bold"
                        className={`p-2 rounded-lg border cursor-pointer ${
                          selectedElement.bold
                            ? 'bg-[#63D7E8]/20 border-[#63D7E8] text-[#63D7E8]'
                            : 'bg-[#101316] border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          cms.updateBuilderElement(selectedElement.id, {
                            italic: !selectedElement.italic,
                          })
                        }
                        aria-label="Italic"
                        className={`p-2 rounded-lg border cursor-pointer ${
                          selectedElement.italic
                            ? 'bg-[#63D7E8]/20 border-[#63D7E8] text-[#63D7E8]'
                            : 'bg-[#101316] border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          cms.updateBuilderElement(selectedElement.id, {
                            underline: !selectedElement.underline,
                          })
                        }
                        aria-label="Underline"
                        className={`p-2 rounded-lg border cursor-pointer ${
                          selectedElement.underline
                            ? 'bg-[#63D7E8]/20 border-[#63D7E8] text-[#63D7E8]'
                            : 'bg-[#101316] border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Underline className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {(
                        [
                          ['left', AlignLeft],
                          ['center', AlignCenter],
                          ['right', AlignRight],
                        ] as const
                      ).map(([align, Icon]) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => cms.updateBuilderElement(selectedElement.id, { align })}
                          aria-label={`Align ${align}`}
                          className={`p-2 rounded-lg border cursor-pointer ${
                            selectedElement.align === align
                              ? 'bg-[#63D7E8]/20 border-[#63D7E8] text-[#63D7E8]'
                              : 'bg-[#101316] border-white/10 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color Picker & Swatches */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-mono text-zinc-400 block">
                      Text Color
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="color"
                        value={selectedElement.color || '#63D7E8'}
                        onChange={(e) =>
                          cms.updateBuilderElement(selectedElement.id, { color: e.target.value })
                        }
                        className="w-8 h-8 rounded bg-transparent border border-white/15 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={selectedElement.color}
                        onChange={(e) =>
                          cms.updateBuilderElement(selectedElement.id, { color: e.target.value })
                        }
                        className="w-24 rounded-lg bg-[#101316] border border-white/10 px-2 py-1.5 text-xs font-mono text-white"
                      />
                      <div className="flex items-center gap-1.5">
                        {COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() =>
                              cms.updateBuilderElement(selectedElement.id, { color: hex })
                            }
                            style={{ backgroundColor: hex }}
                            className="w-5 h-5 rounded-full border border-white/25 cursor-pointer"
                            title={hex}
                          />
                        ))}
                      </div>
                    </div>

                    {selectedElement.kind === 'button' && (
                      <div className="pt-1.5 flex items-center gap-2">
                        <label className="text-[11px] font-mono text-zinc-400">Button Fill</label>
                        <input
                          type="color"
                          value={selectedElement.backgroundColor || '#63D7E8'}
                          onChange={(e) =>
                            cms.updateBuilderElement(selectedElement.id, {
                              backgroundColor: e.target.value,
                            })
                          }
                          className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={selectedElement.backgroundColor || '#63D7E8'}
                          onChange={(e) =>
                            cms.updateBuilderElement(selectedElement.id, {
                              backgroundColor: e.target.value,
                            })
                          }
                          className="w-24 rounded-lg bg-[#101316] border border-white/10 px-2 py-1 text-xs font-mono text-white"
                        />
                      </div>
                    )}
                  </div>

                  {/* Hyperlink & Button URL Creator */}
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <label className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[#63D7E8]" />
                      <span>
                        {selectedElement.kind === 'button'
                          ? 'Button Destination URL'
                          : 'Hyperlink URL (Optional)'}
                      </span>
                    </label>
                    <input
                      type="text"
                      value={selectedElement.linkUrl || ''}
                      onChange={(e) =>
                        cms.updateBuilderElement(selectedElement.id, { linkUrl: e.target.value })
                      }
                      onBlur={(e) => {
                        const raw = e.target.value.trim();
                        if (raw && !sanitizeSafeUrl(raw, '')) {
                          showToast(
                            'Blocked unsafe URL. Use https://, mailto:, or an internal /path.',
                            'error'
                          );
                          cms.updateBuilderElement(selectedElement.id, { linkUrl: '' });
                        }
                      }}
                      placeholder="/request-quote or https://viztr.studio"
                      className="w-full rounded-lg bg-[#101316] border border-white/10 px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#63D7E8]"
                    />
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!selectedElement.openInNewTab}
                          onChange={(e) =>
                            cms.updateBuilderElement(selectedElement.id, {
                              openInNewTab: e.target.checked,
                            })
                          }
                        />
                        <span>Open in new tab</span>
                      </label>
                      {selectedElement.kind === 'button' && (
                        <div className="flex items-center gap-1">
                          {(['primary', 'outline', 'ghost'] as const).map((variant) => (
                            <button
                              key={variant}
                              type="button"
                              onClick={() =>
                                cms.updateBuilderElement(selectedElement.id, {
                                  buttonStyle: variant,
                                })
                              }
                              className={`px-2 py-1 rounded text-[10px] font-mono uppercase cursor-pointer border ${
                                (selectedElement.buttonStyle || 'primary') === variant
                                  ? 'bg-[#63D7E8]/20 border-[#63D7E8] text-[#63D7E8]'
                                  : 'bg-[#101316] border-white/10 text-zinc-400'
                              }`}
                            >
                              {variant}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Image / Video Media URL + Picker */}
                  {(selectedElement.kind === 'image' || selectedElement.kind === 'video') && (
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <label className="text-[11px] font-mono text-zinc-400">
                        {selectedElement.kind === 'video' ? 'Video / Reel URL' : 'Image Asset URL'}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={selectedElement.mediaUrl || ''}
                          onChange={(e) =>
                            cms.updateBuilderElement(selectedElement.id, {
                              mediaUrl: e.target.value,
                            })
                          }
                          placeholder="/images/viztr/studio-exterior.jpg"
                          className="flex-1 rounded-lg bg-[#101316] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMediaPicker({
                              target: 'builder',
                              elementId: selectedElement.id,
                              mediaType: selectedElement.kind === 'video' ? 'video' : 'image',
                            })
                          }
                          className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-mono text-white cursor-pointer shrink-0"
                        >
                          Media
                        </button>
                      </div>
                      <input
                        type="text"
                        value={selectedElement.mediaAlt || ''}
                        onChange={(e) =>
                          cms.updateBuilderElement(selectedElement.id, {
                            mediaAlt: e.target.value,
                          })
                        }
                        placeholder="Image alt description"
                        className="w-full rounded-lg bg-[#101316] border border-white/10 px-3 py-1.5 text-xs text-zinc-300"
                      />
                    </div>
                  )}

                  {/* Animation Selector */}
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <label className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#63D7E8]" />
                      <span>Element Animation</span>
                    </label>
                    <select
                      value={selectedElement.animation}
                      onChange={(e) => {
                        cms.updateBuilderElement(selectedElement.id, {
                          animation: e.target.value as BuilderAnimationPreset,
                        });
                        setReplayKey((k) => k + 1);
                      }}
                      className="w-full rounded-lg bg-[#101316] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#63D7E8]"
                    >
                      {ANIMATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </>
          )}

          {workspaceTab === 'layout' && (
            <div className="rounded-xl bg-[#161A1E] border border-white/10 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10">
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#63D7E8]">
                  Homepage Section Order &amp; Visibility
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Toggle homepage sections on or off and reorder their vertical flow on the live site.
                </p>
              </div>
              <div className="divide-y divide-white/8">
                {sortedSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between px-4 py-2.5 hover:bg-white/[0.03]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] font-mono text-zinc-500 w-5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-xs truncate ${
                          sec.isVisible ? 'text-white font-medium' : 'text-zinc-500 line-through'
                        }`}
                      >
                        {sec.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => cms.toggleSectionVisibility(sec.id)}
                        aria-label={sec.isVisible ? `Hide ${sec.name}` : `Show ${sec.name}`}
                        className="p-1.5 rounded text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {sec.isVisible ? (
                          <Eye className="w-3.5 h-3.5 text-[#63D7E8]" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => idx > 0 && cms.reorderSections(idx, idx - 1)}
                        disabled={idx === 0}
                        aria-label={`Move ${sec.name} up`}
                        className="p-1.5 rounded text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          idx < sortedSections.length - 1 && cms.reorderSections(idx, idx + 1)
                        }
                        disabled={idx === sortedSections.length - 1}
                        aria-label={`Move ${sec.name} down`}
                        className="p-1.5 rounded text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {workspaceTab === 'sections' && (
            <>
              <div className="rounded-xl bg-[#161A1E] border border-white/10 divide-y divide-white/8 max-h-[380px] overflow-y-auto">
                {page.sections.map((s, idx) => {
                  const listFields = s.fields.filter(
                    (field): field is SiteListField => field.kind === 'list'
                  );
                  return (
                    <div key={s.id}>
                      <div
                        data-testid="section-row"
                        className={`flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-white/[0.04] ${
                          selectedSectionId === s.id
                            ? 'bg-white/[0.06] border-l-2 border-[#63D7E8]'
                            : ''
                        }`}
                        onClick={() => setSelectedSectionId(s.id)}
                      >
                        <span
                          className={`text-xs ${
                            s.isVisible ? 'text-white' : 'text-zinc-500 line-through'
                          }`}
                        >
                          {s.name}
                        </span>
                        <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => draftStore.getState().toggleSection(page.id, s.id)}
                            aria-label={s.isVisible ? 'Hide section' : 'Show section'}
                            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            {s.isVisible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => draftStore.getState().moveSection(page.id, s.id, 'up')}
                            disabled={idx === 0}
                            aria-label="Move up"
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => draftStore.getState().moveSection(page.id, s.id, 'down')}
                            disabled={idx === page.sections.length - 1}
                            aria-label="Move down"
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      </div>
                      {listFields.map((field) => (
                        <div
                          key={field.id}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#101316] border-t border-white/5"
                        >
                          <span className="text-[10px] text-zinc-500 font-mono truncate">
                            {s.name} · {field.label}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                            {field.items.length} items
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

              {selectedSection && (
                <SectionFieldEditor
                  pageId={page.id}
                  section={selectedSection}
                  onOpenPicker={openSectionPicker}
                />
              )}
            </>
          )}
        </div>

        {/* Right Split Preview */}
        {previewOn && (
          <div className="rounded-xl bg-[#161A1E] border border-white/10 p-3 min-w-0">
            <div className="flex items-center justify-between px-2 pb-2.5 mb-2.5 border-b border-white/10 text-[11px] font-mono text-zinc-400">
              <span>
                {previewSurface === 'canvas'
                  ? `Interactive Canvas · ${page.name} (${device})`
                  : `Live Route · ${page.route} (${device})`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setReplayKey((k) => k + 1);
                  setPreviewNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1 text-[#63D7E8] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refresh</span>
              </button>
            </div>

            <div
              className="mx-auto transition-all duration-300"
              style={{ width: DEVICE_WIDTH[device], maxWidth: '100%' }}
            >
              {previewSurface === 'canvas' ? (
                <div className="rounded-xl border border-white/10 bg-[#101316] p-6 sm:p-8 min-h-[540px] space-y-6">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <span className="text-xs font-mono uppercase tracking-[0.16em] text-[#63D7E8]">
                      VizTR Live Showcase Block
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500">
                      Click any block to inspect
                    </span>
                  </div>
                  <CMSBuilderBlocks
                    pageId={activeBuilderPageId}
                    replayKey={replayKey}
                    selectedId={selectedElement?.id ?? null}
                    onSelectElement={(id) => {
                      setSelectedElementId(id);
                      setWorkspaceTab('builder');
                    }}
                    compact
                  />
                </div>
              ) : (
                <iframe
                  key={`${page.id}-${previewNonce}`}
                  src={`${page.route}?cms-preview=1`}
                  title="live-site-preview"
                  className="w-full h-[70vh] rounded-xl border border-white/10 bg-black"
                />
              )}
            </div>
          </div>
        )}
      </div>

      <MediaPickerModal
        open={!!mediaPicker}
        onClose={() => setMediaPicker(null)}
        filter={mediaPicker?.mediaType ?? 'all'}
        onPick={(url) => {
          if (!mediaPicker) return;
          if (mediaPicker.target === 'builder' && mediaPicker.elementId) {
            cms.updateBuilderElement(mediaPicker.elementId, { mediaUrl: url });
          } else if (mediaPicker.sectionId && mediaPicker.fieldId) {
            draftStore
              .getState()
              .updateMediaField(page.id, mediaPicker.sectionId, mediaPicker.fieldId, {
                urls: [url],
                isPlaceholder: false,
              });
          }
          setMediaPicker(null);
        }}
      />
    </div>
  );
}

function SectionFieldEditor({
  pageId,
  section,
  onOpenPicker,
}: {
  pageId: string;
  section: SiteSection;
  onOpenPicker: (sectionId: string, field: SiteField) => void;
}) {
  const draftStore = useSiteContentDraftStore;
  return (
    <div className="rounded-xl bg-[#161A1E] border border-white/10 p-4 space-y-3">
      <h3 className="text-xs font-bold text-[#63D7E8] uppercase tracking-widest flex items-center gap-1.5">
        <Type className="w-3.5 h-3.5" />
        {section.name} — Fields
      </h3>
      {section.fields.length === 0 && (
        <p className="text-xs text-zinc-500">
          This section has no editable fields yet. Visibility and ordering still apply.
        </p>
      )}
      {section.fields.map((field) =>
        field.kind === 'list' ? (
          <div
            key={field.id}
            data-testid="list-field-summary"
            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#101316] px-3 py-2"
          >
            <span className="text-[11px] text-zinc-400 font-mono">{field.label}</span>
            <span className="text-[10px] text-zinc-500 font-mono">{field.items.length} items</span>
          </div>
        ) : field.kind === 'text' ? (
          <label key={field.id} className="block space-y-1">
            <span className="text-[11px] text-zinc-400 font-mono flex items-center gap-1.5">
              {field.label}
            </span>
            {field.multiline || field.rich ? (
              <textarea
                value={field.value}
                rows={field.rich ? 5 : 3}
                aria-label={field.label}
                onChange={(e) =>
                  draftStore.getState().updateTextField(pageId, section.id, field.id, e.target.value)
                }
                className="w-full px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs text-white font-mono"
              />
            ) : (
              <input
                type="text"
                value={field.value}
                aria-label={field.label}
                onChange={(e) =>
                  draftStore.getState().updateTextField(pageId, section.id, field.id, e.target.value)
                }
                className="w-full px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs text-white"
              />
            )}
          </label>
        ) : (
          <div key={field.id} className="space-y-1.5">
            <span className="text-[11px] text-zinc-400 font-mono flex items-center gap-1">
              {field.mediaType === 'video' ? (
                <Film className="w-3 h-3" />
              ) : (
                <ImageIcon className="w-3 h-3" />
              )}
              {field.label}
              <span className="text-[9px] text-zinc-500 font-mono">{field.urls.length} media</span>
            </span>
            <div className="flex items-center gap-2">
              {field.urls[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={field.urls[0]}
                  alt={field.label}
                  className="w-14 h-10 object-cover rounded-lg border border-white/10"
                />
              ) : (
                <div className="w-14 h-10 rounded-lg border border-dashed border-white/15 flex items-center justify-center text-[9px] text-zinc-500">
                  {field.mediaType === 'video' ? 'VIDEO' : 'IMG'}
                </div>
              )}
              <button
                type="button"
                onClick={() => onOpenPicker(section.id, field)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 text-[11px] font-mono cursor-pointer"
              >
                Choose media
              </button>
            </div>
            <div className="space-y-1.5">
              {field.urls.map((url, index) => (
                <div key={`${field.id}-${index}`} className="flex items-center gap-1.5">
                  <MediaUrlInput
                    value={url}
                    label={`Media URL ${index + 1}`}
                    onCommit={(next) => {
                      const nextUrls = field.urls.map((u, i) => (i === index ? next : u));
                      draftStore
                        .getState()
                        .updateMediaField(pageId, section.id, field.id, { urls: nextUrls });
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const nextUrls = field.urls.filter((_, i) => i !== index);
                      draftStore
                        .getState()
                        .updateMediaField(pageId, section.id, field.id, { urls: nextUrls });
                    }}
                    aria-label={`Remove media URL ${index + 1}`}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  draftStore
                    .getState()
                    .updateMediaField(pageId, section.id, field.id, { urls: [...field.urls, ''] })
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#101316] border border-dashed border-white/15 hover:border-[#63D7E8]/50 text-zinc-300 text-[11px] font-mono flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add URL</span>
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}

function MediaUrlInput({
  value,
  label,
  onCommit,
}: {
  value: string;
  label: string;
  onCommit: (url: string) => void;
}) {
  const [local, setLocal] = useState(value);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  const commit = () => {
    if (local !== value) onCommit(local);
  };

  return (
    <input
      type="text"
      value={local}
      aria-label={label}
      placeholder="Paste media URL"
      onChange={(e) => setLocal(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
      className="w-full px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs text-white placeholder:text-zinc-500"
    />
  );
}
