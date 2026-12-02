import { UserRole } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { AdminListQueryDto } from 'common/pagination/pagination';

// GET /users do painel (W04-2): status, perfil, busca (nome contém ou e-mail exato) e página.
export class AdminUsersQueryDto extends AdminListQueryDto {
  @IsOptional()
  @IsEnum(UserRole, { message: 'Perfil inválido.' })
  role?: UserRole;
}
