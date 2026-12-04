export interface TourMember {
  id: string;
  tourId: string;
  email: string;
  role: string;
  invitedAt: string;
}

export interface TourComment {
  id: string;
  tourId: string;
  body: string;
  authorName: string;
  createdAt: string;
}

export interface TourTask {
  id: string;
  tourId: string;
  title: string;
  done: boolean;
  createdAt: string;
}

export interface TourWaypoint {
  id: string;
  sceneId: string;
  label?: string;
  yaw: number;
  pitch: number;
  fov?: number;
  durationMs?: number;
  order?: number;
}

export interface TourSummary {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  roomCount: number;
  updatedAt: string;
  createdAt: string;
  thumbnailUrl?: string;
  projectId?: string;
}

const membersStore = new Map<string, TourMember[]>();
const commentsStore = new Map<string, TourComment[]>();
const tasksStore = new Map<string, TourTask[]>();
const waypointsStore = new Map<string, TourWaypoint[]>();
const toursStore = new Map<string, TourSummary>([
  [
    'default-tour',
    {
      id: 'default-tour',
      slug: 'viztr-showcase-tour',
      title: 'VizTR Architectural Showcase Tour',
      status: 'published',
      roomCount: 3,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
]);

export async function listMembers(tourId: string): Promise<TourMember[]> {
  return membersStore.get(tourId) ?? [];
}

export async function inviteMember(
  tourId: string,
  email: string,
  role = 'viewer'
): Promise<TourMember> {
  const member: TourMember = {
    id: `mem-${Date.now().toString(36)}`,
    tourId,
    email,
    role,
    invitedAt: new Date().toISOString(),
  };
  const list = membersStore.get(tourId) ?? [];
  list.push(member);
  membersStore.set(tourId, list);
  return member;
}

export async function setMemberRole(memberId: string, role: string): Promise<boolean> {
  for (const list of membersStore.values()) {
    const found = list.find((m) => m.id === memberId);
    if (found) {
      found.role = role;
      return true;
    }
  }
  return false;
}

export async function listComments(tourId: string): Promise<TourComment[]> {
  return commentsStore.get(tourId) ?? [];
}

export async function addComment(
  tourId: string,
  body: string,
  authorName = 'VizTR Staff'
): Promise<TourComment> {
  const comment: TourComment = {
    id: `cmt-${Date.now().toString(36)}`,
    tourId,
    body,
    authorName,
    createdAt: new Date().toISOString(),
  };
  const list = commentsStore.get(tourId) ?? [];
  list.push(comment);
  commentsStore.set(tourId, list);
  return comment;
}

export async function listTasks(tourId: string): Promise<TourTask[]> {
  return tasksStore.get(tourId) ?? [];
}

export async function addTask(tourId: string, title: string): Promise<TourTask> {
  const task: TourTask = {
    id: `tsk-${Date.now().toString(36)}`,
    tourId,
    title,
    done: false,
    createdAt: new Date().toISOString(),
  };
  const list = tasksStore.get(tourId) ?? [];
  list.push(task);
  tasksStore.set(tourId, list);
  return task;
}

export async function toggleTask(taskId: string, done: boolean): Promise<boolean> {
  for (const list of tasksStore.values()) {
    const found = list.find((t) => t.id === taskId);
    if (found) {
      found.done = done;
      return true;
    }
  }
  return false;
}

export async function listWaypoints(tourId: string): Promise<TourWaypoint[]> {
  return waypointsStore.get(tourId) ?? [];
}

export async function setWaypoints(
  tourId: string,
  waypoints: TourWaypoint[]
): Promise<TourWaypoint[]> {
  waypointsStore.set(tourId, waypoints);
  return waypoints;
}

export async function listTours(): Promise<TourSummary[]> {
  return Array.from(toursStore.values());
}

export async function createTour(input: Partial<TourSummary>): Promise<TourSummary> {
  const now = new Date().toISOString();
  const id = input.id || `tour-${Date.now().toString(36)}`;
  const title = input.title || 'New Virtual Tour';
  const slug =
    input.slug ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') ||
    id;
  const summary: TourSummary = {
    id,
    slug,
    title,
    status: input.status || 'draft',
    roomCount: input.roomCount ?? 0,
    createdAt: now,
    updatedAt: now,
    thumbnailUrl: input.thumbnailUrl,
    projectId: input.projectId,
  };
  toursStore.set(id, summary);
  return summary;
}

export async function deleteTour(tourId: string): Promise<boolean> {
  return toursStore.delete(tourId);
}

export async function duplicateTour(tourId: string): Promise<TourSummary | null> {
  const source = toursStore.get(tourId);
  if (!source) return null;
  return createTour({
    ...source,
    id: undefined,
    slug: `${source.slug}-copy-${Date.now().toString(36).slice(-4)}`,
    title: `${source.title} (Copy)`,
    status: 'draft',
  });
}

export async function updateTourMeta(
  tourId: string,
  patch: Partial<TourSummary>
): Promise<TourSummary | null> {
  const existing = toursStore.get(tourId);
  if (!existing) return null;
  const updated: TourSummary = {
    ...existing,
    ...patch,
    id: existing.id,
    updatedAt: new Date().toISOString(),
  };
  toursStore.set(tourId, updated);
  return updated;
}
