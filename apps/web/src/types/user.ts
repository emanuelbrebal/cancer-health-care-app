export type UserRole = 'PATIENT' | 'CAREGIVER' | 'ADMIN'

// Mesmo enum de packages/shared/types/user.ts (PronounEnum).
export type Pronoun = 'SR' | 'SRA' | 'SRTA' | 'CUSTOM' | 'NOT_INFORMED'

// Formato devolvido por UserMapper.toDto no backend: o próprio titular (a sessão do admin).
export interface ApiUser {
  id: string
  name: string | null
  email: string
  role: UserRole
  pronoun: Pronoun | null
  phone_number?: string | null
  birthday?: string | null
  profile_picture?: string | null
  createdAt: string
}

export type AdminUser = ApiUser

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'DELETED'

// Formato devolvido por AdminUserMapper.toDto: contas vistas pelo painel.
// Sem telefone, nascimento nem foto (PRD 04 W04-1/W04-3, minimização da LGPD).
export interface ManagedUser {
  id: string
  name: string | null
  email: string
  role: UserRole
  pronoun: Pronoun | null
  status: UserStatus
  suspendedAt: string | null
  /** Suspensa pelo painel: só um ADMIN reativa. */
  suspendedByAdmin: boolean
  suspensionReason: string | null
  createdAt: string
}

export interface PaginatedUsers {
  items: ManagedUser[]
  total: number
  page: number
  limit: number
}
