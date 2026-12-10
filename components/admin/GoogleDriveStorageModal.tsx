'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  FileArchive,
  Folder,
  FolderOpen,
  HardDrive,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import { spatialFetchJson } from '@/lib/spatial/safe-fetch';
import type { GoogleDriveItem } from '@/lib/spatial/google-drive';

export interface GoogleDriveClientSession {
  accessToken: string | null;
  userEmail: string | null;
  userName: string | null;
  serviceAccountConfigured: boolean;
  sharedFolderId: string;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Folder';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

interface GoogleDriveConnectionModalProps {
  open: boolean;
  onClose: () => void;
  session: GoogleDriveClientSession;
  signingIn: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSharedFolderSaved: (folderId: string) => void;
  onOpenBrowser?: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function GoogleDriveConnectionModal({
  open,
  onClose,
  session,
  signingIn,
  onSignIn,
  onSignOut,
  onSharedFolderSaved,
  onOpenBrowser,
  onNotify,
}: GoogleDriveConnectionModalProps) {
  const [folderInput, setFolderInput] = useState(session.sharedFolderId || '');
  const [savingFolder, setSavingFolder] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFolderInput(session.sharedFolderId || '');
      setErrorMsg(null);
      setSavedNotice(null);
    }
  }, [open, session.sharedFolderId]);

  if (!open) return null;

  const isConnected = Boolean(session.accessToken || session.serviceAccountConfigured);

  const handleSaveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFolder(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const payload = JSON.stringify({ sharedFolderId: folderInput.trim() });
      const res = await spatialFetchJson<{
        success?: boolean;
        sharedFolderId?: string;
        error?: string;
      }>('/api/spatial/google-drive/config', () => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      }));
      if (!res.ok || !res.data?.success) {
        throw new Error(res.errorMessage || res.data?.error || 'Unable to save Shared Drive Folder ID.');
      }
      const nextId = res.data.sharedFolderId || '';
      onSharedFolderSaved(nextId);
      setFolderInput(nextId);
      const msg = nextId
        ? `Saved Shared Drive Folder ID (${nextId}).`
        : 'Cleared default Shared Drive Folder ID (browsing all Shared With Me items).';
      setSavedNotice(msg);
      onNotify(msg, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save folder configuration.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setSavingFolder(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-lg border border-[#353436] bg-[#131314] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#353436] bg-[#201f20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center text-[#63D7E8]">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-display font-bold text-white">
                Google Drive Storage Connection
              </h3>
              <p className="text-[11px] font-mono text-[#A1A1AA]">
                Shared Fleet · Import Pano2VR folders &amp; .zip bundles
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md border border-[#353436] text-[#A1A1AA] hover:text-white hover:border-[#63D7E8] cursor-pointer"
            aria-label="Close Google Drive connection modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Option 1: Google Workspace OAuth Sign-In */}
          <div className="rounded-md border border-[#353436] bg-[#201f20] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-white">
                1. Google Workspace OAuth (Instant Browser Session)
              </span>
              {session.accessToken ? (
                <span className="px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-[10px] font-mono text-emerald-300">
                  CONNECTED
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-[#131314] border border-[#353436] text-[10px] font-mono text-[#A1A1AA]">
                  NOT SIGNED IN
                </span>
              )}
            </div>

            {session.accessToken ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] font-mono text-[#dbfcff] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{session.userEmail || session.userName || 'Google Workspace Account'}</span>
                </div>
                <div className="flex items-center gap-2">
                  {onOpenBrowser && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenBrowser();
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#63D7E8] text-[#131314] text-[11px] font-mono font-bold hover:bg-[#dbfcff] cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Browse Drive
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-rose-400/60 text-[11px] font-mono text-[#A1A1AA] hover:text-rose-300 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    Disconnect
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[11px] font-mono text-[#A1A1AA] leading-relaxed">
                  Authenticate with your Google Workspace account to browse Shared Drives and sync Pano2VR packages directly into hosted spatial releases. Tokens stay strictly in session memory.
                </p>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={onSignIn}
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-md bg-white hover:bg-[#f1f3f4] text-[#1f1f1f] border border-[#dadce0] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  {signingIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1f1f1f]" />
                  ) : (
                    <span className="w-4 h-4 rounded-sm bg-[#4285F4] text-white text-[10px] font-bold flex items-center justify-center">
                      G
                    </span>
                  )}
                  <span>{signingIn ? 'Connecting Google Workspace...' : 'Sign in with Google'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Option 2: Default Shared Drive Folder ID */}
          <form onSubmit={handleSaveFolder} className="rounded-md border border-[#353436] bg-[#201f20] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="spatial-drive-folder-id"
                className="text-xs font-mono font-semibold text-white"
              >
                2. Target Shared Drive Folder ID (Optional)
              </label>
              <span className="text-[10px] font-mono text-[#71717A]">
                ID or drive.google.com link
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="spatial-drive-folder-id"
                type="text"
                value={folderInput}
                onChange={(e) => setFolderInput(e.target.value)}
                placeholder="e.g. 1A2b3C4d5E6f... or https://drive.google.com/drive/folders/..."
                className="flex-1 px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
              />
              <button
                type="submit"
                disabled={savingFolder}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer disabled:opacity-50 shrink-0"
              >
                {savingFolder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Save ID
              </button>
            </div>
            <p className="text-[10px] font-mono text-[#71717A]">
              Leave blank to browse all shared folders and `.zip` archives (`sharedWithMe`).
            </p>
          </form>

          {/* Option 3: Server-Side Service Account Env Readiness (No client secret input) */}
          <div className="rounded-md border border-[#353436] bg-[#201f20] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-white inline-flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-[#63D7E8]" />
                3. Server Service Account (Headless Fleet Sync)
              </span>
              <span
                className={`px-2 py-0.5 rounded-md border text-[10px] font-mono ${
                  session.serviceAccountConfigured
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#131314] border-[#353436] text-[#71717A]'
                }`}
              >
                {session.serviceAccountConfigured ? 'ENV READY' : 'AWAITING ENV'}
              </span>
            </div>
            <p className="text-[11px] font-mono text-[#A1A1AA] leading-relaxed">
              For unattended team sync without browser sign-in, configure{' '}
              <span className="text-[#dbfcff]">GOOGLE_DRIVE_CLIENT_EMAIL</span>,{' '}
              <span className="text-[#dbfcff]">GOOGLE_DRIVE_PRIVATE_KEY</span>, and{' '}
              <span className="text-[#dbfcff]">GOOGLE_DRIVE_SHARED_FOLDER_ID</span> in your server environment secrets and share your Drive folder with that service account email.
            </p>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-md border border-rose-500/40 bg-rose-950/30 text-[11px] font-mono text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {savedNotice && (
            <div className="px-3 py-2 rounded-md border border-emerald-500/40 bg-emerald-950/30 text-[11px] font-mono text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#353436]">
            <span className="text-[10px] font-mono text-[#71717A] inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#63D7E8]" />
              {isConnected ? 'Google Drive Shared Fleet Ready' : 'Connect Google Workspace or Server Env'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md border border-[#353436] bg-[#201f20] hover:border-[#63D7E8] text-xs font-mono text-white cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GoogleDriveBrowserModalProps {
  open: boolean;
  onClose: () => void;
  session: GoogleDriveClientSession;
  signingIn: boolean;
  onSignIn: () => Promise<void>;
  onOpenConfig: () => void;
  onSelectItem: (item: GoogleDriveItem) => void;
  initialFolderId?: string;
}

export function GoogleDriveBrowserModal({
  open,
  onClose,
  session,
  signingIn,
  onSignIn,
  onOpenConfig,
  onSelectItem,
  initialFolderId,
}: GoogleDriveBrowserModalProps) {
  const [items, setItems] = useState<GoogleDriveItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [setupMessage, setSetupMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [authSource, setAuthSource] = useState<string | null>(null);

  const activeFolderId =
    breadcrumbs.length > 0
      ? breadcrumbs[breadcrumbs.length - 1].id
      : initialFolderId || session.sharedFolderId || '';

  const fetchItems = useCallback(
    async (folderOverride?: string, queryOverride?: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        const folderToQuery = folderOverride !== undefined ? folderOverride : activeFolderId;
        if (folderToQuery) params.set('folderId', folderToQuery);
        const qVal = queryOverride !== undefined ? queryOverride : searchQuery;
        if (qVal.trim()) params.set('q', qVal.trim());

        const url = `/api/spatial/google-drive/list${params.toString() ? `?${params.toString()}` : ''}`;
        const res = await spatialFetchJson<{
          success?: boolean;
          connected?: boolean;
          setupRequired?: boolean;
          setupInstructions?: string;
          authSource?: string | null;
          items?: GoogleDriveItem[];
          error?: string;
        }>(url, () => ({
          method: 'GET',
          headers: session.accessToken
            ? { 'X-Google-Drive-Token': session.accessToken }
            : undefined,
        }));

        if (!res.ok || !res.data?.success) {
          throw new Error(res.errorMessage || res.data?.error || 'Failed to load Shared Drive items.');
        }

        setSetupRequired(Boolean(res.data.setupRequired));
        setSetupMessage(res.data.setupInstructions || '');
        setAuthSource(res.data.authSource || null);
        setItems(Array.isArray(res.data.items) ? res.data.items : []);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to browse Google Drive.');
        setItems([]);
      } finally {
        setLoading(false);
      }
    },
    [activeFolderId, searchQuery, session.accessToken]
  );

  useEffect(() => {
    if (open) {
      fetchItems();
    }
  }, [open, activeFolderId, session.accessToken, fetchItems]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-lg border border-[#353436] bg-[#131314] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#353436] bg-[#201f20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center text-[#63D7E8]">
              <HardDrive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-display font-bold text-white">
                Browse Shared Google Drive Files
              </h3>
              <p className="text-[11px] font-mono text-[#A1A1AA]">
                Select a Pano2VR output folder or `.zip` package to sync directly into this Spatial Bundle.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md border border-[#353436] text-[#A1A1AA] hover:text-white hover:border-[#63D7E8] cursor-pointer"
            aria-label="Close Shared Drive browser"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Breadcrumb Toolbar */}
        <div className="px-5 py-3 border-b border-[#353436] bg-[#131314] space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    fetchItems(activeFolderId, searchQuery);
                  }
                }}
                placeholder="Search Pano2VR folders or .zip archives..."
                className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
              />
            </div>
            <button
              type="button"
              onClick={() => fetchItems(activeFolderId, searchQuery)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-white cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#63D7E8] ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenConfig();
              }}
              className="px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-[11px] font-mono text-[#dbfcff] cursor-pointer"
            >
              Configure Drive
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono text-[#A1A1AA]">
            <button
              type="button"
              onClick={() => setBreadcrumbs([])}
              className="px-1.5 py-0.5 rounded-md hover:bg-[#201f20] text-[#dbfcff] cursor-pointer"
            >
              {session.sharedFolderId ? `Shared Folder (${session.sharedFolderId.slice(0, 8)}…)` : 'Shared Fleet Root'}
            </button>
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                <ChevronRight className="w-3 h-3 text-[#71717A]" />
                <button
                  type="button"
                  onClick={() => setBreadcrumbs(breadcrumbs.slice(0, idx + 1))}
                  className="px-1.5 py-0.5 rounded-md hover:bg-[#201f20] text-white cursor-pointer"
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
            {authSource && (
              <span className="ml-auto text-[10px] text-emerald-400">
                via{' '}
                {authSource === 'oauth'
                  ? 'Google Workspace OAuth'
                  : authSource === 'service_account'
                  ? 'Service Account'
                  : 'Public Link-Shared Drive'}
              </span>
            )}
          </div>
        </div>

        {/* File List Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs font-mono text-[#A1A1AA]">
              <Loader2 className="w-5 h-5 animate-spin text-[#63D7E8]" />
              <span>Querying Google Drive Shared Fleet...</span>
            </div>
          ) : setupRequired ? (
            <div className="rounded-md border border-[#353436] bg-[#201f20] p-6 text-center space-y-4">
              <div className="w-10 h-10 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center text-[#63D7E8] mx-auto">
                <Cloud className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h4 className="text-sm font-display font-bold text-white">
                  Connect Google Drive to Browse Shared Bundles
                </h4>
                <p className="text-xs font-mono text-[#A1A1AA] leading-relaxed">
                  {setupMessage ||
                    'Sign in with Google Workspace to access shared Pano2VR folders and .zip packages, or configure server Service Account environment variables.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={onSignIn}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-white hover:bg-[#f1f3f4] text-[#1f1f1f] border border-[#dadce0] text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  {signingIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span className="w-4 h-4 rounded-sm bg-[#4285F4] text-white text-[10px] font-bold flex items-center justify-center">
                      G
                    </span>
                  )}
                  <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenConfig();
                  }}
                  className="px-3 py-2 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-[#dbfcff] cursor-pointer"
                >
                  Configure Folder / Env
                </button>
              </div>
            </div>
          ) : errorMsg ? (
            <div className="rounded-md border border-rose-500/40 bg-rose-950/30 p-4 text-xs font-mono text-rose-300 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <div>{errorMsg}</div>
                <button
                  type="button"
                  onClick={() => fetchItems(activeFolderId, searchQuery)}
                  className="px-2.5 py-1 rounded-md bg-[#131314] border border-rose-500/40 text-[11px] text-white cursor-pointer"
                >
                  Retry
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-xs font-mono text-[#71717A]">
              <Folder className="w-6 h-6 mx-auto text-[#71717A]" />
              <p>No shared folders or `.zip` packages found in this location.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#353436] border border-[#353436] rounded-md overflow-hidden bg-[#201f20]">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-[#131314]/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center shrink-0">
                      {item.isFolder ? (
                        <Folder className="w-4 h-4 text-[#63D7E8]" />
                      ) : (
                        <FileArchive className="w-4 h-4 text-[#dbfcff]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-semibold text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-[10px] font-mono text-[#A1A1AA] flex flex-wrap items-center gap-x-2">
                        <span>{item.isFolder ? 'Pano2VR / Shared Folder' : 'ZIP Archive'}</span>
                        <span>·</span>
                        <span>{formatBytes(item.sizeBytes)}</span>
                        <span>·</span>
                        <span>Modified {formatDate(item.modifiedTime)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.isFolder && (
                      <button
                        type="button"
                        onClick={() =>
                          setBreadcrumbs((prev) => [...prev, { id: item.id, name: item.name }])
                        }
                        className="px-2.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-[11px] font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
                      >
                        Open
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectItem(item);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] text-[11px] font-mono font-bold cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
