import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersRepository } from './user.repository';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from '../prisma/prisma.service';
import { SessionService } from '../auth/session.service';
import { pseudonymize } from '../shared/utils/pseudonym.util';
import { AdminActionType, Prisma, User } from '@prisma/client';
import { pageArgs, Paginated } from 'common/pagination/pagination';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly prisma: PrismaService,
    private readonly sessionService: SessionService,
  ) {}

  // Listagem do painel (W04-2): filtros e paginação no servidor. A busca casa nome por
  // trecho ou e-mail exato, para não revelar e-mails por prefixo.
  async listForAdmin(query: AdminUsersQueryDto): Promise<Paginated<User>> {
    const where: Prisma.UserWhereInput = {
      ...(query.status && { status: query.status }),
      ...(query.role && { role: query.role }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { equals: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: query.page, limit: query.limit };
  }

  async findOne(id: string) {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException('Usuário não encontrado.');
    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    await this.findOne(id);
    if (updateUserDto.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: updateUserDto.email },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('Este e-mail já está em uso.');
      }
    }
    return this.usersRepository.update(id, updateUserDto);
  }

  // Suspensão: bloqueia o login e encerra as sessões; nenhum dado é apagado.
  async suspend(id: string) {
    await this.findOne(id);
    await this.prisma.user.update({
      where: { id },
      data: {
        status: 'INACTIVE',
        suspendedAt: new Date(),
        suspendedByAdmin: false,
        suspensionReason: null,
      },
    });
    await this.sessionService.revokeAllForUser(id);
    return { message: 'Acesso suspenso. Seus dados continuam guardados.' };
  }

  // Suspensão pelo painel (W04-4): motivo obrigatório, sessões encerradas, dados preservados.
  // Diferente da suspensão do titular, só um ADMIN reativa (ver AuthService.login).
  async suspendByAdmin(id: string, actorId: string, reason: string) {
    const user = await this.assertAdminCanActOn(id, actorId, 'suspend');
    if (user.status !== 'ACTIVE') {
      throw new ConflictException({
        message: 'Esta conta já está suspensa.',
        code: 'ALREADY_SUSPENDED',
      });
    }
    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: {
          status: 'INACTIVE',
          suspendedAt: new Date(),
          suspendedByAdmin: true,
          suspensionReason: reason,
        },
      }),
      this.logAdminAction(actorId, AdminActionType.SUSPEND, id, reason),
    ]);
    await this.sessionService.revokeAllForUser(id);
    return updated;
  }

  // Reativação pelo painel (W04-5): vale para suspensões do titular e do ADMIN.
  async reactivateByAdmin(id: string, actorId: string) {
    const user = await this.findOne(id);
    if (user.status !== 'INACTIVE') {
      throw new ConflictException({
        message: 'Esta conta não está suspensa.',
        code: 'NOT_SUSPENDED',
      });
    }
    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: {
          status: 'ACTIVE',
          suspendedAt: null,
          suspendedByAdmin: false,
          suspensionReason: null,
        },
      }),
      this.logAdminAction(actorId, AdminActionType.REACTIVATE, id, null),
    ]);
    return updated;
  }

  // Exclusão definitiva: apaga a conta e todos os dados do titular. Diário, tratamentos,
  // consentimentos e sessões saem por cascade; conversas do mascote e auditoria não têm
  // relação com User e são tratadas aqui. Fica só um registro pseudonimizado da exclusão.
  // Exclusão pelo próprio titular: exige a senha atual, para que um token vazado não apague a conta.
  // 403 (e não 401) para o app não tratar senha errada como sessão expirada.
  async removeOwn(id: string, password: string) {
    const user = await this.findOne(id);
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      throw new ForbiddenException({
        message: 'Senha incorreta.',
        code: 'INVALID_PASSWORD',
      });
    }
    await this.remove(id, 'Solicitada pelo titular');
  }

  // Exclusão pelo painel (W04-6/W04-7): motivo obrigatório e registrado na trilha.
  async removeByAdmin(id: string, actorId: string, reason: string) {
    await this.assertAdminCanActOn(id, actorId, 'delete');
    await this.remove(id, reason, actorId);
  }

  // Regras comuns a suspender e excluir pelo painel: o ADMIN nunca age sobre a própria conta
  // (403) e o sistema não fica sem nenhuma conta ADMIN ativa (409).
  private async assertAdminCanActOn(
    id: string,
    actorId: string,
    action: 'suspend' | 'delete',
  ) {
    if (id === actorId) {
      throw new ForbiddenException(
        action === 'delete'
          ? {
              message: 'Você não pode excluir a sua própria conta pelo painel.',
              code: 'SELF_DELETE_FORBIDDEN',
            }
          : {
              message:
                'Você não pode suspender a sua própria conta pelo painel.',
              code: 'SELF_SUSPEND_FORBIDDEN',
            },
      );
    }
    const user = await this.findOne(id);
    if (user.role === 'ADMIN' && user.status === 'ACTIVE') {
      const activeAdmins = await this.prisma.user.count({
        where: { role: 'ADMIN', status: 'ACTIVE' },
      });
      if (activeAdmins <= 1) {
        throw new ConflictException({
          message:
            action === 'delete'
              ? 'Não é possível excluir a última conta de administrador ativa.'
              : 'Não é possível suspender a última conta de administrador ativa.',
          code: 'LAST_ADMIN',
        });
      }
    }
    return user;
  }

  private logAdminAction(
    actorId: string,
    action: AdminActionType,
    targetId: string,
    reason: string | null,
  ) {
    return this.prisma.adminActionLog.create({
      data: { actorId, action, targetRef: pseudonymize(targetId), reason },
    });
  }

  // actorId presente = exclusão feita por um ADMIN, que também entra na trilha do painel.
  async remove(id: string, reason?: string, actorId?: string) {
    const user = await this.findOne(id);
    const userRef = pseudonymize(user.id);

    await this.prisma.$transaction([
      ...(actorId
        ? [
            this.logAdminAction(
              actorId,
              AdminActionType.DELETE,
              user.id,
              reason ?? null,
            ),
          ]
        : []),
      this.prisma.patientSupportLog.deleteMany({
        where: { userId: { in: [user.id, userRef] } },
      }),
      this.prisma.mascotDailyUsage.deleteMany({ where: { userRef } }),
      this.prisma.dailyLogAudit.updateMany({
        where: { userId: user.id },
        data: { userId: userRef },
      }),
      this.prisma.userDeletionLog.create({
        data: { userRef, role: user.role, reason: reason ?? null },
      }),
      this.prisma.user.delete({ where: { id: user.id } }),
    ]);
  }
}
