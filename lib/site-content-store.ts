'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  buildDefaultSiteContent,
  getDefaultSection,
  type SectionType,
  type SiteContent,
  type SiteSection,
  type SiteSectionStyle,
} from '@/lib/site-content';

export const SITE_CONTENT_STORAGE_KEYS = {
  published: 'viztr-site-content-published-v2',
  draft: 'viztr-site-content-draft-v2',
} as const;

export interface SiteContentStoreState {
  content: SiteContent;
  setContent: (content: SiteContent) => void;
  updateTextField: (pageId: string, sectionId: string, fieldId: string, value: string) => void;
  updateMediaField: (
    pageId: string,
    sectionId: string,
    fieldId: string,
    patch: { urls?: string[]; isPlaceholder?: boolean; placeholderUrl?: string }
  ) => void;
  updateListItem: (pageId: string, sectionId: string, fieldId: string, itemId: string, values: Record<string, string>) => void;
  addListItem: (pageId: string, sectionId: string, fieldId: string, values?: Record<string, string>) => void;
  removeListItem: (pageId: string, sectionId: string, fieldId: string, itemId: string) => void;
  toggleSection: (pageId: string, sectionId: string) => void;
  moveSection: (pageId: string, sectionId: string, direction: 'up' | 'down') => void;
  addSection: (pageId: string, type: SectionType) => void;
  removeSection: (pageId: string, sectionId: string) => void;
  duplicateSection: (pageId: string, sectionId: string) => void;
  updateSectionStyle: (pageId: string, sectionId: string, style: Partial<SiteSectionStyle>) => void;
  reset: () => void;
}

