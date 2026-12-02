import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import type { AuthenticatedRequest } from 'src/auth/types/authenticated-request';
import { UsersService } from './user.service';
import { AdminUserMapper } from './admin-user.mapper';
import { AdminAccountActionDto } from './dto/admin-account-action.dto';

// Ações administrativas sobre contas de terceiros (PRD 04 W04-4/W04-5), separadas das
// rotas da própria conta em /users/me/*.
@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  async suspend(
    @Param('id') id: string,
    @Body() dto: AdminAccountActionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = await this.usersService.suspendByAdmin(
      id,
      req.user.userId,
      dto.reason,
    );
    return AdminUserMapper.toDto(user);
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  async reactivate(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = await this.usersService.reactivateByAdmin(id, req.user.userId);
    return AdminUserMapper.toDto(user);
  }
}
