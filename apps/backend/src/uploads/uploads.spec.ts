import { mkdtemp, readdir, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import sharp from 'sharp';
import { processCover } from './cover-processor';
import { DiskCoverStorage, isUploadedCover } from './cover-storage';

// Critérios 1, 2 e 4 de tasks/admin-capas.md, com imagens geradas no teste.
describe('Capas enviadas pelo painel', () => {
  // Foto "de celular": 4000×3000 com ruído (pesada) e EXIF com GPS e orientação.
  async function phonePhoto(format: 'png' | 'jpeg') {
    const noise = Buffer.alloc(4000 * 3000 * 3);
    for (let i = 0; i < noise.length; i++) noise[i] = (i * 2654435761) % 251;
    const image = sharp(noise, {
      raw: { width: 4000, height: 3000, channels: 3 },
    }).withMetadata({
      orientation: 6,
      exif: { IFD0: { Make: 'Camera' }, IFD3: { GPSLatitude: '9/1 39/1 0/1' } },
    });
    return format === 'png'
      ? image.png().toBuffer()
      : image.jpeg({ quality: 95 }).toBuffer();
  }

  describe('processCover', () => {
    it('foto pesada vira WebP 600×900, < 200 KB, sem EXIF', async () => {
      const out = await processCover(await phonePhoto('jpeg'), 'book');
      const meta = await sharp(out).metadata();

      expect(meta.format).toBe('webp');
      expect([meta.width, meta.height]).toEqual([600, 900]);
      expect(out.length).toBeLessThan(200 * 1024);
      expect(meta.exif).toBeUndefined();
    });

    it('lazer sai em 16:9 (960×540)', async () => {
      const out = await processCover(await phonePhoto('png'), 'leisure');
      const meta = await sharp(out).metadata();

      expect([meta.width, meta.height]).toEqual([960, 540]);
    });

    it('imagem pequena é ampliada até cobrir o formato', async () => {
      const tiny = await sharp({
        create: { width: 50, height: 50, channels: 3, background: '#9B5DE0' },
      })
        .png()
        .toBuffer();
      const meta = await sharp(await processCover(tiny, 'movie')).metadata();

      expect([meta.width, meta.height]).toEqual([600, 900]);
    });

    it('PDF renomeado para .jpg → 415', async () => {
      const pdf = Buffer.from(
        '%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF',
      );

      await expect(processCover(pdf, 'book')).rejects.toMatchObject({
        status: 415,
        response: { code: 'UNSUPPORTED_IMAGE' },
      });
    });

    it('GIF (formato fora da lista) → 415', async () => {
      const gif = await sharp({
        create: { width: 10, height: 10, channels: 3, background: '#000' },
      })
        .gif()
        .toBuffer();

      await expect(processCover(gif, 'book')).rejects.toMatchObject({
        status: 415,
      });
    });
  });

  describe('DiskCoverStorage', () => {
    let dir: string;
    const storage = new DiskCoverStorage();

    beforeEach(async () => {
      dir = await mkdtemp(join(tmpdir(), 'covers-'));
      process.env.UPLOAD_DIR = dir;
    });

    afterEach(async () => {
      delete process.env.UPLOAD_DIR;
      await rm(dir, { recursive: true, force: true });
    });

    it('salva com nome gerado (uuid.webp), nunca o nome enviado', async () => {
      const path = await storage.save(Buffer.from('x'));

      expect(isUploadedCover(path)).toBe(true);
      expect(await readdir(join(dir, 'covers'))).toEqual([
        path.split('/').pop(),
      ]);
    });

    it('trocar a capa apaga a anterior enviada; caminho do seed nunca é apagado', async () => {
      const old = await storage.save(Buffer.from('a'));
      const next = await storage.save(Buffer.from('b'));

      await storage.replaced(old, next);
      await storage.replaced('books/dom-casmurro.jpg', next);
      await storage.replaced(next, next);

      expect(await readdir(join(dir, 'covers'))).toEqual([
        next.split('/').pop(),
      ]);
    });

    it('não apaga nada fora do formato gerado (sem path traversal)', async () => {
      const kept = await storage.save(Buffer.from('a'));

      await storage.remove('uploads/covers/../../etc/passwd');
      await storage.remove('uploads/covers/nao-e-uuid.webp');

      expect(await readdir(join(dir, 'covers'))).toEqual([
        kept.split('/').pop(),
      ]);
    });
  });
});
