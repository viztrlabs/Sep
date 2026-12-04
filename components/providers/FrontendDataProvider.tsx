'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createInitialFrontendState } from '@/lib/frontend/mock-seed';
import { getFrontendService, MockFrontendService } from '@/lib/frontend/service';
import {
  dispatchBackendMutation,
  dispatchPublicLead,
  fetchBackendWorkspace,
  type BackendSyncMode,
} from '@/lib/frontend/backend-bridge';
import {
  clearPreviewRoleCookie,
  isFrontendPreviewEnabled,
  readPreviewRoleCookie,
  setPreviewRoleCookie,
} from '@/lib/frontend/preview-session';
import type {
  ApprovalState,
  CanonicalServiceKey,
  CreateExperienceInput,
  CreateLeadInput,
  CreateProjectInput,
  Experience,
  ExperienceConfig,
  FeatureFlag,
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
} from '@/lib/frontend/types';

export type SimulatedUiMode = 'ready' | 'loading' | 'error';

interface FrontendDataContextValue {
  state: FrontendWorkspaceState;
  hydrated: boolean;
  backendMode: BackendSyncMode;
  previewEnabled: boolean;
  activePreviewRole: PreviewRole;
  activeProfile: UserAccountProfile;
  uiMode: SimulatedUiMode;
  setUiMode: (mode: SimulatedUiMode) => void;
  setPreviewRole: (role: PreviewRole) => void;
  clearPreviewRole: () => void;
  resetWorkspace: () => void;
  createProject: (input: CreateProjectInput) => Project;
  updateProjectStatus: (projectId: string, status: ProjectStatus) => Project | null;
  attachProjectService: (
    projectId: string,
    serviceKey: CanonicalServiceKey,
    leadArtist: string,
    targetDeliveryDate: string
  ) => ProjectService | null;
  updateProjectServiceStatus: (
    projectId: string,
    serviceId: string,
    status: ServiceDeliveryStatus,
    progressPercent: number
  ) => ProjectService | null;
  createExperience: (input: CreateExperienceInput) => Experience;
  updateExperienceConfig: (
    experienceId: string,
    patch: Partial<ExperienceConfig>
  ) => Experience | null;
  publishExperience: (input: PublishExperienceInput) => PublishSnapshot | null;
  submitApprovalDecision: (
    approvalId: string,
    decision: ApprovalState,
    comment: string,
    reviewerName: string
  ) => RevisionApproval | null;
  createApprovalRequest: (input: {
    projectId: string;
    projectServiceId: string;
    targetTitle: string;
    targetType: 'deliverable' | 'experience';
    requestedBy: string;
    reviewerName: string;
    comment: string;
  }) => RevisionApproval;
  logHours: (entry: Omit<TimeLogEntry, 'id'>) => TimeLogEntry;
  createLead: (input: CreateLeadInput) => LeadEnquiry;
  updateLeadStatus: (leadId: string, status: LeadEnquiry['status']) => LeadEnquiry | null;
  convertLeadToProject: (
    leadId: string,
    projectInput: CreateProjectInput
  ) => { project: Project; draftQuote: InvoiceRecord; lead: LeadEnquiry | null };
  createMeeting: (input: Omit<MeetingRecord, 'id'>) => MeetingRecord;
  toggleFeatureFlag: (key: string) => FeatureFlag | null;
  endVRSession: (sessionId: string) => VRSessionItem | null;
  registerTourPackage: (
    input: Omit<Pano2VrPackageRegistration, 'id' | 'registeredAt' | 'viewerUrl'>
  ) => Pano2VrPackageRegistration;
  updateUserProfile: (
    role: PreviewRole,
    patch: Partial<
      Pick<
        UserAccountProfile,
        'name' | 'title' | 'organization' | 'timezone' | 'twoFactorEnabled' | 'notifications'
      >
    >
  ) => UserAccountProfile;
  verifyClientAccessCode: (code: string) => Project | null;
}

const FrontendDataContext = createContext<FrontendDataContextValue | null>(null);

