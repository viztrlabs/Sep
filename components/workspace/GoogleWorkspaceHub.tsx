'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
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
  addGoogleFormQuestion,
  appendGoogleDocText,
  appendSpreadsheetRow,
  createGoogleDoc,
  createGoogleForm,
  createGoogleSpreadsheet,
  createTask,
  deleteTask,
  getGoogleDoc,
  getGoogleForm,
  getSpreadsheetMetadata,
  listGmailMessages,
  listGoogleDocs,
  listGoogleFormResponses,
  listGoogleForms,
  listGoogleSpreadsheets,
  listTaskLists,
  listTasks,
  openGoogleDrivePicker,
  readSpreadsheetValues,
  sendGmailMessage,
  trashGmailMessage,
  updateTaskStatus,
  type GmailMessageSummary,
  type GoogleDocDetail,
  type GoogleFormDetail,
  type GoogleFormResponseSummary,
  type GoogleSpreadsheetMetadata,
  type GoogleTaskItem,
  type GoogleTaskList,
  type PickedDriveFile,
  type WorkspaceDriveItemSummary,
} from '@/lib/google-workspace';
import { Button, Dialog, Input, Surface, Textarea } from '@/components/ui';
import { useAppStore } from '@/lib/store';

type WorkspaceTab = 'drive' | 'picker' | 'docs' | 'sheets' | 'forms' | 'gmail' | 'tasks';

