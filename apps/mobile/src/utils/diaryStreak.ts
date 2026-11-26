import { addDays } from './localDate';

/**
 * Dias seguidos com registro. Sem registro hoje, a sequência segue ativa a partir de ontem
 * até o fim do dia.
 */
export function calcStreak(dateKeys: string[], today: string): number {
  const recorded = new Set(dateKeys);
  let cursor = recorded.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (recorded.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
