import { permanentRedirect } from 'next/navigation';

export default function LegacyStudioExteriorRedirect() {
  permanentRedirect('/studio/still-renders?tab=exterior');
}