'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Smartphone, ArrowLeft, Box, CheckCircle2, ExternalLink } from 'lucide-react';
import {
  ANDROID_SCENE_VIEWER_INTENT_URL,
  NORDIC_PAVILION_GLB_PATH,
  NORDIC_PAVILION_USDZ_PATH,
  detectARPlatform,
  type ARPlatformCapabilities,
} from '@/lib/webar';

export default function DirectARLaunchPage() {
  const iosAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const androidAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const [platform, setPlatform] = useState<ARPlatformCapabilities>({
    isIOS: false,
    supportsQuickLook: false,
    isAndroid: false,
    isMobile: false,
  });
  const [autoLaunched, setAutoLaunched] = useState(false);

  useEffect(() => {
    const detected = detectARPlatform();
    setPlatform(detected);

    // Immediately trigger native AR viewer on mobile devices when arriving via desktop QR scan
    const timer = window.setTimeout(() => {
      if (detected.supportsQuickLook || detected.isIOS) {
        iosAnchorRef.current?.click();
        setAutoLaunched(true);
      } else if (detected.isAndroid) {
        androidAnchorRef.current?.click();
        setAutoLaunched(true);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, []);

  const isIOSNative = platform.supportsQuickLook || platform.isIOS;

  return (
    <main className="min-h-screen bg-[#090d16] text-[#F3F0E9] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0d1424] p-6 sm:p-7 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-300 font-semibold">
            <Smartphone className="w-4 h-4" />
            <span>VizTR Direct WebAR Launcher</span>
          </div>
          <Link
            href="/#xr-world-dashboard"
            prefetch={false}
            className="inline-flex items-center gap-1 text-xs font-mono text-[#929BA4] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </Link>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-[#F3F0E9]">
            Nordic Cliffside Pavilion
          </h1>
          <p className="text-xs text-[#929BA4] leading-relaxed">
            {isIOSNative
              ? 'Apple AR Quick Look detected. Tap below to place the 3D pavilion directly on your table or at 1:1 architectural scale.'
              : platform.isAndroid
              ? 'Android ARCore Scene Viewer detected. Tap below to project the 3D pavilion onto any physical surface.'
              : 'Select your device format below to launch native AR Quick Look (iOS) or Google Scene Viewer (Android).'}
          </p>
        </div>

        {/* Native iOS Quick Look Anchor (<a rel="ar"> with required <img> child) */}
        <div className="space-y-3">
          <a
            ref={iosAnchorRef}
            rel="ar"
            href={NORDIC_PAVILION_USDZ_PATH}
            className={`group block rounded-xl overflow-hidden border transition-colors ${
              isIOSNative
                ? 'border-cyan-400 bg-cyan-950/40 shadow-[0_0_24px_-6px_rgba(34,211,238,0.65)]'
                : 'border-white/15 bg-[#101829] hover:border-cyan-400/60'
            }`}
          >
            <div className="relative h-44 w-full overflow-hidden bg-[#090d16]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/viztr/xr-webar.jpg"
                alt="Launch Nordic Cliffside Pavilion in Apple AR Quick Look"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090d16]/90 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#63D7E8] text-[#090d16] font-mono text-xs font-bold">
                  <Box className="w-3.5 h-3.5" />
                  <span>Place in Apple Quick Look (.usdz)</span>
                </span>
                <span className="text-[11px] font-mono text-cyan-200">iOS Safari</span>
              </div>
            </div>
          </a>

          {/* Native Android Chrome Google Scene Viewer Intent */}
          <a
            ref={androidAnchorRef}
            href={ANDROID_SCENE_VIEWER_INTENT_URL}
            className={`w-full inline-flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border font-mono text-xs font-bold transition-colors ${
              platform.isAndroid
                ? 'border-cyan-400 bg-[#63D7E8] text-[#090d16]'
                : 'border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[#F3F0E9]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Open in Android Scene Viewer (.glb)</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
          </a>

          <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-mono text-[#929BA4]">
            <span>Direct GLB Asset</span>
            <a
              href={NORDIC_PAVILION_GLB_PATH}
              download="nordic-pavilion.glb"
              className="text-cyan-300 hover:underline"
            >
              nordic-pavilion.glb
            </a>
          </div>
        </div>

        {autoLaunched && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-950/40 border border-emerald-400/35 text-[11px] font-mono text-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>Native AR handoff triggered. Tap the preview card above if prompted.</span>
          </div>
        )}
      </div>
    </main>
  );
}
