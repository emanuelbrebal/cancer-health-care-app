import type { Treatment } from './treatmentStorage';

// O iOS guarda no máximo 64 notificações locais pendentes por app e descarta o excedente.
export const MAX_SCHEDULED = 60;

export type ReminderWhen =
  | { type: 'date'; date: Date }
  | { type: 'daily'; hour: number; minute: number };

export interface PlannedReminder {
  // Determinístico: muda quando o remédio, o horário ou o término mudam.
  id: string;
  treatmentId: string;
  kind: 'dose' | 'end';
  title: string;
  body: string;
  when: ReminderWhen;
  endsAt: Date;
}

interface DoseTime {
  hour: number;
  minute: number;
  body: string;
}

interface TreatmentPlan {
  treatment: Treatment;
  endsAt: Date;
  times: DoseTime[];
  dates: { date: Date; time: DoseTime }[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (t: { hour: number; minute: number }) => `${pad(t.hour)}:${pad(t.minute)}`;

// O último dia do tratamento ainda tem doses: o término vale até o fim do dia.
function parseEnd(dataFim: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dataFim);
  if (!match) return null;
  return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), 23, 59, 59, 999);
}

function intervalOffsets(frequencia: string): number[] {
  if (frequencia.includes('8 em 8')) return [0, 8, 16];
  if (frequencia.includes('12 em 12')) return [0, 12];
  return [0];
}

function doseTimes({ nome, horaInicio, frequencia }: Treatment): DoseTime[] {
  const match = /^(\d{2}):(\d{2})/.exec(horaInicio);
  if (!match) return [];
  const start = Number(match[1]);
  const minute = Number(match[2]);
  return intervalOffsets(frequencia).map((offset) => {
    const hour = (start + offset) % 24;
    return {
      hour,
      minute,
      body:
        offset === 0
          ? `Oi! Eu sou o Onco e vim lembrar você de tomar ${nome}! 💜`
          : `Onco aqui! Dose de ${nome} às ${hhmm({ hour, minute })}. Cuide-se! 💜`,
    };
  });
}

function remainingDoses(times: DoseTime[], now: Date, endsAt: Date) {
  const doses: TreatmentPlan['dates'] = [];
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  while (day <= endsAt) {
    for (const time of times) {
      const date = new Date(day);
      date.setHours(time.hour, time.minute, 0, 0);
      if (date > now) doses.push({ date, time });
    }
    day.setDate(day.getDate() + 1);
  }
  return doses.sort((a, b) => a.date.getTime() - b.date.getTime());
}

function endNotice({ treatment, endsAt }: TreatmentPlan, now: Date): PlannedReminder | null {
  const date = new Date(endsAt.getFullYear(), endsAt.getMonth(), endsAt.getDate() - 1, 9, 0, 0, 0);
  if (date <= now) return null;
  return {
    id: `end:${treatment.id}:${date.toISOString()}:${treatment.nome}`,
    treatmentId: treatment.id,
    kind: 'end',
    title: '🗓️ OncoMente — Quase lá!',
    body: `Oi! Seu ciclo de ${treatment.nome} termina amanhã. Lembre de conversar com seu médico! Estou torcendo por você 💜`,
    when: { type: 'date', date },
    endsAt,
  };
}

// Cada dose vira um aviso com data própria, e por isso os avisos param sozinhos no término.
// O tratamento longo demais para o limite do sistema usa avisos diários, que não têm fim
// próprio, e passa a ter data própria assim que as doses restantes couberem.
export function planReminders(treatments: Treatment[], now: Date = new Date()): PlannedReminder[] {
  const active: TreatmentPlan[] = [];
  for (const treatment of treatments) {
    const endsAt = parseEnd(treatment.dataFim);
    const times = doseTimes(treatment);
    if (!endsAt || endsAt <= now || times.length === 0) continue;
    active.push({ treatment, endsAt, times, dates: remainingDoses(times, now, endsAt) });
  }
  active.sort((a, b) => a.dates.length - b.dates.length);

  const plan = active.map((t) => endNotice(t, now)).filter((r) => r !== null);
  let budget = MAX_SCHEDULED - plan.length;
  let reserved = active.reduce((sum, t) => sum + t.times.length, 0);

  for (const { treatment, endsAt, times, dates } of active) {
    reserved -= times.length;
    const base = {
      treatmentId: treatment.id,
      kind: 'dose' as const,
      title: `💊 OncoMente — ${treatment.nome}`,
      endsAt,
    };
    if (dates.length <= budget - reserved) {
      budget -= dates.length;
      for (const { date, time } of dates) {
        plan.push({
          ...base,
          id: `dose:${treatment.id}:${date.toISOString()}:${treatment.nome}`,
          body: time.body,
          when: { type: 'date', date },
        });
      }
    } else {
      budget -= times.length;
      for (const time of times) {
        plan.push({
          ...base,
          id: `daily:${treatment.id}:${hhmm(time)}:${treatment.dataFim}:${treatment.nome}`,
          body: time.body,
          when: { type: 'daily', hour: time.hour, minute: time.minute },
        });
      }
    }
  }
  return plan;
}
