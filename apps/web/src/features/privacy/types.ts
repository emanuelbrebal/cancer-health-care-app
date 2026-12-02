// Formatos de /admin/consents/summary, /admin/users/:id/consents e /admin/deletions (PRD 05).
import type { Paginated } from '@/features/content/types'

export type ConsentPurpose = 'HEALTH_DATA' | 'AI_MASCOT' | 'NOTIFICATIONS'

/** Número, "< 5" (grupo pequeno) ou null (ocultado para não ser deduzido por subtração). */
export type Count = number | '< 5' | null

export interface PurposeSummary {
  purpose: ConsentPurpose
  granted: Count
  notGranted: Count
  grantedPercent: number | null
  outdated: Count
}

export interface PrivacySummary {
  termVersion: string
  termEffectiveDate: string | null
  population: Count
  purposes: PurposeSummary[]
  byVersion: { termVersion: string; current: boolean; activeGrants: Count }[]
}

export interface ConsentState {
  purpose: ConsentPurpose
  granted: boolean
  termVersion: string
  updatedAt: string | null
}

export interface UserConsents {
  current: ConsentState[]
  history: { purpose: ConsentPurpose; granted: boolean; termVersion: string; createdAt: string }[]
}

export interface DeletionLog {
  id: string
  userRef: string
  role: string
  reason: string | null
  deletedAt: string
}

export type PaginatedDeletions = Paginated<DeletionLog>
