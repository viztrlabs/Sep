import { CANONICAL_SERVICES_CATALOG, createInitialFrontendState } from './mock-seed';
import type {
  ApprovalState,
  CanonicalServiceKey,
  CreateExperienceInput,
  CreateLeadInput,
  CreateProjectInput,
  Experience,
  ExperienceConfig,
  FeatureFlag,
  FrontendServiceContract,
  FrontendWorkspaceState,
  InvoiceRecord,
  LeadEnquiry,
  MeetingRecord,
  Pano2VrPackageRegistration,
  PreviewRole,
  Project,
  ProjectService,
  ProjectStatus,
  PublishExperienceInput,
  PublishSnapshot,
  RevisionApproval,
  ServiceDeliveryStatus,
  TimeLogEntry,
  UserAccountProfile,
  VRSessionItem,
} from './types';

export const FRONTEND_STORAGE_KEY = 'viztr:frontend-state:v1';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function defaultViewerRoute(serviceKey: CanonicalServiceKey): string {
  const entry = CANONICAL_SERVICES_CATALOG.find((item) => item.key === serviceKey);
  return entry?.publicHref ?? '/xr-world';
}

export class MockFrontendService implements FrontendServiceContract {
  private state: FrontendWorkspaceState;

  constructor(initialState?: FrontendWorkspaceState) {
    this.state = initialState ?? this.loadPersistedState();
  }

