import React from 'react';
import SphrSpaceEditor from '@/components/editor/sphr/SphrSpaceEditor';
import { CANONICAL_SPHR_SPACES } from '@/lib/bootstrap';

export const metadata = {
  title: 'SPHR Space Editor | VizTR /admin',
  description: 'Manage and calibrate multi-discipline SPHR World configurations.',
};

export default function AdminSpacesPage() {
  return (
    <SphrSpaceEditor
      initialConfig={CANONICAL_SPHR_SPACES['nordic-pavilion']}
      slug="nordic-pavilion"
    />
  );
}
