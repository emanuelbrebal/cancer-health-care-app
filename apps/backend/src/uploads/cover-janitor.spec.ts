import { mkdtemp, readdir, rm, utimes } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { CoverJanitor } from './cover-janitor';
import { DiskCoverStorage } from './cover-storage';

describe('CoverJanitor', () => {
  const DAY = 24 * 60 * 60 * 1000;
  let dir: string;
  let prisma: any;
  const storage = new DiskCoverStorage();
  const fileOf = (path: string) => path.split('/').pop();

  async function cover(ageMs: number) {
    const path = await storage.save(Buffer.from('x'));
    const when = new Date(Date.now() - ageMs);
    await utimes(join(dir, 'covers', fileOf(path)!), when, when);
    return path;
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'janitor-'));
    process.env.UPLOAD_DIR = dir;
    prisma = {
      media: { findMany: jest.fn().mockResolvedValue([]) },
      leisureActivity: { findMany: jest.fn().mockResolvedValue([]) },
    };
  });

  afterEach(async () => {
    delete process.env.UPLOAD_DIR;
    await rm(dir, { recursive: true, force: true });
  });

  it('apaga só a capa antiga que nenhum item usa', async () => {
    const usedByBook = await cover(2 * DAY);
    const usedByLeisure = await cover(2 * DAY);
    const orphan = await cover(2 * DAY);
    const fresh = await cover(60 * 1000);
    prisma.media.findMany.mockResolvedValue([{ image_path: usedByBook }]);
    prisma.leisureActivity.findMany.mockResolvedValue([
      { image_path: usedByLeisure },
    ]);

    const removed = await new CoverJanitor(prisma, storage).prune();

    expect(removed).toEqual([orphan]);
    expect((await readdir(join(dir, 'covers'))).sort()).toEqual(
      [usedByBook, usedByLeisure, fresh].map(fileOf).sort(),
    );
  });

  it('consulta itens de qualquer status (inativos guardam a capa)', async () => {
    const old = await cover(2 * DAY);

    await new CoverJanitor(prisma, storage).prune();

    expect(prisma.media.findMany).toHaveBeenCalledWith({
      where: { image_path: { in: [old] } },
      select: { image_path: true },
    });
  });

  it('sem pasta de capas ou sem candidatas: não consulta o banco', async () => {
    expect(await new CoverJanitor(prisma, storage).prune()).toEqual([]);
    await cover(60 * 1000);
    expect(await new CoverJanitor(prisma, storage).prune()).toEqual([]);
    expect(prisma.media.findMany).not.toHaveBeenCalled();
  });

  it('fora de produção não agenda nada', () => {
    const janitor = new CoverJanitor(prisma, storage);
    const spy = jest.spyOn(global, 'setInterval');
    janitor.onApplicationBootstrap();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
