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

// PRD 05 crit. 1–5 (tasks/admin-privacidade.md). Consentimentos inseridos direto no banco:
// o login tem limite de 5/min por suíte.
describe('Privacidade no painel (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let patientToken: string;
  let adminId: string;
  const patients: string[] = [];

  const auth = (token = adminToken) => ({ Authorization: `Bearer ${token}` });
  const VERSION = process.env.CONSENT_TERM_VERSION ?? '1.0';

  beforeAll(async () => {
    ({ app, prisma } = await createApp());
    await resetDatabase(prisma);
    ({ id: adminId } = await createUser(prisma, 'admin@e2e.test'));
    await prisma.user.update({
      where: { id: adminId },
      data: { role: 'ADMIN' },
    });
    for (let i = 0; i < 12; i++) {
      const { id } = await createUser(prisma, `p${i}@e2e.test`);
      patients.push(id);
    }
    // HEALTH_DATA: 6 concedidos na versão vigente, 1 revogado depois, 5 nunca responderam.
    for (const userId of patients.slice(0, 7)) {
      await prisma.consentRecord.create({
        data: {
          userId,
          purpose: 'HEALTH_DATA',
          granted: true,
          termVersion: VERSION,
        },
      });
    }
    await prisma.consentRecord.create({
      data: {
        userId: patients[6],
        purpose: 'HEALTH_DATA',
        granted: false,
        termVersion: VERSION,
        createdAt: new Date(Date.now() + 1000),
      },
    });
    // AI_MASCOT: 2 concedidos → grupo pequeno. NOTIFICATIONS: 1 aceite em versão antiga.
    for (const userId of patients.slice(0, 2)) {
      await prisma.consentRecord.create({
        data: {
          userId,
          purpose: 'AI_MASCOT',
          granted: true,
          termVersion: VERSION,
        },
      });
    }
    await prisma.consentRecord.create({
      data: {
        userId: patients[0],
        purpose: 'NOTIFICATIONS',
        granted: true,
        termVersion: '0.1',
      },
    });
    // O ADMIN também tem consentimento, mas fica fora dos agregados.
    await prisma.consentRecord.create({
      data: {
        userId: adminId,
        purpose: 'HEALTH_DATA',
        granted: true,
        termVersion: VERSION,
      },
    });

    ({ access_token: adminToken } = await login(app, 'admin@e2e.test'));
    ({ access_token: patientToken } = await login(app, 'p7@e2e.test'));
  });

  afterAll(async () => {
    await closeApp(app, prisma);
  });

  it('totais por finalidade batem com o banco e o ADMIN fica de fora', async () => {
    const res = await api(app)
      .get('/admin/consents/summary')
      .set(auth())
      .expect(200);

    expect(res.body.population).toBe(12);
    expect(res.body.termVersion).toBe(VERSION);
    const by = (p: string) =>
      res.body.purposes.find((x: { purpose: string }) => x.purpose === p);
    expect(by('HEALTH_DATA')).toMatchObject({
      granted: 6,
      notGranted: 6,
      outdated: 0,
    });
  });

  it('grupo pequeno aparece como "< 5" e o complemento fica oculto', async () => {
    const res = await api(app)
      .get('/admin/consents/summary')
      .set(auth())
      .expect(200);
    const ai = res.body.purposes.find(
      (x: { purpose: string }) => x.purpose === 'AI_MASCOT',
    );

    expect(ai).toMatchObject({
      granted: '< 5',
      notGranted: null,
      grantedPercent: null,
    });
  });

  it('aceite em versão antiga não conta como concedido e aparece como desatualizado', async () => {
    const res = await api(app)
      .get('/admin/consents/summary')
      .set(auth())
      .expect(200);
    const notif = res.body.purposes.find(
      (x: { purpose: string }) => x.purpose === 'NOTIFICATIONS',
    );

    expect(notif).toMatchObject({
      granted: 0,
      notGranted: 12,
      outdated: '< 5',
    });
    expect(res.body.byVersion).toContainEqual({
      termVersion: '0.1',
      current: false,
      activeGrants: '< 5',
    });
  });

  it('conta recém-criada aparece como negada nas três finalidades', async () => {
    const res = await api(app)
      .get(`/admin/users/${patients[11]}/consents`)
      .set(auth())
      .expect(200);

    expect(res.body.history).toEqual([]);
    expect(
      res.body.current.map((c: { granted: boolean }) => c.granted),
    ).toEqual([false, false, false]);
  });

  it('histórico da conta traz cada mudança, mais recente primeiro', async () => {
    const res = await api(app)
      .get(`/admin/users/${patients[6]}/consents`)
      .set(auth())
      .expect(200);

    expect(
      res.body.history.map((h: { granted: boolean }) => h.granted),
    ).toEqual([false, true]);
  });

  it('registro de exclusões não traz e-mail, nome nem id em claro', async () => {
    await api(app)
      .delete(`/users/${patients[5]}`)
      .set(auth())
      .send({ reason: 'Pedido do titular por e-mail' })
      .expect(200);

    const res = await api(app).get('/admin/deletions').set(auth()).expect(200);

    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({
      role: 'PATIENT',
      reason: 'Pedido do titular por e-mail',
    });
    expect(JSON.stringify(res.body)).not.toMatch(
      new RegExp(`${patients[5]}|p5@e2e\\.test|Pessoa E2E`),
    );
  });

  it('não-ADMIN recebe 403 em todas as rotas de privacidade', async () => {
    for (const path of [
      '/admin/consents/summary',
      `/admin/users/${patients[0]}/consents`,
      '/admin/deletions',
    ]) {
      await api(app).get(path).set(auth(patientToken)).expect(403);
    }
  });

  it('ADMIN chamando PUT /consents só altera o próprio consentimento', async () => {
    await api(app)
      .put('/consents/AI_MASCOT')
      .set(auth())
      .send({ granted: true })
      .expect(200);

    expect(
      await prisma.consentRecord.count({
        where: { purpose: 'AI_MASCOT', userId: { in: patients } },
      }),
    ).toBe(2);
    expect(
      await prisma.consentRecord.count({
        where: { purpose: 'AI_MASCOT', userId: adminId },
      }),
    ).toBe(1);
  });
});