export function FrontendDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FrontendWorkspaceState>(() => createInitialFrontendState());
  const [hydrated, setHydrated] = useState(false);
  const [backendMode, setBackendMode] = useState<BackendSyncMode>('local_preview');
  const [activePreviewRole, setActivePreviewRoleState] = useState<PreviewRole>('super_admin');
  const [uiMode, setUiMode] = useState<SimulatedUiMode>('ready');
  const previewEnabled = isFrontendPreviewEnabled();

  useEffect(() => {
    const svc = getFrontendService();
    setState({ ...svc.getState() });
    const cookieRole = readPreviewRoleCookie();
    if (cookieRole) {
      setActivePreviewRoleState(cookieRole);
    }
    setHydrated(true);

    const hasSessionCookie =
      Boolean(cookieRole) ||
      (typeof document !== 'undefined' &&
        /(?:^|;\s*)(?:viztr-preview-role|sb-[^=]+-auth-token|viztr-session)=/.test(document.cookie));

    if (!hasSessionCookie) {
      return;
    }

    let cancelled = false;
    void fetchBackendWorkspace().then((res) => {
      if (cancelled) return;
      setBackendMode(res.mode);
      if (res.state && svc instanceof MockFrontendService) {
        const merged = svc.hydrateFromBackend(res.state);
        setState({ ...merged });
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const syncState = useCallback(() => {
    setState({ ...getFrontendService().getState() });
  }, []);

  const setPreviewRole = useCallback(
    (role: PreviewRole) => {
      setActivePreviewRoleState(role);
      if (previewEnabled) {
        setPreviewRoleCookie(role);
      }
    },
    [previewEnabled]
  );

  const clearPreviewRole = useCallback(() => {
    clearPreviewRoleCookie();
    setActivePreviewRoleState('user');
  }, []);

  const resetWorkspace = useCallback(() => {
    const next = getFrontendService().resetState();
    setState({ ...next });
  }, []);

  const createProject = useCallback(
    (input: CreateProjectInput) => {
      const result = getFrontendService().createProject(input);
      syncState();
      dispatchBackendMutation('create_project', input as unknown as Record<string, unknown>);
      return result;
    },
    [syncState]
  );

  const updateProjectStatus = useCallback(
    (projectId: string, status: ProjectStatus) => {
      const result = getFrontendService().updateProjectStatus(projectId, status);
      syncState();
      dispatchBackendMutation('update_project_status', { projectId, status });
      return result;
    },
    [syncState]
  );

  const attachProjectService = useCallback(
    (
      projectId: string,
      serviceKey: CanonicalServiceKey,
      leadArtist: string,
      targetDeliveryDate: string
    ) => {
      const result = getFrontendService().attachProjectService(
        projectId,
        serviceKey,
        leadArtist,
        targetDeliveryDate
      );
      syncState();
      dispatchBackendMutation('attach_project_service', {
        projectId,
        serviceKey,
        leadArtist,
        targetDeliveryDate,
      });
      return result;
    },
    [syncState]
  );

  const updateProjectServiceStatus = useCallback(
    (
      projectId: string,
      serviceId: string,
      status: ServiceDeliveryStatus,
      progressPercent: number
    ) => {
      const result = getFrontendService().updateProjectServiceStatus(
        projectId,
        serviceId,
        status,
        progressPercent
      );
      syncState();
      dispatchBackendMutation('update_project_service_status', {
        projectId,
        serviceId,
        status,
        progressPercent,
      });
      return result;
    },
    [syncState]
  );

  const createExperience = useCallback(
    (input: CreateExperienceInput) => {
      const result = getFrontendService().createExperience(input);
      syncState();
      dispatchBackendMutation('create_experience', input as unknown as Record<string, unknown>);
      return result;
    },
    [syncState]
  );

  const updateExperienceConfig = useCallback(
    (experienceId: string, patch: Partial<ExperienceConfig>) => {
      const result = getFrontendService().updateExperienceConfig(experienceId, patch);
      syncState();
      dispatchBackendMutation('update_experience_config', {
        experienceId,
        patch: patch as unknown as Record<string, unknown>,
      });
      return result;
    },
    [syncState]
  );

  const publishExperience = useCallback(
    (input: PublishExperienceInput) => {
      const result = getFrontendService().publishExperience(input);
      syncState();
      dispatchBackendMutation('publish_experience', input as unknown as Record<string, unknown>);
      return result;
    },
    [syncState]
  );

  const submitApprovalDecision = useCallback(
    (approvalId: string, decision: ApprovalState, comment: string, reviewerName: string) => {
      const result = getFrontendService().submitApprovalDecision(
        approvalId,
        decision,
        comment,
        reviewerName
      );
      syncState();
      dispatchBackendMutation('submit_approval_decision', {
        approvalId,
        decision,
        comment,
        reviewerName,
      });
      return result;
    },
    [syncState]
  );

  const createApprovalRequest = useCallback(
    (input: {
      projectId: string;
      projectServiceId: string;
      targetTitle: string;
      targetType: 'deliverable' | 'experience';
      requestedBy: string;
      reviewerName: string;
      comment: string;
    }) => {
      const result = getFrontendService().createApprovalRequest(input);
      syncState();
      dispatchBackendMutation(
        'create_approval_request',
        input as unknown as Record<string, unknown>
      );
      return result;
    },
    [syncState]
  );

  const logHours = useCallback(
    (entry: Omit<TimeLogEntry, 'id'>) => {
      const result = getFrontendService().logHours(entry);
      syncState();
      dispatchBackendMutation('log_hours', entry as unknown as Record<string, unknown>);
      return result;
    },
    [syncState]
  );

  const createLead = useCallback(
    (input: CreateLeadInput) => {
      const result = getFrontendService().createLead(input);
      syncState();
      dispatchPublicLead(input);
      return result;
    },
    [syncState]
  );

  const updateLeadStatus = useCallback(
    (leadId: string, status: LeadEnquiry['status']) => {
      const result = getFrontendService().updateLeadStatus(leadId, status);
      syncState();
      dispatchBackendMutation('update_lead_status', { leadId, status });
      return result;
    },
    [syncState]
  );

  const convertLeadToProject = useCallback(
    (leadId: string, projectInput: CreateProjectInput) => {
      const result = getFrontendService().convertLeadToProject(leadId, projectInput);
      syncState();
      dispatchBackendMutation('convert_lead', {
        leadId,
        projectInput: projectInput as unknown as Record<string, unknown>,
      });
      return result;
    },
    [syncState]
  );

  const createMeeting = useCallback(
    (input: Omit<MeetingRecord, 'id'>) => {
      const result = getFrontendService().createMeeting(input);
      syncState();
      dispatchBackendMutation('create_meeting', input as unknown as Record<string, unknown>);
      return result;
    },
    [syncState]
  );

  const toggleFeatureFlag = useCallback(
    (key: string) => {
      const result = getFrontendService().toggleFeatureFlag(key);
      syncState();
      if (result) {
        dispatchBackendMutation('toggle_feature_flag', { key, enabled: result.enabled });
      }
      return result;
    },
    [syncState]
  );

  const endVRSession = useCallback(
    (sessionId: string) => {
      const result = getFrontendService().endVRSession(sessionId);
      syncState();
      dispatchBackendMutation('end_vr_session', { sessionId });
      return result;
    },
    [syncState]
  );

  const registerTourPackage = useCallback(
    (input: Omit<Pano2VrPackageRegistration, 'id' | 'registeredAt' | 'viewerUrl'>) => {
      const result = getFrontendService().registerTourPackage(input);
      syncState();
      dispatchBackendMutation('register_tour_package', input as unknown as Record<string, unknown>);
      return result;
    },
    [syncState]
  );

  const updateUserProfile = useCallback(
    (
      role: PreviewRole,
      patch: Partial<
        Pick<
          UserAccountProfile,
          'name' | 'title' | 'organization' | 'timezone' | 'twoFactorEnabled' | 'notifications'
        >
      >
    ) => {
      const result = getFrontendService().updateUserProfile(role, patch);
      syncState();
      dispatchBackendMutation('update_user_profile', {
        patch: patch as unknown as Record<string, unknown>,
      });
      return result;
    },
    [syncState]
  );

  const verifyClientAccessCode = useCallback((code: string) => {
    return getFrontendService().verifyClientAccessCode(code);
  }, []);

  const activeProfile = state.profiles[activePreviewRole] ?? state.profiles.super_admin;

  const value = useMemo<FrontendDataContextValue>(
    () => ({
      state,
      hydrated,
      backendMode,
      previewEnabled,
      activePreviewRole,
      activeProfile,
      uiMode,
      setUiMode,
      setPreviewRole,
      clearPreviewRole,
      resetWorkspace,
      createProject,
      updateProjectStatus,
      attachProjectService,
      updateProjectServiceStatus,
      createExperience,
      updateExperienceConfig,
      publishExperience,
      submitApprovalDecision,
      createApprovalRequest,
      logHours,
      createLead,
      updateLeadStatus,
      convertLeadToProject,
      createMeeting,
      toggleFeatureFlag,
      endVRSession,
      registerTourPackage,
      updateUserProfile,
      verifyClientAccessCode,
    }),
    [
      state,
      hydrated,
      backendMode,
      previewEnabled,
      activePreviewRole,
      activeProfile,
      uiMode,
      setPreviewRole,
      clearPreviewRole,
      resetWorkspace,
      createProject,
      updateProjectStatus,
      attachProjectService,
      updateProjectServiceStatus,
      createExperience,
      updateExperienceConfig,
      publishExperience,
      submitApprovalDecision,
      createApprovalRequest,
      logHours,
      createLead,
      updateLeadStatus,
      convertLeadToProject,
      createMeeting,
      toggleFeatureFlag,
      endVRSession,
      registerTourPackage,
      updateUserProfile,
      verifyClientAccessCode,
    ]
  );

  return <FrontendDataContext.Provider value={value}>{children}</FrontendDataContext.Provider>;
}

export function useFrontendData(): FrontendDataContextValue {
  const ctx = useContext(FrontendDataContext);
  if (!ctx) {
    throw new Error('useFrontendData must be used inside FrontendDataProvider');
  }
  return ctx;
}
