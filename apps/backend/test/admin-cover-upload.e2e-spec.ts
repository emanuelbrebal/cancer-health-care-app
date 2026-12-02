import { INestApplication } from '@nestjs/common';
import { existsSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { uploadRoot } from '../src/uploads/cover-storage';
import {
  api,
  closeApp,
  createApp,
  createUser,
  login,
  resetDatabase,
} from './helpers';

// tasks/admin-capas.md crit. 1, 2, 4 e 5. UPLOAD_DIR vem de test/e2e.env (pasta ignorada).
describe('Upload de capas (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let patientToken: string;
  let genreId: string;

  const auth = (t = token) => ({ Authorization: `Bearer ${t}` });
  const onDisk = (path: string) =>
    existsSync(join(uploadRoot(), 'covers', path.split('/').pop()!));

  const png = () =>
    sharp({
      create: { width: 800, height: 800, channels: 3, background: '#4E56C0' },
    })
      .png()
      .toBuffer();

  function upload(kind: string, file: Buffer, name = 'capa.png') {
    return api(app)
      .post('/admin/uploads/cover')
      .query({ kind })
      .set(auth())
      .attach('file', file, name);
  }

  beforeAll(async () => {
    ({ app, prisma } = await createApp());
    await resetDatabase(prisma);
    const admin = await createUser(prisma, 'admin@e2e.test');
    await prisma.user.update({
      where: { id: admin.id },
      data: { role: 'ADMIN' },
    });
    await createUser(prisma, 'paciente@e2e.test');
    ({ access_token: token } = await login(app, 'admin@e2e.test'));
    ({ access_token: patientToken } = await login(app, 'paciente@e2e.test'));
    ({ id: genreId } = await prisma.genre.create({
      data: { name: 'Gênero E2E', type: 'BOOK' },
    }));
  });

  afterAll(async () => {
    await closeApp(app, prisma);
  });

  it('PNG vira WebP 600×900, servido em /uploads com cache longo', async () => {
    const res = await upload('book', await png()).expect(201);

    expect(res.body.path).toMatch(/^uploads\/covers\/[0-9a-f-]{36}\.webp$/);
    const file = await api(app).get(`/${res.body.path}`).expect(200);
    expect(file.headers['content-type']).toBe('image/webp');
    expect(file.headers['cache-control']).toMatch(/immutable/);
    const meta = await sharp(file.body as Buffer).metadata();
    expect([meta.width, meta.height]).toEqual([600, 900]);
  });

  it('acima de 5 MB → 413 IMAGE_TOO_LARGE e nada é gravado', async () => {
    const before = await prisma.media.count();
    const res = await upload('book', Buffer.alloc(6 * 1024 * 1024, 1)).expect(
      413,
    );

    expect(res.body.code).toBe('IMAGE_TOO_LARGE');
    expect(res.body.message).toMatch(/5 MB/);
    expect(await prisma.media.count()).toBe(before);
  });

  it('PDF com extensão .jpg → 415 UNSUPPORTED_IMAGE', async () => {
    const pdf = Buffer.from('%PDF-1.4\n%%EOF');
    const res = await upload('book', pdf, 'capa.jpg').expect(415);

    expect(res.body.code).toBe('UNSUPPORTED_IMAGE');
  });

  it('tipo de capa inválido → 400; sem arquivo → 415', async () => {
    await upload('poster', await png()).expect(400);
    await api(app)
      .post('/admin/uploads/cover')
      .query({ kind: 'book' })
      .set(auth())
      .expect(415);
  });

  it('sem token → 401; paciente → 403', async () => {
    await api(app)
      .post('/admin/uploads/cover')
      .query({ kind: 'book' })
      .attach('file', await png(), 'capa.png')
      .expect(401);
    await api(app)
      .post('/admin/uploads/cover')
      .query({ kind: 'book' })
      .set(auth(patientToken))
      .attach('file', await png(), 'capa.png')
      .expect(403);
  });

  it('trocar a capa de um livro apaga o arquivo anterior; inativar mantém a atual', async () => {
    const first = (await upload('book', await png()).expect(201)).body
      .path as string;
    const second = (await upload('book', await png()).expect(201)).body
      .path as string;
    const created = await api(app)
      .post('/books')
      .set(auth())
      .send({
        title: 'Livro com capa',
        author: 'Ana',
        genreId,
        isFree: true,
        image_path: first,
      })
      .expect(201);
    const id = created.body.data?.id ?? created.body.id;

    await api(app)
      .patch(`/books/${id}`)
      .set(auth())
      .send({ image_path: second })
      .expect(200);
    expect(onDisk(first)).toBe(false);
    expect(onDisk(second)).toBe(true);

    await api(app).delete(`/books/${id}`).set(auth()).expect(200);
    expect(onDisk(second)).toBe(true);
  });
});