  private loadPersistedState(): FrontendWorkspaceState {
    if (typeof window === 'undefined') {
      return createInitialFrontendState();
    }
    try {
      const raw = window.localStorage.getItem(FRONTEND_STORAGE_KEY);
      if (!raw) return createInitialFrontendState();
      const parsed = JSON.parse(raw) as FrontendWorkspaceState;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.projects)) {
        return createInitialFrontendState();
      }
      return parsed;
    } catch {
      return createInitialFrontendState();
    }
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(FRONTEND_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota errors in sandboxed iframes
    }
  }

  private appendAudit(actor: string, actorRole: PreviewRole, action: string, target: string, severity: 'info' | 'warning' | 'critical' = 'info') {
    this.state.auditEvents = [
      {
        id: makeId('aud'),
        timestamp: new Date().toISOString(),
        actor,
        actorRole,
        action,
        target,
        severity,
      },
      ...this.state.auditEvents,
    ].slice(0, 60);
  }

  getState(): FrontendWorkspaceState {
    return this.state;
  }

  resetState(): FrontendWorkspaceState {
    this.state = createInitialFrontendState();
    this.persist();
    return this.state;
  }

  hydrateFromBackend(partial: Partial<FrontendWorkspaceState>): FrontendWorkspaceState {
    this.state = {
      ...this.state,
      ...partial,
      profiles: this.state.profiles,
    };
    this.persist();
    return this.state;
  }

  createProject(input: CreateProjectInput): Project {
    const id = makeId('proj');
    const slug = slugify(input.title);
    const codeNumber = String(this.state.projects.length + 26).padStart(3, '0');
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
        leadArtist: 'Marcus Vance',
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
      title: input.title.trim(),
      clientOrganization: input.clientOrganization.trim(),
      clientContactName: input.clientContactName.trim(),
      clientContactEmail: input.clientContactEmail.trim(),
      clientAccessCode: `${accessPrefix}-2026`,
      location: input.location.trim(),
      typology: input.typology.trim(),
      status: 'discovery',
      progressPercent: 10,
      budgetUsd: input.budgetUsd,
      spentHours: 0,
      allocatedHours: input.allocatedHours,
      startDate: now.slice(0, 10),
      targetLaunchDate: input.targetLaunchDate,
      leadArchitect: 'Marcus Vance',
      heroImage: '/images/viztr/hero-pavilion.jpg',
      summary: input.summary.trim(),
      services,
      milestones: [
        {
          id: makeId('ms'),
          title: 'Architectural Brief & CAD Ingest',
          dueDate: now.slice(0, 10),
          status: 'active',
          owner: 'Marcus Vance',
        },
        {
          id: makeId('ms'),
          title: 'Client Staging & Launch Sign-off',
          dueDate: input.targetLaunchDate,
          status: 'upcoming',
          owner: 'Marcus Vance',
        },
      ],
      updatedAt: now,
    };

    this.state = {
      ...this.state,
      projects: [project, ...this.state.projects],
    };
    this.appendAudit('Marcus Vance', 'admin', 'Created Project Commission', `${project.code} · ${project.title}`);
    this.persist();
    return project;
  }

  updateProjectStatus(projectId: string, status: ProjectStatus): Project | null {
    let updated: Project | null = null;
    this.state = {
      ...this.state,
      projects: this.state.projects.map((project) => {
        if (project.id !== projectId) return project;
        updated = {
          ...project,
          status,
          progressPercent: status === 'published' ? 100 : project.progressPercent,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      }),
    };
    if (updated) {
      this.appendAudit('Marcus Vance', 'admin', 'Updated Project Status', `${(updated as Project).title} → ${status}`);
      this.persist();
    }
    return updated;
  }

  attachProjectService(
    projectId: string,
    serviceKey: CanonicalServiceKey,
    leadArtist: string,
    targetDeliveryDate: string
  ): ProjectService | null {
    const project = this.state.projects.find((item) => item.id === projectId);
    if (!project) return null;
    const catalog = CANONICAL_SERVICES_CATALOG.find((item) => item.key === serviceKey);
    const service: ProjectService = {
      id: makeId('svc'),
      projectId,
      serviceKey,
      pillar: catalog?.pillar ?? 'xr-world',
      title: catalog?.title ?? serviceKey,
      status: 'planned',
      progressPercent: 0,
      leadArtist: leadArtist || 'Marcus Vance',
      targetDeliveryDate,
      deliverableCount: 0,
      experienceIds: [],
      notes: 'Attached via Project Service workflow.',
    };

    this.state = {
      ...this.state,
      projects: this.state.projects.map((item) =>
        item.id === projectId
          ? { ...item, services: [...item.services, service], updatedAt: new Date().toISOString() }
          : item
      ),
    };
    this.appendAudit('Marcus Vance', 'admin', 'Attached Project Service', `${project.title} → ${service.title}`);
    this.persist();
    return service;
  }

  updateProjectServiceStatus(
    projectId: string,
    serviceId: string,
    status: ServiceDeliveryStatus,
    progressPercent: number
  ): ProjectService | null {
    let updatedService: ProjectService | null = null;
    this.state = {
      ...this.state,
      projects: this.state.projects.map((project) => {
        if (project.id !== projectId) return project;
        const nextServices = project.services.map((svc) => {
          if (svc.id !== serviceId) return svc;
          updatedService = {
            ...svc,
            status,
            progressPercent: Math.max(0, Math.min(100, progressPercent)),
          };
          return updatedService;
        });
        const avgProgress = nextServices.length
          ? Math.round(nextServices.reduce((acc, s) => acc + s.progressPercent, 0) / nextServices.length)
          : project.progressPercent;
        return {
          ...project,
          services: nextServices,
          progressPercent: avgProgress,
          updatedAt: new Date().toISOString(),
        };
      }),
    };
    if (updatedService) {
      this.persist();
    }
    return updatedService;
  }

  createExperience(input: CreateExperienceInput): Experience {
    const id = makeId('exp');
    const now = new Date().toISOString();
    const slug = slugify(input.title);
    const experience: Experience = {
      id,
      projectId: input.projectId,
      projectServiceId: input.projectServiceId,
      serviceKey: input.serviceKey,
      title: input.title.trim(),
      slug,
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
        updatedBy: 'Devon Park',
      },
      publishHistory: [],
      updatedAt: now,
    };

    this.state = {
      ...this.state,
      experiences: [experience, ...this.state.experiences],
      projects: this.state.projects.map((project) => {
        if (project.id !== input.projectId) return project;
        return {
          ...project,
          services: project.services.map((svc) =>
            svc.id === input.projectServiceId
              ? { ...svc, experienceIds: [...svc.experienceIds, id] }
              : svc
          ),
        };
      }),
    };
    this.appendAudit('Devon Park', 'editor', 'Created Experience Draft', `${experience.title} (${experience.engine})`);
    this.persist();
    return experience;
  }

  updateExperienceConfig(
    experienceId: string,
    patch: Partial<ExperienceConfig>
  ): Experience | null {
    let updated: Experience | null = null;
    const now = new Date().toISOString();
    this.state = {
      ...this.state,
      experiences: this.state.experiences.map((exp) => {
        if (exp.id !== experienceId) return exp;
        updated = {
          ...exp,
          updatedAt: now,
          config: {
            ...exp.config,
            ...patch,
            updatedAt: now,
          },
        };
        return updated;
      }),
    };
    if (updated) {
      this.appendAudit('Devon Park', 'editor', 'Saved Experience Config', (updated as Experience).title);
      this.persist();
    }
    return updated;
  }

  publishExperience(input: PublishExperienceInput): PublishSnapshot | null {
    const existing = this.state.experiences.find((item) => item.id === input.experienceId);
    if (!existing) return null;

    const snapshot: PublishSnapshot = {
      id: makeId('pub'),
      experienceId: input.experienceId,
      version: input.version.trim() || `v1.${existing.publishHistory.length + 1}`,
      publishedAt: new Date().toISOString(),
      publishedBy: input.publishedBy || 'Devon Park',
      shareCode: `VZT-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      publicUrl: `${existing.viewerRoute}?exp=${existing.slug}&v=${encodeURIComponent(input.version.trim() || 'latest')}`,
      visibility: input.visibility,
      releaseNotes: input.releaseNotes.trim() || 'Published from VizTR Builder.',
      isActive: true,
    };

    this.state = {
      ...this.state,
      experiences: this.state.experiences.map((exp) => {
        if (exp.id !== input.experienceId) return exp;
        return {
          ...exp,
          status: input.visibility === 'public_showcase' ? 'published' : 'staging',
          activePublishId: snapshot.id,
          updatedAt: snapshot.publishedAt,
          publishHistory: [
            snapshot,
            ...exp.publishHistory.map((item) => ({ ...item, isActive: false })),
          ],
        };
      }),
    };

    this.appendAudit(
      snapshot.publishedBy,
      'editor',
      'Published Experience Snapshot',
      `${existing.title} · ${snapshot.version} (${snapshot.visibility})`
    );
    this.persist();
    return snapshot;
  }

  submitApprovalDecision(
    approvalId: string,
    state: ApprovalState,
    comment: string,
    reviewerName: string
  ): RevisionApproval | null {
    let updated: RevisionApproval | null = null;
    const now = new Date().toISOString();
    this.state = {
      ...this.state,
      approvals: this.state.approvals.map((item) => {
        if (item.id !== approvalId) return item;
        updated = {
          ...item,
          state,
          comment: comment.trim() || item.comment,
          reviewerName: reviewerName || item.reviewerName,
          resolvedAt: state === 'pending' ? undefined : now,
        };
        return updated;
      }),
    };

    if (updated) {
      this.appendAudit(
        reviewerName || 'Client Reviewer',
        'client',
        `Submitted Review Decision (${state})`,
        (updated as RevisionApproval).targetTitle
      );
      this.persist();
    }
    return updated;
  }

  createApprovalRequest(input: {
    projectId: string;
    projectServiceId: string;
    targetTitle: string;
    targetType: 'deliverable' | 'experience';
    requestedBy: string;
    reviewerName: string;
    comment: string;
  }): RevisionApproval {
    const approval: RevisionApproval = {
      id: makeId('apr'),
      ...input,
      state: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.state = {
      ...this.state,
      approvals: [approval, ...this.state.approvals],
    };
    this.persist();
    return approval;
  }

  logHours(entry: Omit<TimeLogEntry, 'id'>): TimeLogEntry {
    const record: TimeLogEntry = {
      id: makeId('tl'),
      ...entry,
    };
    this.state = {
      ...this.state,
      timeLogs: [record, ...this.state.timeLogs],
      projects: this.state.projects.map((project) =>
        project.id === entry.projectId
          ? { ...project, spentHours: Number((project.spentHours + entry.hours).toFixed(1)) }
          : project
      ),
    };
    this.persist();
    return record;
  }

  createLead(input: CreateLeadInput): LeadEnquiry {
    const lead: LeadEnquiry = {
      id: makeId('lead'),
      ...input,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    this.state = {
      ...this.state,
      leads: [lead, ...this.state.leads],
    };
    this.appendAudit(lead.fullName, 'user', 'Submitted New Project Enquiry', `${lead.company} (${lead.requestedServices.join(', ')})`);
    this.persist();
    return lead;
  }

  updateLeadStatus(leadId: string, status: LeadEnquiry['status']): LeadEnquiry | null {
    let updated: LeadEnquiry | null = null;
    this.state = {
      ...this.state,
      leads: this.state.leads.map((item) => {
        if (item.id !== leadId) return item;
        updated = { ...item, status };
        return updated;
      }),
    };
    if (updated) this.persist();
    return updated;
  }

  convertLeadToProject(
    leadId: string,
    projectInput: CreateProjectInput
  ): { project: Project; draftQuote: InvoiceRecord; lead: LeadEnquiry | null } {
    const project = this.createProject(projectInput);
    const now = new Date();
    const issuedDate = now.toISOString().slice(0, 10);
    const dueDateObj = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const dueDate = dueDateObj.toISOString().slice(0, 10);
    const quoteSeq = String(this.state.invoices.length + 120).padStart(3, '0');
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
    this.state = {
      ...this.state,
      invoices: [draftQuote, ...this.state.invoices],
      leads: this.state.leads.map((item) => {
        if (item.id !== leadId) return item;
        updatedLead = {
          ...item,
          status: 'converted',
          convertedProjectId: project.id,
          draftQuoteNumber: draftQuote.invoiceNumber,
        };
        return updatedLead;
      }),
    };

    this.appendAudit(
      'Admin Director',
      'admin',
      'Converted Lead to Project & Draft Quote',
      `${project.code} · ${project.title} (${draftQuote.invoiceNumber})`
    );
    this.persist();
    return { project, draftQuote, lead: updatedLead };
  }

  createMeeting(input: Omit<MeetingRecord, 'id'>): MeetingRecord {
    const meeting: MeetingRecord = {
      id: makeId('mtg'),
      ...input,
    };
    this.state = {
      ...this.state,
      meetings: [meeting, ...this.state.meetings],
    };
    this.appendAudit(meeting.clientName, 'user', 'Scheduled Studio Consultation', meeting.title);
    this.persist();
    return meeting;
  }

  toggleFeatureFlag(key: string): FeatureFlag | null {
    let updated: FeatureFlag | null = null;
    const now = new Date().toISOString();
    this.state = {
      ...this.state,
      featureFlags: this.state.featureFlags.map((flag) => {
        if (flag.key !== key) return flag;
        updated = { ...flag, enabled: !flag.enabled, updatedAt: now };
        return updated;
      }),
    };
    if (updated) {
      this.appendAudit(
        'Sophia Vance',
        'super_admin',
        `Feature Flag ${(updated as FeatureFlag).enabled ? 'Enabled' : 'Disabled'}`,
        (updated as FeatureFlag).label,
        'warning'
      );
      this.persist();
    }
    return updated;
  }

  endVRSession(sessionId: string): VRSessionItem | null {
    let updated: VRSessionItem | null = null;
    const now = new Date().toISOString();
    this.state = {
      ...this.state,
      vrSessions: this.state.vrSessions.map((session) => {
        if (session.id !== sessionId) return session;
        updated = { ...session, status: 'ended', endedAt: now };
        return updated;
      }),
    };
    if (updated) {
      this.appendAudit('Sophia Vance', 'super_admin', 'Terminated Live XR Session', (updated as VRSessionItem).experienceTitle);
      this.persist();
    }
    return updated;
  }

  registerTourPackage(
    input: Omit<Pano2VrPackageRegistration, 'id' | 'registeredAt' | 'viewerUrl'>
  ): Pano2VrPackageRegistration {
    const pkg: Pano2VrPackageRegistration = {
      id: makeId('pkg'),
      ...input,
      registeredAt: new Date().toISOString(),
      viewerUrl: `/xr-world/virtual-tour?package=${encodeURIComponent(slugify(input.title))}`,
    };
    this.state = {
      ...this.state,
      tourPackages: [pkg, ...this.state.tourPackages],
    };
    this.appendAudit('Devon Park', 'editor', 'Registered Pano2VR Tour Package', `${pkg.title} (${pkg.fileCount} files)`);
    this.persist();
    return pkg;
  }

  updateUserProfile(
    role: PreviewRole,
    patch: Partial<Pick<UserAccountProfile, 'name' | 'title' | 'organization' | 'timezone' | 'twoFactorEnabled' | 'notifications'>>
  ): UserAccountProfile {
    const current = this.state.profiles[role];
    const updated: UserAccountProfile = {
      ...current,
      ...patch,
      notifications: {
        ...current.notifications,
        ...(patch.notifications ?? {}),
      },
    };
    this.state = {
      ...this.state,
      profiles: {
        ...this.state.profiles,
        [role]: updated,
      },
    };
    this.persist();
    return updated;
  }

  verifyClientAccessCode(code: string): Project | null {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return null;
    return (
      this.state.projects.find(
        (project) =>
          project.clientAccessCode.toUpperCase() === normalized ||
          project.code.toUpperCase() === normalized
      ) ?? null
    );
  }
}

let singletonService: MockFrontendService | null = null;

/**
 * Adapter factory: returns MockFrontendService during Frontend-First phase.
 * Future Phase (Post-Approval): swap seamlessly with ApiFrontendService implementing FrontendServiceContract.
 */
export function getFrontendService(): FrontendServiceContract {
  if (!singletonService) {
    singletonService = new MockFrontendService();
  }
  return singletonService;
}
