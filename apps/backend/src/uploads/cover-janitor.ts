import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { readdir, stat } from 'fs/promises';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import {
  COVER_PREFIX,
  CoverStorage,
  isUploadedCover,
  uploadRoot,
} from './cover-storage';

const DAY = 24 * 60 * 60 * 1000;

// Capa enviada e nunca salva num item (o admin desistiu do formulário) fica órfã no disco.
// Uma vez por dia, apaga as capas com mais de 24 h que nenhum livro, filme, série ou
// atividade usa, inclusive itens inativos. Só roda em produção.
@Injectable()
export class CoverJanitor
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(CoverJanitor.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: CoverStorage,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== 'production') return;
    const run = () =>
      void this.prune().catch((e: Error) =>
        this.logger.warn(`Limpeza de capas falhou: ${e.message}`),
      );
    this.timer = setInterval(run, DAY);
    this.timer.unref();
    setTimeout(run, 60_000).unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  /** Apaga capas órfãs mais antigas que `maxAgeMs`. Devolve os caminhos removidos. */
  async prune(now = Date.now(), maxAgeMs = DAY): Promise<string[]> {
    const dir = join(uploadRoot(), 'covers');
    const names = await readdir(dir).catch((e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT') return [] as string[];
      throw e;
    });
    const candidates: string[] = [];
    for (const name of names) {
      const path = `${COVER_PREFIX}${name}`;
      if (!isUploadedCover(path)) continue;
      const { mtimeMs } = await stat(join(dir, name));
      if (now - mtimeMs > maxAgeMs) candidates.push(path);
    }
    if (candidates.length === 0) return [];

    const where = { image_path: { in: candidates } };
    const [media, leisures] = await Promise.all([
      this.prisma.media.findMany({ where, select: { image_path: true } }),
      this.prisma.leisureActivity.findMany({
        where,
        select: { image_path: true },
      }),
    ]);
    const used = new Set([...media, ...leisures].map((r) => r.image_path));
    const orphans = candidates.filter((path) => !used.has(path));
    for (const path of orphans) await this.storage.remove(path);
    if (orphans.length)
      this.logger.log(`${orphans.length} capa(s) órfã(s) removida(s).`);
    return orphans;
  }
}
