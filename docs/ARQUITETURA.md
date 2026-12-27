# Arquitetura do OncoMente

```mermaid
flowchart LR
    M[App móvel<br/>Expo / React Native] -->|HTTPS, JWT| A[API<br/>NestJS]
    W[Painel admin<br/>React + Vite, nginx] -->|HTTPS, cookie HttpOnly| A
    A -->|Prisma| D[(PostgreSQL 15)]
    A --> U[Volume de capas]
    A -->|opcional| G[Groq: mascote]
    A -->|opcional| S[SMTP: redefinição de senha]
```

## Repositório

Monorepo com Lerna e npm workspaces.

| Pasta | Conteúdo |
|---|---|
| `apps/mobile` | App de pacientes e cuidadores |
| `apps/web` | Painel, só para `ADMIN` |
| `apps/backend` | API REST |
| `packages/shared` | Store de autenticação e tipos |

## Módulos da API

| Módulo | Responsabilidade |
|---|---|
| `auth` | Cadastro, login, sessões do app e do painel, redefinição de senha |
| `user` | Contas, suspensão e exclusão |
| `consent` | Consentimento LGPD por finalidade (`HEALTH_DATA`, `AI_MASCOT`, `NOTIFICATIONS`) |
| `media`, `leisures` | Catálogo de livros, filmes, séries e lazer |
| `uploads` | Capas enviadas pelo painel |
| `personal` | Diário e tratamentos |
| `mascot` | Respostas do mascote |
| `mailer`, `prisma` | E-mail e acesso ao banco |

## Dados

O modelo está em `apps/backend/prisma/schema/schema.prisma`. Grupos principais: contas (`User`, `RefreshToken`), consentimento (`ConsentRecord`), saúde (`DailyLog`, `Treatment`, `PatientSupportLog`), catálogo (`Media`, `LeisureActivity`, `Genre`) e trilhas (`DailyLogAudit`, `AdminActionLog`, `UserDeletionLog`).

## Segurança e privacidade

- Senhas com bcrypt; token de acesso curto e refresh rotativo.
- Senha nova com composição mínima e bloqueio de 15 minutos após 5 falhas por e-mail. A contagem fica em memória, como o limite de requisições: mais de uma instância da API exige armazenamento compartilhado.
- Painel: refresh em cookie `HttpOnly; Secure; SameSite=Strict`.
- Rotas de diário, tratamentos e mascote exigem consentimento da finalidade.
- O administrador vê só o necessário de cada conta e não edita dados de terceiros.
- Limite de requisições global; cabeçalhos com `helmet`; documentação Swagger desligada em produção.

## Qualidade

A CI (`.github/workflows/ci.yml`) roda lint, tipos, testes unitários e de ponta a ponta, builds e a subida da imagem da API.
