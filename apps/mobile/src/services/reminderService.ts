import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/useAuthStore';
import { useConsentStore } from '../store/useConsentStore';
import { ensureChannel, hasPermission, NOTIFICATION_CHANNEL, requestPermissions } from './notificationService';
import { planReminders, type PlannedReminder } from './reminderPlan';
import treatmentService, { type Treatment } from './treatmentService';

interface ReminderData {
  treatmentId: string;
  kind: 'dose' | 'end';
  endsAt: string;
  at?: string;
}

export interface UpcomingReminder {
  id: string;
  title: string;
  body: string;
  at: Date | null;
  time: string | null;
}

// O navegador não agenda notificações locais.
const supported = Platform.OS !== 'web';

// Uma alteração por vez nos avisos do sistema; pedidos mais antigos que o último aplicado
// são descartados, para uma busca lenta não desfazer uma edição ou um logout.
let queue: Promise<unknown> = Promise.resolve();
let lastRequest = 0;
let lastApplied = 0;

function applyInOrder(request: number, task: () => Promise<void>): Promise<void> {
  const run = queue.then(async () => {
    if (request < lastApplied) return;
    lastApplied = request;
    await task();
  });
  queue = run.catch(() => {});
  return run;
}

const cancel = (id: string) => Notifications.cancelScheduledNotificationAsync(id);

function schedule(reminder: PlannedReminder): Promise<string> {
  const { id, treatmentId, kind, title, body, when, endsAt } = reminder;
  const data: ReminderData = {
    treatmentId,
    kind,
    endsAt: endsAt.toISOString(),
    ...(when.type === 'date' && { at: when.date.toISOString() }),
  };
  return Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data: { ...data }, sound: true },
    trigger:
      when.type === 'date'
        ? {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: when.date,
            channelId: NOTIFICATION_CHANNEL,
          }
        : {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: when.hour,
            minute: when.minute,
            channelId: NOTIFICATION_CHANNEL,
          },
  });
}

// Deixa o aparelho igual ao plano: remove o que saiu e agenda só o que falta.
async function applyPlan(plan: PlannedReminder[]): Promise<void> {
  await ensureChannel();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const wanted = new Set(plan.map((r) => r.id));
  const existing = new Set(scheduled.map((n) => n.identifier));
  await Promise.all(scheduled.filter((n) => !wanted.has(n.identifier)).map((n) => cancel(n.identifier)));
  for (const reminder of plan) {
    if (!existing.has(reminder.id)) await schedule(reminder);
  }
}

async function cancelWhere(match: (data: Partial<ReminderData>) => boolean): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => match((n.content.data ?? {}) as Partial<ReminderData>))
      .map((n) => cancel(n.identifier)),
  );
}

// Sem servidor não há lista atual: mantém os avisos e tira só os de tratamentos encerrados.
async function cancelExpired(): Promise<void> {
  const now = Date.now();
  await cancelWhere(({ endsAt }) => !!endsAt && Date.parse(endsAt) < now);
}

export async function cancelAllReminders(): Promise<void> {
  if (!supported) return;
  await applyInOrder(++lastRequest, () => Notifications.cancelAllScheduledNotificationsAsync());
}

export async function cancelTreatmentReminders(treatmentId: string): Promise<void> {
  if (!supported) return;
  await applyInOrder(++lastRequest, () => cancelWhere((data) => data.treatmentId === treatmentId));
}

export async function cancelExpiredReminders(): Promise<void> {
  if (!supported) return;
  await applyInOrder(++lastRequest, cancelExpired);
}

// Refaz os lembretes a partir dos tratamentos do servidor. Chamado ao abrir o app, ao voltar
// para ele e depois de mudar um tratamento ou um consentimento. Nunca lança: sem rede, os
// avisos atuais continuam valendo e a próxima abertura do app tenta de novo.
export async function syncReminders({ askPermission = false, background = false } = {}): Promise<void> {
  const userId = useAuthStore.getState().user?.id;
  if (!supported || !userId) return;
  const request = ++lastRequest;

  try {
    await useConsentStore.getState().load(userId, false, background);
    const { status, granted } = useConsentStore.getState();
    if (status !== 'ready') return await applyInOrder(request, cancelExpired);
    if (!granted.HEALTH_DATA || !granted.NOTIFICATIONS) {
      return await applyInOrder(request, () => Notifications.cancelAllScheduledNotificationsAsync());
    }
    if (!(askPermission ? await requestPermissions() : await hasPermission())) return;

    let treatments: Treatment[];
    try {
      treatments = await treatmentService.getAll({ background });
    } catch (error: any) {
      // Consentimento revogado em outro aparelho.
      const revoked = error?.response?.data?.code === 'CONSENT_REQUIRED';
      return await applyInOrder(
        request,
        revoked ? () => Notifications.cancelAllScheduledNotificationsAsync() : cancelExpired,
      );
    }
    if (useAuthStore.getState().user?.id !== userId) return;
    await applyInOrder(request, () => applyPlan(planReminders(treatments)));
  } catch (error) {
    console.warn('Não foi possível atualizar os lembretes.', error);
  }
}

// Próximo aviso de cada horário: com data própria por dose, a lista completa teria dezenas de itens.
export async function getUpcomingReminders(): Promise<UpcomingReminder[]> {
  if (!supported) return [];
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const next = new Map<string, UpcomingReminder>();
  for (const { identifier, content, trigger } of scheduled) {
    const data = (content.data ?? {}) as Partial<ReminderData>;
    const at = data.at ? new Date(data.at) : null;
    const time = at ? null : dailyTime(trigger);
    const item = { id: identifier, title: content.title ?? 'OncoMente', body: content.body ?? '', at, time };
    const key = at ? `${data.treatmentId}:${data.kind}:${at.getHours()}:${at.getMinutes()}` : identifier;
    const current = next.get(key);
    if (!current?.at || !at || at < current.at) next.set(key, item);
  }
  return [...next.values()].sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));
}

// O gatilho diário volta do sistema em formatos diferentes no Android e no iOS.
function dailyTime(trigger: Notifications.NotificationTrigger | null): string | null {
  const raw = (trigger ?? {}) as { hour?: number; minute?: number; dateComponents?: { hour?: number; minute?: number } };
  const { hour, minute } = raw.hour !== undefined ? raw : (raw.dateComponents ?? {});
  if (hour === undefined) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute ?? 0).padStart(2, '0')}`;
}
