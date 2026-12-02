import type { PaginatedDeletions, PrivacySummary, UserConsents } from '@/features/privacy/types'
import { http } from './http'

// PRD 05: somente leitura. O painel nunca altera consentimento de terceiro (W05-4).
export const privacyService = {
  async summary() {
    const { data } = await http.get<PrivacySummary>('/admin/consents/summary')
    return data
  },

  async userConsents(id: string) {
    const { data } = await http.get<UserConsents>(`/admin/users/${encodeURIComponent(id)}/consents`)
    return data
  },

  async deletions(page: number, limit = 20) {
    const { data } = await http.get<PaginatedDeletions>('/admin/deletions', { params: { page, limit } })
    return data
  },
}
