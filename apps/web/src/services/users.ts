import type { ManagedUser, PaginatedUsers } from '@/types/user'
import { http } from './http'

// Contas de terceiros no painel (PRD 04). Respostas no formato AdminUserMapper:
// sem telefone, nascimento nem foto.
export const usersService = {
  /** Paginado no servidor: status, role, search (nome contém ou e-mail exato), page, limit ≤ 100. */
  async list(query: Record<string, string | number>) {
    const { data } = await http.get<PaginatedUsers>('/users', { params: query })
    return data
  },

  async get(id: string) {
    const { data } = await http.get<ManagedUser>(`/users/${encodeURIComponent(id)}`)
    return data
  },

  /** Motivo obrigatório (5–500); encerra as sessões e só um ADMIN reativa. */
  async suspend(id: string, reason: string) {
    const { data } = await http.post<ManagedUser>(`/admin/users/${encodeURIComponent(id)}/suspend`, { reason })
    return data
  },

  async reactivate(id: string) {
    const { data } = await http.post<ManagedUser>(`/admin/users/${encodeURIComponent(id)}/reactivate`)
    return data
  },

  /** Motivo obrigatório (5–500), gravado na trilha do painel. */
  async remove(id: string, reason: string) {
    const { data } = await http.delete<{ message: string }>(`/users/${encodeURIComponent(id)}`, { data: { reason } })
    return data.message
  },
}
