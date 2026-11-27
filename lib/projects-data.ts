export type ProjectType =
  | 'Exterior'
  | 'Interior'
  | 'Walkthrough'
  | 'WebXR'
  | 'Virtual Tour'
  | 'Virtual Reality'
  | 'Architectural'
  | 'VizSplat'
  | 'Full Suite'
  | string;

export type ProjectStatus =
  | 'Draft'
  | 'In Progress'
  | 'Work in Progress'
  | 'Rendering'
  | 'In Review'
  | 'Client Review'
  | 'Approved'
  | 'Completed'
  | 'Archived'
  | string;

export type PaymentStatus = 'Unpaid' | 'Deposit Paid' | 'Partial' | 'Partial 50%' | 'Paid' | 'Overdue' | string;

export interface TimesheetEntry {
  id: string;
  date: string;
  teamMember: string;
  member?: string;
  stage?: string;
  discipline?: string;
  hours: number;
  task: string;
  notes?: string;
}

export interface DisciplineHours {
  discipline: string;
  hours: number;
  budgetHours: number;
  color?: string;
}

export interface PipelineStage {
  id: string;
  name: string;
  status: 'completed' | 'in_progress' | 'review' | 'pending' | string;
  progress?: number;
  deliverables?: string[];
  eta?: string;
}

export interface ManagedProject {
  id: string;
  code?: string;
  name: string;
  clientName: string;
  clientCompany?: string;
  clientEmail?: string;
  leadArchitect?: string;
  category?: string;
  type: ProjectType;
  projectType?: ProjectType;
  status: ProjectStatus;
  paymentStatus: PaymentStatus;
  progress: number;
  budget?: number;
  bookingAmount: number;
  estimatedHours?: number;
  assignedTeam?: string[];
  startDate?: string;
  endDate?: string;
  dueDate?: string;
  createdAt?: string;
  updatedAt?: string;
  thumbnail?: string;
  accessCode?: string;
  notes?: string;
  hoursMonitoring: {
    estimatedHours: number;
    hoursSpent: number;
    hoursRemaining: number;
    hourlyRate: number;
    disciplineBreakdown: DisciplineHours[];
    timesheetEntries: TimesheetEntry[];
  };
  pipeline: {
    pipelineType: string;
    stages: PipelineStage[];
  };
  [key: string]: any;
}

export const PIPELINE_TEMPLATES: Record<string, { pipelineType: string; stages: PipelineStage[] }> = {
  Exterior: {
    pipelineType: 'Exterior Photorealism CGI',
    stages: [
      { id: 'st-1', name: 'Brief & CAD Intake', status: 'completed', progress: 100, deliverables: ['CAD Audit'] },
      { id: 'st-2', name: '3D Massing', status: 'completed', progress: 100, deliverables: ['Clay Views'] },
      { id: 'st-3', name: 'Materials & Lighting', status: 'in_progress', progress: 65, deliverables: ['Daylight Studies'] },
      { id: 'st-4', name: 'Client Review', status: 'pending', progress: 0, deliverables: ['4K Drafts'] },
      { id: 'st-5', name: 'Final 8K Delivery', status: 'pending', progress: 0, deliverables: ['8K Masters'] },
    ],
  },
  Interior: {
    pipelineType: 'Interior Architectural CGI',
    stages: [
      { id: 'st-1', name: 'Moodboard & FF&E', status: 'completed', progress: 100, deliverables: ['Material Spec'] },
      { id: 'st-2', name: '3D Modeling', status: 'in_progress', progress: 60, deliverables: ['Whitebox'] },
      { id: 'st-3', name: 'Lighting Study', status: 'pending', progress: 0, deliverables: ['IES Lighting'] },
      { id: 'st-4', name: 'Final Delivery', status: 'pending', progress: 0, deliverables: ['8K Stills'] },
    ],
  },
  WebXR: {
    pipelineType: 'Real-Time WebXR Pipeline',
    stages: [
      { id: 'st-1', name: 'Asset Optimization', status: 'completed', progress: 100, deliverables: ['GLB Bake'] },
      { id: 'st-2', name: 'Interactive Shaders', status: 'in_progress', progress: 70, deliverables: ['WebGL Build'] },
      { id: 'st-3', name: 'Cloud Publish', status: 'pending', progress: 0, deliverables: ['Live URL'] },
    ],
  },
};

