// Campo "Capa" dos formulários de mídia e lazer: envia na hora, mostra a prévia já no formato
// final (o servidor recorta em 2:3 ou 16:9) e guarda só o `path` devolvido no formulário.
import { useId, useRef, useState } from 'react'
import { ImageOff, ImageUp, Trash2 } from 'lucide-react'
import { Button, LiveRegion } from '@/components/ui'
import { apiErrorMessage } from '@/services/errors'
import { contentService } from '@/services/content'
import { COVER_ACCEPT, coverFileError, coverFormat, coverUrl, isUploadedCover, type CoverKind } from './cover'

export function CoverField({
  kind,
  value,
  onChange,
  onBusyChange,
}: {
  kind: CoverKind
  value: string
  onChange: (path: string) => void
  onBusyChange?: (busy: boolean) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { ratio, size } = coverFormat[kind]

  const setUploading = (value: boolean) => {
    setBusy(value)
    onBusyChange?.(value)
  }

  async function onFile(file: File | undefined) {
    if (input.current) input.current.value = ''
    if (!file) return
    const invalid = coverFileError(file)
    setError(invalid)
    if (invalid) return
    setUploading(true)
    try {
      onChange(await contentService.uploadCover(kind, file))
    } catch (e) {
      setError(apiErrorMessage(e, 'Não foi possível enviar a imagem.'))
    } finally {
      setUploading(false)
    }
  }

  const uploaded = value && isUploadedCover(value)

  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={`${id}-hint`}>
      <legend className="text-support font-medium text-ink">Capa</legend>
      <div className="flex flex-wrap items-start gap-6">
        <div
          className="flex w-[160px] shrink-0 items-center justify-center overflow-hidden rounded-card border border-line-soft bg-surface"
          style={{ aspectRatio: ratio }}
        >
          {uploaded ? (
            <img src={coverUrl(value)} alt="Prévia da capa" className="size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 px-2 text-center text-note text-ink-muted">
              <ImageOff size={22} aria-hidden />
              {value ? 'Capa empacotada no app' : 'Sem capa'}
            </span>
          )}
        </div>
        <div className="flex min-w-[240px] flex-1 flex-col gap-3">
          <p id={`${id}-hint`} className="text-note text-ink-muted">
            JPEG, PNG ou WebP, até 5 MB. O servidor recorta no centro em {size} e converte para WebP, sem metadados.
            {value && !uploaded && ' Esta capa vem do próprio app; enviar uma imagem substitui.'}
            {!value && ' Sem capa, o app mostra a ilustração padrão.'} Registre a fonte/licença da imagem.
          </p>
          <input
            ref={input}
            id={id}
            type="file"
            accept={COVER_ACCEPT}
            aria-label="Arquivo da capa"
            tabIndex={-1}
            className="sr-only"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" icon={ImageUp} loading={busy} onClick={() => input.current?.click()}>
              {value ? 'Trocar imagem' : 'Escolher imagem'}
            </Button>
            {value && (
              <Button variant="ghost" icon={Trash2} disabled={busy} onClick={() => onChange('')}>
                Remover capa
              </Button>
            )}
          </div>
          <LiveRegion message={error} />
        </div>
      </div>
    </fieldset>
  )
}
