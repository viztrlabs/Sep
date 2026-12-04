export interface GTMPageRule {
  id: string;
  pattern: string;
  matchType: 'exact' | 'prefix' | 'regex' | 'contains';
  enabled: boolean;
  include?: boolean;
  description?: string;
}

export interface GTMSettings {
  id?: string;
  containerId: string;
  enabled: boolean;
  debugMode?: boolean;
  dataLayerName?: string;
  pageRules: GTMPageRule[];
  excludedPaths?: string[];
  updatedAt?: string;
}

export type GTMSettingsInput = Partial<GTMSettings>;

export type CommentStatus = 'open' | 'resolved' | 'pending' | 'archived' | string;

export interface Comment {
  id: string;
  projectId?: string;
  experienceId?: string;
  parentId?: string | null;
  authorId?: string;
  authorName: string;
  authorEmail?: string;
  authorRole?: string;
  body: string;
  content?: string;
  status: CommentStatus;
  pin?: { x: number; y: number; z?: number; sceneId?: string };
  replies?: Comment[];
  createdAt: string;
  updatedAt?: string;
}

export interface CreateComment {
  projectId?: string;
  experienceId?: string;
  parentId?: string | null;
  body: string;
  authorName?: string;
  pin?: Comment['pin'];
}

export interface UpdateComment {
  body?: string;
  status?: CommentStatus;
}

export interface CommentFilters {
  projectId?: string;
  experienceId?: string;
  status?: CommentStatus;
  search?: string;
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled' | string;
export type BookingServiceType =
  | 'architectural_viz'
  | 'virtual_tour'
  | 'webxr'
  | 'gaussian_splat'
  | 'consultation'
  | 'demo'
  | string;

export interface Booking {
  id: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  company?: string;
  serviceType: BookingServiceType;
  preferredDate: string;
  preferredTime?: string;
  notes?: string;
  status: BookingStatus;
  assignedTo?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface GA4Credentials {
  id: string;
  label?: string;
  propertyId: string;
  measurementId?: string;
  clientEmail?: string;
  privateKey?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface GA4CredentialsInput {
  label?: string;
  propertyId: string;
  measurementId?: string;
  clientEmail?: string;
  privateKey?: string;
  isActive?: boolean;
}

export type UpdateGA4Credentials = Partial<GA4CredentialsInput> & { id?: string };
