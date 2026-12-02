import {
  Controller,
  Get,
  Post,
  HttpCode,
  HttpStatus,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ForbiddenException,
  Query,
} from '@nestjs/common';
import { UpdateUserDto } from './dto/update-user.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';
import { AdminAccountActionDto } from './dto/admin-account-action.dto';
import { Throttle } from '@nestjs/throttler';
import { UserMapper } from './user.mapper';
import { AdminUserMapper } from './admin-user.mapper';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { UsersService } from './user.service';
import { UserRole } from '@prisma/client';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import type { AuthenticatedRequest } from 'src/auth/types/authenticated-request';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get()
  async findAll(@Query() query: AdminUsersQueryDto) {
    const page = await this.usersService.listForAdmin(query);
    return { ...page, items: page.items.map((u) => AdminUserMapper.toDto(u)) };
  }

  @Post('me/suspend')
  @HttpCode(HttpStatus.OK)
  async suspend(@Req() req: AuthenticatedRequest) {
    return this.usersService.suspend(req.user.userId);
  }

  // Exclusão definitiva pelo próprio titular, com confirmação de senha.
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Delete('me')
  async removeMe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: DeleteAccountDto,
  ) {
    await this.usersService.removeOwn(req.user.userId, dto.password);
    return { message: 'Conta e dados excluídos.' };
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    if (req.user.userId !== id && req.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Sem permissão para ver este usuário.');
    }
    const user = await this.usersService.findOne(id);
    // O titular vê o próprio perfil completo; o ADMIN vendo outra conta recebe o recorte mínimo.
    return req.user.userId === id
      ? UserMapper.toDto(user)
      : AdminUserMapper.toDto(user);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @Req() req: AuthenticatedRequest,
  ) {
    // PRD 04: o ADMIN não edita dados de terceiros. Trocar o e-mail de outra conta
    // permitiria tomar essa conta pelo "Esqueci a senha".
    if (req.user.userId !== id) {
      throw new ForbiddenException('Sem permissão para editar este usuário.');
    }
    const user = await this.usersService.update(id, updateUserDto);
    return UserMapper.toDto(user);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Body() dto: AdminAccountActionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.usersService.removeByAdmin(id, req.user.userId, dto.reason);
    return { message: 'Usuário removido com sucesso' };
  }
}
