import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { pseudonymize } from '../src/shared/utils/pseudonym.util';
import {
  api,
  closeApp,
  createApp,
  createUser,
  login,
  PASSWORD,
  resetDatabase,
} from './helpers';

// PRD 04 W04-2, W04-4, W04-5, W04-6 e crit. 6 (tasks/admin-contas.md).
// O login tem limite de 5/min por suíte: esta usa exatamente 5. A reativação pela suspensão
// do próprio titular segue coberta em account-suspension.e2e-spec.ts.
describe('Ações do painel sobre contas (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let adminId: string;
  let patientId: string;
  let caregiverId: string;

  const auth = () => ({ Authorization: `Bearer ${token}` });
  const REASON = { reason: 'Uso indevido do canal de denúncias' };

  beforeAll(async () => {
    ({ app, prisma } = await createApp());
    await resetDatabase(prisma);
    ({ id: adminId } = await createUser(prisma, 'admin@e2e.test'));
    ({ id: patientId } = await createUser(prisma, 'paciente@e2e.test'));
    ({ id: caregiverId } = await createUser(prisma, 'cuidador@e2e.test'));
    await prisma.user.update({
      where: { id: adminId },
      data: { role: 'ADMIN', name: 'Admin' },
    });
    await prisma.user.update({
      where: { id: caregiverId },
      data: { role: 'CAREGIVER', name: 'Carla Cuidadora' },
    });
    ({ access_token: token } = await login(app, 'admin@e2e.test'));
  });

  afterAll(async () => {
    await closeApp(app, prisma);
  });

  describe('GET /users', () => {
    it('pagina no servidor e devolve o total', async () => {
      const res = await api(app)
        .get('/users')
        .query({ page: 1, limit: 2 })
        .set(auth())
        .expect(200);

      expect(res.body).toMatchObject({ total: 3, page: 1, limit: 2 });
      expect(res.body.items).toHaveLength(2);
    });

    it('filtra por perfil', async () => {
      const res = await api(app)
        .get('/users')
        .query({ role: 'CAREGIVER' })
        .set(auth())
        .expect(200);

      expect(res.body.items.map((u: { id: string }) => u.id)).toEqual([
        caregiverId,
      ]);
    });

    it('busca por e-mail só casa o endereço exato', async () => {
      const exact = await api(app)
        .get('/users')
        .query({ search: 'PACIENTE@e2e.test' })
        .set(auth())
        .expect(200);
      const prefix = await api(app)
        .get('/users')
        .query({ search: 'paciente@' })
        .set(auth())
        .expect(200);

      expect(exact.body.total).toBe(1);
      expect(prefix.body.total).toBe(0);
    });

    it('busca por trecho do nome', async () => {
      const res = await api(app)
        .get('/users')
        .query({ search: 'cuida' })
        .set(auth())
        .expect(200);

      expect(res.body.items[0].id).toBe(caregiverId);
    });

    it('limite acima de 100 → 400', async () => {
      await api(app)
        .get('/users')
        .query({ limit: 500 })
        .set(auth())
        .expect(400);
    });
  });

  describe('suspender e reativar', () => {
    it('sem motivo → 400', async () => {
      await api(app)
        .post(`/admin/users/${patientId}/suspend`)
        .set(auth())
        .send({})
        .expect(400);
    });

    it('paciente não chama a rota de admin → 403', async () => {
      const { access_token } = await login(app, 'cuidador@e2e.test');
      await api(app)
        .post(`/admin/users/${patientId}/suspend`)
        .set({ Authorization: `Bearer ${access_token}` })
        .send(REASON)
        .expect(403);
    });

    it('suspende, encerra as sessões e registra na trilha sem o id em claro', async () => {
      const { refresh_token } = await login(app, 'paciente@e2e.test');

      const res = await api(app)
        .post(`/admin/users/${patientId}/suspend`)
        .set(auth())
        .send(REASON)
        .expect(200);

      expect(res.body).toMatchObject({
        status: 'INACTIVE',
        suspendedByAdmin: true,
        suspensionReason: REASON.reason,
      });
      await api(app).post('/auth/refresh').send({ refresh_token }).expect(401);

      const logs = await prisma.adminActionLog.findMany();
      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatchObject({
        actorId: adminId,
        action: 'SUSPEND',
        targetRef: pseudonymize(patientId),
      });
    });

    it('conta suspensa pelo painel não se reativa no login do app', async () => {
      const res = await api(app)
        .post('/auth/login')
        .send({
          email: 'paciente@e2e.test',
          password: PASSWORD,
          reactivate: true,
        })
        .expect(403);

      expect(res.body.code).toBe('ACCOUNT_SUSPENDED_BY_ADMIN');
    });

    it('suspender de novo → 409 ALREADY_SUSPENDED', async () => {
      const res = await api(app)
        .post(`/admin/users/${patientId}/suspend`)
        .set(auth())
        .send(REASON)
        .expect(409);

      expect(res.body.code).toBe('ALREADY_SUSPENDED');
    });

    it('filtra contas suspensas', async () => {
      const res = await api(app)
        .get('/users')
        .query({ status: 'INACTIVE' })
        .set(auth())
        .expect(200);

      expect(res.body.items.map((u: { id: string }) => u.id)).toEqual([
        patientId,
      ]);
    });

    it('reativa, mantém os dados e o login volta a funcionar', async () => {
      const res = await api(app)
        .post(`/admin/users/${patientId}/reactivate`)
        .set(auth())
        .expect(200);

      expect(res.body).toMatchObject({
        status: 'ACTIVE',
        suspendedAt: null,
        suspendedByAdmin: false,
        suspensionReason: null,
      });
      await login(app, 'paciente@e2e.test');
      expect(
        await prisma.adminActionLog.count({ where: { action: 'REACTIVATE' } }),
      ).toBe(1);
    });

    it('reativar conta ativa → 409 NOT_SUSPENDED', async () => {
      const res = await api(app)
        .post(`/admin/users/${patientId}/reactivate`)
        .set(auth())
        .expect(409);

      expect(res.body.code).toBe('NOT_SUSPENDED');
    });

    it('a própria conta → 403 SELF_SUSPEND_FORBIDDEN', async () => {
      const res = await api(app)
        .post(`/admin/users/${adminId}/suspend`)
        .set(auth())
        .send(REASON)
        .expect(403);

      expect(res.body.code).toBe('SELF_SUSPEND_FORBIDDEN');
    });
  });

  describe('excluir', () => {
    it('sem motivo → 400 e a conta fica', async () => {
      await api(app).delete(`/users/${patientId}`).set(auth()).expect(400);

      expect(await prisma.user.count({ where: { id: patientId } })).toBe(1);
    });

    it('com motivo: apaga a conta e registra a ação com o motivo', async () => {
      await api(app)
        .delete(`/users/${patientId}`)
        .set(auth())
        .send({ reason: 'Pedido do titular por e-mail' })
        .expect(200);

      expect(await prisma.user.count({ where: { id: patientId } })).toBe(0);
      const log = await prisma.adminActionLog.findFirst({
        where: { action: 'DELETE' },
      });
      expect(log).toMatchObject({
        targetRef: pseudonymize(patientId),
        reason: 'Pedido do titular por e-mail',
      });
    });
  });
});
