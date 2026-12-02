/**
 * VizTR Canonical Frontend Domain Types
 *
 * Strict domain hierarchy:
 *   Project -> ProjectService -> Experience -> ExperienceConfig -> PublishSnapshot
 *
 * Strictly 7 canonical VizTR services across Studio and XR World:
 *   Studio:   still-renders, walkthrough-animation
 *   XR World: webxr, webar, virtual-reality, virtual-tour, vizsplat
 */

export type ServicePillar = 'studio' | 'xr-world';

export type CanonicalServiceKey =
  | 'still-renders'
  | 'walkthrough-animation'
  | 'webxr'
  | 'webar'
  | 'virtual-reality'
  | 'virtual-tour'
  | 'vizsplat';

export type ProjectStatus =
  | 'draft'
  | 'discovery'
  | 'in_production'
  | 'client_review'
  | 'published'
  | 'archived';

export type ServiceDeliveryStatus =
  | 'planned'
  | 'in_progress'
  | 'review'
  | 'approved'
  | 'delivered';

export type ExperienceStatus = 'draft' | 'staging' | 'published' | 'archived';

export type ExperienceRuntimeEngine =
  | 'playcanvas'
  | 'supersplat'
  | 'marzipano'
  | 'pano2vr'
  | 'webar-model-viewer'
  | 'vr-native-link';

export type AssetClassification = 'original_master' | 'service_derivative';

export type AssetFormat =
  | 'ply'
  | 'spz'
  | 'sog'
  | 'glb'
  | 'usdz'
  | 'hdr'
  | 'png'
  | 'jpg'
  | 'mp4'
  | 'zip'
  | 'pdf';

export type DeliverableType =
  | 'still_render_pack'
  | 'animation_master'
  | 'webxr_bundle'
  | 'webar_asset'
  | 'vr_headset_build'
  | 'virtual_tour_package'
  | 'vizsplat_scene';

export type ApprovalState = 'pending' | 'changes_requested' | 'approved';

export type PreviewRole =
  | 'super_admin'
  | 'admin'
  | 'editor'
  | 'client'
  | 'user';

export interface ProjectService {
  id: string;
  projectId: string;
  serviceKey: CanonicalServiceKey;
  pillar: ServicePillar;
  title: string;
  status: ServiceDeliveryStatus;
  progressPercent: number;
  leadArtist: string;
  targetDeliveryDate: string;
  deliverableCount: number;
  experienceIds: string[];
  notes: string;
}

export interface ExperienceHotspot {
  id: string;
  label: string;
  description: string;
  position: [number, number, number];
  cameraTarget?: [number, number, number];
  category: 'architecture' | 'material' | 'lighting' | 'navigation';
}

export interface ExperienceConfig {
  id: string;
  experienceId: string;
  engine: ExperienceRuntimeEngine;
  environmentPreset: 'studio_daylight' | 'golden_hour' | 'dusk_architectural' | 'neutral_gallery';
  exposure: number;
  fov: number;
  autoRotate: boolean;
  showFloorplanOverlay: boolean;
  allowMeasurements: boolean;
  cameraPresetName: string;
  entrySceneUrl: string;
  hotspots: ExperienceHotspot[];
  updatedAt: string;
  updatedBy: string;
}

export interface PublishSnapshot {
  id: string;
  experienceId: string;
  version: string;
  publishedAt: string;
  publishedBy: string;
  shareCode: string;
  publicUrl: string;
  visibility: 'private_code' | 'client_portal' | 'public_showcase';
  releaseNotes: string;
  isActive: boolean;
}

export interface Experience {
  id: string;
  projectId: string;
  projectServiceId: string;
  serviceKey: CanonicalServiceKey;
  title: string;
  slug: string;
  engine: ExperienceRuntimeEngine;
  status: ExperienceStatus;
  viewerRoute: string;
  editorRoute: string;
  thumbnailUrl: string;
  config: ExperienceConfig;
  publishHistory: PublishSnapshot[];
  activePublishId?: string;
  updatedAt: string;
}

export interface Deliverable {
  id: string;
  projectId: string;
  projectServiceId: string;
  title: string;
  type: DeliverableType;
  version: string;
  format: AssetFormat;
  fileSizeMb: number;
  status: ApprovalState;
  previewUrl: string;
  downloadLabel: string;
  uploadedBy: string;
  uploadedAt: string;
  resolution?: string;
}

