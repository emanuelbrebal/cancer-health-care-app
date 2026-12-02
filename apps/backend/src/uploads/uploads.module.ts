import { Global, Module } from '@nestjs/common';
import { CoverStorage, DiskCoverStorage } from './cover-storage';
import { UploadsController } from './uploads.controller';

// Global: os serviços de mídia e lazer usam o CoverStorage para apagar a capa trocada.
@Global()
@Module({
  controllers: [UploadsController],
  providers: [{ provide: CoverStorage, useClass: DiskCoverStorage }],
  exports: [CoverStorage],
})
export class UploadsModule {}
