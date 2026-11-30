import { createInitialFrontendState } from './mock-seed';

export interface EditorLoadedProject {
  id: string;
  name: string;
  description: string;
  settings: Record<string, unknown>;
  fork_from: string | null;
  permissions: { read: number[]; admin: number[]; write: number[] };
  private: boolean;
  master_branch: string;
  created_at: string;
  updated_at: string;
}

export interface EditorLoadedScene {
  id: string;
  unique_id: string;
  name: string;
  entities: Record<string, unknown>;
  settings: Record<string, unknown>;
}

/**
 * Decoupled Frontend-First loader for the PlayCanvas 3D Editor route.
 * Resolves any seeded project ID or creates a clean in-memory architectural studio
 * scene without requiring live Supabase credentials.
 */
export async function loadEditorProjectAndScene(projectId: string): Promise<{
  project: EditorLoadedProject;
  scenes: EditorLoadedScene[];
}> {
  const seed = createInitialFrontendState();
  const isExactSeedMatch = seed.projects.some((item) => item.id === projectId || item.slug === projectId);
  const matchedProject =
    seed.projects.find((item) => item.id === projectId || item.slug === projectId) ??
    seed.projects[0];

  const matchedExperience = seed.experiences.find(
    (exp) => exp.projectId === matchedProject.id
  );

  const now = new Date().toISOString();
  const resolvedName = isExactSeedMatch && matchedProject
    ? matchedProject.title
    : projectId.replace(/^proj_/, '').replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const project: EditorLoadedProject = {
    id: projectId || matchedProject.id,
    name: resolvedName,
    description:
      matchedProject?.summary ??
      'Architectural spatial visualization scene loaded in VizTR Frontend-First workspace mode.',
    settings: {
      antiAlias: true,
      enableWebGl2: true,
      useDevicePixelRatio: true,
    },
    fork_from: null,
    permissions: { read: [1], admin: [1], write: [1] },
    private: true,
    master_branch: 'main',
    created_at: matchedProject?.startDate ? `${matchedProject.startDate}T09:00:00Z` : now,
    updated_at: matchedProject?.updatedAt ?? now,
  };

  const scene: EditorLoadedScene = {
    id: `scene-${project.id}`,
    unique_id: `scene-uid-${project.id}`,
    name: matchedExperience?.config.cameraPresetName ?? 'Main Architectural Scene',
    entities: {
      root: {
        name: 'Root',
        resource_id: 'root',
        parent: null,
        children: ['camera-main', 'light-sun'],
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        enabled: true,
        components: {},
      },
      'camera-main': {
        name: 'Architectural Camera',
        resource_id: 'camera-main',
        parent: 'root',
        children: [],
        position: [6, 3.2, 8],
        rotation: [-14, 34, 0],
        scale: [1, 1, 1],
        enabled: true,
        components: {
          camera: {
            enabled: true,
            clearColor: [0.063, 0.075, 0.086, 1],
            fov: matchedExperience?.config.fov ?? 52,
          },
        },
      },
      'light-sun': {
        name: 'Architectural Daylight',
        resource_id: 'light-sun',
        parent: 'root',
        children: [],
        position: [0, 12, 0],
        rotation: [45, 35, 0],
        scale: [1, 1, 1],
        enabled: true,
        components: {
          light: {
            enabled: true,
            type: 'directional',
            intensity: 1.25,
          },
        },
      },
    },
    settings: {
      exposure: matchedExperience?.config.exposure ?? 1.0,
      gsplat: { enabled: true },
    },
  };

  return { project, scenes: [scene] };
}
