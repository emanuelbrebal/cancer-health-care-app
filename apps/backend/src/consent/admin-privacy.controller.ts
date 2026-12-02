import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminPrivacyService } from './admin-privacy.service';
import { PageQueryDto } from './dto/page-query.dto';

// PRD 05: somente leitura. Não há rota de escrita de consentimento de terceiro (W05-4).
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminPrivacyController {
  constructor(private readonly privacy: AdminPrivacyService) {}

  @Get('consents/summary')
  summary() {
    return this.privacy.summary();
  }

  @Get('users/:id/consents')
  userConsents(@Param('id') id: string) {
    return this.privacy.userConsents(id);
  }

  @Get('deletions')
  deletions(@Query() query: PageQueryDto) {
    return this.privacy.deletions(query);
  }
}
