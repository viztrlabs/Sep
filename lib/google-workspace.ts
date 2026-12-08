// Real Google Workspace API helpers for Gmail, Google Tasks, Google Picker, Google Docs, Google Sheets, and Google Forms

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  labelIds: string[];
}

export interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  updated?: string;
}

export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
  sizeBytes?: number;
  iconUrl?: string;
}

/* -------------------------------------------------------------------------- */
/*                                  Gmail API                                 */
/* -------------------------------------------------------------------------- */

function getHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  name: string
): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return match?.value || '';
}

export async function listGmailMessages(
  accessToken: string,
  options?: { query?: string; maxResults?: number }
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(Math.min(Math.max(options?.maxResults ?? 12, 1), 30)),
  });
  if (options?.query?.trim()) {
    params.set('q', options.query.trim());
  }

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!listRes.ok) {
    const text = await listRes.text().catch(() => listRes.statusText);
    throw new Error(`Gmail list error (${listRes.status}): ${text}`);
  }

  const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId: string }> };
  const ids = (listData.messages || []).slice(0, options?.maxResults ?? 12);

  const detailed = await Promise.all(
    ids.map(async (item): Promise<GmailMessageSummary | null> => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          item.id
        )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!msgRes.ok) return null;
      const msg = (await msgRes.json()) as {
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name?: string; value?: string }> };
      };
      return {
        id: msg.id,
        threadId: msg.threadId,
        subject: getHeader(msg.payload?.headers, 'Subject') || '(No subject)',
        from: getHeader(msg.payload?.headers, 'From') || 'Unknown sender',
        date: getHeader(msg.payload?.headers, 'Date') || '',
        snippet: msg.snippet || '',
        labelIds: msg.labelIds || [],
      };
    })
  );

  return detailed.filter((m): m is GmailMessageSummary => m !== null);
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailMessage(
  accessToken: string,
  payload: { to: string; subject: string; body: string }
): Promise<{ id: string }> {
  const mime = [
    `To: ${payload.to.trim()}`,
    `Subject: ${payload.subject.trim()}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
    '',
    payload.body,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodeBase64Url(mime) }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Gmail send error (${res.status}): ${text}`);
  }
  return (await res.json()) as { id: string };
}

export async function trashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/trash`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Gmail trash error (${res.status}): ${text}`);
  }
}

/* -------------------------------------------------------------------------- */
/*                              Google Tasks API                              */
/* -------------------------------------------------------------------------- */

export async function listTaskLists(accessToken: string): Promise<GoogleTaskList[]> {
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Tasks list error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { items?: GoogleTaskList[] };
  return data.items || [];
}

export async function listTasks(
  accessToken: string,
  taskListId = '@default'
): Promise<GoogleTaskItem[]> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
      taskListId
    )}/tasks?showCompleted=true&maxResults=50`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Tasks fetch error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { items?: GoogleTaskItem[] };
  return data.items || [];
}

export async function createTask(
  accessToken: string,
  taskListId: string,
  task: { title: string; notes?: string; due?: string }
): Promise<GoogleTaskItem> {
  const body: Record<string, string> = { title: task.title.trim() };
  if (task.notes?.trim()) body.notes = task.notes.trim();
  if (task.due) body.due = new Date(task.due).toISOString();

  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Tasks create error (${res.status}): ${text}`);
  }
  return (await res.json()) as GoogleTaskItem;
}

export async function updateTaskStatus(
  accessToken: string,
  taskListId: string,
  taskId: string,
  status: 'needsAction' | 'completed'
): Promise<GoogleTaskItem> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
      taskListId
    )}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status }),
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Tasks update error (${res.status}): ${text}`);
  }
  return (await res.json()) as GoogleTaskItem;
}

export async function deleteTask(
  accessToken: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
      taskListId
    )}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok && res.status !== 204) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Tasks delete error (${res.status}): ${text}`);
  }
}

/* -------------------------------------------------------------------------- */
/*                              Google Picker API                             */
/* -------------------------------------------------------------------------- */

declare global {
  interface Window {
    gapi?: {
      load: (module: string, callback: () => void) => void;
    };
    google?: {
      picker?: {
        ViewId: { DOCS: unknown };
        Action: { PICKED: string; CANCEL: string };
        PickerBuilder: new () => {
          addView: (view: unknown) => any;
          setOAuthToken: (token: string) => any;
          setCallback: (cb: (data: any) => void) => any;
          setOrigin: (origin: string) => any;
          build: () => { setVisible: (visible: boolean) => void };
        };
      };
    };
  }
}

let pickerLoaderPromise: Promise<void> | null = null;

