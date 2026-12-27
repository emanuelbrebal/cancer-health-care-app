import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { MailerService } from '../mailer/mailer.service';
import { LoginAttemptsService } from './login-attempts.service';
import { SessionService } from './session.service';
import type { JwtPayload } from './types/authenticated-request';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private mailerService: MailerService,
    private sessionService: SessionService,
    private loginAttempts: LoginAttemptsService,
  ) {}

  async register(registerDto: RegisterDto) {
    const { email, password, role, name } = registerDto;
    const userExists = await this.prisma.user.findUnique({ where: { email } });
    if (userExists) throw new ConflictException('E-mail já cadastrado');

    const salt = await bcrypt.genSalt();
    const hashedPassword = await bcrypt.hash(password, salt);

    return this.prisma.user.create({
      data: { email, password: hashedPassword, role, ...(name && { name }) },
    });
  }

  async login(loginDto: LoginDto) {
    const { email, password, reactivate } = loginDto;

    if (!email) {
      throw new BadRequestException('E-mail é obrigatório para o login');
    }

    this.loginAttempts.start(email);

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      if (this.loginAttempts.isLocked(email)) {
        throw this.loginAttempts.lockedError();
      }
      throw new UnauthorizedException('E-mail ou senha incorretos');
    }

    this.loginAttempts.clear(email);

    if (user.status !== 'ACTIVE') {
      // Suspensa pelo painel: só um ADMIN reativa. Código próprio para o app não oferecer
      // a reativação que vale para a suspensão feita pelo próprio titular.
      if (user.status === 'INACTIVE' && user.suspendedByAdmin) {
        throw new ForbiddenException({
          message:
            'Esta conta foi suspensa pela equipe do OncoMente. Fale com o suporte para reativá-la.',
          code: 'ACCOUNT_SUSPENDED_BY_ADMIN',
        });
      }
      if (user.status !== 'INACTIVE' || !reactivate) {
        throw new ForbiddenException({
          message: 'Esta conta está com o acesso suspenso.',
          code: 'ACCOUNT_SUSPENDED',
        });
      }
      await this.prisma.user.update({
        where: { id: user.id },
        data: { status: 'ACTIVE', suspendedAt: null },
      });
    }

    return {
      access_token: this.signAccessToken(user),
      refresh_token: await this.sessionService.issue(user.id),
      user: user,
    };
  }

  async refresh(refreshToken: string) {
    const session = await this.rotateSession(refreshToken);
    return {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    };
  }

  // Login do painel web: só ADMIN. Outra role tem a sessão recém-emitida revogada (PRD 01 W01-2).
  // Sem `reactivate`: conta suspensa não é reativada pelo painel (W01-10).
  async loginAdmin(dto: LoginDto) {
    const result = await this.login({
      email: dto.email,
      password: dto.password,
    });
    if (result.user.role !== 'ADMIN') {
      await this.sessionService.revoke(result.refresh_token);
      throw new ForbiddenException({
        message: 'Acesso restrito a administradores.',
        code: 'ADMIN_ONLY',
      });
    }
    return result;
  }

  // Refresh do painel web: devolve também o usuário (restauração da sessão no boot)
  // e encerra a sessão se a conta deixou de ser ADMIN.
  async refreshAdmin(refreshToken: string) {
    const session = await this.rotateSession(refreshToken);
    if (session.user.role !== 'ADMIN') {
      await this.sessionService.revoke(session.refresh_token);
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }
    return session;
  }

  private async rotateSession(refreshToken: string) {
    const rotated = await this.sessionService.rotate(refreshToken);
    const user = await this.prisma.user.findUnique({
      where: { id: rotated.userId },
    });
    if (!user || user.status !== 'ACTIVE') {
      await this.sessionService.revokeAllForUser(rotated.userId);
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }

    return {
      access_token: this.signAccessToken(user),
      refresh_token: rotated.refreshToken,
      user,
    };
  }

  async logout(refreshToken: string) {
    await this.sessionService.revoke(refreshToken);
    return { message: 'Sessão encerrada.' };
  }

  private signAccessToken(user: { id: string; email: string; role: string }) {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');

    const isValid = await bcrypt.compare(dto.currentPassword, user.password);
    if (!isValid) throw new UnauthorizedException('Senha atual incorreta');

    const hashed = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashed },
    });
    await this.sessionService.revokeAllForUser(userId);
    return { message: 'Senha alterada com sucesso' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Resposta genérica — não revelar se o e-mail existe ou não
    if (!user) {
      return {
        message:
          'Se o e-mail estiver cadastrado, você receberá as instruções em breve.',
      };
    }

    const token = this.jwtService.sign(
      {
        sub: user.id,
        purpose: 'reset-password',
        pwd: this.passwordFingerprint(user.password),
      },
      { expiresIn: '15m' },
    );

    await this.mailerService.sendResetPasswordEmail(user.email, token);

    return {
      message:
        'Se o e-mail estiver cadastrado, você receberá as instruções em breve.',
    };
  }

  // Amarra o token de redefinição à senha vigente: depois de usado, deixa de valer.
  private passwordFingerprint(passwordHash: string) {
    return createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
  }

  async resetPassword(dto: ResetPasswordDto) {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(dto.token);
    } catch {
      throw new BadRequestException('Token inválido ou expirado.');
    }

    if (payload.purpose !== 'reset-password') {
      throw new BadRequestException('Token inválido.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user || payload.pwd !== this.passwordFingerprint(user.password)) {
      throw new BadRequestException('Token inválido ou expirado.');
    }

    const hashed = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: payload.sub },
      data: { password: hashed },
    });
    await this.sessionService.revokeAllForUser(user.id);
    // Quem redefiniu provou ter acesso ao e-mail: libera o login na hora.
    this.loginAttempts.clear(user.email);

    return { message: 'Senha redefinida com sucesso.' };
  }
}
