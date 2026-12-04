'use client';

import { useContext } from 'react';
import { SiteContentModeContext } from '@/components/site/SiteContentProvider';
import {
  useSiteContentStore,
  useSiteContentDraftStore,
} from '@/lib/site-content-store';
import { getDefaultSection, type SectionType, type SiteSection } from '@/lib/site-content';

export function useSiteSection(
  sectionTypeOrId: SectionType | string,
  pageId: string = 'home'
): SiteSection | undefined {
  const mode = useContext(SiteContentModeContext);
  const publishedContent = useSiteContentStore((s) => s.content);
  const draftContent = useSiteContentDraftStore((s) => s.content);
  const content = mode === 'draft' ? draftContent : publishedContent;

  const page = content?.pages?.find((p) => p.id === pageId) || content?.pages?.[0];
  const found = page?.sections?.find(
    (s) => s.id === sectionTypeOrId || s.type === sectionTypeOrId
  );

  if (found) return found;
  try {
    return getDefaultSection(sectionTypeOrId as SectionType);
  } catch {
    return undefined;
  }
}

export default useSiteSection;