export function loadGooglePickerScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Picker is client-only'));
  }
  if (window.google?.picker) {
    return Promise.resolve();
  }
  if (pickerLoaderPromise) return pickerLoaderPromise;

  pickerLoaderPromise = new Promise<void>((resolve, reject) => {
    const finishLoad = () => {
      if (!window.gapi) {
        reject(new Error('Google API script loaded without gapi'));
        return;
      }
      window.gapi.load('picker', () => resolve());
    };

    if (window.gapi) {
      finishLoad();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://apis.google.com/js/api.js"]'
    );
    if (existing) {
      existing.addEventListener('load', finishLoad, { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Picker API')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.onload = finishLoad;
    script.onerror = () => reject(new Error('Failed to load Google Picker API'));
    document.head.appendChild(script);
  });

  return pickerLoaderPromise;
}

export async function openGoogleDrivePicker(
  accessToken: string,
  onPicked: (files: PickedDriveFile[]) => void
): Promise<void> {
  await loadGooglePickerScript();
  const googlePicker = window.google?.picker;
  if (!googlePicker) {
    throw new Error('Google Picker library unavailable');
  }

  const pickerOrigin =
    window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  const picker = new googlePicker.PickerBuilder()
    .addView(googlePicker.ViewId.DOCS)
    .setOAuthToken(accessToken)
    .setOrigin(pickerOrigin)
    .setCallback((data: any) => {
      if (data?.action === googlePicker.Action.PICKED && Array.isArray(data.docs)) {
        const picked: PickedDriveFile[] = data.docs.map((doc: any) => ({
          id: String(doc.id || ''),
          name: String(doc.name || 'Untitled file'),
          mimeType: String(doc.mimeType || 'application/octet-stream'),
          url: doc.url ? String(doc.url) : undefined,
          sizeBytes: typeof doc.sizeBytes === 'number' ? doc.sizeBytes : undefined,
          iconUrl: doc.iconUrl ? String(doc.iconUrl) : undefined,
        }));
        onPicked(picked);
      }
    })
    .build();

  picker.setVisible(true);
}

/* -------------------------------------------------------------------------- */
/*                       Shared Drive Listing Utility                         */
/* -------------------------------------------------------------------------- */

export interface WorkspaceDriveItemSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

async function listDriveFilesByMimeType(
  accessToken: string,
  mimeType: string,
  searchQuery?: string
): Promise<WorkspaceDriveItemSummary[]> {
  let q = `mimeType='${mimeType}' and trashed=false`;
  if (searchQuery?.trim()) {
    const escaped = searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    q += ` and name contains '${escaped}'`;
  }
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Drive query error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { files?: WorkspaceDriveItemSummary[] };
  return data.files || [];
}

/* -------------------------------------------------------------------------- */
/*                              Google Docs API                               */
/* -------------------------------------------------------------------------- */

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  bodyText: string;
}

export async function listGoogleDocs(
  accessToken: string,
  searchQuery?: string
): Promise<WorkspaceDriveItemSummary[]> {
  return listDriveFilesByMimeType(accessToken, 'application/vnd.google-apps.document', searchQuery);
}

export async function getGoogleDoc(
  accessToken: string,
  documentId: string
): Promise<GoogleDocDetail> {
  const safeId = encodeURIComponent(documentId.trim());
  const res = await fetch(`https://docs.googleapis.com/v1/documents/${safeId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Docs fetch error (${res.status}): ${text}`);
  }
  const doc = (await res.json()) as {
    documentId: string;
    title?: string;
    body?: {
      content?: Array<{
        paragraph?: {
          elements?: Array<{ textRun?: { content?: string } }>;
        };
      }>;
    };
  };

  const parts: string[] = [];
  for (const structural of doc.body?.content || []) {
    if (structural.paragraph?.elements) {
      for (const el of structural.paragraph.elements) {
        if (el.textRun?.content) {
          parts.push(el.textRun.content);
        }
      }
    }
  }

  return {
    documentId: doc.documentId,
    title: doc.title || 'Untitled Document',
    bodyText: parts.join(''),
  };
}

export async function createGoogleDoc(
  accessToken: string,
  title: string
): Promise<{ documentId: string; title: string }> {
  const res = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: title.trim() }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Docs create error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { documentId: string; title?: string };
  return { documentId: data.documentId, title: data.title || title.trim() };
}

export async function appendGoogleDocText(
  accessToken: string,
  documentId: string,
  text: string
): Promise<void> {
  const safeId = encodeURIComponent(documentId.trim());
  const payloadText = text.endsWith('\n') ? text : `${text}\n`;
  const res = await fetch(`https://docs.googleapis.com/v1/documents/${safeId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          insertText: {
            endOfSegmentLocation: {},
            text: payloadText,
          },
        },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Google Docs update error (${res.status}): ${errText}`);
  }
}

/* -------------------------------------------------------------------------- */
/*                             Google Sheets API                              */
/* -------------------------------------------------------------------------- */

export interface GoogleSheetTab {
  sheetId: number;
  title: string;
}

export interface GoogleSpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: GoogleSheetTab[];
}

