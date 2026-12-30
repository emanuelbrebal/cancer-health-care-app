import api from './api';

export interface MascotExchange {
  id: string;
  prompt: string;
  response: string;
}

export interface MascotHistory {
  messages: MascotExchange[];
  remaining: number;
}

export interface MascotReply {
  response: string;
  remaining: number;
  emergency: boolean;
}

// A conversa e o limite diário ficam no servidor: nada disso é guardado no aparelho.
const mascotService = {
  getHistory: (): Promise<MascotHistory> =>
    api.get('/ai-support/history').then((r) => r.data),

  clearHistory: (): Promise<void> =>
    api.delete('/ai-support/history').then(() => undefined),

  ask: (userQuestion: string): Promise<MascotReply> =>
    api.post('/ai-support/ask', { userQuestion }, { timeout: 30000 }).then((r) => r.data),
};

export default mascotService;
