import { ForbiddenException } from '@nestjs/common';
import { User } from '@prisma/client';
import { UsersController } from './user.controller';
import { UsersService } from './user.service';
import type { AuthenticatedRequest } from 'src/auth/types/authenticated-request';

// S1 e S2 de apps/web/docs/PENDENCIAS-GERENCIADOR.md: minimização no painel e
// bloqueio de edição de terceiros. O e2e equivalente é test/admin-user-privacy.e2e-spec.ts.
describe('UsersController', () => {
  const patient = {
    id: 'patient-1',
    name: 'Paciente',
    email: 'paciente@test',
    role: 'PATIENT',
    pronoun: 'NOT_INFORMED',
    phone_number: '11999990000',
    birthday: new Date('1990-05-10'),
    profile_picture: 'data:x',
    status: 'ACTIVE',
    suspendedAt: null,
    createdAt: new Date('2026-01-01'),
  } as unknown as User;

  const PERSONAL_FIELDS = ['phone_number', 'birthday', 'profile_picture'];

  const service = {
    listForAdmin: jest
      .fn()
      .mockResolvedValue({ items: [patient], total: 1, page: 1, limit: 20 }),
    findOne: jest.fn().mockResolvedValue(patient),
    update: jest.fn().mockResolvedValue(patient),
  };
  const controller = new UsersController(service as unknown as UsersService);

  const asUser = (userId: string, role: string) =>
    ({ user: { userId, role } }) as unknown as AuthenticatedRequest;

  beforeEach(() => jest.clearAllMocks());

  it('GET /users devolve o recorte mínimo, com status', async () => {
    const page = await controller.findAll({ page: 1, limit: 20 });
    const [dto] = page.items;

    expect(page).toMatchObject({ total: 1, page: 1, limit: 20 });
    for (const field of PERSONAL_FIELDS) expect(dto).not.toHaveProperty(field);
    expect(dto).toMatchObject({
      id: 'patient-1',
      status: 'ACTIVE',
      suspendedAt: null,
    });
  });

  it('GET /users/:id pelo ADMIN em outra conta devolve o recorte mínimo', async () => {
    const dto = await controller.findOne(
      'patient-1',
      asUser('admin-1', 'ADMIN'),
    );

    for (const field of PERSONAL_FIELDS) expect(dto).not.toHaveProperty(field);
  });

  it('GET /users/:id pelo titular devolve o perfil completo', async () => {
    const dto = await controller.findOne(
      'patient-1',
      asUser('patient-1', 'PATIENT'),
    );

    expect(dto).toMatchObject({
      phone_number: '11999990000',
      profile_picture: 'data:x',
    });
  });

  it('GET /users/:id de outra conta por quem não é ADMIN → 403', async () => {
    await expect(
      controller.findOne('patient-1', asUser('patient-2', 'PATIENT')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('PATCH /users/:id pelo ADMIN em outra conta → 403 sem chamar o serviço', async () => {
    await expect(
      controller.update(
        'patient-1',
        { email: 'outro@test' },
        asUser('admin-1', 'ADMIN'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.update).not.toHaveBeenCalled();
  });

  it('PATCH /users/:id pelo titular continua permitido', async () => {
    await controller.update(
      'patient-1',
      { name: 'Novo' },
      asUser('patient-1', 'PATIENT'),
    );

    expect(service.update).toHaveBeenCalledWith('patient-1', { name: 'Novo' });
  });
});
