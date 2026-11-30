'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Upload, Globe, Sparkles, X, CheckCircle2, AlertCircle, Link2 } from 'lucide-react';
import {
  REMOTE_DEMO_PRESETS,
  SERVICE_IMPORT_FORMATS,
  type RemoteDemoPreset,
  type SpatialDisciplineKey,
} from '@/lib/spatial-assets';

export interface UniversalSpatialImportModalProps {
  open: boolean;
  activeService: SpatialDisciplineKey;
  fps: number;
  isLoading: boolean;
  parseProgress: number;
  statusMessage: string | null;
  errorMessage: string | null;
  onClose: () => void;
  onSelectLocalFile: (file: File) => void;
  onStreamRemoteUrl: (url: string, label?: string, targetService?: SpatialDisciplineKey) => void;
}

export default function UniversalSpatialImportModal({
  open,
  activeService,
  fps,
  isLoading,
  parseProgress,
  statusMessage,
  errorMessage,
  onClose,
  onSelectLocalFile,
  onStreamRemoteUrl,
}: UniversalSpatialImportModalProps) {
  const [activeTab, setActiveTab] = useState<'local' | 'remote'>('local');
  const [isDragging, setIsDragging] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const dropInputRef = useRef<HTMLInputElement | null>(null);

  const formatSpec = SERVICE_IMPORT_FORMATS[activeService] || SERVICE_IMPORT_FORMATS.webxr;

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      setUrlError(null);
      onSelectLocalFile(file);
    },
    [onSelectLocalFile]
  );

  const handleRemoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = remoteUrl.trim();
    if (!trimmed) {
      setUrlError('Enter an HTTP/HTTPS asset URL or choose a preset below.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setUrlError('URL must start with http://, https://, or /');
      return;
    }
    setUrlError(null);
    const derivedLabel = trimmed.split('/').pop()?.split('?')[0] || 'Remote Stream';
    onStreamRemoteUrl(trimmed, derivedLabel);
  };

  const handlePresetClick = (preset: RemoteDemoPreset) => {
    setUrlError(null);
    setRemoteUrl(preset.url);
    onStreamRemoteUrl(preset.url, preset.label, preset.targetService);
  };

  if (!open) return null;

  const clampedPct = Math.min(100, Math.max(0, Math.round(isLoading ? parseProgress : 100)));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050810]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Universal Spatial Asset Import and Streaming"
    >
      <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#090d16]/95 shadow-[0_0_50px_-12px_rgba(0,229,255,0.28)] overflow-hidden text-[#F3F0E9]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#0c1220] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#00e5ff] font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Universal Asset Ingestion · {formatSpec.label}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#F3F0E9]">
              Import Local File or Stream Remote URL
            </h3>
            <p className="text-xs text-[#929BA4]">{formatSpec.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-lg border border-white/15 bg-[#101829] text-[#929BA4] hover:text-white hover:border-[#00e5ff]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
              activeTab === 'local'
                ? 'border-[#00e5ff] bg-cyan-950/50 text-[#00e5ff]'
                : 'border-white/10 bg-[#101829] text-[#929BA4] hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tab A · Local Drag &amp; Drop</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('remote')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
              activeTab === 'remote'
                ? 'border-[#00e5ff] bg-cyan-950/50 text-[#00e5ff]'
                : 'border-white/10 bg-[#101829] text-[#929BA4] hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Tab B · Remote URL Streaming</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {activeTab === 'local' ? (
            <div>
              <input
                ref={dropInputRef}
                type="file"
                accept={`${formatSpec.accept},.json`}
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
                aria-label="Select local spatial asset"
              />
              <div
                role="button"
                tabIndex={0}
                onClick={() => dropInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') dropInputRef.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFiles(e.dataTransfer.files);
                }}
                className={`rounded-xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer space-y-3 ${
                  isDragging
                    ? 'border-[#00e5ff] bg-cyan-950/35'
                    : 'border-white/15 bg-[#0c1220]/70 hover:border-[#00e5ff]/60'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-cyan-950/70 border border-[#00e5ff]/40 text-[#00e5ff] flex items-center justify-center mx-auto">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="font-display text-sm font-bold text-[#F3F0E9]">
                    Drop {formatSpec.extensions.join(', ')} file here or click to browse
                  </div>
                  <div className="text-xs font-mono text-[#929BA4]">
                    Mounted instantaneously via <span className="text-cyan-300">URL.createObjectURL</span> · Zero server upload
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                  {formatSpec.extensions.map((ext) => (
                    <span
                      key={ext}
                      className="px-2 py-0.5 rounded bg-[#101829] border border-white/10 text-[10px] font-mono text-cyan-200"
                    >
                      {ext}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={handleRemoteSubmit} className="space-y-2.5">
                <label className="block text-xs font-mono text-[#D6DADF]" htmlFor="remote-spatial-url">
                  HTTP / HTTPS Asset Stream URL
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-[#929BA4] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="remote-spatial-url"
                      type="text"
                      value={remoteUrl}
                      onChange={(e) => setRemoteUrl(e.target.value)}
                      placeholder="https://example.com/pavilion.spz"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-white/15 bg-[#0c1220] text-xs font-mono text-[#F3F0E9] placeholder:text-[#66717D] focus:outline-none focus:border-[#00e5ff]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-4 py-2.5 rounded-lg bg-[#00e5ff] hover:bg-[#5ceeff] disabled:opacity-60 text-[#090d16] font-display font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isLoading ? 'Streaming…' : 'Stream URL'}
                  </button>
                </div>
                {urlError && (
                  <p className="text-[11px] font-mono text-rose-300 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{urlError}</span>
                  </p>
                )}
              </form>

              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#929BA4]">
                  Quick-Load Demo Presets
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {REMOTE_DEMO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handlePresetClick(preset)}
                      className="p-2.5 rounded-xl border border-white/12 bg-[#101829]/80 hover:border-[#00e5ff] hover:bg-cyan-950/35 text-left transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="text-xs font-mono font-bold text-[#F3F0E9]">
                        {preset.label}
                      </div>
                      <div className="text-[10px] font-mono text-cyan-300 mt-0.5">{preset.badge}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Status & Error Notices */}
          {(statusMessage || errorMessage) && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-mono flex items-center gap-2 ${
                errorMessage
                  ? 'border-rose-400/45 bg-rose-950/40 text-rose-200'
                  : 'border-emerald-400/40 bg-emerald-950/30 text-emerald-200'
              }`}
            >
              {errorMessage ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
              )}
              <span className="truncate">{errorMessage || statusMessage}</span>
            </div>
          )}

          {/* Live Telemetry Footer Bar */}
          <div className="rounded-xl border border-white/10 bg-[#0c1220] px-3.5 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#D6DADF] tabular-nums">
              <span className="text-[#00e5ff] font-semibold">
                Parsing Assets: {clampedPct}%
              </span>
              <span className="text-white/25">|</span>
              <span className="text-emerald-300 font-semibold">{fps} FPS</span>
              <span className="text-white/25">|</span>
              <span className="text-[#929BA4]">Zero-Install</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#00e5ff] transition-all duration-200"
                style={{ width: `${clampedPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
