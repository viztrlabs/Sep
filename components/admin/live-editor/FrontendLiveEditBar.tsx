'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCMSStore } from '@/lib/cms-store';
import { useAppStore } from '@/lib/store';
import {
  Edit3,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Palette,
  Layers,
  Image as ImageIcon,
  Check,
  X,
  RotateCcw,
  Upload,
  ExternalLink,
} from 'lucide-react';

interface ActiveTextEdit {
  element: HTMLElement;
  originalText: string;
  draftText: string;
}

interface ActiveMediaEdit {
  imgElement: HTMLImageElement;
  currentSrc: string;
}

const ACCENT_PRESETS = [
  { name: 'Cyan', primary: '#63D7E8', accent: '#0B7A8C' },
  { name: 'Emerald', primary: '#34D399', accent: '#059669' },
  { name: 'Amber', primary: '#FBBF24', accent: '#D97706' },
  { name: 'Violet', primary: '#A78BFA', accent: '#7C3AED' },
];

const BG_PRESETS = [
  { name: 'Obsidian', hex: '#090d16' },
  { name: 'Charcoal', hex: '#121620' },
  { name: 'Deep Slate', hex: '#0f172a' },
];

export default function FrontendLiveEditBar() {
  const { showToast } = useAppStore();
  const cms = useCMSStore();

  const [isAdmin, setIsAdmin] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeTextEdit, setActiveTextEdit] = useState<ActiveTextEdit | null>(null);
  const [activeMediaEdit, setActiveMediaEdit] = useState<ActiveMediaEdit | null>(null);
  const [customMediaUrl, setCustomMediaUrl] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        const role = String(data.user.role || '').toLowerCase();
        if (role === 'admin' || role === 'super_admin') {
          setIsAdmin(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!editMode) return;

    const styleId = 'viztr-live-edit-outline-styles';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        #public-main-content h1:hover,
        #public-main-content h2:hover,
        #public-main-content h3:hover,
        #public-main-content p:hover,
        #public-main-content img:hover {
          outline: 2px dashed rgba(99, 215, 232, 0.85) !important;
          outline-offset: 4px !important;
          cursor: pointer !important;
        }
      `;
      document.head.appendChild(style);
    }

    const onClickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('#viztr-live-edit-bar') || target.closest('#viztr-live-edit-modal')) {
        return;
      }

      const img = target.closest('img');
      if (img && target.closest('#public-main-content')) {
        event.preventDefault();
        event.stopPropagation();
        setActiveMediaEdit({
          imgElement: img,
          currentSrc: img.getAttribute('src') || '',
        });
        setCustomMediaUrl(img.getAttribute('src') || '');
        return;
      }

      const textEl = target.closest('h1, h2, h3, p') as HTMLElement | null;
      if (textEl && textEl.closest('#public-main-content')) {
        event.preventDefault();
        event.stopPropagation();
        const currentText = textEl.innerText.trim();
        setActiveTextEdit({
          element: textEl,
          originalText: currentText,
          draftText: currentText,
        });
      }
    };

    document.addEventListener('click', onClickCapture, true);
    return () => {
      document.removeEventListener('click', onClickCapture, true);
      document.getElementById(styleId)?.remove();
    };
  }, [editMode]);

  if (!isAdmin) return null;

  const handleApplyTextEdit = () => {
    if (!activeTextEdit) return;
    activeTextEdit.element.innerText = activeTextEdit.draftText;
    setHasUnsavedChanges(true);
    showToast('Updated text in live preview. Click Publish to persist.', 'info');
    setActiveTextEdit(null);
  };

  const handleSwapMedia = (nextUrl: string) => {
    if (!activeMediaEdit || !nextUrl.trim()) return;
    activeMediaEdit.imgElement.setAttribute('src', nextUrl.trim());
    activeMediaEdit.imgElement.setAttribute('srcset', '');
    setHasUnsavedChanges(true);
    showToast('Swapped media asset in live preview.', 'info');
    setActiveMediaEdit(null);
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const state = useCMSStore.getState();
      const res = await fetch('/api/cms/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          themeCustomization: state.themeCustomization,
          navigationMenu: state.navigationMenu,
          socialLinks: state.socialLinks,
          pages: state.pages,
          blogPosts: state.blogPosts,
          services: state.services,
          packages: state.packages,
          projects: state.projects,
          testimonials: state.testimonials,
          mediaItems: state.mediaLibrary,
          formSettings: state.formSettings,
          builderElements: state.builderElements,
        }),
      });
      if (res.ok) {
        setHasUnsavedChanges(false);
        showToast('Published live CMS changes and revalidated public routes.', 'success');
      } else {
        showToast('Unable to publish changes to server.', 'error');
      }
    } catch {
      showToast('Network error while publishing CMS changes.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscard = () => {
    setHasUnsavedChanges(false);
    setEditMode(false);
    window.location.reload();
  };

  return (
    <>
      {/* Floating Sticky Admin Live-Edit Bar */}
      <div
        id="viztr-live-edit-bar"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[65] max-w-[calc(100vw-2rem)] rounded-2xl border border-cyan-400/40 bg-[#090d16]/92 backdrop-blur-xl px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2 text-xs text-[#F3F0E9]"
      >
        <button
          type="button"
          onClick={() => setEditMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
            editMode
              ? 'bg-cyan-400 text-[#090d16]'
              : 'bg-white/10 text-[#F3F0E9] hover:bg-white/15'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>{editMode ? '✎ Editing Active' : '✎ Edit Page'}</span>
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-colors cursor-pointer ${
            drawerOpen
              ? 'border-cyan-400/60 bg-cyan-950/50 text-cyan-200'
              : 'border-white/15 bg-white/5 text-[#D6DADF] hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Sections &amp; Theme</span>
        </button>

        <Link
          href="/admin/customizer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-white/15 bg-white/5 text-[#D6DADF] hover:text-cyan-300 transition-colors"
        >
          <span>Full CMS</span>
          <ExternalLink className="w-3 h-3" />
        </Link>

        {(hasUnsavedChanges || editMode) && (
          <>
            <button
              type="button"
              onClick={handleDiscard}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-white/15 text-[#929BA4] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Discard Changes</span>
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#090d16] font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{publishing ? 'Publishing…' : 'Publish Changes to Live'}</span>
            </button>
          </>
        )}
      </div>

      {/* Section & Design Token Drawer */}
      {drawerOpen && (
        <aside
          id="viztr-live-edit-modal"
          className="fixed top-20 right-4 bottom-20 w-80 max-w-[calc(100vw-2rem)] z-[64] rounded-2xl border border-white/15 bg-[#090d16]/95 backdrop-blur-xl p-4 shadow-2xl flex flex-col gap-4 overflow-y-auto text-[#F3F0E9]"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold">
              <Palette className="w-4 h-4 text-cyan-400" />
              <span>Visual Section &amp; Theme Drawer</span>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="p-1 text-[#929BA4] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Design Tokens */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-mono text-cyan-400 font-semibold">Primary Accent</div>
            <div className="grid grid-cols-4 gap-1.5">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    cms.updateThemeCustomization({
                      colorPalette: {
                        ...cms.themeCustomization.colorPalette,
                        primary: preset.primary,
                        accent: preset.accent,
                      },
                    });
                    setHasUnsavedChanges(true);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:border-cyan-400 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: preset.primary }}
                  />
                  <span className="truncate">{preset.name}</span>
                </button>
              ))}
            </div>

            <div className="text-[11px] font-mono text-cyan-400 font-semibold pt-1">
              Obsidian Canvas Tone
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BG_PRESETS.map((bg) => (
                <button
                  key={bg.name}
                  type="button"
                  onClick={() => {
                    cms.updateThemeCustomization({
                      colorPalette: {
                        ...cms.themeCustomization.colorPalette,
                        background: bg.hex,
                      },
                    });
                    setHasUnsavedChanges(true);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:border-cyan-400 text-[11px] font-mono cursor-pointer truncate"
                >
                  {bg.name}
                </button>
              ))}
            </div>
          </div>

          {/* Section Order & Visibility */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-[11px] font-mono text-cyan-400 font-semibold">
              Homepage Sections
            </div>
            <div className="space-y-1.5">
              {cms.themeCustomization.sectionOrder.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-white/10 bg-[#101829]/80 text-xs"
                >
                  <span className="truncate font-medium">{sec.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        cms.reorderSections(idx, idx - 1);
                        setHasUnsavedChanges(true);
                      }}
                      aria-label={`Move ${sec.name} up`}
                      className="p-1 text-[#929BA4] hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cms.themeCustomization.sectionOrder.length - 1}
                      onClick={() => {
                        cms.reorderSections(idx, idx + 1);
                        setHasUnsavedChanges(true);
                      }}
                      aria-label={`Move ${sec.name} down`}
                      className="p-1 text-[#929BA4] hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        cms.toggleSectionVisibility(sec.id);
                        setHasUnsavedChanges(true);
                      }}
                      aria-label={`Toggle ${sec.name} visibility`}
                      className="p-1 text-cyan-300 hover:text-white cursor-pointer"
                    >
                      {sec.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-[#929BA4]" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* Inline Text Edit Modal */}
      {activeTextEdit && (
        <div
          id="viztr-live-edit-modal"
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#090d16] p-5 space-y-4 text-[#F3F0E9] shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-sm font-display font-bold text-cyan-300">
                Inline Copy Editor
              </span>
              <button
                type="button"
                onClick={() => setActiveTextEdit(null)}
                className="text-[#929BA4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              value={activeTextEdit.draftText}
              onChange={(e) =>
                setActiveTextEdit({ ...activeTextEdit, draftText: e.target.value })
              }
              rows={4}
              className="w-full rounded-xl border border-white/15 bg-[#101829] p-3 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveTextEdit(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-[#929BA4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyTextEdit}
                className="px-4 py-2 rounded-lg bg-cyan-400 text-[#090d16] text-xs font-bold cursor-pointer"
              >
                Apply Change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Media Swapper Modal */}
      {activeMediaEdit && (
        <div
          id="viztr-live-edit-modal"
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#090d16] p-5 space-y-4 text-[#F3F0E9] shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-cyan-300">
                <ImageIcon className="w-4 h-4" />
                <span>Inline Media Swapper (Connected to Media Library)</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveMediaEdit(null)}
                className="text-[#929BA4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customMediaUrl}
                onChange={(e) => setCustomMediaUrl(e.target.value)}
                placeholder="/images/viztr/hero-pavilion.jpg"
                className="flex-1 rounded-xl border border-white/15 bg-[#101829] px-3 py-2 text-xs font-mono text-white"
              />
              <button
                type="button"
                onClick={() => handleSwapMedia(customMediaUrl)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-400 text-[#090d16] text-xs font-bold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Apply URL</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto">
              {cms.mediaLibrary.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwapMedia(item.url)}
                  className="p-2 rounded-xl border border-white/10 bg-[#101829] hover:border-cyan-400 text-left space-y-1.5 cursor-pointer"
                >
                  <div className="text-[11px] font-semibold truncate">{item.name}</div>
                  <div className="text-[10px] font-mono text-[#929BA4] truncate">{item.url}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
