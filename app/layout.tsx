import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import './globals.css';
import { ThemeProvider } from '@/lib/theme-provider';
import NextAuthProvider from '@/components/providers/NextAuthProvider';
import LayoutShell from '@/components/layout/LayoutShell';
import GlobalViewers from '@/components/layout/GlobalViewers';
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics';
import { GoogleTagManager } from '@/components/analytics/GoogleTagManager';
import { OrganizationJsonLd, WebSiteJsonLd } from '@/components/seo';
import ConsentModalWrapper from '@/components/analytics/ConsentModalWrapper';
import CMSRuntimeBridge from '@/components/providers/CMSRuntimeBridge';

const fontVars = {
  '--font-manrope': "'Manrope', ui-sans-serif, system-ui, sans-serif",
  '--font-body-sans': "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  '--font-jetbrains-mono': "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
} as CSSProperties;

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://viztr.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'VizTR — Architectural Visualization & Spatial XR Platform',
    template: '%s | VizTR',
  },
  description:
    'Visual. Tech. Reality. 7 architectural visualization and spatial services: Still Renders (Exterior & Interior), Architectural Walkthrough & Animation, WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat.',
  openGraph: {
    title: 'VizTR — Architectural Visualization & Spatial XR Platform',
    description:
      'Still Renders (Exterior & Interior), Architectural Walkthrough & Animation, and browser-native WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat.',
    type: 'website',
    siteName: 'VizTR',
    url: SITE_URL,
    images: [
      {
        url: '/images/viztr/hero-pavilion.jpg',
        width: 1600,
        height: 900,
        alt: 'VizTR Monolithic Architectural Visualization Pavilion',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VizTR — Architectural Visualization & Spatial XR Platform',
    description:
      'Still Renders, Architectural Walkthrough & Animation, WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat experiences.',
    images: ['/images/viztr/hero-pavilion.jpg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={fontVars} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Manrope:wght@500;600;700;800&family=Outfit:wght@500;600;700&family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(){
                if(typeof window==='undefined')return;
                var OF=window.fetch;
                window.fetch=function(){var a=arguments;if(a[1]&&a[1].headers){var h=a[1].headers;if(h instanceof Headers){var ks=[];h.forEach(function(v,k){if(/[^\\x00-\\xff]/.test(v))ks.push(k)});ks.forEach(function(k){h.delete(k)})}else if(typeof h==='object'){Object.keys(h).forEach(function(k){if(typeof h[k]==='string'&&/[^\\x00-\\xff]/.test(h[k]))delete h[k]})}}return OF.apply(this,a)};
              })();
            `,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('viztr-theme') || 'dark';
                  var systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                  var mode = saved === 'system' ? (systemDark ? 'dark' : 'light') : (saved === 'light' ? 'light' : 'dark');
                  var themeId = saved === 'system' ? mode : saved;
                  document.documentElement.classList.remove('light', 'dark');
                  document.documentElement.classList.add(mode);
                  document.documentElement.classList.add('theme-' + themeId);
                  document.documentElement.setAttribute('data-theme', themeId);
                  document.documentElement.setAttribute('data-theme-setting', saved);
                  document.documentElement.style.colorScheme = mode;
                } catch (e) {}
              })();
            `,
          }}
        />
        <GoogleTagManager />
      </head>
      <body
        className="min-h-screen flex flex-col antialiased bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] selection:bg-[var(--vz-accent)] selection:text-[var(--vz-accent-fg)]"
        suppressHydrationWarning
      >
        <NextAuthProvider>
          <ThemeProvider>
            <CMSRuntimeBridge />
            <LayoutShell>{children}</LayoutShell>
            <GlobalViewers />
          </ThemeProvider>
        </NextAuthProvider>
        {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
          <GoogleAnalytics measurementId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
        )}
        <ConsentModalWrapper />
        <OrganizationJsonLd
          name="VizTR"
          url={SITE_URL}
          logo={`${SITE_URL}/images/viztr/hero-pavilion.jpg`}
          description="Architectural visualization studio and spatial XR platform delivering Still Renders (Exterior & Interior), Architectural Walkthrough & Animation, WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat."
          email="viztr.studio@gmail.com"
          phone="+91 9336561591"
          address={{
            streetAddress: 'Pitampura AU Block',
            addressLocality: 'Delhi',
            addressRegion: 'Delhi',
            postalCode: '110092',
            addressCountry: 'India',
          }}
          socialLinks={[
            'https://instagram.com/viztr_official',
            'https://www.threads.com/@viztr_official',
            'https://x.com/viztr_official',
            'https://facebook.com/profile.php?id=61581506345579',
            'https://discord.gg/XKFwVBxSDR',
            'https://linkedin.com/in/viztrofficial',
            'https://www.youtube.com/@VizTR_Official',
          ]}
        />
        <WebSiteJsonLd
          name="VizTR"
          url={SITE_URL}
          searchUrl={`${SITE_URL}/portfolio?q={search_term_string}`}
        />
      </body>
    </html>
  );
}