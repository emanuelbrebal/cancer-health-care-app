import { create } from 'zustand';
import api from '../services/api';
import type { ConsentPurpose } from '../constants/consents';

interface ConsentRow {
  purpose: ConsentPurpose;
  granted: boolean;
}

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface ConsentState {
  ownerId: string | null;
  status: Status;
  granted: Record<ConsentPurpose, boolean>;
  load: (userId: string, force?: boolean, background?: boolean) => Promise<void>;
  setConsent: (purpose: ConsentPurpose, granted: boolean) => Promise<void>;
}

// Negado por padrão: o estado só vira true com a resposta do servidor.
const DENIED: Record<ConsentPurpose, boolean> = {
  HEALTH_DATA: false,
  AI_MASCOT: false,
  NOTIFICATIONS: false,
};

const toMap = (rows: ConsentRow[]) =>
  rows.reduce((acc, row) => ({ ...acc, [row.purpose]: row.granted }), { ...DENIED });

let inFlight: { userId: string; promise: Promise<void> } | null = null;

// Não persistido: o servidor é a fonte da verdade e o estado é recarregado por usuário.
export const useConsentStore = create<ConsentState>((set, get) => ({
  ownerId: null,
  status: 'idle',
  granted: { ...DENIED },

  load: async (userId, force = false, background = false) => {
    const { ownerId, status } = get();
    if (!force && ownerId === userId && status === 'ready') return;
    // Quem chega durante a busca espera a mesma resposta, em vez de seguir com tudo negado.
    if (!force && inFlight?.userId === userId) return inFlight.promise;

    set({ ownerId: userId, status: 'loading', granted: { ...DENIED } });
    const request = async () => {
      try {
        const { data } = await api.get<ConsentRow[]>('/consents', { background });
        if (get().ownerId === userId) set({ status: 'ready', granted: toMap(data) });
      } catch {
        if (get().ownerId === userId) set({ status: 'error' });
      }
    };
    const current = { userId, promise: request() };
    inFlight = current;
    await current.promise;
    if (inFlight === current) inFlight = null;
  },

  setConsent: async (purpose, granted) => {
    const { data } = await api.put<ConsentRow[]>(`/consents/${purpose}`, { granted });
    set({ status: 'ready', granted: toMap(data) });
  },
}));
