import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

// Capas enviadas pelo painel ficam em <UPLOAD_DIR>/covers/<uuid>.webp e são servidas em
// /uploads/covers/<uuid>.webp. O `image_path` guardado é "uploads/covers/<uuid>.webp";
// os caminhos do seed (mapa local do app) não começam com esse prefixo e nunca são apagados.
export const COVER_PREFIX = 'uploads/covers/';
const COVER_PATH = /^uploads\/covers\/[0-9a-f-]{36}\.webp$/;

export function uploadRoot() {
  return resolve(process.env.UPLOAD_DIR?.trim() || './uploads');
}

export function isUploadedCover(
  path: string | null | undefined,
): path is string {
  return !!path && COVER_PATH.test(path);
}

// Interface pensada para trocar o disco por um bucket depois sem mexer nos serviços.
export abstract class CoverStorage {
  abstract save(data: Buffer): Promise<string>;
  abstract remove(path: string): Promise<void>;

  /**
   * Depois de salvar um item: apaga a capa enviada anterior, se ela mudou. "Excluir" no
   * catálogo só inativa (o item pode ser reativado), então a capa fica.
   */
  async replaced(
    previous: string | null | undefined,
    next: string | null | undefined,
  ) {
    if (isUploadedCover(previous) && previous !== next)
      await this.remove(previous);
  }
}

@Injectable()
export class DiskCoverStorage extends CoverStorage {
  private readonly logger = new Logger(DiskCoverStorage.name);

  async save(data: Buffer) {
    const dir = join(uploadRoot(), 'covers');
    await mkdir(dir, { recursive: true });
    const name = `${randomUUID()}.webp`;
    await writeFile(join(dir, name), data, { flag: 'wx' });
    return `${COVER_PREFIX}${name}`;
  }

  // Só remove caminhos no formato gerado aqui: nada de path traversal vindo do banco.
  async remove(path: string) {
    if (!isUploadedCover(path)) return;
    const file = join(uploadRoot(), 'covers', path.slice(COVER_PREFIX.length));
    await unlink(file).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== 'ENOENT')
        this.logger.warn(`Capa não apagada: ${path} (${e.code})`);
    });
  }
}
