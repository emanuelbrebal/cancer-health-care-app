import type { DailyLog } from '@/src/services/diaryService';

export const calcStreak = (data: DailyLog[]): number => {
  let s = 0;
  const cursor = new Date();
  for (const entry of data) {
    const entryDate = entry.date?.slice(0, 10);
    const cursorDate = cursor.toISOString().slice(0, 10);
    if (entryDate === cursorDate) { s++; cursor.setDate(cursor.getDate() - 1); }
    else break;
  }
  return s;
};
