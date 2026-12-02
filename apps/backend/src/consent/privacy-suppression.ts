// PRD 05: grupos com menos de 5 pessoas aparecem como "< 5" para não identificar ninguém.
// Supressão complementar: quando um lado de um par (concedido / não concedido) é ocultado,
// o outro também é, senão o oculto sai por subtração do total.
export const MIN_GROUP = 5;
export const SMALL = '< 5' as const;

export type Count = number | typeof SMALL | null;

const isSmall = (n: number) => n > 0 && n < MIN_GROUP;

export function suppress(n: number): Count {
  return isSmall(n) ? SMALL : n;
}

/** Par que soma o total: se um lado é pequeno, os dois são ocultados (null = ocultado). */
export function suppressPair(a: number, b: number): [Count, Count] {
  if (!isSmall(a) && !isSmall(b)) return [a, b];
  return [isSmall(a) ? SMALL : null, isSmall(b) ? SMALL : null];
}

/** Percentual só quando o numerador aparece em número. */
export function percent(part: Count, total: number): number | null {
  if (typeof part !== 'number' || total === 0) return null;
  return Math.round((part / total) * 1000) / 10;
}
