import React from 'react';
import LegalDocumentLayout from '@/components/legal/LegalDocumentLayout';

export const metadata = {
  title: 'Terms & Conditions | VizTR',
  description: 'Commission terms, deliverable licensing, revision scope, and interactive hosting terms for VizTR.',
};

export default function TermsConditionsPage() {
  return (
    <LegalDocumentLayout
      badge="Legal Documentation"
      title="Terms & Conditions"
      updatedAt="December 2026"
      summary="Clear commercial terms governing architectural visualization commissions, interactive 3D publishing, and client portal access."
      sections={[
        {
          heading: '1. Commission Scope & Milestone Sign-Offs',
          paragraphs: [
            'Each VizTR Studio or XR World engagement is governed by the confirmed camera count, interactive format scope, and delivery schedule outlined in your approved proposal.',
            'Projects progress sequentially through Design Intake, White-Model Framing, Lighting & Finishes, and Final Handover milestones.',
          ],
        },
        {
          heading: '2. Client Materials & Revision Rounds',
          paragraphs: [
            'Timely delivery depends on complete architectural drawings, material schedules, and consolidated feedback at each review checkpoint.',
            'Structural design changes introduced after white-model sign-off may be quoted cleanly as an addendum prior to production.',
          ],
        },
        {
          heading: '3. Commercial Usage Rights',
          paragraphs: [
            'Upon final settlement, clients receive a worldwide commercial license to publish commissioned renders, walkthrough films, and shared 3D links for marketing, investor briefings, and sales galleries.',
          ],
        },
      ]}
    />
  );
}
