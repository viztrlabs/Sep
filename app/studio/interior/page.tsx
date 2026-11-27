import { permanentRedirect } from 'next/navigation';

export default function LegacyStudioInteriorRedirect() {
  permanentRedirect('/studio/still-renders?tab=interior');
}