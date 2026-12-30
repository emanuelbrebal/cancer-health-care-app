import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UsersService } from './user.service';
import { pseudonymize } from '../shared/utils/pseudonym.util';

// PRD 04 W04-2, W04-4, W04-5, W04-6 e crit. 6 (tasks/admin-contas.md).
describe('UsersService — ações do painel sobre contas', () => {
  const patient = {
    id: 'patient-1',
    email: 'ana@exemplo.com',
    name: 'Ana Souza',
    role: 'PATIENT',
    status: 'ACTIVE',
  };

  let prisma: any;
  let sessions: { revokeAllForUser: jest.Mock };
  let repository: { findById: jest.Mock };
  let service: UsersService;

  beforeEach(() => {
    process.env.PSEUDONYM_KEY = 'chave-de-teste';
    prisma = {
      $transaction: jest.fn((ops) => Promise.all(ops)),
      user: {
        findMany: jest.fn().mockResolvedValue([patient]),
        count: jest.fn().mockResolvedValue(1),
        update: jest.fn((args) =>
          Promise.resolve({ ...patient, ...args.data }),
        ),
        delete: jest.fn().mockResolvedValue(patient),
      },
      adminActionLog: { create: jest.fn().mockResolvedValue({}) },
      patientSupportLog: { deleteMany: jest.fn().mockResolvedValue({}) },
      mascotDailyUsage: { deleteMany: jest.fn().mockResolvedValue({}) },
      dailyLogAudit: { updateMany: jest.fn().mockResolvedValue({}) },
      userDeletionLog: { create: jest.fn().mockResolvedValue({}) },
    };
    sessions = { revokeAllForUser: jest.fn().mockResolvedValue(undefined) };
    repository = { findById: jest.fn().mockResolvedValue(patient) };
    service = new UsersService(repository as any, prisma, sessions as any);
  });

  describe('listagem', () => {
    it('filtra por status e perfil e pagina no servidor', async () => {
      const page = await service.listForAdmin({
        status: 'INACTIVE',
        role: 'PATIENT',
        page: 3,
        limit: 10,
      });

      const args = prisma.user.findMany.mock.calls[0][0];
      expect(args.where).toEqual({ status: 'INACTIVE', role: 'PATIENT' });
      expect(args.skip).toBe(20);
      expect(args.take).toBe(10);
      expect(page).toMatchObject({ total: 1, page: 3, limit: 10 });
    });

    it('busca casa nome por trecho ou e-mail exato, nunca por prefixo de e-mail', async () => {
      await service.listForAdmin({ search: 'ana', page: 1, limit: 20 });

      expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({
        OR: [
          { name: { contains: 'ana', mode: 'insensitive' } },
          { email: { equals: 'ana', mode: 'insensitive' } },
        ],
      });
    });
  });

  describe('suspender', () => {
    it('marca a suspensão como do painel, guarda o motivo, encerra sessões e registra', async () => {
      await service.suspendByAdmin('patient-1', 'admin-1', 'Uso indevido');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'patient-1' },
        data: {
          status: 'INACTIVE',
          suspendedAt: expect.any(Date),
          suspendedByAdmin: true,
          suspensionReason: 'Uso indevido',
        },
      });
      expect(sessions.revokeAllForUser).toHaveBeenCalledWith('patient-1');
      expect(prisma.adminActionLog.create).toHaveBeenCalledWith({
        data: {
          actorId: 'admin-1',
          action: 'SUSPEND',
          targetRef: pseudonymize('patient-1'),
          reason: 'Uso indevido',
        },
      });
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('registro não guarda o id, o nome nem o e-mail do alvo em claro', async () => {
      await service.suspendByAdmin('patient-1', 'admin-1', 'Uso indevido');

      const { data } = prisma.adminActionLog.create.mock.calls[0][0];
      expect(JSON.stringify(data)).not.toMatch(
        /patient-1|ana@exemplo\.com|Ana Souza/,
      );
    });

    it('a própria conta → 403 SELF_SUSPEND_FORBIDDEN', async () => {
      await expect(
        service.suspendByAdmin('admin-1', 'admin-1', 'motivo qualquer'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('a última conta ADMIN ativa → 409 LAST_ADMIN', async () => {
      repository.findById.mockResolvedValue({ ...patient, role: 'ADMIN' });
      prisma.user.count.mockResolvedValue(1);

      await expect(
        service.suspendByAdmin('admin-2', 'admin-1', 'motivo qualquer'),
      ).rejects.toMatchObject({ response: { code: 'LAST_ADMIN' } });
    });

    it('conta já suspensa → 409 ALREADY_SUSPENDED', async () => {
      repository.findById.mockResolvedValue({ ...patient, status: 'INACTIVE' });

      await expect(
        service.suspendByAdmin('patient-1', 'admin-1', 'motivo qualquer'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.adminActionLog.create).not.toHaveBeenCalled();
    });
  });

  describe('reativar', () => {
    it('limpa a suspensão e registra a reativação', async () => {
      repository.findById.mockResolvedValue({
        ...patient,
        status: 'INACTIVE',
        suspendedByAdmin: true,
      });

      await service.reactivateByAdmin('patient-1', 'admin-1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'patient-1' },
        data: {
          status: 'ACTIVE',
          suspendedAt: null,
          suspendedByAdmin: false,
          suspensionReason: null,
        },
      });
      expect(prisma.adminActionLog.create.mock.calls[0][0].data).toMatchObject({
        action: 'REACTIVATE',
        reason: null,
      });
    });

    it('conta ativa → 409 NOT_SUSPENDED', async () => {
      await expect(
        service.reactivateByAdmin('patient-1', 'admin-1'),
      ).rejects.toMatchObject({ response: { code: 'NOT_SUSPENDED' } });
    });
  });

  describe('excluir', () => {
    it('grava o motivo no registro de exclusão e na trilha do painel', async () => {
      await service.removeByAdmin(
        'patient-1',
        'admin-1',
        'Pedido do titular por e-mail',
      );

      expect(prisma.userDeletionLog.create.mock.calls[0][0].data.reason).toBe(
        'Pedido do titular por e-mail',
      );
      expect(prisma.adminActionLog.create).toHaveBeenCalledWith({
        data: {
          actorId: 'admin-1',
          action: 'DELETE',
          targetRef: pseudonymize('patient-1'),
          reason: 'Pedido do titular por e-mail',
        },
      });
      expect(prisma.user.delete).toHaveBeenCalledWith({
        where: { id: 'patient-1' },
      });
    });

    it('exclusão pelo titular não entra na trilha do painel', async () => {
      await service.remove('patient-1', 'Solicitada pelo titular');

      expect(prisma.adminActionLog.create).not.toHaveBeenCalled();
    });
  });
});
