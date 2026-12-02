import React from 'react';
import SphrSpaceEditor from '@/components/editor/sphr/SphrSpaceEditor';
import {
  CANONICAL_SPHR_SPACES,
  parseSphrBootstrapJson,
  type SphrSpaceConfig,
} from '@/lib/bootstrap';
import { createClient } from '@/lib/supabase/server';
import { findLocalPublishedSphrSpaceBySlug } from '@/lib/backend/local-workspace-store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'SPHR Space Editor | VizTR /admin',
  description: 'Manage and calibrate multi-discipline SPHR World configurations.',
};

async function loadInitialSpace(slug: string): Promise<{ config: SphrSpaceConfig; experienceId?: string }> {
  const localSpace = findLocalPublishedSphrSpaceBySlug(slug);
  const fallback: SphrSpaceConfig =
    localSpace?.config || CANONICAL_SPHR_SPACES[slug] || CANONICAL_SPHR_SPACES['nordic-pavilion'];
  try {
    const supabase = await createClient();
    if (!supabase) return { config: fallback };

    const { data: exp } = await supabase
      .from('experiences')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (!exp?.id) return { config: fallback };

    const { data: cfgRow } = await supabase
      .from('experience_configs')
      .select('*')
      .eq('experience_id', exp.id)
      .maybeSingle();

    const rawCandidate =
      (cfgRow?.config as Record<string, unknown> | undefined) ||
      (cfgRow?.scene_config as Record<string, unknown> | undefined) ||
      (exp.config as Record<string, unknown> | undefined) ||
      (exp.metadata?.sphr as Record<string, unknown> | undefined) ||
      (exp.metadata?.config as Record<string, unknown> | undefined);

    if (rawCandidate) {
      const parsed = parseSphrBootstrapJson(rawCandidate);
      if (parsed.valid && parsed.config) {
        return { config: parsed.config, experienceId: String(exp.id) };
      }
    }
    return { config: fallback, experienceId: String(exp.id) };
  } catch {
    return { config: fallback };
  }
}

export default async function AdminSpacesPage() {
  const slug = 'nordic-pavilion';
  const { config, experienceId } = await loadInitialSpace(slug);

  return (
    <SphrSpaceEditor
      initialConfig={config}
      experienceId={experienceId}
      slug={slug}
    />
  );
}
