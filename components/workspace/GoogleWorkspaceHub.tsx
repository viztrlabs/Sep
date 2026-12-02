'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Loader2,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from '@/lib/firebase';
import {
  createDriveFolder,
  deleteDriveFile,
  fetchGoogleDriveFiles,
  fetchGoogleDriveQuota,
  type DriveFile,
  type DriveStorageQuota,
} from '@/lib/google-drive';
import {
  createTask,
  deleteTask,
  listGmailMessages,
  listTaskLists,
  listTasks,
  openGoogleDrivePicker,
  sendGmailMessage,
  trashGmailMessage,
  updateTaskStatus,
  type GmailMessageSummary,
  type GoogleTaskItem,
  type GoogleTaskList,
  type PickedDriveFile,
} from '@/lib/google-workspace';
import { Button, Dialog, Input, Surface, Textarea } from '@/components/ui';
import { useAppStore } from '@/lib/store';

type WorkspaceTab = 'drive' | 'picker' | 'gmail' | 'tasks';

interface PendingConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

export default function GoogleWorkspaceHub() {
  const { showToast } = useAppStore();

  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('drive');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Drive state
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [driveQuota, setDriveQuota] = useState<DriveStorageQuota | null>(null);
  const [driveSearch, setDriveSearch] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [loadingDrive, setLoadingDrive] = useState(false);

  // Picker state
  const [pickedFiles, setPickedFiles] = useState<PickedDriveFile[]>([]);
  const [launchingPicker, setLaunchingPicker] = useState(false);

  // Gmail state
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [gmailQuery, setGmailQuery] = useState('');
  const [loadingGmail, setLoadingGmail] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  // Tasks state
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [activeTaskListId, setActiveTaskListId] = useState('@default');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskNotes, setNewTaskNotes] = useState('');

  // Mandatory explicit confirmation dialog for every mutating/destructive Workspace API call
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authUser) => {
        setUser(authUser);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
      }
    );
    return unsubscribe;
  }, []);

  const requireToken = useCallback(async (): Promise<string | null> => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return null;
    }
    return token;
  }, []);

  const loadDrive = useCallback(
    async (queryOverride?: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingDrive(true);
      setErrorMsg(null);
      try {
        const [filesRes, quotaRes] = await Promise.all([
          fetchGoogleDriveFiles(token, { searchQuery: queryOverride ?? driveSearch }),
          fetchGoogleDriveQuota(token).catch(() => null),
        ]);
        setDriveFiles(filesRes.files);
        if (quotaRes) setDriveQuota(quotaRes);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load Google Drive files.');
      } finally {
        setLoadingDrive(false);
      }
    },
    [driveSearch, requireToken]
  );

  const loadGmail = useCallback(
    async (queryOverride?: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingGmail(true);
      setErrorMsg(null);
      try {
        const list = await listGmailMessages(token, { query: queryOverride ?? gmailQuery });
        setMessages(list);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load Gmail messages.');
      } finally {
        setLoadingGmail(false);
      }
    },
    [gmailQuery, requireToken]
  );

  const loadTasks = useCallback(
    async (listIdOverride?: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingTasks(true);
      setErrorMsg(null);
      try {
        const lists = await listTaskLists(token);
        setTaskLists(lists);
        const targetId = listIdOverride || (lists[0]?.id ?? '@default');
        setActiveTaskListId(targetId);
        const items = await listTasks(token, targetId);
        setTasks(items);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load Google Tasks.');
      } finally {
        setLoadingTasks(false);
      }
    },
    [requireToken]
  );

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        showToast(`Connected Google Workspace as ${result.user.email || 'Google user'}.`, 'success');
        void loadDrive('');
        void loadGmail('');
        void loadTasks();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google sign-in was cancelled or blocked.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setDriveFiles([]);
    setMessages([]);
    setTasks([]);
    setPickedFiles([]);
    showToast('Signed out of Google Workspace.', 'info');
  };

  const handleOpenPicker = async () => {
    const token = await requireToken();
    if (!token) return;
    setLaunchingPicker(true);
    setErrorMsg(null);
    try {
      await openGoogleDrivePicker(token, (files) => {
        setPickedFiles((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          return [...files.filter((f) => !existingIds.has(f.id)), ...prev];
        });
        showToast(`Selected ${files.length} file(s) from Google Picker.`, 'success');
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to launch Google Picker.');
    } finally {
      setLaunchingPicker(false);
    }
  };

  const runConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setExecutingConfirm(true);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Workspace action failed.');
      showToast(err?.message || 'Workspace action failed.', 'error');
    } finally {
      setExecutingConfirm(false);
    }
  };

  return (
    <div className="space-y-6">
      <Surface padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-[#63D7E8]">
            Google Workspace · Drive · Picker · Gmail · Tasks
          </div>
          <h2 className="text-xl font-display font-bold text-[var(--vz-text-primary)]">
            Google Workspace Studio Hub
          </h2>
          <p className="text-xs text-[var(--vz-text-secondary)]">
            Browse Drive archives, pick architectural files via Google Picker, triage client Gmail threads, and track studio tasks.
          </p>
        </div>

        {needsAuth ? (
          <button
            type="button"
            disabled={isLoggingIn}
            onClick={handleLogin}
            className="gsi-material-button inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-white text-[#1f1f1f] border border-[#747775] hover:bg-[#f8f9fa] font-medium text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60 shrink-0"
          >
            <span className="w-5 h-5 shrink-0" aria-hidden="true">
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            </span>
            <span>{isLoggingIn ? 'Signing in…' : 'Sign in with Google'}</span>
          </button>
        ) : (
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                {user?.displayName || 'Connected Account'}
              </div>
              <div className="text-[11px] font-mono text-[#63D7E8]">{user?.email}</div>
            </div>
            <Button size="sm" variant="secondary" onClick={handleSignOut}>
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </Button>
          </div>
        )}
      </Surface>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl border border-rose-500/30 bg-rose-950/30 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {!needsAuth && (
        <>
          {/* Service Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'drive', label: 'Google Drive', icon: HardDrive },
                { id: 'picker', label: 'Google Picker', icon: FolderOpen },
                { id: 'gmail', label: 'Gmail', icon: Mail },
                { id: 'tasks', label: 'Google Tasks', icon: CheckSquare },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0d141c] text-[#63D7E8] border-cyan-400/50'
                      : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-[var(--vz-border)] hover:text-[var(--vz-text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* GOOGLE DRIVE TAB */}
          {activeTab === 'drive' && (
            <Surface padding="md" className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={driveSearch}
                      onChange={(e) => setDriveSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadDrive();
                      }}
                      placeholder="Search Google Drive files..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                    />
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void loadDrive()} disabled={loadingDrive}>
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingDrive ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="New folder name..."
                    className="px-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!newFolderName.trim()) return;
                      const folderTitle = newFolderName.trim();
                      setPendingConfirm({
                        title: 'Create Google Drive Folder?',
                        description: `Create a new folder named "${folderTitle}" in your Google Drive?`,
                        confirmLabel: 'Create Folder',
                        onConfirm: async () => {
                          const token = await requireToken();
                          if (!token) return;
                          await createDriveFolder(token, folderTitle);
                          setNewFolderName('');
                          showToast(`Created folder "${folderTitle}" in Google Drive.`, 'success');
                          await loadDrive();
                        },
                      });
                    }}
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    New Folder
                  </Button>
                </div>
              </div>

              {driveQuota && (
                <div className="text-xs font-mono text-[var(--vz-text-secondary)]">
                  Storage used: {driveQuota.usage} / {driveQuota.limit} ({driveQuota.usagePercentage}%)
                </div>
              )}

              <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden">
                {loadingDrive ? (
                  <div className="p-8 text-center text-xs text-[var(--vz-text-secondary)] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#63D7E8]" />
                    Loading Drive files…
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--vz-text-tertiary)]">
                    No files returned. Click Refresh or adjust your search query.
                  </div>
                ) : (
                  driveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                          {file.size || '—'} · {file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:text-[#63D7E8]"
                            title="Open in Google Drive"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              title: 'Delete file from Google Drive?',
                              description: `Permanently delete "${file.name}" from Google Drive? This action cannot be undone.`,
                              confirmLabel: 'Delete File',
                              danger: true,
                              onConfirm: async () => {
                                const token = await requireToken();
                                if (!token) return;
                                await deleteDriveFile(token, file.id);
                                showToast(`Deleted "${file.name}" from Google Drive.`, 'info');
                                await loadDrive();
                              },
                            })
                          }
                          className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                          title="Delete file"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Surface>
          )}

          {/* GOOGLE PICKER TAB */}
          {activeTab === 'picker' && (
            <Surface padding="md" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--vz-text-primary)]">
                    Google Picker File Selector
                  </h3>
                  <p className="text-xs text-[var(--vz-text-secondary)]">
                    Select CAD drawings, PDF floorplans, or 360° assets directly from your Google Drive using the official Google Picker widget.
                  </p>
                </div>
                <Button size="sm" onClick={() => void handleOpenPicker()} disabled={launchingPicker}>
                  <FolderOpen className="w-3.5 h-3.5" />
                  {launchingPicker ? 'Opening Picker…' : 'Open Google Picker'}
                </Button>
              </div>

              {pickedFiles.length > 0 ? (
                <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden">
                  {pickedFiles.map((file) => (
                    <div key={file.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                          {file.mimeType}
                        </div>
                      </div>
                      {file.url && (
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-mono text-[#63D7E8] hover:underline shrink-0"
                        >
                          Open
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-xl border border-dashed border-[var(--vz-border)] text-center text-xs text-[var(--vz-text-tertiary)]">
                  No files selected yet. Click &ldquo;Open Google Picker&rdquo; above to choose files from Drive.
                </div>
              )}
            </Surface>
          )}

          {/* GMAIL TAB */}
          {activeTab === 'gmail' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Surface padding="md" className="lg:col-span-7 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={gmailQuery}
                      onChange={(e) => setGmailQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadGmail();
                      }}
                      placeholder="Filter Gmail messages (e.g. label:inbox)..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                    />
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void loadGmail()} disabled={loadingGmail}>
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingGmail ? 'animate-spin' : ''}`} />
                    Sync
                  </Button>
                </div>

                <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden">
                  {loadingGmail ? (
                    <div className="p-8 text-center text-xs text-[var(--vz-text-secondary)]">
                      Loading Gmail messages…
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[var(--vz-text-tertiary)]">
                      No messages loaded. Click Sync to fetch recent threads.
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className="p-3.5 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                            {msg.subject}
                          </div>
                          <div className="text-[11px] font-mono text-[#63D7E8] truncate">
                            {msg.from}
                          </div>
                          <p className="text-xs text-[var(--vz-text-secondary)] line-clamp-2">
                            {msg.snippet}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              title: 'Move Gmail message to Trash?',
                              description: `Move "${msg.subject}" from ${msg.from} to Gmail Trash?`,
                              confirmLabel: 'Move to Trash',
                              danger: true,
                              onConfirm: async () => {
                                const token = await requireToken();
                                if (!token) return;
                                await trashGmailMessage(token, msg.id);
                                showToast('Message moved to Gmail Trash.', 'info');
                                await loadGmail();
                              },
                            })
                          }
                          className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-950/40 cursor-pointer shrink-0"
                          title="Move to Trash"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </Surface>

              <Surface padding="md" className="lg:col-span-5 space-y-3">
                <h3 className="text-sm font-semibold text-[var(--vz-text-primary)]">
                  Compose Client Email
                </h3>
                <Input
                  id="gmail-to"
                  type="email"
                  label="Recipient"
                  placeholder="client@studio.com"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                />
                <Input
                  id="gmail-subject"
                  label="Subject"
                  placeholder="Commission update & WebXR staging link"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                />
                <Textarea
                  id="gmail-body"
                  label="Message Body"
                  rows={5}
                  placeholder="Write your update..."
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                />
                <Button
                  size="sm"
                  onClick={() => {
                    if (!composeTo.trim() || !composeSubject.trim()) {
                      showToast('Recipient and subject are required.', 'error');
                      return;
                    }
                    setPendingConfirm({
                      title: 'Send Email via Gmail?',
                      description: `Send "${composeSubject.trim()}" to ${composeTo.trim()} from your connected Gmail account?`,
                      confirmLabel: 'Send Email',
                      onConfirm: async () => {
                        const token = await requireToken();
                        if (!token) return;
                        await sendGmailMessage(token, {
                          to: composeTo.trim(),
                          subject: composeSubject.trim(),
                          body: composeBody,
                        });
                        setComposeTo('');
                        setComposeSubject('');
                        setComposeBody('');
                        showToast('Email sent via Gmail.', 'success');
                        await loadGmail();
                      },
                    });
                  }}
                >
                  <Send className="w-3.5 h-3.5" />
                  Send via Gmail
                </Button>
              </Surface>
            </div>
          )}

          {/* GOOGLE TASKS TAB */}
          {activeTab === 'tasks' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Surface padding="md" className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {taskLists.map((list) => (
                      <button
                        key={list.id}
                        type="button"
                        onClick={() => void loadTasks(list.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                          activeTaskListId === list.id
                            ? 'bg-[#0d141c] text-[#63D7E8] border-cyan-400/50'
                            : 'bg-[var(--vz-bg-canvas)] text-[var(--vz-text-secondary)] border-[var(--vz-border)]'
                        }`}
                      >
                        {list.title}
                      </button>
                    ))}
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void loadTasks(activeTaskListId)} disabled={loadingTasks}>
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingTasks ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </div>

                <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden">
                  {loadingTasks ? (
                    <div className="p-8 text-center text-xs text-[var(--vz-text-secondary)]">
                      Loading Google Tasks…
                    </div>
                  ) : tasks.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[var(--vz-text-tertiary)]">
                      No tasks found in this list.
                    </div>
                  ) : (
                    tasks.map((task) => {
                      const done = task.status === 'completed';
                      return (
                        <div key={task.id} className="px-4 py-3 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setPendingConfirm({
                                title: done ? 'Reopen Google Task?' : 'Mark Google Task Complete?',
                                description: `${done ? 'Reopen' : 'Mark completed'} "${task.title}" in Google Tasks?`,
                                confirmLabel: done ? 'Reopen Task' : 'Mark Complete',
                                onConfirm: async () => {
                                  const token = await requireToken();
                                  if (!token) return;
                                  await updateTaskStatus(
                                    token,
                                    activeTaskListId,
                                    task.id,
                                    done ? 'needsAction' : 'completed'
                                  );
                                  await loadTasks(activeTaskListId);
                                },
                              })
                            }
                            className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                          >
                            {done ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-[var(--vz-text-tertiary)] mt-0.5 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div
                                className={`text-xs font-medium ${
                                  done ? 'line-through text-[var(--vz-text-tertiary)]' : 'text-[var(--vz-text-primary)]'
                                }`}
                              >
                                {task.title}
                              </div>
                              {task.notes && (
                                <div className="text-[11px] text-[var(--vz-text-secondary)] truncate">
                                  {task.notes}
                                </div>
                              )}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingConfirm({
                                title: 'Delete Google Task?',
                                description: `Permanently delete task "${task.title}" from Google Tasks?`,
                                confirmLabel: 'Delete Task',
                                danger: true,
                                onConfirm: async () => {
                                  const token = await requireToken();
                                  if (!token) return;
                                  await deleteTask(token, activeTaskListId, task.id);
                                  showToast(`Deleted task "${task.title}".`, 'info');
                                  await loadTasks(activeTaskListId);
                                },
                              })
                            }
                            className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-950/40 cursor-pointer shrink-0"
                            title="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </Surface>

              <Surface padding="md" className="lg:col-span-5 space-y-3">
                <h3 className="text-sm font-semibold text-[var(--vz-text-primary)]">
                  Add Studio Task
                </h3>
                <Input
                  id="gtask-title"
                  label="Task Title"
                  placeholder="Review Nordic Pavilion 16K SPHR tour nodes"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                />
                <Textarea
                  id="gtask-notes"
                  label="Notes (Optional)"
                  rows={3}
                  placeholder="Include client milestone details..."
                  value={newTaskNotes}
                  onChange={(e) => setNewTaskNotes(e.target.value)}
                />
                <Button
                  size="sm"
                  onClick={() => {
                    if (!newTaskTitle.trim()) {
                      showToast('Enter a task title first.', 'error');
                      return;
                    }
                    const title = newTaskTitle.trim();
                    const notes = newTaskNotes.trim();
                    setPendingConfirm({
                      title: 'Create Google Task?',
                      description: `Add "${title}" to your Google Tasks list?`,
                      confirmLabel: 'Create Task',
                      onConfirm: async () => {
                        const token = await requireToken();
                        if (!token) return;
                        await createTask(token, activeTaskListId, { title, notes });
                        setNewTaskTitle('');
                        setNewTaskNotes('');
                        showToast(`Added "${title}" to Google Tasks.`, 'success');
                        await loadTasks(activeTaskListId);
                      },
                    });
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Task
                </Button>
              </Surface>
            </div>
          )}
        </>
      )}

      {/* Mandatory Explicit Confirmation Modal for all mutating/destructive Google Workspace calls */}
      <Dialog
        open={Boolean(pendingConfirm)}
        onClose={() => {
          if (!executingConfirm) setPendingConfirm(null);
        }}
        title={pendingConfirm?.title || 'Confirm Workspace Action'}
        description={pendingConfirm?.description}
        footer={
          <>
            <Button
              size="sm"
              variant="secondary"
              disabled={executingConfirm}
              onClick={() => setPendingConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant={pendingConfirm?.danger ? 'danger' : 'primary'}
              disabled={executingConfirm}
              onClick={() => void runConfirmedAction()}
            >
              {executingConfirm ? 'Working…' : pendingConfirm?.confirmLabel || 'Confirm'}
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--vz-text-secondary)]">
          Please confirm you want to apply this change to your connected Google Workspace account.
        </p>
      </Dialog>
    </div>
  );
}
