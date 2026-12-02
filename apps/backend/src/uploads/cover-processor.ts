import { HttpStatus, HttpException } from '@nestjs/common';
import sharp from 'sharp';

export type CoverKind = 'book' | 'movie' | 'series' | 'leisure';
export const COVER_KINDS: CoverKind[] = ['book', 'movie', 'series', 'leisure'];
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

// Padrão único das capas (tasks/admin-capas.md): pôster 2:3 para mídia, 16:9 para lazer.
export const COVER_SIZES: Record<CoverKind, { width: number; height: number }> =
  {
    book: { width: 600, height: 900 },
    movie: { width: 600, height: 900 },
    series: { width: 600, height: 900 },
    leisure: { width: 960, height: 540 },
  };

const ACCEPTED = new Set(['jpeg', 'png', 'webp']);

export function unsupportedCover() {
  return new HttpException(
    {
      message: 'Envie uma imagem JPEG, PNG ou WebP.',
      code: 'UNSUPPORTED_IMAGE',
    },
    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
  );
}

export function coverTooLarge() {
  return new HttpException(
    { message: 'A imagem pode ter até 5 MB.', code: 'IMAGE_TOO_LARGE' },
    HttpStatus.PAYLOAD_TOO_LARGE,
  );
}

/**
 * Valida pelo conteúdo (não pela extensão nem pelo Content-Type do navegador), aplica a
 * orientação EXIF, recorta em `cover` centralizado e gera WebP sem metadados.
 */
export async function processCover(input: Buffer, kind: CoverKind) {
  let format: string | undefined;
  try {
    ({ format } = await sharp(input).metadata());
  } catch {
    throw unsupportedCover();
  }
  if (!format || !ACCEPTED.has(format)) throw unsupportedCover();

  const { width, height } = COVER_SIZES[kind];
  return sharp(input, { failOn: 'error' })
    .rotate()
    .resize(width, height, { fit: 'cover', position: 'centre' })
    .webp({ quality: 80 })
    .toBuffer();
}
