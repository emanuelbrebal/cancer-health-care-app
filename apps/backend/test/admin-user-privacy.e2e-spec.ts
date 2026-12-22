import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  api,
  closeApp,
  createApp,
  createUser,
  login,
  resetDatabase,
} from './helpers';

// PRD 04 W04-1/W04-3 e LGPD art. 6º, III: o painel recebe só o necessário de cada conta,
// e o ADMIN não edita dados de terceiros (apps/web/docs/PENDENCIAS-GERENCIADOR.md, S1 e S2).
describe('Dados de contas vistos pelo admin (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let patientToken: string;
  let adminId: string;
  let patientId: string;

  const PERSONAL_FIELDS = ['phone_number', 'birthday', 'profile_picture'];
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    ({ app, prisma } = await createApp());
    await resetDatabase(prisma);
    ({ id: adminId } = await createUser(prisma, 'admin@e2e.test'));
    ({ id: patientId } = await createUser(prisma, 'paciente@e2e.test'));
    await prisma.user.update({
      where: { id: adminId },
      data: { role: 'ADMIN' },
    });
    await prisma.user.update({
      where: { id: patientId },
      data: { birthday: new Date('1990-05-10'), profile_picture: 'data:x' },
    });
    ({ access_token: adminToken } = await login(app, 'admin@e2e.test'));
    ({ access_token: patientToken } = await login(app, 'paciente@e2e.test'));
  });

  afterAll(async () => {
    await closeApp(app, prisma);
  });

  it('GET /users não traz telefone, nascimento nem foto, e traz o status', async () => {
    const res = await api(app)
      .get('/users')
      .set(bearer(adminToken))
      .expect(200);

    const patient = res.body.items.find(
      (u: { id: string }) => u.id === patientId,
    );
    expect(patient).toBeDefined();
    for (const field of PERSONAL_FIELDS)
      expect(patient).not.toHaveProperty(field);
    expect(patient).toMatchObject({
      email: 'paciente@e2e.test',
      status: 'ACTIVE',
      suspendedAt: null,
    });
  });

  it('GET /users/:id de outra conta, pelo ADMIN, devolve o recorte mínimo', async () => {
    const res = await api(app)
      .get(`/users/${patientId}`)
      .set(bearer(adminToken))
      .expect(200);

    for (const field of PERSONAL_FIELDS)
      expect(res.body).not.toHaveProperty(field);
    expect(res.body.status).toBe('ACTIVE');
  });

  it('GET /users/:id do próprio titular segue com o perfil completo', async () => {
    const res = await api(app)
      .get(`/users/${patientId}`)
      .set(bearer(patientToken))
      .expect(200);

    expect(res.body.phone_number).toBe('11999990000');
    expect(res.body).toHaveProperty('birthday');
    expect(res.body.profile_picture).toBe('data:x');
  });

  it('PATCH /users/:id de outra conta pelo ADMIN → 403 e nada muda', async () => {
    await api(app)
      .patch(`/users/${patientId}`)
      .set(bearer(adminToken))
      .send({ email: 'sequestro@e2e.test', name: 'Outro nome' })
      .expect(403);

    const patient = await prisma.user.findUniqueOrThrow({
      where: { id: patientId },
    });
    expect(patient.email).toBe('paciente@e2e.test');
    expect(patient.name).toBe('Pessoa E2E');
  });

  it('PATCH /users/:id do próprio titular continua funcionando', async () => {
    const res = await api(app)
      .patch(`/users/${patientId}`)
      .set(bearer(patientToken))
      .send({ name: 'Nome Novo' })
      .expect(200);

    expect(res.body.name).toBe('Nome Novo');
  });
});
