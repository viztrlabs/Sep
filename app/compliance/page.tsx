import React from 'react';
import LegalDocumentLayout from '@/components/legal/LegalDocumentLayout';

export const metadata = {
  title: 'Compliance Disclosures | VizTR',
  description: 'Architectural visualization disclaimers, confidentiality commitments, and browser hardware disclosures.',
};

export default function ComplianceDisclosuresPage() {
  return (
    <LegalDocumentLayout
      badge="Regulatory & Production Standards"
      title="Compliance Disclosures"
      updatedAt="December 2026"
      summary="Transparency notices covering architectural visual representation, data security under NDA, and interactive 3D device compatibility."
      sections={[
        {
          heading: '1. Architectural Representation Disclaimer',
          paragraphs: [
            'All exterior and interior renders, walkthrough films, 360° virtual tours, and interactive 3D scenes are artistic representations prepared from architectural plans and material specifications available at the time of production.',
            'Final built dimensions, landscaping maturity, neighboring structures, finishes, and lighting conditions may evolve during construction and municipal approvals.',
          ],
        },
        {
          heading: '2. Client Confidentiality & NDA Governance',
          paragraphs: [
            'Unpublished CAD/BIM drawings, commercial budgets, and pre-launch masterplans are handled under mutual confidentiality and stored in restricted project environments accessible only to authorized personnel.',
          ],
        },
        {
          heading: '3. Device & WebXR Capability Notice',
          paragraphs: [
            'Interactive 3D, WebAR, and VR experiences run directly inside modern browsers. Immersive camera AR and headset VR features require compatible mobile or headset sensors; all other devices smoothly fall back to interactive 3D orbit controls.',
          ],
        },
      ]}
    />
  );
}
