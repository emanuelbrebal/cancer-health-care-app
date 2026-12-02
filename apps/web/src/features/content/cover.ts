// Capa enviada pelo painel (tasks/admin-capas.md). O backend é a fonte da verdade (tipo pelo
// conteúdo, recorte e WebP); aqui só se evita enviar o que ele vai recusar.
import { API_URL } from '@/services/http'

export type CoverKind = 'book' | 'movie' | 'series' | 'leisure'

export const COVER_MAX_BYTES = 5 * 1024 * 1024
export const COVER_ACCEPT = 'image/jpeg,image/png,image/webp'

export const coverFormat: Record<CoverKind, { ratio: string; size: string }> = {
  book: { ratio: '2/3', size: '600 × 900' },
  movie: { ratio: '2/3', size: '600 × 900' },
  series: { ratio: '2/3', size: '600 × 900' },
  leisure: { ratio: '16/9', size: '960 × 540' },
}

/** Mensagem de erro, ou null se o arquivo pode ser enviado. */
export function coverFileError(file: { type: string; size: number }): string | null {
  if (!COVER_ACCEPT.split(',').includes(file.type)) return 'Envie uma imagem JPEG, PNG ou WebP.'
  if (file.size > COVER_MAX_BYTES) return 'A imagem pode ter até 5 MB.'
  return null
}

/** Capa enviada pelo painel (servida pela API) ou caminho antigo do app (capas empacotadas). */
export function isUploadedCover(path: string) {
  return path.startsWith('uploads/covers/')
}

export function coverUrl(path: string) {
  return `${API_URL}/${path}`
}
