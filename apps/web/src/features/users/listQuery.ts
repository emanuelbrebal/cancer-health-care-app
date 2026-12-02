// Estado da lista de contas na URL: os nomes são os mesmos da API `GET /users`, então
// voltar do detalhe reabre a mesma consulta (PRD 04 W04-2).
import type { UserRole, UserStatus } from '@/types/user'

export const USERS_PAGE_SIZE = 20

export interface UserFilters {
  status: Extract<UserStatus, 'ACTIVE' | 'INACTIVE'> | ''
  role: UserRole | ''
  search: string
  page: number
}

export const emptyUserFilters: UserFilters = { status: '', role: '', search: '', page: 1 }

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T | '' =>
  value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : ''

/** URL → filtros. Valores desconhecidos viram "todos"; página inválida vira 1. */
export function parseUserParams(params: URLSearchParams): UserFilters {
  const page = Number(params.get('page'))
  return {
    status: oneOf(params.get('status'), ['ACTIVE', 'INACTIVE'] as const),
    role: oneOf(params.get('role'), ['PATIENT', 'CAREGIVER', 'ADMIN'] as const),
    search: params.get('search') ?? '',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

/** Filtros → URL, sem os vazios e sem `page=1`. */
export function toUserParams(filters: UserFilters): URLSearchParams {
  const params = new URLSearchParams()
  for (const key of ['status', 'role', 'search'] as const) {
    if (filters[key].trim()) params.set(key, filters[key])
  }
  if (filters.page > 1) params.set('page', String(filters.page))
  return params
}

/** Qualquer mudança que não seja de página volta para a página 1. */
export function updateUserFilters(current: UserFilters, patch: Partial<UserFilters>): UserFilters {
  const next = { ...current, ...patch }
  if (patch.page === undefined) next.page = 1
  return next
}

/** Query da API: filtros preenchidos (busca sem espaços nas pontas), `page` e `limit`. */
export function toUserApiQuery(filters: UserFilters): Record<string, string | number> {
  const query: Record<string, string | number> = { page: filters.page, limit: USERS_PAGE_SIZE }
  for (const key of ['status', 'role', 'search'] as const) {
    const value = filters[key].trim()
    if (value) query[key] = value
  }
  return query
}
