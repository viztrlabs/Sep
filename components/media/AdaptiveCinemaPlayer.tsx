'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Volume1,
  SkipBack,
  SkipForward,
  Plus,
  Minus,
} from 'lucide-react';

export interface CinemaTrack {
  id: string;
  title: string;
  subtitle?: string;
  category?: string;
  durationLabel?: string;
  posterImage: string;
  videoUrl?: string;
}

interface AdaptiveCinemaPlayerProps {
  tracks: CinemaTrack[];
  variant?: 'showreel' | 'cinema';
  autoPlay?: boolean;
  initialMuted?: boolean;
  ariaLabel?: string;
  className?: string;
}

const TRACK_DURATION_MS = 7500;

export default function AdaptiveCinemaPlayer({
  tracks,
  variant = 'cinema',
  autoPlay = true,
  initialMuted = true,
  ariaLabel = 'Architectural cinema showcase player',
  className = '',
}: AdaptiveCinemaPlayerProps) {
  const safeTracks = tracks.length > 0 ? tracks : [];
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(initialMuted);
  const [volume, setVolume] = useState(0.7);
  const [progressPct, setProgressPct] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const rafRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);

  const currentTrack = safeTracks[trackIdx % Math.max(1, safeTracks.length)];
  const hasNativeVideo = Boolean(currentTrack?.videoUrl);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = () => setReducedMotion(mq.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  // Gentle synthesized ambient room bed synced to Play / Volume / Mute for canvas sequences
  const syncAmbientAudio = useCallback(
    (playing: boolean, muted: boolean, vol: number, fromUserGesture: boolean) => {
      if (hasNativeVideo) return;
      const targetGain = playing && !muted ? Math.max(0, Math.min(1, vol)) * 0.045 : 0;

      if (!audioCtxRef.current) {
        if (!fromUserGesture || targetGain <= 0 || typeof window === 'undefined') return;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const masterGain = ctx.createGain();
        masterGain.gain.value = targetGain;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;

        // Warm low architectural pad chord (C2 + G2)
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.value = 130.81;

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.value = 196.0;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(masterGain);
        masterGain.connect(ctx.destination);

        osc1.start();
        osc2.start();

        audioCtxRef.current = ctx;
        gainNodeRef.current = masterGain;
        return;
      }

      const ctx = audioCtxRef.current;
      const gain = gainNodeRef.current;
      if (!ctx || !gain) return;
      if (fromUserGesture && ctx.state === 'suspended') {
        void ctx.resume();
      }
      gain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
    },
    [hasNativeVideo]
  );

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        gainNodeRef.current = null;
      }
    };
  }, []);

  // Sync HTML5 <video> element when a custom MP4/WebM URL is used
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !hasNativeVideo) return;
    vid.muted = isMuted;
    vid.volume = volume;
    if (isPlaying) {
      void vid.play().catch(() => {
        // Browsers may block unmuted autoplay; ensure clean muted playback fallback
        vid.muted = true;
        setIsMuted(true);
        void vid.play().catch(() => {});
      });
    } else {
      vid.pause();
    }
  }, [hasNativeVideo, isPlaying, isMuted, volume, currentTrack?.videoUrl]);

  // Adaptive canvas timeline loop when driving showcase stills
  useEffect(() => {
    if (hasNativeVideo || !isPlaying || safeTracks.length === 0) {
      return;
    }

    lastFrameTimeRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(250, now - lastFrameTimeRef.current);
      lastFrameTimeRef.current = now;
      const increment = (dt / TRACK_DURATION_MS) * 100;

      setProgressPct((prev) => {
        const next = prev + increment;
        if (next >= 100) {
          setTrackIdx((idx) => (idx + 1) % safeTracks.length);
          return 0;
        }
        return next;
      });

      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [hasNativeVideo, isPlaying, safeTracks.length]);

  const handleTogglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    syncAmbientAudio(next, isMuted, volume, true);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    syncAmbientAudio(isPlaying, nextMuted, volume, true);
  };

  const handleAdjustVolume = (delta: number) => {
    const nextVol = Math.max(0, Math.min(1, Math.round((volume + delta) * 10) / 10));
    const nextMuted = nextVol === 0;
    setVolume(nextVol);
    setIsMuted(nextMuted);
    syncAmbientAudio(isPlaying, nextMuted, nextVol, true);
  };

  const handlePrevTrack = () => {
    if (safeTracks.length === 0) return;
    setTrackIdx((prev) => (prev - 1 + safeTracks.length) % safeTracks.length);
    setProgressPct(0);
  };

  const handleNextTrack = () => {
    if (safeTracks.length === 0) return;
    setTrackIdx((prev) => (prev + 1) % safeTracks.length);
    setProgressPct(0);
  };

  if (!currentTrack) return null;

  const isShowreel = variant === 'showreel';
  const zoomScale =
    reducedMotion || !isPlaying
      ? 1.02
      : 1 + (progressPct / 100) * 0.06;

  return (
    <div
      aria-label={ariaLabel}
      className={`relative w-full overflow-hidden bg-[#090d16] text-[#F3F0E9] border border-[var(--vz-border)] rounded-2xl ${
        isShowreel
          ? 'aspect-[16/10] sm:aspect-[16/9] lg:aspect-[21/10]'
          : 'aspect-[16/10] sm:aspect-[16/9] min-h-[380px] sm:min-h-[480px] lg:min-h-[560px]'
      } ${className}`}
    >
      {/* Active Media Canvas or Native MP4 Video */}
      {hasNativeVideo ? (
        <video
          ref={videoRef}
          key={currentTrack.videoUrl}
          src={currentTrack.videoUrl}
          poster={currentTrack.posterImage}
          playsInline
          loop={safeTracks.length <= 1}
          muted={isMuted}
          onTimeUpdate={(e) => {
            const vid = e.currentTarget;
            if (vid.duration > 0) {
              setProgressPct((vid.currentTime / vid.duration) * 100);
            }
          }}
          onEnded={handleNextTrack}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <div
          className="absolute inset-0 transition-transform duration-300 ease-linear will-change-transform"
          style={{ transform: `scale(${zoomScale.toFixed(4)})` }}
        >
          <Image
            key={currentTrack.id}
            src={currentTrack.posterImage}
            alt={currentTrack.title}
            fill
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
        </div>
      )}

      {/* Architectural Contrast Scrims */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090d16]/90 via-[#090d16]/25 to-[#090d16]/40"
        aria-hidden="true"
      />

      {/* Top Subtle Caption Bar */}
      <div className="absolute top-4 left-4 right-4 sm:top-6 sm:left-6 sm:right-6 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#090d16]/85 border border-white/15 text-xs font-mono text-[#63D7E8]">
          <span>{currentTrack.category || (isShowreel ? 'VizTR Architectural Showreel' : 'Walkthrough Cinema')}</span>
        </div>

        {!isShowreel && (
          <div className="px-3.5 py-1.5 rounded-lg bg-[#090d16]/85 border border-white/15 text-xs font-mono text-[#D6DADF] tabular-nums">
            {String(trackIdx + 1).padStart(2, '0')} / {String(safeTracks.length).padStart(2, '0')}
            {currentTrack.durationLabel ? ` · ${currentTrack.durationLabel}` : ''}
          </div>
        )}
      </div>

      {/* Bottom Controls & Title Overlay */}
      <div className="absolute bottom-0 inset-x-0 z-20 p-4 sm:p-6 lg:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h3 className="font-display text-lg sm:text-2xl lg:text-3xl font-bold text-[#F3F0E9] leading-tight">
              {currentTrack.title}
            </h3>
            {currentTrack.subtitle && (
              <p className="text-xs sm:text-sm text-[#D6DADF] line-clamp-2">
                {currentTrack.subtitle}
              </p>
            )}
          </div>

          {/* Player Transport Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isShowreel && safeTracks.length > 1 && (
              <button
                type="button"
                onClick={handlePrevTrack}
                aria-label="Previous track"
                title="Previous track"
                className="w-10 h-10 rounded-lg border border-white/20 bg-[#090d16]/85 hover:border-[#63D7E8] text-[#F3F0E9] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#090d16] font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            {!isShowreel && safeTracks.length > 1 && (
              <button
                type="button"
                onClick={handleNextTrack}
                aria-label="Next track"
                title="Next track"
                className="w-10 h-10 rounded-lg border border-white/20 bg-[#090d16]/85 hover:border-[#63D7E8] text-[#F3F0E9] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            )}

            {!isShowreel && (
              <div className="inline-flex items-center gap-1 h-10 px-2 rounded-lg border border-white/20 bg-[#090d16]/85">
                <button
                  type="button"
                  onClick={() => handleAdjustVolume(-0.2)}
                  aria-label="Decrease volume"
                  title="Volume Down"
                  className="w-7 h-7 rounded-md hover:bg-white/10 text-[#D6DADF] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono text-[#D6DADF] tabular-nums w-9 text-center">
                  {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
                </span>
                <button
                  type="button"
                  onClick={() => handleAdjustVolume(0.2)}
                  aria-label="Increase volume"
                  title="Volume Up"
                  className="w-7 h-7 rounded-md hover:bg-white/10 text-[#D6DADF] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              title={isMuted ? 'Unmute' : 'Mute'}
              className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isMuted
                  ? 'border-white/20 bg-[#090d16]/85 text-[#D6DADF] hover:border-[#63D7E8]'
                  : 'border-[#63D7E8]/60 bg-cyan-950/60 text-[#63D7E8]'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : volume < 0.5 ? (
                <Volume1 className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span>{isMuted ? 'Unmute' : 'Mute'}</span>
            </button>
          </div>
        </div>

        {/* Minimal Scrubbing Timeline Bar */}
        <div
          className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Playback progress"
        >
          <div
            className="h-full bg-[#63D7E8] transition-[width] duration-100 ease-linear"
            style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
          />
        </div>
      </div>
    </div>
  );
}
