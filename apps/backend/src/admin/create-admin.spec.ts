import * as bcrypt from 'bcrypt';
import { createAdmin } from './create-admin';

describe('createAdmin', () => {
  const input = {
    email: 'admin@example.com',
    password: 'uma-senha-bem-longa',
  };

  function fakePrisma(existing: { role: string } | null) {
    const user = {
      findUnique: jest.fn().mockResolvedValue(existing),
      create: jest.fn(),
    };
    return { prisma: { user } as never, user };
  }

  it('cria a conta ADMIN com a senha em hash', async () => {
    const { prisma, user } = fakePrisma(null);

    await expect(createAdmin(prisma, input)).resolves.toBe('created');

    const { data } = user.create.mock.calls[0][0];
    expect(data.role).toBe('ADMIN');
    expect(await bcrypt.compare(input.password, data.password)).toBe(true);
  });

  it('não altera um ADMIN que já existe', async () => {
    const { prisma, user } = fakePrisma({ role: 'ADMIN' });

    await expect(createAdmin(prisma, input)).resolves.toBe('already-exists');
    expect(user.create).not.toHaveBeenCalled();
  });

  it('não promove conta de paciente', async () => {
    const { prisma, user } = fakePrisma({ role: 'PATIENT' });

    await expect(createAdmin(prisma, input)).rejects.toThrow('não é ADMIN');
    expect(user.create).not.toHaveBeenCalled();
  });

  it('recusa senha curta e e-mail inválido', async () => {
    const { prisma, user } = fakePrisma(null);

    await expect(
      createAdmin(prisma, { ...input, password: 'curta' }),
    ).rejects.toThrow('12 caracteres');
    await expect(
      createAdmin(prisma, { ...input, email: 'sem-arroba' }),
    ).rejects.toThrow('E-mail inválido');
    expect(user.create).not.toHaveBeenCalled();
  });
});
