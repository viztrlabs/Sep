import fs from 'fs';
import path from 'path';
import { CANONICAL_SERVICES_CATALOG, createInitialFrontendState } from '@/lib/frontend/mock-seed';
import type {
  ApprovalState,
  CanonicalServiceKey,
  CreateExperienceInput,
  CreateLeadInput,
  CreateProjectInput,
  Experience,
  ExperienceConfig,
  FrontendWorkspaceState,
  InvoiceRecord,
  LeadEnquiry,
  MeetingRecord,
  Pano2VrPackageRegistration,
  Project,
  ProjectService,
  ProjectStatus,
  PublishExperienceInput,
  ServiceDeliveryStatus,
  TimeLogEntry,
} from '@/lib/frontend/types';
import type { SphrSpaceConfig } from '@/lib/xr/bootstrap';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'viztr-workspace.json');
const SPHR_SPACES_PATH = path.resolve(DATA_DIR, 'sphr-spaces.json');

let memoryCache: FrontendWorkspaceState | null = null;
let memoryCacheMtimeMs = 0;

function ensureSafeStorePath(): string {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid local store path');
  }
  return STORE_PATH;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'viztr-item'
  );
}

function defaultViewerRoute(serviceKey: CanonicalServiceKey): string {
  const entry = CANONICAL_SERVICES_CATALOG.find((item) => item.key === serviceKey);
  return entry?.publicHref ?? '/xr-world';
}

export function loadLocalWorkspaceState(): FrontendWorkspaceState {
  try {
    const filePath = ensureSafeStorePath();
    if (fs.existsSync(filePath)) {
      const stat = fs.statSync(filePath);
      if (memoryCache && stat.mtimeMs === memoryCacheMtimeMs) {
        return memoryCache;
      }
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as FrontendWorkspaceState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.projects)) {
        memoryCache = parsed;
        memoryCacheMtimeMs = stat.mtimeMs;
        return memoryCache;
      }
    }
  } catch {
    // Fall through to clean initial seed state
  }

  if (memoryCache) return memoryCache;
  memoryCache = createInitialFrontendState();
  return memoryCache;
}

function saveLocalWorkspaceState(state: FrontendWorkspaceState): void {
  memoryCache = state;
  try {
    const filePath = ensureSafeStorePath();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
    memoryCacheMtimeMs = fs.statSync(filePath).mtimeMs;
  } catch {
    // Keep in-memory state intact if filesystem is read-only
  }
}

