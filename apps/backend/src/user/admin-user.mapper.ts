import { User } from '@prisma/client';

// PRD 04 W04-1/W04-3 + LGPD art. 6º, III (minimização): o painel administrativo
// recebe só o necessário para gerir a conta. Telefone, nascimento e foto ficam de fora;
// esses campos continuam em UserMapper, que serve apenas o próprio titular.
export class AdminUserMapper {
  static toDto(user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      pronoun: user.pronoun,
      status: user.status,
      suspendedAt: user.suspendedAt,
      suspendedByAdmin: user.suspendedByAdmin,
      suspensionReason: user.suspensionReason,
      createdAt: user.createdAt,
    };
  }
}
