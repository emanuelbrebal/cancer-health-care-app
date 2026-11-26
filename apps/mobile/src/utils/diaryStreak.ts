import { addDays } from './localDate';

export function calcStreak(dateKeys: string[], today: string): number {
  let streak = 0;
  let cursor = today;
  for (const key of dateKeys) {
    if (key !== cursor) break;
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
