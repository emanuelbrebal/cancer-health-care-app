/**
 * Datas de calendário no fuso do aparelho, como chaves `YYYY-MM-DD`.
 * `toISOString()` e `new Date('YYYY-MM-DD')` trabalham em UTC e erram o dia no Brasil.
 */

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function buildKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function splitKey(key: string): [year: number, month: number, day: number] {
  const [year, month, day] = key.split('-').map(Number);
  return [year, month, day];
}

export function toLocalDateKey(date: Date): string {
  return buildKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function todayLocal(now: Date = new Date()): string {
  return toLocalDateKey(now);
}

/** Meia-noite local do dia informado. */
export function parseDateKey(key: string): Date {
  const [year, month, day] = splitKey(key);
  return new Date(year, month - 1, day);
}

/** Para campos `@db.Date` da API (`…T00:00:00.000Z`): o dia está nos componentes UTC. */
export function apiDateToKey(value: string | Date): string {
  const date = new Date(value);
  return buildKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function addDays(key: string, n: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + n);
  return toLocalDateKey(date);
}

/** Dias de calendário entre duas chaves, sem efeito de horário de verão. */
export function diffInDays(fromKey: string, toKey: string): number {
  const toUtc = (key: string) => {
    const [year, month, day] = splitKey(key);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(toKey) - toUtc(fromKey)) / DAY_IN_MS);
}
