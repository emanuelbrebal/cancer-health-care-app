import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  PayloadTooLargeException,
} from '@nestjs/common';
import { AllExceptionsFilter } from 'common/filters/http-exception.filter';
import { coverTooLarge } from './cover-processor';

// O multer corta o arquivo acima do limite e o Nest responde "File too large" (em inglês).
// Aqui a resposta vira a mesma do resto da API: mensagem em pt-BR e `code`.
@Catch(PayloadTooLargeException)
export class CoverUploadFilter implements ExceptionFilter {
  private readonly fallback = new AllExceptionsFilter();

  catch(_exception: PayloadTooLargeException, host: ArgumentsHost) {
    this.fallback.catch(coverTooLarge(), host);
  }
}