function formatSheetRange(sheetTitle: string, cellRange: string): string {
  const escapedTitle = sheetTitle.replace(/'/g, "''");
  return `'${escapedTitle}'!${cellRange}`;
}

export async function listGoogleSpreadsheets(
  accessToken: string,
  searchQuery?: string
): Promise<WorkspaceDriveItemSummary[]> {
  return listDriveFilesByMimeType(
    accessToken,
    'application/vnd.google-apps.spreadsheet',
    searchQuery
  );
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<GoogleSpreadsheetMetadata> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const fields = encodeURIComponent(
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)'
  );
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=${fields}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Sheets metadata error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets || [])
      .filter((s) => typeof s.properties?.title === 'string')
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || 'Sheet',
      })),
  };
}

export async function readSpreadsheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:J50'
): Promise<string[][]> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const encodedRange = encodeURIComponent(formatSheetRange(sheetTitle, cellRange));
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodedRange}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Sheets read error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { values?: string[][] };
  return data.values || [];
}

export async function createGoogleSpreadsheet(
  accessToken: string,
  title: string
): Promise<{ spreadsheetId: string; title: string; spreadsheetUrl?: string }> {
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: title.trim() },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Sheets create error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
  };
  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || title.trim(),
    spreadsheetUrl: data.spreadsheetUrl,
  };
}

export async function appendSpreadsheetRow(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowValues: string[]
): Promise<void> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const encodedRange = encodeURIComponent(formatSheetRange(sheetTitle, 'A:Z'));
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodedRange}:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Sheets append error (${res.status}): ${text}`);
  }
}

/* -------------------------------------------------------------------------- */
/*                              Google Forms API                              */
/* -------------------------------------------------------------------------- */

export interface GoogleFormQuestionSummary {
  itemId: string;
  questionId?: string;
  title: string;
  required: boolean;
}

export interface GoogleFormDetail {
  formId: string;
  title: string;
  description?: string;
  responderUri?: string;
  questions: GoogleFormQuestionSummary[];
}

export interface GoogleFormResponseSummary {
  responseId: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers: Array<{ questionId: string; values: string[] }>;
}

export async function listGoogleForms(
  accessToken: string,
  searchQuery?: string
): Promise<WorkspaceDriveItemSummary[]> {
  return listDriveFilesByMimeType(accessToken, 'application/vnd.google-apps.form', searchQuery);
}

export async function getGoogleForm(
  accessToken: string,
  formId: string
): Promise<GoogleFormDetail> {
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Forms fetch error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    formId: string;
    responderUri?: string;
    info?: { title?: string; description?: string };
    items?: Array<{
      itemId?: string;
      title?: string;
      questionItem?: {
        question?: { questionId?: string; required?: boolean };
      };
    }>;
  };

  return {
    formId: data.formId,
    title: data.info?.title || 'Untitled Form',
    description: data.info?.description,
    responderUri: data.responderUri,
    questions: (data.items || []).map((item, idx) => ({
      itemId: item.itemId || `item-${idx}`,
      questionId: item.questionItem?.question?.questionId,
      title: item.title || 'Untitled Question',
      required: Boolean(item.questionItem?.question?.required),
    })),
  };
}

export async function listGoogleFormResponses(
  accessToken: string,
  formId: string
): Promise<GoogleFormResponseSummary[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}/responses`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Forms responses error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    responses?: Array<{
      responseId: string;
      lastSubmittedTime?: string;
      respondentEmail?: string;
      answers?: Record<
        string,
        {
          questionId?: string;
          textAnswers?: { answers?: Array<{ value?: string }> };
        }
      >;
    }>;
  };

  return (data.responses || []).map((resp) => ({
    responseId: resp.responseId,
    lastSubmittedTime: resp.lastSubmittedTime,
    respondentEmail: resp.respondentEmail,
    answers: Object.entries(resp.answers || {}).map(([qId, ans]) => ({
      questionId: ans.questionId || qId,
      values: (ans.textAnswers?.answers || [])
        .map((a) => a.value || '')
        .filter((v) => v.length > 0),
    })),
  }));
}

export async function createGoogleForm(
  accessToken: string,
  title: string
): Promise<{ formId: string; title: string; responderUri?: string }> {
  const res = await fetch('https://forms.googleapis.com/v1/forms', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      info: {
        title: title.trim(),
        documentTitle: title.trim(),
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Forms create error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    formId: string;
    responderUri?: string;
    info?: { title?: string };
  };
  return {
    formId: data.formId,
    title: data.info?.title || title.trim(),
    responderUri: data.responderUri,
  };
}

export async function addGoogleFormQuestion(
  accessToken: string,
  formId: string,
  questionTitle: string,
  required = false
): Promise<void> {
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          createItem: {
            item: {
              title: questionTitle.trim(),
              questionItem: {
                question: {
                  required,
                  textQuestion: { paragraph: false },
                },
              },
            },
            location: { index: 0 },
          },
        },
      ],
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Forms update error (${res.status}): ${text}`);
  }
}
