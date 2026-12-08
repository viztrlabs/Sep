import React from 'react';
import LegalDocumentLayout from '@/components/legal/LegalDocumentLayout';

export const metadata = {
  title: 'Privacy Policy | VizTR',
  description: 'How VizTR protects client architectural drawings, workspace credentials, and personal information.',
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Legal Documentation"
      title="Privacy Policy"
      updatedAt="December 2026"
      summary="VizTR treats architectural files, client contact details, and private review links with strict confidentiality across every commission."
      sections={[
        {
          heading: '1. Information We Collect',
          paragraphs: [
            'When you request a quote, book a consultation, or open a client portal, we collect only the contact details, firm name, and project brief specifications you provide directly.',
            'For active commissions, uploaded architectural drawings, 3D models, and feedback comments are stored exclusively within project-scoped private storage.',
          ],
        },
        {
          heading: '2. How Project Data Is Used',
          paragraphs: [
            'Your project materials are used strictly to produce commissioned renders, walkthrough films, and interactive 3D experiences.',
            'We never sell, share, or publish private client files publicly unless explicitly approved in writing by your team after final handover.',
          ],
        },
        {
          heading: '3. Access Control & Data Requests',
          paragraphs: [
            'Private draft links and project workspaces are protected by scoped access credentials and short-lived signed file URLs.',
            'You may request export or deletion of your workspace account or inquiry history at any time by writing to viztr.studio@gmail.com.',
          ],
        },
      ]}
    />
  );
}
