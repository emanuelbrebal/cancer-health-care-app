import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import sharp from 'sharp';
import request from 'supertest';
import { configureApp } from 'src/bootstrap/configure-app';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CoverStorage, DiskCoverStorage } from './cover-storage';
import { UploadsController } from './uploads.controller';

// HTTP real (multer, filtro do 413, estáticos) sem banco: guards liberados aqui;
// autenticação e papel ficam em test/admin-cover-upload.e2e-spec.ts.
describe('UploadsController (HTTP)', () => {
  let app: INestApplication;
  let dir: string;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'covers-http-'));
    process.env.UPLOAD_DIR = dir;
    const moduleRef = await Test.createTestingModule({
      controllers: [UploadsController],
      providers: [{ provide: CoverStorage, useClass: DiskCoverStorage }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    configureApp(app, false);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.UPLOAD_DIR;
    await rm(dir, { recursive: true, force: true });
  });

  const post = (kind = 'book') =>
    request(app.getHttpServer()).post('/admin/uploads/cover').query({ kind });

  it('envia, padroniza e serve a capa', async () => {
    const png = await sharp({
      create: { width: 300, height: 300, channels: 3, background: '#9B5DE0' },
    })
      .png()
      .toBuffer();
    const res = await post('leisure').attach('file', png, 'x.png').expect(201);
    const file = await request(app.getHttpServer())
      .get(`/${res.body.path}`)
      .expect(200);

    expect(file.headers['content-type']).toBe('image/webp');
    expect((await sharp(file.body as Buffer).metadata()).width).toBe(960);
    // helmet: nosniff e imagem liberada para o painel e o Expo Web (outra origem).
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect(file.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('acima de 5 MB → 413 com mensagem em pt-BR', async () => {
    const res = await post()
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 10, 1), 'grande.jpg')
      .expect(413);

    expect(res.body).toMatchObject({
      code: 'IMAGE_TOO_LARGE',
      message: 'A imagem pode ter até 5 MB.',
    });
  });

  it('sem arquivo → 415; tipo de capa inválido → 400', async () => {
    await post().expect(415);
    await post('poster').expect(400);
  });

  it('arquivo inexistente em /uploads → 404', async () => {
    await request(app.getHttpServer())
      .get('/uploads/covers/00000000-0000-0000-0000-000000000000.webp')
      .expect(404);
  });
});
