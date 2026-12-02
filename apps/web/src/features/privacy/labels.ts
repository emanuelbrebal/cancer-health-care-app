import type { ConsentPurpose, Count } from './types'

export const purposeLabels: Record<ConsentPurpose, { title: string; unlocks: string }> = {
  HEALTH_DATA: { title: 'Dados de saúde', unlocks: 'Diário, tratamentos e calendário' },
  AI_MASCOT: { title: 'Mascote com IA', unlocks: 'Conversa com o mascote (processada fora do Brasil)' },
  NOTIFICATIONS: { title: 'Notificações', unlocks: 'Lembretes no aparelho' },
}

export const purposeOrder: ConsentPurpose[] = ['HEALTH_DATA', 'AI_MASCOT', 'NOTIFICATIONS']

const numberFormat = new Intl.NumberFormat('pt-BR')

/** Contagem com supressão: "< 5" para grupo pequeno, "oculto" para o complemento. */
export function formatCount(count: Count): string {
  if (count === null) return 'oculto'
  if (typeof count === 'string') return count
  return numberFormat.format(count)
}

export function formatPercent(value: number | null): string {
  return value === null ? '—' : `${value.toLocaleString('pt-BR')}%`
}

/** Pseudônimo longo (HMAC): mostra o começo, o suficiente para conferir um registro. */
export function shortRef(ref: string): string {
  return ref.length > 12 ? `${ref.slice(0, 12)}…` : ref
}

const dateTimeFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormat.format(date)
}

/** "2026-11-16" → "16/11/2026", sem passar por fuso (é uma data, não um instante). */
export function formatPlainDate(value: string | null): string {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : 'não informada'
}