const VALID_WORKSPACE_TABS: readonly WorkspaceTab[] = [
  'drive',
  'picker',
  'docs',
  'sheets',
  'forms',
  'gmail',
  'tasks',
];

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

  // Docs state
  const [docsList, setDocsList] = useState<WorkspaceDriveItemSummary[]>([]);
  const [docsSearch, setDocsSearch] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<GoogleDocDetail | null>(null);
  const [loadingDocDetail, setLoadingDocDetail] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [appendDocInput, setAppendDocInput] = useState('');

  // Sheets state
  const [sheetsList, setSheetsList] = useState<WorkspaceDriveItemSummary[]>([]);
  const [sheetsSearch, setSheetsSearch] = useState('');
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [selectedSpreadsheet, setSelectedSpreadsheet] = useState<GoogleSpreadsheetMetadata | null>(
    null
  );
  const [activeSheetTab, setActiveSheetTab] = useState<string>('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [loadingSheetGrid, setLoadingSheetGrid] = useState(false);
  const [newSheetTitle, setNewSheetTitle] = useState('');
  const [appendRowCsv, setAppendRowCsv] = useState('');

  // Forms state
  const [formsList, setFormsList] = useState<WorkspaceDriveItemSummary[]>([]);
  const [formsSearch, setFormsSearch] = useState('');
  const [loadingForms, setLoadingForms] = useState(false);
  const [selectedForm, setSelectedForm] = useState<GoogleFormDetail | null>(null);
  const [formResponses, setFormResponses] = useState<GoogleFormResponseSummary[]>([]);
  const [loadingFormDetail, setLoadingFormDetail] = useState(false);
  const [newFormTitle, setNewFormTitle] = useState('');
  const [newQuestionTitle, setNewQuestionTitle] = useState('');

  // Mandatory explicit confirmation dialog for every mutating/destructive Workspace API call
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    if (
      requestedTab &&
      (VALID_WORKSPACE_TABS as readonly string[]).includes(requestedTab)
    ) {
      setActiveTab(requestedTab as WorkspaceTab);
    }
  }, []);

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

  const loadDocs = useCallback(
    async (queryOverride?: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingDocs(true);
      setErrorMsg(null);
      try {
        const list = await listGoogleDocs(token, queryOverride ?? docsSearch);
        setDocsList(list);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load Google Docs.');
      } finally {
        setLoadingDocs(false);
      }
    },
    [docsSearch, requireToken]
  );

  const openDocDetail = useCallback(
    async (docId: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingDocDetail(true);
      setErrorMsg(null);
      try {
        const detail = await getGoogleDoc(token, docId);
        setSelectedDoc(detail);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to read Google Doc.');
      } finally {
        setLoadingDocDetail(false);
      }
    },
    [requireToken]
  );

  const loadSheets = useCallback(
    async (queryOverride?: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingSheets(true);
      setErrorMsg(null);
      try {
        const list = await listGoogleSpreadsheets(token, queryOverride ?? sheetsSearch);
        setSheetsList(list);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load Google Sheets.');
      } finally {
        setLoadingSheets(false);
      }
    },
    [requireToken, sheetsSearch]
  );

  const loadSheetTabValues = useCallback(
    async (spreadsheetId: string, tabTitle: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingSheetGrid(true);
      setErrorMsg(null);
      try {
        setActiveSheetTab(tabTitle);
        const rows = await readSpreadsheetValues(token, spreadsheetId, tabTitle);
        setSheetRows(rows);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to read spreadsheet values.');
      } finally {
        setLoadingSheetGrid(false);
      }
    },
    [requireToken]
  );

  const openSpreadsheetDetail = useCallback(
    async (spreadsheetId: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingSheetGrid(true);
      setErrorMsg(null);
      try {
        const meta = await getSpreadsheetMetadata(token, spreadsheetId);
        setSelectedSpreadsheet(meta);
        const firstTab = meta.sheets[0]?.title || '';
        setActiveSheetTab(firstTab);
        if (firstTab) {
          const rows = await readSpreadsheetValues(token, meta.spreadsheetId, firstTab);
          setSheetRows(rows);
        } else {
          setSheetRows([]);
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to open Google Spreadsheet.');
      } finally {
        setLoadingSheetGrid(false);
      }
    },
    [requireToken]
  );

  const loadForms = useCallback(
    async (queryOverride?: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingForms(true);
      setErrorMsg(null);
      try {
        const list = await listGoogleForms(token, queryOverride ?? formsSearch);
        setFormsList(list);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load Google Forms.');
      } finally {
        setLoadingForms(false);
      }
    },
    [formsSearch, requireToken]
  );

  const openFormDetail = useCallback(
    async (formId: string) => {
      const token = await requireToken();
      if (!token) return;
      setLoadingFormDetail(true);
      setErrorMsg(null);
      try {
        const [detail, responses] = await Promise.all([
          getGoogleForm(token, formId),
          listGoogleFormResponses(token, formId).catch(() => []),
        ]);
        setSelectedForm(detail);
        setFormResponses(responses);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to inspect Google Form.');
      } finally {
        setLoadingFormDetail(false);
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
        void loadDocs('');
        void loadSheets('');
        void loadForms('');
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
    setDocsList([]);
    setSelectedDoc(null);
    setSheetsList([]);
    setSelectedSpreadsheet(null);
    setActiveSheetTab('');
    setSheetRows([]);
    setFormsList([]);
    setSelectedForm(null);
    setFormResponses([]);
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
          <div className="flex items-center gap-3 flex-wrap">
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-1 text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[#63D7E8] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Command Center</span>
            </Link>
            <span className="text-[var(--vz-text-tertiary)]" aria-hidden="true">·</span>
            <span className="text-xs font-mono text-[#63D7E8]">
              Drive · Picker · Docs · Sheets · Forms · Gmail · Tasks
            </span>
          </div>
          <h2 className="text-xl font-display font-bold text-[var(--vz-text-primary)]">
            Google Workspace Studio Hub
          </h2>
          <p className="text-xs text-[var(--vz-text-secondary)]">
            Manage Drive archives, launch Google Picker, author studio Docs, edit project Sheets, inspect client Forms, triage Gmail, and track Tasks.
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
                { id: 'docs', label: 'Google Docs', icon: FileText },
                { id: 'sheets', label: 'Google Sheets', icon: FileSpreadsheet },
                { id: 'forms', label: 'Google Forms', icon: ClipboardList },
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

          {/* GOOGLE DOCS TAB */}
          {activeTab === 'docs' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Surface padding="md" className="lg:col-span-5 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={docsSearch}
                      onChange={(e) => setDocsSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadDocs();
                      }}
                      placeholder="Search Google Docs..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                    />
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void loadDocs()} disabled={loadingDocs}>
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
                    Sync
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    placeholder="New document title..."
                    className="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!newDocTitle.trim()) return;
                      const title = newDocTitle.trim();
                      setPendingConfirm({
                        title: 'Create Google Doc?',
                        description: `Create a new Google Document titled "${title}" in your Workspace Drive?`,
                        confirmLabel: 'Create Doc',
                        onConfirm: async () => {
                          const token = await requireToken();
                          if (!token) return;
                          const created = await createGoogleDoc(token, title);
                          setNewDocTitle('');
                          showToast(`Created Google Doc "${created.title}".`, 'success');
                          await loadDocs();
                          await openDocDetail(created.documentId);
                        },
                      });
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Doc
                  </Button>
                </div>

                <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden max-h-[420px] overflow-y-auto">
                  {loadingDocs ? (
                    <div className="p-6 text-center text-xs text-[var(--vz-text-secondary)] flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#63D7E8]" />
                      Loading Google Docs…
                    </div>
                  ) : docsList.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--vz-text-tertiary)]">
                      No Google Docs found. Click Sync or create a new document.
                    </div>
                  ) : (
                    docsList.map((doc) => {
                      const isSelected = selectedDoc?.documentId === doc.id;
                      return (
                        <div
                          key={doc.id}
                          className={`px-3.5 py-3 flex items-center justify-between gap-2 transition-colors ${
                            isSelected ? 'bg-[#0d141c]' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void openDocDetail(doc.id)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                              {doc.name}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                              {doc.modifiedTime ? new Date(doc.modifiedTime).toLocaleDateString() : '—'}
                            </div>
                          </button>
                          {doc.webViewLink && (
                            <a
                              href={doc.webViewLink}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:text-[#63D7E8] shrink-0"
                              title="Open in Google Docs"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </Surface>

              <Surface padding="md" className="lg:col-span-7 space-y-4">
                {loadingDocDetail ? (
                  <div className="p-10 text-center text-xs text-[var(--vz-text-secondary)] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#63D7E8]" />
                    Reading document content…
                  </div>
                ) : selectedDoc ? (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--vz-text-primary)] truncate">
                          {selectedDoc.title}
                        </h3>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] truncate">
                          Doc ID: {selectedDoc.documentId}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void openDocDetail(selectedDoc.documentId)}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Reload
                      </Button>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] max-h-[260px] overflow-y-auto whitespace-pre-wrap text-xs text-[var(--vz-text-secondary)] font-mono">
                      {selectedDoc.bodyText.trim() || '(Document is currently empty)'}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[var(--vz-border)]">
                      <Textarea
                        id="gdoc-append"
                        label="Append Text to Document"
                        rows={3}
                        placeholder="Add studio design notes, client revisions, or milestone summaries..."
                        value={appendDocInput}
                        onChange={(e) => setAppendDocInput(e.target.value)}
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          if (!appendDocInput.trim()) {
                            showToast('Enter text to append first.', 'error');
                            return;
                          }
                          const textToAppend = appendDocInput.trim();
                          const targetDoc = selectedDoc;
                          setPendingConfirm({
                            title: 'Append Text to Google Doc?',
                            description: `Insert new text at the end of "${targetDoc.title}"?`,
                            confirmLabel: 'Append Text',
                            onConfirm: async () => {
                              const token = await requireToken();
                              if (!token) return;
                              await appendGoogleDocText(token, targetDoc.documentId, textToAppend);
                              setAppendDocInput('');
                              showToast(`Updated "${targetDoc.title}".`, 'success');
                              await openDocDetail(targetDoc.documentId);
                            },
                          });
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Append to Doc
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="p-10 rounded-xl border border-dashed border-[var(--vz-border)] text-center text-xs text-[var(--vz-text-tertiary)]">
                    Select a Google Doc on the left to inspect its text content or append updates.
                  </div>
                )}
              </Surface>
            </div>
          )}

          {/* GOOGLE SHEETS TAB */}
          {activeTab === 'sheets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Surface padding="md" className="lg:col-span-4 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={sheetsSearch}
                      onChange={(e) => setSheetsSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadSheets();
                      }}
                      placeholder="Search Spreadsheets..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                    />
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void loadSheets()} disabled={loadingSheets}>
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingSheets ? 'animate-spin' : ''}`} />
                    Sync
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSheetTitle}
                    onChange={(e) => setNewSheetTitle(e.target.value)}
                    placeholder="New spreadsheet title..."
                    className="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!newSheetTitle.trim()) return;
                      const title = newSheetTitle.trim();
                      setPendingConfirm({
                        title: 'Create Google Spreadsheet?',
                        description: `Create a new Google Sheet titled "${title}" in your Workspace Drive?`,
                        confirmLabel: 'Create Sheet',
                        onConfirm: async () => {
                          const token = await requireToken();
                          if (!token) return;
                          const created = await createGoogleSpreadsheet(token, title);
                          setNewSheetTitle('');
                          showToast(`Created Google Sheet "${created.title}".`, 'success');
                          await loadSheets();
                          await openSpreadsheetDetail(created.spreadsheetId);
                        },
                      });
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New
                  </Button>
                </div>

                <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden max-h-[420px] overflow-y-auto">
                  {loadingSheets ? (
                    <div className="p-6 text-center text-xs text-[var(--vz-text-secondary)] flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#63D7E8]" />
                      Loading Spreadsheets…
                    </div>
                  ) : sheetsList.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--vz-text-tertiary)]">
                      No Google Sheets found. Click Sync or create a new spreadsheet.
                    </div>
                  ) : (
                    sheetsList.map((sheet) => {
                      const isSelected = selectedSpreadsheet?.spreadsheetId === sheet.id;
                      return (
                        <div
                          key={sheet.id}
                          className={`px-3.5 py-3 flex items-center justify-between gap-2 transition-colors ${
                            isSelected ? 'bg-[#0d141c]' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void openSpreadsheetDetail(sheet.id)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                              {sheet.name}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                              {sheet.modifiedTime ? new Date(sheet.modifiedTime).toLocaleDateString() : '—'}
                            </div>
                          </button>
                          {sheet.webViewLink && (
                            <a
                              href={sheet.webViewLink}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:text-[#63D7E8] shrink-0"
                              title="Open in Google Sheets"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </Surface>

              <Surface padding="md" className="lg:col-span-8 space-y-4">
                {selectedSpreadsheet ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--vz-text-primary)] truncate">
                          {selectedSpreadsheet.title}
                        </h3>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                          Active tab: {activeSheetTab || 'None'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {selectedSpreadsheet.spreadsheetUrl && (
                          <a
                            href={selectedSpreadsheet.spreadsheetUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--vz-border)] text-xs font-mono text-[#63D7E8] hover:underline"
                          >
                            Open Sheet
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {activeSheetTab && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              void loadSheetTabValues(
                                selectedSpreadsheet.spreadsheetId,
                                activeSheetTab
                              )
                            }
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingSheetGrid ? 'animate-spin' : ''}`} />
                            Reload
                          </Button>
                        )}
                      </div>
                    </div>

                    {selectedSpreadsheet.sheets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {selectedSpreadsheet.sheets.map((tab) => (
                          <button
                            key={tab.sheetId}
                            type="button"
                            onClick={() =>
                              void loadSheetTabValues(selectedSpreadsheet.spreadsheetId, tab.title)
                            }
                            className={`px-3 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                              activeSheetTab === tab.title
                                ? 'bg-[#0d141c] text-[#63D7E8] border-cyan-400/50'
                                : 'bg-[var(--vz-bg-canvas)] text-[var(--vz-text-secondary)] border-[var(--vz-border)]'
                            }`}
                          >
                            {tab.title}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="border border-[var(--vz-border)] rounded-xl overflow-auto max-h-[260px]">
                      {loadingSheetGrid ? (
                        <div className="p-8 text-center text-xs text-[var(--vz-text-secondary)] flex items-center justify-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-[#63D7E8]" />
                          Loading sheet values…
                        </div>
                      ) : sheetRows.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[var(--vz-text-tertiary)]">
                          No cell values found in &ldquo;{activeSheetTab}&rdquo; (A1:J50).
                        </div>
                      ) : (
                        <table className="w-full text-left border-collapse text-xs font-mono">
                          <tbody>
                            {sheetRows.map((row, rowIdx) => (
                              <tr
                                key={`row-${rowIdx}`}
                                className={`border-b border-[var(--vz-border)] ${
                                  rowIdx === 0 ? 'bg-[#0d141c] text-[#63D7E8] font-semibold' : ''
                                }`}
                              >
                                {row.map((cell, cellIdx) => (
                                  <td
                                    key={`cell-${rowIdx}-${cellIdx}`}
                                    className="px-3 py-2 border-r border-[var(--vz-border)] whitespace-nowrap max-w-[200px] truncate text-[var(--vz-text-primary)]"
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>

                    {activeSheetTab && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-2 border-t border-[var(--vz-border)]">
                        <div className="flex-1">
                          <Input
                            id="gsheet-append-row"
                            label={`Append Row to "${activeSheetTab}" (comma-separated cells)`}
                            placeholder="Project Name, Client, In Progress, $12000"
                            value={appendRowCsv}
                            onChange={(e) => setAppendRowCsv(e.target.value)}
                          />
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            const cells = appendRowCsv
                              .split(',')
                              .map((c) => c.trim())
                              .filter((c) => c.length > 0);
                            if (cells.length === 0) {
                              showToast('Enter at least one cell value separated by commas.', 'error');
                              return;
                            }
                            const targetSheet = selectedSpreadsheet;
                            const targetTab = activeSheetTab;
                            setPendingConfirm({
                              title: 'Append Row to Google Sheet?',
                              description: `Append [${cells.join(' | ')}] to tab "${targetTab}" in "${targetSheet.title}"?`,
                              confirmLabel: 'Append Row',
                              onConfirm: async () => {
                                const token = await requireToken();
                                if (!token) return;
                                await appendSpreadsheetRow(
                                  token,
                                  targetSheet.spreadsheetId,
                                  targetTab,
                                  cells
                                );
                                setAppendRowCsv('');
                                showToast(`Appended row to "${targetTab}".`, 'success');
                                await loadSheetTabValues(targetSheet.spreadsheetId, targetTab);
                              },
                            });
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Append Row
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-10 rounded-xl border border-dashed border-[var(--vz-border)] text-center text-xs text-[var(--vz-text-tertiary)]">
                    Select a Google Spreadsheet on the left to browse its real tabs, inspect values, and append rows.
                  </div>
                )}
              </Surface>
            </div>
          )}

          {/* GOOGLE FORMS TAB */}
          {activeTab === 'forms' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Surface padding="md" className="lg:col-span-5 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={formsSearch}
                      onChange={(e) => setFormsSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadForms();
                      }}
                      placeholder="Search Google Forms..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                    />
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void loadForms()} disabled={loadingForms}>
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingForms ? 'animate-spin' : ''}`} />
                    Sync
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newFormTitle}
                    onChange={(e) => setNewFormTitle(e.target.value)}
                    placeholder="New form title..."
                    className="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!newFormTitle.trim()) return;
                      const title = newFormTitle.trim();
                      setPendingConfirm({
                        title: 'Create Google Form?',
                        description: `Create a new Google Form titled "${title}" in your Workspace Drive?`,
                        confirmLabel: 'Create Form',
                        onConfirm: async () => {
                          const token = await requireToken();
                          if (!token) return;
                          const created = await createGoogleForm(token, title);
                          setNewFormTitle('');
                          showToast(`Created Google Form "${created.title}".`, 'success');
                          await loadForms();
                          await openFormDetail(created.formId);
                        },
                      });
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Form
                  </Button>
                </div>

                <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden max-h-[420px] overflow-y-auto">
                  {loadingForms ? (
                    <div className="p-6 text-center text-xs text-[var(--vz-text-secondary)] flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#63D7E8]" />
                      Loading Google Forms…
                    </div>
                  ) : formsList.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--vz-text-tertiary)]">
                      No Google Forms found. Click Sync or create a new client intake form.
                    </div>
                  ) : (
                    formsList.map((form) => {
                      const isSelected = selectedForm?.formId === form.id;
                      return (
                        <div
                          key={form.id}
                          className={`px-3.5 py-3 flex items-center justify-between gap-2 transition-colors ${
                            isSelected ? 'bg-[#0d141c]' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void openFormDetail(form.id)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                              {form.name}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                              {form.modifiedTime ? new Date(form.modifiedTime).toLocaleDateString() : '—'}
                            </div>
                          </button>
                          {form.webViewLink && (
                            <a
                              href={form.webViewLink}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:text-[#63D7E8] shrink-0"
                              title="Open in Google Forms"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </Surface>

              <Surface padding="md" className="lg:col-span-7 space-y-4">
                {loadingFormDetail ? (
                  <div className="p-10 text-center text-xs text-[var(--vz-text-secondary)] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#63D7E8]" />
                    Inspecting form schema and responses…
                  </div>
                ) : selectedForm ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--vz-text-primary)] truncate">
                          {selectedForm.title}
                        </h3>
                        {selectedForm.description && (
                          <p className="text-xs text-[var(--vz-text-secondary)]">
                            {selectedForm.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {selectedForm.responderUri && (
                          <a
                            href={selectedForm.responderUri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--vz-border)] text-xs font-mono text-[#63D7E8] hover:underline"
                          >
                            Open Live Form
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void openFormDetail(selectedForm.formId)}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Reload
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
                        Questions ({selectedForm.questions.length})
                      </div>
                      <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden max-h-[160px] overflow-y-auto">
                        {selectedForm.questions.length === 0 ? (
                          <div className="p-4 text-xs text-[var(--vz-text-tertiary)]">
                            No questions in this form yet.
                          </div>
                        ) : (
                          selectedForm.questions.map((q) => (
                            <div
                              key={q.itemId}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="text-[var(--vz-text-primary)]">{q.title}</span>
                              {q.required && (
                                <span className="text-[10px] font-mono uppercase text-amber-400">
                                  Required
                                </span>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Input
                          id="gform-new-question"
                          label="Add Short-Answer Question"
                          placeholder="e.g. Target delivery date or CAD format?"
                          value={newQuestionTitle}
                          onChange={(e) => setNewQuestionTitle(e.target.value)}
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          if (!newQuestionTitle.trim()) {
                            showToast('Enter a question prompt first.', 'error');
                            return;
                          }
                          const qTitle = newQuestionTitle.trim();
                          const targetForm = selectedForm;
                          setPendingConfirm({
                            title: 'Add Question to Google Form?',
                            description: `Add question "${qTitle}" to "${targetForm.title}"?`,
                            confirmLabel: 'Add Question',
                            onConfirm: async () => {
                              const token = await requireToken();
                              if (!token) return;
                              await addGoogleFormQuestion(token, targetForm.formId, qTitle, false);
                              setNewQuestionTitle('');
                              showToast(`Added question to "${targetForm.title}".`, 'success');
                              await openFormDetail(targetForm.formId);
                            },
                          });
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Question
                      </Button>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[var(--vz-border)]">
                      <div className="text-xs font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
                        Submitted Responses ({formResponses.length})
                      </div>
                      <div className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-xl overflow-hidden max-h-[180px] overflow-y-auto">
                        {formResponses.length === 0 ? (
                          <div className="p-4 text-xs text-[var(--vz-text-tertiary)]">
                            No responses submitted yet.
                          </div>
                        ) : (
                          formResponses.map((resp) => (
                            <div key={resp.responseId} className="p-3 space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-mono text-[#63D7E8]">
                                <span>{resp.respondentEmail || `Response ${resp.responseId.slice(0, 8)}`}</span>
                                <span className="text-[var(--vz-text-tertiary)]">
                                  {resp.lastSubmittedTime
                                    ? new Date(resp.lastSubmittedTime).toLocaleString()
                                    : ''}
                                </span>
                              </div>
                              <div className="text-xs text-[var(--vz-text-secondary)]">
                                {resp.answers
                                  .map((a) => a.values.join(', '))
                                  .filter(Boolean)
                                  .join(' · ') || '(No text answers)'}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-10 rounded-xl border border-dashed border-[var(--vz-border)] text-center text-xs text-[var(--vz-text-tertiary)]">
                    Select a Google Form on the left to inspect its questions, add prompts, and view responses.
                  </div>
                )}
              </Surface>
            </div>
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
