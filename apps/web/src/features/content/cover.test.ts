import { describe, expect, it } from 'vitest'
import { COVER_MAX_BYTES, coverFileError, isUploadedCover } from './cover'

describe('capa enviada pelo painel', () => {
  it('aceita JPEG, PNG e WebP até 5 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(coverFileError({ type, size: COVER_MAX_BYTES })).toBeNull()
    }
  })

  it('recusa outros tipos e arquivos acima de 5 MB', () => {
    expect(coverFileError({ type: 'application/pdf', size: 10 })).toMatch(/JPEG, PNG ou WebP/)
    expect(coverFileError({ type: 'image/gif', size: 10 })).toMatch(/JPEG, PNG ou WebP/)
    expect(coverFileError({ type: 'image/png', size: COVER_MAX_BYTES + 1 })).toMatch(/5 MB/)
  })

  it('distingue capa enviada de caminho empacotado no app', () => {
    expect(isUploadedCover('uploads/covers/1b4e28ba-2fa1-11d2-883f-0016d3cca427.webp')).toBe(true)
    expect(isUploadedCover('books/dom-casmurro.jpg')).toBe(false)
  })
})
