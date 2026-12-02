import type {
  AdminGenre,
  AdminLeisureItem,
  AdminMediaItem,
  ContentStatus,
  Genre,
  GenreType,
  LeisureItem,
  LeisurePayload,
  MediaItem,
  MediaKind,
  MediaPayload,
  Paginated,
} from '@/features/content/types'
import type { CoverKind } from '@/features/content/cover'
import { http } from './http'

// O backend responde em dois formatos: POST devolve `{ message, data }`; PATCH devolve o
// item direto (séries incluídas). Este helper aceita os dois.
function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'data' in body && 'message' in body) {
    return (body as { data: T }).data
  }
  return body as T
}

type ListQuery = Record<string, string | number>

export const mediaService = {
  async list(kind: MediaKind) {
    const { data } = await http.get<MediaItem[]>(`/${kind}`)
    return data
  },
  async get(kind: MediaKind, id: string) {
    const { data } = await http.get<MediaItem>(`/${kind}/${id}`)
    return data
  },
  /** Ativos e inativos, paginado no servidor (status, search, genreId, isFree, page, limit). */
  async adminList(kind: MediaKind, query: ListQuery) {
    const { data } = await http.get<Paginated<AdminMediaItem>>(`/admin/${kind}`, { params: query })
    return data
  },
  /** Encontra também item inativo. */
  async adminGet(kind: MediaKind, id: string) {
    const { data } = await http.get<AdminMediaItem>(`/admin/${kind}/${id}`)
    return data
  },
  async reactivate(kind: MediaKind, id: string) {
    const { data } = await http.patch<AdminMediaItem>(`/admin/${kind}/${id}/reactivate`)
    return data
  },
  async create(kind: MediaKind, payload: MediaPayload) {
    const { data } = await http.post(`/${kind}`, payload)
    return unwrap<MediaItem>(data)
  },
  async update(kind: MediaKind, id: string, changes: MediaPayload) {
    const { data } = await http.patch(`/${kind}/${id}`, changes)
    return unwrap<MediaItem>(data)
  },
  /** Marca INACTIVE (some do app). */
  async inactivate(kind: MediaKind, id: string) {
    await http.delete(`/${kind}/${id}`)
  },
}

export const genreService = {
  /** Só ativos, por nome (público). Alimenta a seleção de gênero do formulário. */
  async list(type: GenreType) {
    const { data } = await http.get<Genre[]>('/genres', { params: { type } })
    return data
  },
  /** Ativos e inativos, com `activeItems`; `status` ausente = todos. */
  async adminList(type: GenreType, status?: ContentStatus) {
    const { data } = await http.get<AdminGenre[]>('/admin/genres', { params: { type, status: status || undefined } })
    return data
  },
  async create(name: string, type: GenreType) {
    const { data } = await http.post('/genres', { name, type })
    return unwrap<Genre>(data)
  },
  async rename(id: string, name: string) {
    const { data } = await http.patch(`/genres/${id}`, { name })
    return unwrap<Genre>(data)
  },
  /** Inativa; 409 `GENRE_IN_USE` quando há itens ativos no gênero. */
  async inactivate(id: string) {
    await http.delete(`/genres/${id}`)
  },
  async reactivate(id: string) {
    const { data } = await http.patch(`/admin/genres/${id}/reactivate`)
    return unwrap<Genre>(data)
  },
}

export const leisureService = {
  async list() {
    const { data } = await http.get<LeisureItem[]>('/leisures')
    return data
  },
  async get(id: string) {
    const { data } = await http.get<LeisureItem>(`/leisures/${id}`)
    return data
  },
  /** Ativas e inativas, paginado no servidor (status, search, type, frequency, page, limit). */
  async adminList(query: ListQuery) {
    const { data } = await http.get<Paginated<AdminLeisureItem>>('/admin/leisures', { params: query })
    return data
  },
  async adminGet(id: string) {
    const { data } = await http.get<AdminLeisureItem>(`/admin/leisures/${id}`)
    return data
  },
  async reactivate(id: string) {
    const { data } = await http.patch<AdminLeisureItem>(`/admin/leisures/${id}/reactivate`)
    return data
  },
  async create(payload: LeisurePayload) {
    const { data } = await http.post('/leisures', payload)
    return unwrap<LeisureItem>(data)
  },
  async update(id: string, changes: Partial<LeisurePayload>) {
    const { data } = await http.patch(`/leisures/${id}`, changes)
    return unwrap<LeisureItem>(data)
  },
  async inactivate(id: string) {
    await http.delete(`/leisures/${id}`)
  },
}

export const contentService = {
  /** Envia a capa (multipart) e devolve o `path` padronizado pelo servidor (WebP). */
  async uploadCover(kind: CoverKind, file: File) {
    const form = new FormData()
    form.append('file', file)
    const { data } = await http.post<{ path: string }>('/admin/uploads/cover', form, { params: { kind } })
    return data.path
  },
}
