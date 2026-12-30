import * as Notifications from 'expo-notifications';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelAllReminders, cancelTreatmentReminders, getUpcomingReminders, syncReminders } from './reminderService';
import type { Treatment } from './treatmentStorage';

// O vitest move os vi.mock para antes dos imports.
const device = vi.hoisted(() => ({
  scheduled: new Map<string, any>(),
  permission: 'granted',
  user: { id: 'u1' } as { id: string } | null,
  consent: { status: 'ready', granted: { HEALTH_DATA: true, NOTIFICATIONS: true } },
  getAll: vi.fn(),
}));

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(async () => null),
  getPermissionsAsync: vi.fn(async () => ({ status: device.permission })),
  requestPermissionsAsync: vi.fn(async () => {
    device.permission = 'granted';
    return { status: 'granted' };
  }),
  scheduleNotificationAsync: vi.fn(async (request: any) => {
    device.scheduled.set(request.identifier, request);
    return request.identifier;
  }),
  cancelScheduledNotificationAsync: vi.fn(async (id: string) => void device.scheduled.delete(id)),
  cancelAllScheduledNotificationsAsync: vi.fn(async () => device.scheduled.clear()),
  getAllScheduledNotificationsAsync: vi.fn(async () => [...device.scheduled.values()]),
}));
vi.mock('../store/useAuthStore', () => ({ useAuthStore: { getState: () => ({ user: device.user }) } }));
vi.mock('../store/useConsentStore', () => ({
  useConsentStore: { getState: () => ({ load: async () => {}, ...device.consent }) },
}));
vi.mock('./treatmentService', () => ({ default: { getAll: device.getAll } }));

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const treatment = (over: Partial<Treatment> = {}): Treatment => ({
  id: 't1',
  nome: 'Remédio A',
  frequencia: '12 em 12 horas (2x ao dia)',
  horaInicio: '08:00',
  dataFim: inDays(3),
  startDate: '2026-01-01',
  ...over,
});

const bodies = () => [...device.scheduled.values()].map((n) => n.content.title as string);

beforeEach(() => {
  device.scheduled.clear();
  device.permission = 'granted';
  device.user = { id: 'u1' };
  device.consent = { status: 'ready', granted: { HEALTH_DATA: true, NOTIFICATIONS: true } };
  device.getAll.mockReset().mockResolvedValue([treatment()]);
  vi.clearAllMocks();
});

describe('syncReminders', () => {
  it('agenda tratamento que já existia antes do consentimento', async () => {
    device.consent.granted.NOTIFICATIONS = false;
    await syncReminders();
    expect(device.scheduled.size).toBe(0);

    device.consent.granted.NOTIFICATIONS = true;
    await syncReminders();
    expect(device.scheduled.size).toBeGreaterThan(0);
    expect([...device.scheduled.values()].every((n) => n.trigger.channelId === 'oncomente')).toBe(true);
  });

  it('troca os avisos quando o tratamento é editado', async () => {
    await syncReminders();
    device.getAll.mockResolvedValue([treatment({ nome: 'Remédio B', horaInicio: '09:30' })]);
    await syncReminders();
    expect(bodies().some((t) => t.includes('Remédio A'))).toBe(false);
    const times = [...device.scheduled.values()]
      .filter((n) => n.content.data.kind === 'dose')
      .map((n) => (n.trigger.date as Date).getMinutes());
    expect(new Set(times)).toEqual(new Set([30]));
  });

  it('não refaz o que já está agendado', async () => {
    await syncReminders();
    vi.mocked(Notifications.scheduleNotificationAsync).mockClear();
    await syncReminders();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('remove avisos do formato antigo, sem data de término', async () => {
    device.scheduled.set('uuid-antigo', { identifier: 'uuid-antigo', content: { data: { treatmentId: 't1' } } });
    await syncReminders();
    expect(device.scheduled.has('uuid-antigo')).toBe(false);
  });

  it('sem rede, mantém os avisos vigentes e tira só os de tratamento encerrado', async () => {
    await syncReminders();
    const before = device.scheduled.size;
    device.scheduled.set('velho', {
      identifier: 'velho',
      content: { data: { treatmentId: 't0', endsAt: new Date(Date.now() - 1000).toISOString() } },
    });
    device.getAll.mockRejectedValue(new Error('Network Error'));
    await syncReminders();
    expect(device.scheduled.has('velho')).toBe(false);
    expect(device.scheduled.size).toBe(before);
  });

  it('consentimento ainda desconhecido não apaga lembretes; revogado apaga', async () => {
    await syncReminders();
    device.consent = { status: 'error', granted: { HEALTH_DATA: false, NOTIFICATIONS: false } };
    await syncReminders();
    expect(device.scheduled.size).toBeGreaterThan(0);
    device.consent = { status: 'ready', granted: { HEALTH_DATA: false, NOTIFICATIONS: true } };
    await syncReminders();
    expect(device.scheduled.size).toBe(0);
  });

  it('só pede a permissão do sistema quando a ação é do usuário', async () => {
    device.permission = 'undetermined';
    await syncReminders();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    await syncReminders({ askPermission: true });
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledOnce();
    expect(device.scheduled.size).toBeGreaterThan(0);
  });

  it('logout durante a busca não deixa lembrete para trás', async () => {
    let resolve!: (list: Treatment[]) => void;
    device.getAll.mockReturnValue(new Promise((r) => (resolve = r)));
    const pending = syncReminders();
    await vi.waitFor(() => expect(device.getAll).toHaveBeenCalled());
    device.user = null;
    await cancelAllReminders();
    resolve([treatment()]);
    await pending;
    expect(device.scheduled.size).toBe(0);
  });

  it('busca antiga que termina depois não desfaz uma edição', async () => {
    let resolveOld!: (list: Treatment[]) => void;
    device.getAll.mockReturnValueOnce(new Promise((r) => (resolveOld = r)));
    const old = syncReminders();
    await vi.waitFor(() => expect(device.getAll).toHaveBeenCalledOnce());
    device.getAll.mockResolvedValue([treatment({ nome: 'Remédio B' })]);
    await syncReminders();
    resolveOld([treatment()]);
    await old;
    expect(bodies().every((t) => !t.includes('Remédio A'))).toBe(true);
  });
});

it('excluir um tratamento tira só os avisos dele', async () => {
  device.getAll.mockResolvedValue([treatment(), treatment({ id: 't2', nome: 'Remédio B' })]);
  await syncReminders();
  await cancelTreatmentReminders('t1');
  expect(new Set([...device.scheduled.values()].map((n) => n.content.data.treatmentId))).toEqual(new Set(['t2']));
});

it('a lista de agendadas mostra só o próximo aviso de cada horário', async () => {
  device.getAll.mockResolvedValue([treatment({ dataFim: inDays(10) })]);
  await syncReminders();
  const upcoming = await getUpcomingReminders();
  expect(upcoming).toHaveLength(3);
  expect(upcoming.every((r) => r.at && r.at > new Date())).toBe(true);
});

describe('sincronização em segundo plano', () => {
  it('pede a lista sem deslogar numa sessão expirada', async () => {
    await syncReminders({ background: true });
    expect(device.getAll).toHaveBeenCalledWith({ background: true });
  });
});
