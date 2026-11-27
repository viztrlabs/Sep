import { permanentRedirect } from 'next/navigation';

export default function LegacyStudioAnimationRedirect() {
  permanentRedirect('/studio/walkthrough-animation?tab=animation');
}
