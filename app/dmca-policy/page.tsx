import React from 'react';
import LegalDocumentLayout from '@/components/legal/LegalDocumentLayout';

export const metadata = {
  title: 'DMCA Policy | VizTR',
  description: 'Intellectual property protection and Digital Millennium Copyright Act notice procedures for VizTR.',
};

export default function DMCAPolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Intellectual Property"
      title="DMCA Policy"
      updatedAt="December 2026"
      summary="VizTR respects the intellectual property rights of architectural practices, developers, photographers, and partner studios."
      sections={[
        {
          heading: '1. Reporting Alleged Copyright Infringement',
          paragraphs: [
            'If you believe any render, film, 3D model, or hosted visual showcase published on this platform infringes a copyright you control, please notify our designated compliance contact at viztr.studio@gmail.com.',
            'Include identification of the copyrighted work, the exact URL of the material in question, your contact information, and a good-faith statement that the disputed use is unauthorized.',
          ],
        },
        {
          heading: '2. Takedown & Counter-Notification',
          paragraphs: [
            'Upon receiving a valid notice, VizTR will promptly review and temporarily restrict public access to the identified asset while communicating with the commission owner.',
            'Authorized rights holders may submit a counter-notice with supporting commission ownership documentation for prompt restoration.',
          ],
        },
      ]}
    />
  );
}