export interface AssetRecord {
  id: string;
  projectId: string;
  name: string;
  classification: AssetClassification;
  format: AssetFormat;
  storageBucket: 'viztr-masters' | 'viztr-derivatives' | 'viztr-tours';
  storagePath: string;
  sizeMb: number;
  version: string;
  linkedServiceKeys: CanonicalServiceKey[];
  uploadedBy: string;
  uploadedAt: string;
  checksumShort: string;
}

export interface RevisionApproval {
  id: string;
  projectId: string;
  projectServiceId: string;
  targetTitle: string;
  targetType: 'deliverable' | 'experience';
  requestedBy: string;
  reviewerName: string;
  state: ApprovalState;
  comment: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface TimeLogEntry {
  id: string;
  projectId: string;
  projectServiceId?: string;
  memberName: string;
  role: string;
  hours: number;
  date: string;
  summary: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  dueDate: string;
  status: 'completed' | 'active' | 'upcoming';
  owner: string;
}

export interface Project {
  id: string;
  slug: string;
  code: string;
  title: string;
  clientOrganization: string;
  clientContactName: string;
  clientContactEmail: string;
  clientAccessCode: string;
  location: string;
  typology: string;
  status: ProjectStatus;
  progressPercent: number;
  budgetUsd: number;
  spentHours: number;
  allocatedHours: number;
  startDate: string;
  targetLaunchDate: string;
  leadArchitect: string;
  heroImage: string;
  summary: string;
  services: ProjectService[];
  milestones: ProjectMilestone[];
  updatedAt: string;
}

export interface LeadAttachment {
  id: string;
  name: string;
  type: 'floorplan' | 'cad' | 'reference' | 'brief';
  url: string;
  sizeLabel?: string;
}

export interface LeadEnquiry {
  id: string;
  fullName: string;
  company: string;
  email: string;
  phone?: string;
  requestedServices: CanonicalServiceKey[];
  projectTypology: string;
  budgetRange: string;
  targetTimeline: string;
  status: 'new' | 'qualified' | 'proposal_sent' | 'converted' | 'archived';
  notes: string;
  createdAt: string;
  attachments?: LeadAttachment[];
  convertedProjectId?: string;
  draftQuoteNumber?: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  projectId: string;
  projectTitle: string;
  clientOrganization: string;
  amountUsd: number;
  status: 'paid' | 'issued' | 'overdue' | 'draft';
  issuedDate: string;
  dueDate: string;
}

export interface MeetingRecord {
  id: string;
  projectId?: string;
  title: string;
  clientName: string;
  scheduledFor: string;
  durationMinutes: number;
  channel: 'Studio Review Room' | 'WebXR Co-Walkthrough' | 'Video Call';
  status: 'scheduled' | 'completed' | 'cancelled';
  agenda: string;
}

export interface FeatureFlag {
  key: string;
  label: string;
  category: 'xr_runtime' | 'storage' | 'client_portal' | 'security';
  description: string;
  enabled: boolean;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: PreviewRole;
  action: string;
  target: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface VRSessionItem {
  id: string;
  projectId: string;
  projectTitle: string;
  experienceId: string;
  experienceTitle: string;
  userName: string;
  deviceType: string;
  runtime: 'WebXR' | 'VizSplat' | 'Virtual Tour' | 'Standalone VR';
  status: 'active' | 'ended';
  startedAt: string;
  endedAt?: string;
  fpsEstimate: number;
  latencyMs: number;
}

export interface UserAccountProfile {
  id: string;
  role: PreviewRole;
  roleLabel: string;
  name: string;
  email: string;
  title: string;
  organization: string;
  timezone: string;
  avatarInitials: string;
  defaultDashboardRoute: string;
  twoFactorEnabled: boolean;
  notifications: {
    clientApprovals: boolean;
    publishAlerts: boolean;
    weeklyDigest: boolean;
    securityNotices: boolean;
  };
  activeSessions: Array<{
    id: string;
    device: string;
    location: string;
    lastActive: string;
    current: boolean;
  }>;
}

export interface Pano2VrPackageRegistration {
  id: string;
  projectId: string;
  title: string;
  entryFile: string;
  fileCount: number;
  totalBytes: number;
  registeredAt: string;
  viewerUrl: string;
}

export interface FrontendWorkspaceState {
  version: number;
  projects: Project[];
  experiences: Experience[];
  deliverables: Deliverable[];
  assets: AssetRecord[];
  approvals: RevisionApproval[];
  timeLogs: TimeLogEntry[];
  leads: LeadEnquiry[];
  invoices: InvoiceRecord[];
  meetings: MeetingRecord[];
  featureFlags: FeatureFlag[];
  auditEvents: AuditEvent[];
  vrSessions: VRSessionItem[];
  tourPackages: Pano2VrPackageRegistration[];
  profiles: Record<PreviewRole, UserAccountProfile>;
}

export interface CreateProjectInput {
  title: string;
  clientOrganization: string;
  clientContactName: string;
  clientContactEmail: string;
  location: string;
  typology: string;
  budgetUsd: number;
  allocatedHours: number;
  targetLaunchDate: string;
  summary: string;
  initialServices: CanonicalServiceKey[];
}

export interface CreateExperienceInput {
  projectId: string;
  projectServiceId: string;
  serviceKey: CanonicalServiceKey;
  title: string;
  engine: ExperienceRuntimeEngine;
}

export interface PublishExperienceInput {
  experienceId: string;
  version: string;
  visibility: PublishSnapshot['visibility'];
  releaseNotes: string;
  publishedBy: string;
}

export interface CreateLeadInput {
  fullName: string;
  company: string;
  email: string;
  phone?: string;
  requestedServices: CanonicalServiceKey[];
  projectTypology: string;
  budgetRange: string;
  targetTimeline: string;
  notes: string;
}

export interface FrontendServiceContract {
  getState(): FrontendWorkspaceState;
  resetState(): FrontendWorkspaceState;
  createProject(input: CreateProjectInput): Project;
  updateProjectStatus(projectId: string, status: ProjectStatus): Project | null;
  attachProjectService(
    projectId: string,
    serviceKey: CanonicalServiceKey,
    leadArtist: string,
    targetDeliveryDate: string
  ): ProjectService | null;
  updateProjectServiceStatus(
    projectId: string,
    serviceId: string,
    status: ServiceDeliveryStatus,
    progressPercent: number
  ): ProjectService | null;
  createExperience(input: CreateExperienceInput): Experience;
  updateExperienceConfig(
    experienceId: string,
    patch: Partial<ExperienceConfig>
  ): Experience | null;
  publishExperience(input: PublishExperienceInput): PublishSnapshot | null;
  submitApprovalDecision(
    approvalId: string,
    state: ApprovalState,
    comment: string,
    reviewerName: string
  ): RevisionApproval | null;
  createApprovalRequest(input: {
    projectId: string;
    projectServiceId: string;
    targetTitle: string;
    targetType: 'deliverable' | 'experience';
    requestedBy: string;
    reviewerName: string;
    comment: string;
  }): RevisionApproval;
  logHours(entry: Omit<TimeLogEntry, 'id'>): TimeLogEntry;
  createLead(input: CreateLeadInput): LeadEnquiry;
  updateLeadStatus(leadId: string, status: LeadEnquiry['status']): LeadEnquiry | null;
  convertLeadToProject(
    leadId: string,
    projectInput: CreateProjectInput
  ): { project: Project; draftQuote: InvoiceRecord; lead: LeadEnquiry | null };
  createMeeting(input: Omit<MeetingRecord, 'id'>): MeetingRecord;
  toggleFeatureFlag(key: string): FeatureFlag | null;
  endVRSession(sessionId: string): VRSessionItem | null;
  registerTourPackage(
    input: Omit<Pano2VrPackageRegistration, 'id' | 'registeredAt' | 'viewerUrl'>
  ): Pano2VrPackageRegistration;
  updateUserProfile(
    role: PreviewRole,
    patch: Partial<Pick<UserAccountProfile, 'name' | 'title' | 'organization' | 'timezone' | 'twoFactorEnabled' | 'notifications'>>
  ): UserAccountProfile;
  verifyClientAccessCode(code: string): Project | null;
}
