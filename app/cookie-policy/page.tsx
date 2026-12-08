import React from 'react';
import LegalDocumentLayout from '@/components/legal/LegalDocumentLayout';

export const metadata = {
  title: 'Cookie Policy | VizTR',
  description: 'How VizTR uses essential session storage and cookies for authentication, theme preferences, and 3D viewer state.',
};

export default function CookiePolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Privacy & Preferences"
      title="Cookie Policy"
      updatedAt="December 2026"
      summary="VizTR keeps browser storage minimal, focusing on essential login sessions, theme preferences, and smooth 3D playback."
      sections={[
        {
          heading: '1. Essential Session Cookies',
          paragraphs: [
            'We use strictly necessary HTTP cookies and local session state to keep client portal and team authentication secure across page navigation.',
            'Disabling essential cookies in your browser may prevent signed-in workspaces and private preview links from loading properly.',
          ],
        },
        {
          heading: '2. Preference & Viewer Settings',
          paragraphs: [
            'Display preferences—such as Obsidian Dark or Warm Ivory Light mode and saved consultation drafts—are stored locally in your browser so your setup persists cleanly between visits.',
          ],
        },
        {
          heading: '3. Managing Browser Cookies',
          paragraphs: [
            'You can clear or restrict cookies anytime through your browser privacy controls. For questions regarding session storage, contact viztr.studio@gmail.com.',
          ],
        },
      ]}
    />
  );
}
