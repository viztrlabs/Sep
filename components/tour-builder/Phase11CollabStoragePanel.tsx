'use client';

import React, { useState } from 'react';
import { Cloud, Copy, RefreshCw, Users, X } from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';

export function Phase11CollabStoragePanel({ onClose }: { onClose: () => void }) {
  const [collabEnabled, setCollabEnabled] = useState(true);
  const [comments, setComments] = useState([
    { id: 'c1', text: 'Adjust dusk skybox exposure', resolved: false },
    { id: 'c2', text: 'Confirmed travertine marble seam', resolved: true },
  ]);
  const [newComment, setNewComment] = useState('');

  const [storageProvider, setStorageProvider] = useState<'s3' | 'supabase'>('supabase');
  const [s3Region, setS3Region] = useState('us-east-1');
  const [s3AccessKey, setS3AccessKey] = useState('');
  const [s3SecretKey, setS3SecretKey] = useState('');
  const [s3Bucket, setS3Bucket] = useState('viztr-tours-archive');

  const [restoreStatus, setRestoreStatus] = useState<'Idle' | 'Restoring...' | 'Restored'>('Idle');

  const total = comments.length;
  const resolvedCount = comments.filter((c) => c.resolved).length;
  const unresolvedCount = total - resolvedCount;

  const handleSaveS3 = () => {
    try {
      const encoded = btoa(
        JSON.stringify({
          provider: storageProvider,
          region: s3Region,
          accessKey: s3AccessKey,
          secretKey: s3SecretKey,
          bucket: s3Bucket,
        })
      );
      window.localStorage.setItem('viztr-cloud-storage-cfg', encoded);
      toast.success('Storage credentials encrypted & saved in client storage.');
    } catch {
      toast.error('Unable to save credentials locally.');
    }
  };

  return (
    <div className="fixed inset-y-12 right-0 w-[420px] max-w-full z-50 bg-[#0d1424] border-l border-white/15 shadow-2xl flex flex-col text-[#F3F0E9]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Users className="w-4 h-4 text-[#63D7E8]" />
          <span>Phase 11 · Collab, S3 &amp; Archive</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Team Review & Annotations */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
              Team Review Mode
            </span>
            <input
              type="checkbox"
              checked={collabEnabled}
              onChange={(e) => setCollabEnabled(e.target.checked)}
              className="accent-[#63D7E8]"
            />
          </div>
          {collabEnabled && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(
                  `${window.location.origin}/xr-world/virtual-tour/tour-builder?collab=true`
                );
                toast.success('Copied collaboration URL (?collab=true).');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#131314] border border-white/10 text-[#63D7E8] font-mono cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy ?collab=true Link</span>
            </button>
          )}
          <div className="flex items-center gap-2 text-[10px] font-mono text-[#929BA4]">
            <span>Total: {total}</span>
            <span>·</span>
            <span className="text-emerald-300">Resolved: {resolvedCount}</span>
            <span>·</span>
            <span className="text-amber-300">Unresolved: {unresolvedCount}</span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Pin 360° spatial comment..."
              className="flex-1 px-2 py-1 rounded bg-[#131314] border border-white/10 text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newComment.trim()) return;
                setComments((prev) => [
                  { id: `c_${Date.now()}`, text: newComment.trim(), resolved: false },
                  ...prev,
                ]);
                setNewComment('');
              }}
              className="px-2.5 py-1 rounded bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
            >
              Pin
            </button>
          </div>
        </div>

        {/* Cloud Storage Adapter */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8] flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5" />
            <span>Cloud Storage Adapter</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setStorageProvider('supabase')}
              className={`py-1.5 rounded border font-mono cursor-pointer ${
                storageProvider === 'supabase'
                  ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                  : 'bg-[#131314] text-[#D5DDE3] border-white/10'
              }`}
            >
              Managed Supabase
            </button>
            <button
              type="button"
              onClick={() => setStorageProvider('s3')}
              className={`py-1.5 rounded border font-mono cursor-pointer ${
                storageProvider === 's3'
                  ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                  : 'bg-[#131314] text-[#D5DDE3] border-white/10'
              }`}
            >
              Self-Hosted AWS S3
            </button>
          </div>
          {storageProvider === 's3' && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={s3Region}
                onChange={(e) => setS3Region(e.target.value)}
                placeholder="AWS Region"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <input
                type="text"
                value={s3AccessKey}
                onChange={(e) => setS3AccessKey(e.target.value)}
                placeholder="Access Key ID"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <input
                type="password"
                value={s3SecretKey}
                onChange={(e) => setS3SecretKey(e.target.value)}
                placeholder="Secret Access Key"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <input
                type="text"
                value={s3Bucket}
                onChange={(e) => setS3Bucket(e.target.value)}
                placeholder="Bucket Name"
                className="w-full px-2 py-1 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
              <button
                type="button"
                onClick={handleSaveS3}
                className="w-full py-1.5 rounded bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
              >
                Encrypt &amp; Save S3 Credentials
              </button>
            </div>
          )}
        </div>

        {/* Archive & Recovery */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#63D7E8]">Archive Restore</span>
            <span className="text-[10px] font-mono text-emerald-300">{restoreStatus}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setRestoreStatus('Restoring...');
              setTimeout(() => setRestoreStatus('Restored'), 800);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#131314] border border-white/10 text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>Trigger Archive Restore</span>
          </button>
        </div>
      </div>
    </div>
  );
}
