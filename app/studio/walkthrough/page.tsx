import { permanentRedirect } from 'next/navigation';

export default function LegacyStudioWalkthroughRedirect() {
  permanentRedirect('/studio/walkthrough-animation?tab=walkthrough');
}