function createSiteContentStore(storageKey: string) {
  return create<SiteContentStoreState>()(
    persist(
      (set) => ({
        content: buildDefaultSiteContent(),
        setContent: (content) => set({ content }),
        updateTextField: (pageId, sectionId, fieldId, value) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : {
                      ...p,
                      sections: p.sections.map((s) => {
                        if (s.id !== sectionId) return s;
                        const exists = s.fields.some((f) => f.kind === 'text' && f.id === fieldId);
                        const fields = exists
                          ? s.fields.map((f) =>
                              f.kind === 'text' && f.id === fieldId ? { ...f, value } : f
                            )
                          : [...s.fields, { kind: 'text' as const, id: fieldId, label: fieldId, value }];
                        return { ...s, fields };
                      }),
                    }
              ),
            },
          })),
        updateMediaField: (pageId, sectionId, fieldId, patch) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : {
                      ...p,
                      sections: p.sections.map((s) => {
                        if (s.id !== sectionId) return s;
                        const exists = s.fields.some((f) => f.kind === 'media' && f.id === fieldId);
                        const fields = exists
                          ? s.fields.map((f) =>
                              f.kind === 'media' && f.id === fieldId ? { ...f, ...patch } : f
                            )
                          : [
                              ...s.fields,
                              {
                                kind: 'media' as const,
                                id: fieldId,
                                label: fieldId,
                                mediaType: 'image' as const,
                                urls: patch.urls ?? [],
                                isPlaceholder: patch.isPlaceholder,
                                placeholderUrl: patch.placeholderUrl,
                              },
                            ];
                        return { ...s, fields };
                      }),
                    }
              ),
            },
          })),
        updateListItem: (pageId, sectionId, fieldId, itemId, values) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : {
                      ...p,
                      sections: p.sections.map((s) =>
                        s.id !== sectionId
                          ? s
                          : {
                              ...s,
                              fields: s.fields.map((f) =>
                                f.kind === 'list' && f.id === fieldId
                                  ? {
                                      ...f,
                                      items: f.items.map((it) =>
                                        it.id === itemId ? { ...it, values: { ...it.values, ...values } } : it
                                      ),
                                    }
                                  : f
                              ),
                            }
                      ),
                    }
              ),
            },
          })),
        addListItem: (pageId, sectionId, fieldId, values = {}) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : {
                      ...p,
                      sections: p.sections.map((s) =>
                        s.id !== sectionId
                          ? s
                          : {
                              ...s,
                              fields: s.fields.map((f) =>
                                f.kind === 'list' && f.id === fieldId
                                  ? {
                                      ...f,
                                      items: [
                                        ...f.items,
                                        { id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, values },
                                      ],
                                    }
                                  : f
                              ),
                            }
                      ),
                    }
              ),
            },
          })),
        removeListItem: (pageId, sectionId, fieldId, itemId) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : {
                      ...p,
                      sections: p.sections.map((s) =>
                        s.id !== sectionId
                          ? s
                          : {
                              ...s,
                              fields: s.fields.map((f) =>
                                f.kind === 'list' && f.id === fieldId
                                  ? { ...f, items: f.items.filter((it) => it.id !== itemId) }
                                  : f
                              ),
                            }
                      ),
                    }
              ),
            },
          })),
        toggleSection: (pageId, sectionId) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : {
                      ...p,
                      sections: p.sections.map((s) =>
                        s.id === sectionId ? { ...s, isVisible: !s.isVisible } : s
                      ),
                    }
              ),
            },
          })),
        moveSection: (pageId, sectionId, direction) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) => {
                if (p.id !== pageId) return p;
                const idx = p.sections.findIndex((s) => s.id === sectionId);
                if (idx === -1) return p;
                const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
                if (nextIdx < 0 || nextIdx >= p.sections.length) return p;
                const copy = [...p.sections];
                const [item] = copy.splice(idx, 1);
                copy.splice(nextIdx, 0, item);
                return { ...p, sections: copy };
              }),
            },
          })),
        addSection: (pageId, type) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) => {
                if (p.id !== pageId) return p;
                const base = getDefaultSection(type);
                const sec: SiteSection = {
                  ...base,
                  id: `${type}-${Date.now()}`,
                };
                return { ...p, sections: [...p.sections, sec] };
              }),
            },
          })),
        removeSection: (pageId, sectionId) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : { ...p, sections: p.sections.filter((s) => s.id !== sectionId) }
              ),
            },
          })),
        duplicateSection: (pageId, sectionId) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) => {
                if (p.id !== pageId) return p;
                const idx = p.sections.findIndex((s) => s.id === sectionId);
                if (idx === -1) return p;
                const orig = p.sections[idx];
                const clone: SiteSection = JSON.parse(JSON.stringify(orig));
                clone.id = `${orig.type}-${Date.now()}`;
                const copy = [...p.sections];
                copy.splice(idx + 1, 0, clone);
                return { ...p, sections: copy };
              }),
            },
          })),
        updateSectionStyle: (pageId, sectionId, style) =>
          set((state) => ({
            content: {
              ...state.content,
              pages: state.content.pages.map((p) =>
                p.id !== pageId
                  ? p
                  : {
                      ...p,
                      sections: p.sections.map((s) =>
                        s.id === sectionId ? { ...s, style: { ...s.style, ...style } } : s
                      ),
                    }
              ),
            },
          })),
        reset: () => set({ content: buildDefaultSiteContent() }),
      }),
      { name: storageKey }
    )
  );
}

export const useSiteContentStore = createSiteContentStore(SITE_CONTENT_STORAGE_KEYS.published);
export const useSiteContentDraftStore = createSiteContentStore(SITE_CONTENT_STORAGE_KEYS.draft);

export function publishSiteContent() {
  const draftContent = useSiteContentDraftStore.getState().content;
  useSiteContentStore.getState().setContent(JSON.parse(JSON.stringify(draftContent)));
}

export function resetSiteContentDraft() {
  useSiteContentDraftStore.getState().setContent(buildDefaultSiteContent());
}

export function useIsDraftDirty(): boolean {
  const pub = useSiteContentStore((s) => s.content);
  const draft = useSiteContentDraftStore((s) => s.content);
  return JSON.stringify(pub) !== JSON.stringify(draft);
}