export function appendLocalLead(input: CreateLeadInput): LeadEnquiry {
  const state = loadLocalWorkspaceState();
  const lead: LeadEnquiry = {
    id: makeId('lead'),
    ...input,
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  saveLocalWorkspaceState({
    ...state,
    leads: [lead, ...state.leads],
  });
  return lead;
}

export function verifyLocalClientAccessCode(rawCode: string): {
  id: string;
  slug: string;
  code: string;
  title: string;
  clientOrganization: string;
  status: ProjectStatus;
} | null {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return null;
  const state = loadLocalWorkspaceState();
  const match = state.projects.find(
    (p) =>
      p.clientAccessCode.toUpperCase() === normalized ||
      p.code.toUpperCase() === normalized ||
      p.slug.toUpperCase() === normalized
  );
  if (!match) return null;
  return {
    id: match.id,
    slug: match.slug,
    code: match.code,
    title: match.title,
    clientOrganization: match.clientOrganization,
    status: match.status,
  };
}

export function findLocalPublishedExperienceBySlug(slug: string): {
  experience: Experience;
  project?: Project;
} | null {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const state = loadLocalWorkspaceState();
  const exp = state.experiences.find(
    (item) =>
      item.slug.toLowerCase() === cleanSlug &&
      (item.status === 'published' || item.status === 'staging')
  );
  if (!exp) return null;
  const project = state.projects.find((p) => p.id === exp.projectId);
  return { experience: exp, project };
}

export function createLocalProject(input: CreateProjectInput): Project {
  const state = loadLocalWorkspaceState();
  const id = makeId('proj');
  const slug = slugify(input.title);
  const codeNumber = String(state.projects.length + 26).padStart(3, '0');
  const accessPrefix = slug.slice(0, 3).toUpperCase().padEnd(3, 'X');
  const now = new Date().toISOString();

  const services: ProjectService[] = input.initialServices.map((serviceKey) => {
    const catalog = CANONICAL_SERVICES_CATALOG.find((item) => item.key === serviceKey);
    return {
      id: makeId('svc'),
      projectId: id,
      serviceKey,
      pillar: catalog?.pillar ?? 'xr-world',
      title: catalog?.title ?? serviceKey,
      status: 'planned',
      progressPercent: 0,
      leadArtist: 'Studio Lead',
      targetDeliveryDate: input.targetLaunchDate,
      deliverableCount: 0,
      experienceIds: [],
      notes: 'Initialized during project commissioning.',
    };
  });

  const project: Project = {
    id,
    slug,
    code: `VZT-2026-${codeNumber}`,
    title: input.title,
    clientOrganization: input.clientOrganization,
    clientContactName: input.clientContactName,
    clientContactEmail: input.clientContactEmail,
    clientAccessCode: `${accessPrefix}-2026`,
    location: input.location,
    typology: input.typology,
    status: 'discovery',
    progressPercent: 10,
    budgetUsd: input.budgetUsd,
    spentHours: 0,
    allocatedHours: input.allocatedHours,
    startDate: now.slice(0, 10),
    targetLaunchDate: input.targetLaunchDate,
    leadArchitect: 'Studio Lead',
    heroImage: '/images/viztr/hero-pavilion.jpg',
    summary: input.summary,
    services,
    milestones: [],
    updatedAt: now,
  };

  saveLocalWorkspaceState({
    ...state,
    projects: [project, ...state.projects],
  });
  return project;
}

export function updateLocalProjectStatus(projectId: string, status: ProjectStatus): boolean {
  const state = loadLocalWorkspaceState();
  let found = false;
  const projects = state.projects.map((p) => {
    if (p.id !== projectId) return p;
    found = true;
    return {
      ...p,
      status,
      progressPercent: status === 'published' ? 100 : p.progressPercent,
      updatedAt: new Date().toISOString(),
    };
  });
  if (found) saveLocalWorkspaceState({ ...state, projects });
  return found;
}

export function attachLocalProjectService(
  projectId: string,
  serviceKey: CanonicalServiceKey,
  leadArtist: string,
  targetDeliveryDate: string
): ProjectService | null {
  const state = loadLocalWorkspaceState();
  const cat = CANONICAL_SERVICES_CATALOG.find((c) => c.key === serviceKey);
  let created: ProjectService | null = null;
  const projects = state.projects.map((p) => {
    if (p.id !== projectId) return p;
    created = {
      id: makeId('svc'),
      projectId,
      serviceKey,
      pillar: cat?.pillar ?? 'xr-world',
      title: cat?.title ?? serviceKey,
      status: 'planned',
      progressPercent: 0,
      leadArtist: leadArtist || 'Studio Team',
      targetDeliveryDate,
      deliverableCount: 0,
      experienceIds: [],
      notes: 'Attached via Project Service workflow.',
    };
    return { ...p, services: [...p.services, created], updatedAt: new Date().toISOString() };
  });
  if (created) saveLocalWorkspaceState({ ...state, projects });
  return created;
}

export function updateLocalProjectServiceStatus(
  projectId: string,
  serviceId: string,
  status: ServiceDeliveryStatus,
  progressPercent: number
): boolean {
  const state = loadLocalWorkspaceState();
  let found = false;
  const projects = state.projects.map((p) => {
    if (p.id !== projectId) return p;
    const services = p.services.map((s) => {
      if (s.id !== serviceId) return s;
      found = true;
      return { ...s, status, progressPercent: Math.max(0, Math.min(100, progressPercent)) };
    });
    const avg = services.length
      ? Math.round(services.reduce((acc, s) => acc + s.progressPercent, 0) / services.length)
      : p.progressPercent;
    return { ...p, services, progressPercent: avg, updatedAt: new Date().toISOString() };
  });
  if (found) saveLocalWorkspaceState({ ...state, projects });
  return found;
}

export function createLocalExperience(input: CreateExperienceInput): Experience {
  const state = loadLocalWorkspaceState();
  const id = makeId('exp');
  const now = new Date().toISOString();
  const exp: Experience = {
    id,
    projectId: input.projectId,
    projectServiceId: input.projectServiceId,
    serviceKey: input.serviceKey,
    title: input.title,
    slug: slugify(input.title),
    engine: input.engine,
    status: 'draft',
    viewerRoute: defaultViewerRoute(input.serviceKey),
    editorRoute: `/editor/${input.projectId}`,
    thumbnailUrl: '/images/viztr/xr-webxr.jpg',
    config: {
      id: makeId('cfg'),
      experienceId: id,
      engine: input.engine,
      environmentPreset: 'studio_daylight',
      exposure: 1.0,
      fov: 55,
      autoRotate: false,
      showFloorplanOverlay: true,
      allowMeasurements: true,
      cameraPresetName: 'Default Entry View',
      entrySceneUrl: defaultViewerRoute(input.serviceKey),
      hotspots: [],
      updatedAt: now,
      updatedBy: 'Studio Editor',
    },
    publishHistory: [],
    updatedAt: now,
  };

  saveLocalWorkspaceState({
    ...state,
    experiences: [exp, ...state.experiences],
  });
  return exp;
}

export function updateLocalExperienceConfig(
  experienceId: string,
  patch: Partial<ExperienceConfig>
): boolean {
  const state = loadLocalWorkspaceState();
  const now = new Date().toISOString();
  let found = false;
  const experiences = state.experiences.map((exp) => {
    if (exp.id !== experienceId) return exp;
    found = true;
    return {
      ...exp,
      updatedAt: now,
      config: { ...exp.config, ...patch, updatedAt: now },
    };
  });
  if (found) saveLocalWorkspaceState({ ...state, experiences });
  return found;
}

export function publishLocalExperience(input: PublishExperienceInput): boolean {
  const state = loadLocalWorkspaceState();
  const now = new Date().toISOString();
  let found = false;
  const experiences = state.experiences.map((exp) => {
    if (exp.id !== input.experienceId) return exp;
    found = true;
    const snapId = makeId('pub');
    return {
      ...exp,
      status: (input.visibility === 'public_showcase' ? 'published' : 'staging') as Experience['status'],
      activePublishId: snapId,
      updatedAt: now,
      publishHistory: [
        {
          id: snapId,
          experienceId: exp.id,
          version: input.version || `v1.${exp.publishHistory.length + 1}`,
          publishedAt: now,
          publishedBy: input.publishedBy || 'Studio Editor',
          shareCode: `VZT-${exp.id.slice(0, 4).toUpperCase()}`,
          publicUrl: `/experience/${exp.slug}`,
          visibility: input.visibility,
          releaseNotes: input.releaseNotes || 'Published from VizTR Builder.',
          isActive: true,
        },
        ...exp.publishHistory.map((h) => ({ ...h, isActive: false })),
      ],
    };
  });
  if (found) saveLocalWorkspaceState({ ...state, experiences });
  return found;
}

export function updateLocalApprovalDecision(
  approvalId: string,
  stateVal: ApprovalState,
  comment: string,
  reviewerName: string
): boolean {
  const state = loadLocalWorkspaceState();
  let found = false;
  const approvals = state.approvals.map((a) => {
    if (a.id !== approvalId) return a;
    found = true;
    return {
      ...a,
      state: stateVal,
      comment: comment || a.comment,
      reviewerName: reviewerName || a.reviewerName,
      resolvedAt: stateVal === 'pending' ? undefined : new Date().toISOString(),
    };
  });
  if (found) saveLocalWorkspaceState({ ...state, approvals });
  return found;
}

export function createLocalApprovalRequest(input: {
  projectId: string;
  projectServiceId: string;
  targetTitle: string;
  targetType: 'deliverable' | 'experience';
  requestedBy: string;
  reviewerName: string;
  comment: string;
}): string {
  const state = loadLocalWorkspaceState();
  const id = makeId('apr');
  saveLocalWorkspaceState({
    ...state,
    approvals: [
      {
        id,
        ...input,
        state: 'pending',
        createdAt: new Date().toISOString(),
      },
      ...state.approvals,
    ],
  });
  return id;
}

export function appendLocalTimeLog(entry: Omit<TimeLogEntry, 'id'>): boolean {
  const state = loadLocalWorkspaceState();
  saveLocalWorkspaceState({
    ...state,
    timeLogs: [{ id: makeId('tl'), ...entry }, ...state.timeLogs],
    projects: state.projects.map((p) =>
      p.id === entry.projectId
        ? { ...p, spentHours: Number((p.spentHours + entry.hours).toFixed(1)) }
        : p
    ),
  });
  return true;
}

export function updateLocalLeadStatus(leadId: string, status: LeadEnquiry['status']): boolean {
  const state = loadLocalWorkspaceState();
  let found = false;
  const leads = state.leads.map((l) => {
    if (l.id !== leadId) return l;
    found = true;
    return { ...l, status };
  });
  if (found) saveLocalWorkspaceState({ ...state, leads });
  return found;
}

export function appendLocalMeeting(input: Omit<MeetingRecord, 'id'>): string {
  const state = loadLocalWorkspaceState();
  const id = makeId('mtg');
  saveLocalWorkspaceState({
    ...state,
    meetings: [{ id, ...input }, ...state.meetings],
  });
  return id;
}

export function toggleLocalFeatureFlag(key: string, enabled: boolean): boolean {
  const state = loadLocalWorkspaceState();
  let found = false;
  const featureFlags = state.featureFlags.map((f) => {
    if (f.key !== key) return f;
    found = true;
    return { ...f, enabled, updatedAt: new Date().toISOString() };
  });
  if (found) saveLocalWorkspaceState({ ...state, featureFlags });
  return found;
}

export function endLocalVrSession(sessionId: string): boolean {
  const state = loadLocalWorkspaceState();
  let found = false;
  const vrSessions = state.vrSessions.map((s) => {
    if (s.id !== sessionId) return s;
    found = true;
    return { ...s, status: 'ended' as const, endedAt: new Date().toISOString() };
  });
  if (found) saveLocalWorkspaceState({ ...state, vrSessions });
  return found;
}

export function appendLocalTourPackage(
  input: Omit<Pano2VrPackageRegistration, 'id' | 'registeredAt' | 'viewerUrl'>
): boolean {
  const state = loadLocalWorkspaceState();
  saveLocalWorkspaceState({
    ...state,
    tourPackages: [
      {
        id: makeId('pkg'),
        ...input,
        registeredAt: new Date().toISOString(),
        viewerUrl: `/xr-world/virtual-tour?package=${encodeURIComponent(slugify(input.title))}`,
      },
      ...state.tourPackages,
    ],
  });
  return true;
}

/**
 * Atomically converts a lead into an active spatial project AND generates
 * a linked draft quote record (`VZT-QTE-2026-...`), updating the lead with
 * `convertedProjectId` and `draftQuoteNumber`.
 */
export function convertLocalLeadToProject(
  leadId: string,
  projectInput: CreateProjectInput
): { project: Project; draftQuote: InvoiceRecord; lead: LeadEnquiry | null } {
  const project = createLocalProject(projectInput);
  const state = loadLocalWorkspaceState();
  const now = new Date();
  const issuedDate = now.toISOString().slice(0, 10);
  const dueDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const quoteSeq = String(state.invoices.length + 120).padStart(3, '0');
  const draftQuote: InvoiceRecord = {
    id: makeId('qte'),
    invoiceNumber: `VZT-QTE-2026-${quoteSeq}`,
    projectId: project.id,
    projectTitle: project.title,
    clientOrganization: project.clientOrganization,
    amountUsd: project.budgetUsd,
    status: 'draft',
    issuedDate,
    dueDate,
  };

  let updatedLead: LeadEnquiry | null = null;
  const leads = state.leads.map((l) => {
    if (l.id !== leadId) return l;
    updatedLead = {
      ...l,
      status: 'converted',
      convertedProjectId: project.id,
      draftQuoteNumber: draftQuote.invoiceNumber,
    };
    return updatedLead;
  });

  saveLocalWorkspaceState({
    ...state,
    invoices: [draftQuote, ...state.invoices],
    leads,
  });

  return { project, draftQuote, lead: updatedLead };
}

function ensureSafeSphrPath(): string {
  if (!SPHR_SPACES_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid local SPHR store path');
  }
  return SPHR_SPACES_PATH;
}

export interface LocalPublishedSphrSpace {
  slug: string;
  title: string;
  status: 'published' | 'draft';
  publishedAt: string;
  config: SphrSpaceConfig;
}

function loadLocalSphrSpacesMap(): Record<string, LocalPublishedSphrSpace> {
  try {
    const filePath = ensureSafeSphrPath();
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, LocalPublishedSphrSpace>;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt or missing file
  }
  return {};
}

export function upsertLocalPublishedSphrSpace(
  slug: string,
  config: SphrSpaceConfig
): LocalPublishedSphrSpace {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) {
    throw new Error('Invalid space slug');
  }
  const map = loadLocalSphrSpacesMap();
  const isPublished = config.space.sharing?.isPublished !== false;
  const record: LocalPublishedSphrSpace = {
    slug: cleanSlug,
    title: config.space.title || cleanSlug,
    status: isPublished ? 'published' : 'draft',
    publishedAt: new Date().toISOString(),
    config,
  };
  map[cleanSlug] = record;

  try {
    const filePath = ensureSafeSphrPath();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(map, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    // ignore read-only FS
  }
  return record;
}

export function findLocalPublishedSphrSpaceBySlug(slug: string): LocalPublishedSphrSpace | null {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) return null;
  const map = loadLocalSphrSpacesMap();
  return map[cleanSlug] || null;
}
