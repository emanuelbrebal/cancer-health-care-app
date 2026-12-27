import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  api,
  closeApp,
  createApp,
  createUser,
  PASSWORD,
  resetDatabase,
} from './helpers';

// Uma instância por teste zera o limite por IP e o bloqueio, que ficam em memória.
// /auth/login e /auth/web/login têm limites por IP separados (5/min cada) e o mesmo bloqueio.
describe('Senha forte e bloqueio de login (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const EMAIL = 'admin-bloqueio@e2e.test';
  const WRONG = 'senha-errada';

  const appLogin = (email: string, password: string) =>
    api(app).post('/auth/login').send({ email, password });

  const webLogin = (email: string, password: string) =>
    api(app)
      .post('/auth/web/login')
      .set({ 'X-Requested-With': 'oncomente-admin' })
      .send({ email, password });

  beforeEach(async () => {
    ({ app, prisma } = await createApp());
    await resetDatabase(prisma);
    const user = await createUser(prisma, EMAIL);
    await prisma.user.update({
      where: { id: user.id },
      data: { role: 'ADMIN' },
    });
  });

  afterEach(async () => {
    await closeApp(app, prisma);
  });

  it('a 5ª senha errada bloqueia a conta, e nem a senha certa entra durante o bloqueio', async () => {
    for (let i = 0; i < 4; i++) await appLogin(EMAIL, WRONG).expect(401);
    const fifth = await appLogin(EMAIL, WRONG).expect(429);
    expect(fifth.body.code).toBe('LOGIN_LOCKED');

    const right = await webLogin(EMAIL, PASSWORD).expect(429);
    expect(right.body.code).toBe('LOGIN_LOCKED');
  });

  it('e-mail sem conta recebe a mesma resposta', async () => {
    const unknown = 'ninguem@e2e.test';
    for (let i = 0; i < 4; i++) await appLogin(unknown, WRONG).expect(401);
    const fifth = await appLogin(unknown, WRONG).expect(429);
    expect(fifth.body.code).toBe('LOGIN_LOCKED');
  });

  it('acertar a senha zera a contagem', async () => {
    for (let i = 0; i < 4; i++) await appLogin(EMAIL, WRONG).expect(401);
    await appLogin(EMAIL, PASSWORD).expect(200);
    await webLogin(EMAIL, WRONG).expect(401);
  });

  it('cadastro recusa senha fraca e aceita senha forte', async () => {
    const register = (password: string) =>
      api(app)
        .post('/auth/register')
        .send({ email: 'nova@e2e.test', password, role: 'PATIENT' });
    const res = await register('senha123').expect(400);
    expect(JSON.stringify(res.body.message)).toContain('letra maiúscula');
    await register('Senha@123').expect(201);
  });
});
