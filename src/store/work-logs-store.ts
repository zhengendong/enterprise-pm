import { create } from 'zustand';
import * as workLogsApi from '@/api/work-logs';
import type { WorkLog, WorkLogInsert } from '@/api/work-logs';

interface WorkLogsState {
  items: WorkLog[];
  loading: boolean;
  loaded: boolean;
  totalHours: number;
  fetch: (userId?: string) => Promise<void>;
  fetchByProject: (projectId: string) => Promise<void>;
  add: (input: WorkLogInsert) => Promise<WorkLog>;
  update: (id: string, input: Partial<WorkLog>) => Promise<WorkLog>;
  remove: (id: string) => Promise<void>;
  reset: () => void;
}

export const useWorkLogsStore = create<WorkLogsState>((set, get) => ({
  items: [],
  loading: false,
  loaded: false,
  totalHours: 0,

  fetch: async (userId) => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const items = await workLogsApi.listWorkLogs(userId);
      const totalHours = items.reduce((sum, log) => sum + Number(log.hours), 0);
      set({ items, totalHours, loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  fetchByProject: async (projectId) => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const items = await workLogsApi.listWorkLogsByProject(projectId);
      const totalHours = items.reduce((sum, log) => sum + Number(log.hours), 0);
      set({ items, totalHours, loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  add: async (input) => {
    const created = await workLogsApi.createWorkLog(input);
    set({ items: [created, ...get().items] });
    return created;
  },

  update: async (id, input) => {
    const updated = await workLogsApi.updateWorkLog(id, input);
    set({ items: get().items.map((w) => (w.id === id ? updated : w)) });
    return updated;
  },

  remove: async (id) => {
    await workLogsApi.deleteWorkLog(id);
    set({ items: get().items.filter((w) => w.id !== id) });
  },

  reset: () => set({ items: [], loading: false, loaded: false, totalHours: 0 }),
}));
