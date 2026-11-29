import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface TourSummary {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  thumbnail_url?: string;
  scene_count: number;
  is_live: boolean;
  access_level: 'public' | 'unlisted' | 'private';
  created_at: string;
  updated_at: string;
}

export interface TourMember {
  id: string;
  tour_id: string;
  email: string;
  role: 'owner' | 'editor' | 'viewer';
  invited_at: string;
}

export interface TourComment {
  id: string;
  tour_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface TourTask {
  id: string;
  tour_id: string;
  title: string;
  done: boolean;
  created_at: string;
}

export interface TourWaypoint {
  id: string;
  label: string;
  scene_id: string;
  yaw: number;
  pitch: number;
  fov?: number;
}

interface LocalTourStore {
  tours: TourSummary[];
  members: TourMember[];
  comments: TourComment[];
  tasks: TourTask[];
  waypoints: Record<string, TourWaypoint[]>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'viztr-tours.json');
const ALLOWED_ROLES = new Set(['owner', 'editor', 'viewer']);

let memoryStore: LocalTourStore | null = null;

function assertSafeStorePath(targetPath: string): void {
  const normalizedBase = DATA_DIR.endsWith(path.sep) ? DATA_DIR : `${DATA_DIR}${path.sep}`;
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(normalizedBase)) {
    throw new Error('Resolved tour store path escapes allowed data directory');
  }
}

function slugify(value: string): string {
  const cleaned = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `tour-${Date.now().toString(36)}`;
}

function createSeedStore(): LocalTourStore {
  const now = new Date().toISOString();
  return {
    tours: [
      {
        id: 'tour-obsidian-pavilion',
        slug: 'obsidian-pavilion-tour',
        title: 'The Obsidian Pavilion — 16K 360° Suite',
        subtitle: 'Kyoto · Kengo & Partners Architecture',
        thumbnail_url: '/images/viztr/xr-virtual-tour.jpg',
        scene_count: 8,
        is_live: true,
        access_level: 'public',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'tour-solarium-penthouse',
        slug: 'solarium-sky-penthouse-tour',
        title: 'Solarium Sky Penthouse — Tribeca',
        subtitle: 'Manhattan · Grand Salon & Cantilever Terrace',
        thumbnail_url: '/images/viztr/hero-pavilion.jpg',
        scene_count: 6,
        is_live: true,
        access_level: 'public',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'tour-nordic-monolith',
        slug: 'nordic-monolith-spa-tour',
        title: 'Nordic Monolith — Master Suite & Spa',
        subtitle: 'Oslo · Volcanic Stone & Timber Staging',
        thumbnail_url: '/images/viztr/studio-interior.jpg',
        scene_count: 5,
        is_live: false,
        access_level: 'unlisted',
        created_at: now,
        updated_at: now,
      },
    ],
    members: [
      {
        id: 'mem-obs-1',
        tour_id: 'tour-obsidian-pavilion',
        email: 'producer@viztr.studio',
        role: 'owner',
        invited_at: now,
      },
      {
        id: 'mem-obs-2',
        tour_id: 'tour-obsidian-pavilion',
        email: 'review@kengo-partners.example',
        role: 'viewer',
        invited_at: now,
      },
    ],
    comments: [
      {
        id: 'cmt-obs-1',
        tour_id: 'tour-obsidian-pavilion',
        author_name: 'Studio Producer',
        body: 'Daylight and 2700K twilight nodes calibrated for Kyoto courtyard review.',
        created_at: now,
      },
    ],
    tasks: [
      {
        id: 'tsk-obs-1',
        tour_id: 'tour-obsidian-pavilion',
        title: 'Verify synchronized 2D floorplan radar alignment on Entry Terrace',
        done: true,
        created_at: now,
      },
      {
        id: 'tsk-obs-2',
        tour_id: 'tour-obsidian-pavilion',
        title: 'Confirm travertine finish callout hotspot on Grand Salon',
        done: false,
        created_at: now,
      },
    ],
    waypoints: {
      'tour-obsidian-pavilion': [
        { id: 'wp-1', label: 'Courtyard Entry', scene_id: 'scene-entry', yaw: 0, pitch: 0, fov: 75 },
        { id: 'wp-2', label: 'Grand Salon', scene_id: 'scene-salon', yaw: 42, pitch: -4, fov: 72 },
      ],
    },
  };
}

