'use client';

import { useContext } from 'react';
import { SectionInstanceContext } from '@/components/site/SectionInstanceContext';
import { SiteContentModeContext } from '@/components/site/SiteContentProvider';
import { useSiteContentStore, useSiteContentDraftStore } from '@/lib/site-content-store';
import { getDefaultSection, type SectionType, type SiteSection } from '@/lib/site-content';

export function useSiteSection(type: SectionType): SiteSection | null {
  const instance = useContext(SectionInstanceContext);
  const mode = useContext(SiteContentModeContext);
  const published = useSiteContentStore((s) => s.content);
  const draft = useSiteContentDraftStore((s) => s.content);

  if (instance && instance.section?.type === type) {
    return instance.section;
  }

  const content = mode === 'draft' ? draft : published;
  for (const page of content.pages || []) {
    const found = page.sections.find((s) => s.type === type);
    if (found) return found;
  }

  return getDefaultSection(type);
}