export const INITIAL_MANAGED_PROJECTS: ManagedProject[] = [
  {
    id: 'VIZTR-882',
    code: 'VIZ-882',
    name: 'Nordic Monolith - Phase 1',
    clientName: 'Nordic Monolith Architects',
    clientCompany: 'Nordic Monolith Architects',
    clientEmail: 'astrid@nordicmonolith.no',
    leadArchitect: 'Astrid Lindqvist',
    category: 'Residential',
    type: 'Architectural',
    projectType: 'Architectural',
    status: 'Work in Progress',
    paymentStatus: 'Partial 50%',
    progress: 72,
    budget: 48500,
    bookingAmount: 48500,
    estimatedHours: 320,
    assignedTeam: ['Kenji Takahashi', 'Chloe Zhang'],
    startDate: '2026-08-15T00:00:00Z',
    endDate: '2026-12-30T00:00:00Z',
    dueDate: '2026-12-30',
    accessCode: 'NMA-2026',
    notes: 'Initial concept design and photorealistic visualization phase',
    hoursMonitoring: {
      estimatedHours: 320,
      hoursSpent: 145,
      hoursRemaining: 175,
      hourlyRate: 150,
      disciplineBreakdown: [
        { discipline: '3D Modeling', hours: 55, budgetHours: 110, color: '#00F0FF' },
        { discipline: 'Lighting & Materials', hours: 48, budgetHours: 110, color: '#54de99' },
        { discipline: 'XR & Shaders', hours: 42, budgetHours: 100, color: '#f59e0b' },
      ],
      timesheetEntries: [],
    },
    pipeline: {
      pipelineType: 'Architectural CGI + WebXR Suite',
      stages: [
        { id: 'st-1', name: 'Brief & CAD Intake', status: 'completed', progress: 100, deliverables: ['CAD Audit'] },
        { id: 'st-2', name: '3D Modeling', status: 'completed', progress: 100, deliverables: ['Massing Model'] },
        { id: 'st-3', name: 'Lighting & Materials', status: 'in_progress', progress: 65, deliverables: ['PBR Shaders'] },
        { id: 'st-4', name: 'Client Review', status: 'pending', progress: 0, deliverables: ['Interactive Preview'] },
        { id: 'st-5', name: 'Final Delivery', status: 'pending', progress: 0, deliverables: ['8K Stills + WebXR'] },
      ],
    },
  },
  {
    id: 'VIZTR-883',
    code: 'VIZ-883',
    name: 'Vance Luxury Towers - VR Tour',
    clientName: 'Vance Luxury Towers Dubai',
    clientCompany: 'Vance Development Group',
    clientEmail: 'julian@vancetowers.ae',
    leadArchitect: 'Julian Vance',
    category: 'Hospitality',
    type: 'Virtual Reality',
    projectType: 'Virtual Reality',
    status: 'Client Review',
    paymentStatus: 'Paid',
    progress: 90,
    budget: 89000,
    bookingAmount: 89000,
    estimatedHours: 200,
    assignedTeam: ['Damon Morales'],
    startDate: '2026-07-01T00:00:00Z',
    endDate: '2026-12-15T00:00:00Z',
    dueDate: '2026-12-15',
    accessCode: 'VLT-2026',
    notes: 'Final VR tour review pending client approval',
    hoursMonitoring: {
      estimatedHours: 200,
      hoursSpent: 180,
      hoursRemaining: 20,
      hourlyRate: 175,
      disciplineBreakdown: [
        { discipline: 'Scene Assembly', hours: 70, budgetHours: 75, color: '#00F0FF' },
        { discipline: 'VR Optimization', hours: 65, budgetHours: 75, color: '#54de99' },
        { discipline: 'QA & Packaging', hours: 45, budgetHours: 50, color: '#a855f7' },
      ],
      timesheetEntries: [],
    },
    pipeline: {
      pipelineType: 'Virtual Reality Walkthrough',
      stages: [
        { id: 'st-1', name: 'Scene Assembly', status: 'completed', progress: 100, deliverables: ['3D Scene'] },
        { id: 'st-2', name: 'VR Optimization', status: 'completed', progress: 100, deliverables: ['90fps Build'] },
        { id: 'st-3', name: 'Interaction Setup', status: 'completed', progress: 100, deliverables: ['Teleport Mesh'] },
        { id: 'st-4', name: 'Headset QA', status: 'review', progress: 80, deliverables: ['Quest 3 QA'] },
        { id: 'st-5', name: 'Publish', status: 'pending', progress: 0, deliverables: ['Live Link'] },
      ],
    },
  },
];