function loadStore(): LocalTourStore {
  if (memoryStore) return memoryStore;
  try {
    assertSafeStorePath(STORE_PATH);
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalTourStore>;
      if (Array.isArray(parsed.tours)) {
        memoryStore = {
          tours: parsed.tours,
          members: Array.isArray(parsed.members) ? parsed.members : [],
          comments: Array.isArray(parsed.comments) ? parsed.comments : [],
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
          waypoints: parsed.waypoints && typeof parsed.waypoints === 'object' ? parsed.waypoints : {},
        };
        return memoryStore;
      }
    }
  } catch {
    // Fall back to fresh seed store on unreadable file
  }
  memoryStore = createSeedStore();
  return memoryStore;
}

function saveStore(next: LocalTourStore): void {
  memoryStore = next;
  try {
    assertSafeStorePath(STORE_PATH);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = path.resolve(
      DATA_DIR,
      `viztr-tours.${crypto.randomBytes(4).toString('hex')}.tmp`
    );
    assertSafeStorePath(tmpPath);
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // In-memory store remains consistent even on read-only filesystems
  }
}

export async function listTours(): Promise<TourSummary[]> {
  return [...loadStore().tours];
}

export async function getTourByIdOrSlug(idOrSlug: string): Promise<TourSummary | null> {
  const key = String(idOrSlug || '').trim().toLowerCase();
  if (!key) return null;
  const store = loadStore();
  return (
    store.tours.find(
      (t) => t.id.toLowerCase() === key || t.slug.toLowerCase() === key
    ) || null
  );
}

export async function createTour(title: string): Promise<TourSummary> {
  const store = loadStore();
  const cleanTitle = String(title || 'Untitled 360° Tour').trim().slice(0, 120) || 'Untitled 360° Tour';
  const now = new Date().toISOString();
  const suffix = crypto.randomBytes(3).toString('hex');
  const tour: TourSummary = {
    id: `tour-${suffix}`,
    slug: `${slugify(cleanTitle)}-${suffix.slice(0, 4)}`,
    title: cleanTitle,
    subtitle: 'VizTR Marzipano 360° Tour',
    thumbnail_url: '/images/viztr/xr-virtual-tour.jpg',
    scene_count: 1,
    is_live: false,
    access_level: 'unlisted',
    created_at: now,
    updated_at: now,
  };
  saveStore({ ...store, tours: [tour, ...store.tours] });
  return tour;
}

export async function deleteTour(id: string): Promise<boolean> {
  const store = loadStore();
  const exists = store.tours.some((t) => t.id === id);
  if (!exists) return false;
  const nextWaypoints = { ...store.waypoints };
  delete nextWaypoints[id];
  saveStore({
    tours: store.tours.filter((t) => t.id !== id),
    members: store.members.filter((m) => m.tour_id !== id),
    comments: store.comments.filter((c) => c.tour_id !== id),
    tasks: store.tasks.filter((t) => t.tour_id !== id),
    waypoints: nextWaypoints,
  });
  return true;
}

export async function duplicateTour(id: string): Promise<TourSummary | null> {
  const store = loadStore();
  const source = store.tours.find((t) => t.id === id);
  if (!source) return null;
  const now = new Date().toISOString();
  const suffix = crypto.randomBytes(3).toString('hex');
  const copy: TourSummary = {
    ...source,
    id: `tour-${suffix}`,
    slug: `${slugify(source.title)}-copy-${suffix.slice(0, 4)}`,
    title: `${source.title} (Copy)`.slice(0, 120),
    is_live: false,
    created_at: now,
    updated_at: now,
  };
  saveStore({ ...store, tours: [copy, ...store.tours] });
  return copy;
}

export async function updateTourMeta(
  id: string,
  patch: Partial<Pick<TourSummary, 'title' | 'subtitle' | 'is_live' | 'access_level' | 'scene_count'>>
): Promise<TourSummary | null> {
  const store = loadStore();
  let updated: TourSummary | null = null;
  const tours = store.tours.map((t) => {
    if (t.id !== id) return t;
    const accessLevel =
      patch.access_level && ['public', 'unlisted', 'private'].includes(patch.access_level)
        ? patch.access_level
        : t.access_level;
    updated = {
      ...t,
      title:
        typeof patch.title === 'string' && patch.title.trim()
          ? patch.title.trim().slice(0, 120)
          : t.title,
      subtitle:
        typeof patch.subtitle === 'string'
          ? patch.subtitle.trim().slice(0, 160)
          : t.subtitle,
      is_live: typeof patch.is_live === 'boolean' ? patch.is_live : t.is_live,
      access_level: accessLevel,
      scene_count:
        typeof patch.scene_count === 'number' && Number.isFinite(patch.scene_count)
          ? Math.max(1, Math.min(200, Math.round(patch.scene_count)))
          : t.scene_count,
      updated_at: new Date().toISOString(),
    };
    return updated;
  });
  if (updated) {
    saveStore({ ...store, tours });
  }
  return updated;
}

