import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ConsentController } from './consent.controller';
import { AdminPrivacyController } from './admin-privacy.controller';
import { AdminPrivacyService } from './admin-privacy.service';
import { ConsentGuard } from './consent.guard';
import { ConsentService } from './consent.service';

// Global: o ConsentGuard é usado pelos controllers de diário, tratamentos e mascote.
@Global()
@Module({
  imports: [PrismaModule],
  controllers: [ConsentController, AdminPrivacyController],
  providers: [ConsentService, ConsentGuard, AdminPrivacyService],
  exports: [ConsentService, ConsentGuard],
})
export class ConsentModule {}
