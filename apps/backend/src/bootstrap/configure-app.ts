import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from 'common/filters/http-exception.filter';
import * as express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { join } from 'path';
import { uploadRoot } from 'src/uploads/cover-storage';

/**
 * Configuração global da aplicação, compartilhada pelo bootstrap (main.ts) e pelos testes e2e,
 * para que os testes exercitem exatamente os mesmos pipes, filtros e limites de produção.
 */
export function configureApp(app: INestApplication, isProduction: boolean) {
  // Autenticação é por Bearer token; a exceção é o refresh do painel web, em cookie HttpOnly
  // restrito a /auth/web (por isso `credentials`). Em produção só entram as origens de
  // CORS_ORIGINS (Expo Web e painel admin); o app nativo não depende de CORS.
  const corsOrigins = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins?.length ? corsOrigins : !isProduction,
    credentials: true,
  });
  // Headers de segurança (nosniff, HSTS, frame-ancestors etc.). CORP "cross-origin": o painel
  // e o Expo Web carregam as capas de outra origem. CSP só em produção: o Swagger de dev usa
  // script inline.
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: isProduction ? undefined : false,
    }),
  );
  app.use(cookieParser());
  // Capas enviadas pelo painel: nome por uuid, então o arquivo nunca muda (cache longo).
  // Arquivo inexistente segue para o roteador e vira 404 no formato da API.
  app.use(
    '/uploads/covers',
    express.static(join(uploadRoot(), 'covers'), {
      immutable: true,
      maxAge: '365d',
      index: false,
      dotfiles: 'deny',
    }),
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ limit: '5mb', extended: true }));
  // whitelist descarta campos fora do DTO: impede alterar role, password ou userId pelo corpo.
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
}