export async function listMembers(tourId: string): Promise<TourMember[]> {
  return loadStore().members.filter((m) => m.tour_id === tourId);
}

export async function inviteMember(
  tourId: string,
  email: string,
  role: string = 'viewer'
): Promise<TourMember> {
  const store = loadStore();
  const safeRole = (ALLOWED_ROLES.has(role) ? role : 'viewer') as TourMember['role'];
  const member: TourMember = {
    id: `mem-${crypto.randomBytes(4).toString('hex')}`,
    tour_id: String(tourId).slice(0, 80),
    email: String(email || '').trim().toLowerCase().slice(0, 160),
    role: safeRole,
    invited_at: new Date().toISOString(),
  };
  saveStore({ ...store, members: [member, ...store.members] });
  return member;
}

export async function setMemberRole(
  memberId: string,
  role: string
): Promise<TourMember | null> {
  const store = loadStore();
  const safeRole = (ALLOWED_ROLES.has(role) ? role : 'viewer') as TourMember['role'];
  let updated: TourMember | null = null;
  const members = store.members.map((m) => {
    if (m.id !== memberId) return m;
    updated = { ...m, role: safeRole };
    return updated;
  });
  if (updated) saveStore({ ...store, members });
  return updated;
}

export async function listComments(tourId: string): Promise<TourComment[]> {
  return loadStore().comments.filter((c) => c.tour_id === tourId);
}

export async function addComment(
  tourId: string,
  body: string,
  authorName?: string
): Promise<TourComment> {
  const store = loadStore();
  const comment: TourComment = {
    id: `cmt-${crypto.randomBytes(4).toString('hex')}`,
    tour_id: String(tourId).slice(0, 80),
    author_name: String(authorName || 'VizTR Studio').trim().slice(0, 80) || 'VizTR Studio',
    body: String(body || '').trim().slice(0, 1200),
    created_at: new Date().toISOString(),
  };
  saveStore({ ...store, comments: [comment, ...store.comments] });
  return comment;
}

export async function listTasks(tourId: string): Promise<TourTask[]> {
  return loadStore().tasks.filter((t) => t.tour_id === tourId);
}

export async function addTask(tourId: string, title: string): Promise<TourTask> {
  const store = loadStore();
  const task: TourTask = {
    id: `tsk-${crypto.randomBytes(4).toString('hex')}`,
    tour_id: String(tourId).slice(0, 80),
    title: String(title || 'Review hotspot').trim().slice(0, 200) || 'Review hotspot',
    done: false,
    created_at: new Date().toISOString(),
  };
  saveStore({ ...store, tasks: [task, ...store.tasks] });
  return task;
}

export async function toggleTask(taskId: string, done: boolean): Promise<TourTask | null> {
  const store = loadStore();
  let updated: TourTask | null = null;
  const tasks = store.tasks.map((t) => {
    if (t.id !== taskId) return t;
    updated = { ...t, done: Boolean(done) };
    return updated;
  });
  if (updated) saveStore({ ...store, tasks });
  return updated;
}

export async function listWaypoints(tourId: string): Promise<TourWaypoint[]> {
  return [...(loadStore().waypoints[tourId] || [])];
}

export async function setWaypoints(
  tourId: string,
  waypoints: TourWaypoint[]
): Promise<TourWaypoint[]> {
  const store = loadStore();
  const safeList = (Array.isArray(waypoints) ? waypoints : []).slice(0, 100).map((wp, idx) => ({
    id: String(wp.id || `wp-${idx + 1}`).slice(0, 60),
    label: String(wp.label || `Waypoint ${idx + 1}`).slice(0, 120),
    scene_id: String(wp.scene_id || 'scene-1').slice(0, 80),
    yaw: Number.isFinite(Number(wp.yaw)) ? Number(wp.yaw) : 0,
    pitch: Number.isFinite(Number(wp.pitch)) ? Number(wp.pitch) : 0,
    fov: Number.isFinite(Number(wp.fov)) ? Number(wp.fov) : 75,
  }));
  saveStore({
    ...store,
    waypoints: {
      ...store.waypoints,
      [String(tourId).slice(0, 80)]: safeList,
    },
  });
  return safeList;
}
