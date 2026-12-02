import {
  Controller,
  HttpCode,
  HttpStatus,
  ParseEnumPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CoverStorage } from './cover-storage';
import { CoverUploadFilter } from './cover-upload.filter';
import {
  COVER_KINDS,
  type CoverKind,
  MAX_COVER_BYTES,
  coverTooLarge,
  processCover,
  unsupportedCover,
} from './cover-processor';

// Upload separado do CRUD: o painel envia o arquivo, recebe `path` e salva o item com ele.
@Controller('admin/uploads')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class UploadsController {
  constructor(private readonly storage: CoverStorage) {}

  @Post('cover')
  @HttpCode(HttpStatus.CREATED)
  @UseFilters(CoverUploadFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      // +1 byte: o arquivo de exatamente 5 MB passa; acima disso o multer corta a leitura.
      limits: { fileSize: MAX_COVER_BYTES + 1, files: 1 },
    }),
  )
  async cover(
    @Query('kind', new ParseEnumPipe(COVER_KINDS, { errorHttpStatusCode: 400 }))
    kind: CoverKind,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw unsupportedCover();
    if (file.size > MAX_COVER_BYTES) throw coverTooLarge();
    const image = await processCover(file.buffer, kind);
    return { path: await this.storage.save(image) };
  }
}
