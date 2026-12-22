import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

export const MIN_ADMIN_PASSWORD_LENGTH = 12;

export interface CreateAdminInput {
  email: string;
  password: string;
  name?: string;
}

// Cria o primeiro ADMIN. Idempotente: se a conta já é ADMIN, nada muda (nem a senha).
// Uma conta de paciente ou cuidador nunca é promovida: ela tem dados de saúde do titular.
export async function createAdmin(
  prisma: Pick<PrismaClient, 'user'>,
  { email, password, name }: CreateAdminInput,
): Promise<'created' | 'already-exists'> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('E-mail inválido.');
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role === UserRole.ADMIN) return 'already-exists';
    throw new Error(
      'Este e-mail já é de uma conta que não é ADMIN. Use outro e-mail.',
    );
  }

  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      `A senha precisa de pelo menos ${MIN_ADMIN_PASSWORD_LENGTH} caracteres.`,
    );
  }

  await prisma.user.create({
    data: {
      email,
      password: await bcrypt.hash(password, 12),
      role: UserRole.ADMIN,
      ...(name && { name }),
    },
  });
  return 'created';
}
