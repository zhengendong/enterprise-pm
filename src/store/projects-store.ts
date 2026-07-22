import { create } from 'zustand';
import * as projectsApi from '@/api/projects';
import type { Project, ProjectInsert } from '@/api/projects';

interface ProjectsState {
  items: Project[];
  loading: boolean;
  loaded: boolean;
  fetch: () => Promise<void>;
  add: (input: ProjectInsert) => Promise<Project>;
  update: (id: string, input: Partial<Project>) => Promise<Project>;
  remove: (id: string) => Promise<void>;
  reset: () => void;
}

export const useProjectsStore = create<ProjectsState>((set, get) => ({
  items: [],
  loading: false,
  loaded: false,

  fetch: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      set({ items: await projectsApi.listProjects(), loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  add: async (input) => {
    const created = await projectsApi.createProject(input);
    set({ items: [created, ...get().items] });
    return created;
  },

  update: async (id, input) => {
    const updated = await projectsApi.updateProject(id, input);
    set({ items: get().items.map((p) => (p.id === id ? updated : p)) });
    return updated;
  },

  remove: async (id) => {
    await projectsApi.deleteProject(id);
    set({ items: get().items.filter((p) => p.id !== id) });
  },

  reset: () => set({ items: [], loading: false, loaded: false }),
}));
