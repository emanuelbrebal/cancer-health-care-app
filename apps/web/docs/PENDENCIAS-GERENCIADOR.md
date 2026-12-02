# Pendências do Gerenciador Web (`apps/web`)

> Levantamento inicial: 2026-12-02 sobre a `main` @ `dfb38ad`. Atualizado no mesmo dia, depois das entregas da
> branch `feat/GerenciadorWeb` (contém `docs/PendenciasGerenciador`, `fix/AdminUserPrivacy` e `feat/AdminContas`).
> Fonte de comportamento: `docs/prd-web-admin/` (PRDs 01–05). Roteiro de teste: [`ROTEIRO-TESTE-MANUAL.md`](ROTEIRO-TESTE-MANUAL.md).

## 1. Visão geral

- **Stack:** React 19 + Vite 7 + Tailwind 4 + react-router 8 + Formik/Yup + axios + Zustand (sessão só em memória).
  API NestJS + Prisma em `apps/backend`, consumida por `VITE_API_URL`. Deploy: `apps/web/Dockerfile` (nginx).
- **Conclusão estimada:** escopo dos PRDs 01–05 implementado, mais capas por upload. Falta **rodar os e2e** e o
  **teste manual**, que não puderam ser feitos no ambiente de análise (ver seção 6).
- **Verificado no ambiente de análise:** backend 93 testes unitários, web 68, typecheck dos 3 apps, lint, build;
  telas novas fotografadas com API simulada, 0 violações axe e 0 erros de CSP servidas pelo nginx do painel.

**Bloqueios que restam**
1. Rodar `npm run test:e2e -w backend` e o roteiro manual (nada disso rodou: o ambiente não baixa os motores do Prisma).
2. Decidir o escopo dos módulos fora dos PRDs (seção 7).

## 2. Casos de uso

Legenda: ✅ pronto · 🟡 parcial · ❌ não existe

| Caso de uso | Estado | Evidência |
|---|---|---|
| Login só ADMIN, logout, F5, 30 min de inatividade, esqueci/redefinir/trocar senha | ✅ | `pages/auth/*`, `pages/account/*`; `auth-web.controller.ts` |
| Livros, filmes, séries e lazer: listar (filtros e paginação no servidor), criar, editar, inativar, reativar | ✅ | `pages/content/*`; `media/admin`, `leisures` |
| Gêneros por tipo | ✅ | `GenresPage.tsx` |
| Capa por upload (2:3 ou 16:9, WebP, ≤ 5 MB) | ✅ | `features/content/CoverField.tsx`; `src/uploads/*`; mobile `MediaImage.tsx` |
| Contas: lista com status, busca e filtros no servidor | ✅ | `UsersListPage.tsx`; `UsersService.listForAdmin` |
| Contas: detalhe com status, origem e motivo da suspensão, consentimentos | ✅ | `UserDetailPage.tsx` |
| Suspender e reativar conta (motivo; só ADMIN reativa) | ✅ | `admin-users.controller.ts`; login → `403 ACCOUNT_SUSPENDED_BY_ADMIN` |
| Excluir conta (motivo + e-mail digitado) | ✅ | `UserDetailPage.tsx`; `AdminAccountActionDto` |
| Trilha das ações do painel | ✅ (sem tela) | tabela `admin_action_logs` |
| Privacidade: agregados por finalidade e versão, supressão < 5, vigência do termo, registro de exclusões | ✅ | `pages/privacy/PrivacyPage.tsx`; `consent/admin-privacy.*` |
| KPIs, auditoria geral, mascote, mensagens diárias, meses de conscientização, logs de emergência | ❌ | fora dos PRDs; **a confirmar com você** (seção 7) |

## 3. Integração frontend ↔ backend

- [x] Todas as chamadas de `src/services/*` têm rota no backend e estão no Postman.
- [x] `GET /users` paginado (`{ items, total, page, limit }`, limit ≤ 100) e sem telefone, nascimento ou foto.
- [x] `DELETE /users/:id` exige `{ reason }`; `POST /admin/users/:id/{suspend,reactivate}`.
- [x] `GET /admin/consents/summary`, `GET /admin/users/:id/consents`, `GET /admin/deletions`.
- [x] `POST /admin/uploads/cover?kind=` e estáticos em `/uploads/covers/*`.
- Rotas do app sem tela no painel (`consents/*` do titular, diário, tratamentos, mascote): correto, o PRD proíbe.

## 4. Rotas e telas

- [x] Rotas `/admin/*` sob `RequireAdmin`; páginas carregadas sob demanda (bundle principal 449 kB, sem aviso).
- [x] Loading, erro e vazio nas telas novas; axe 0 violações (lista, detalhe, modais, privacidade, formulários com capa).
- [ ] **P2 · P** — Ilustração do login ainda é ícone Lucide (D13).
- [ ] **P2 · P** — Sem tela para consultar a trilha `admin_action_logs` (fora do PRD).
- [x] **P2 · P** — Capas órfãs (enviadas e nunca salvas): `CoverJanitor` apaga, uma vez por dia em produção, as com mais de 24 h que nenhum item usa (inclusive inativos).

## 5. Segurança e LGPD

| # | Achado | Situação |
|---|---|---|
| S1 | Painel recebia telefone, nascimento e foto de todas as contas | ✅ `AdminUserMapper` |
| S2 | ADMIN editava e-mail de terceiros (tomada de conta via "Esqueci a senha") | ✅ `PATCH /users/:id` só do titular |
| S3 | API sem headers de segurança | ✅ `helmet` (CORP `cross-origin` para as capas; CSP só em produção, por causa do Swagger de dev) |
| S4 | Painel sem forma de deploy nem headers | ✅ `apps/web/Dockerfile` + nginx com CSP, `frame-ancestors 'none'`, nosniff; serviço `web` (perfil `painel`) |
| S5 | Papel e status vêm do JWT: conta suspensa ou excluída segue com acesso por até 15 min | 🟡 aceito (TTL 15 min, refresh revogado na hora); rever se a banca questionar |
| S6 | Suspensão e exclusão sem trilha | ✅ `admin_action_logs` |
| S7 | `npm audit` | 🟡 patches aplicados, `sharp` 0.35.6 e `nodemailer` 10 (e-mail de redefinição conferido num SMTP local). Resta **`prisma` 6 → 7** (versão maior, muda a forma de conectar ao banco; testar com calma) |
| S8 | `package-lock.json` do backend e do web dessincronizados: o `npm ci` do Dockerfile falhava na `main` | ✅ regenerados e conferidos com `npm ci` isolado |

Já estava bem resolvido (evidência para a banca): access token só em memória; refresh em cookie
`HttpOnly`/`SameSite=Strict`/`Path=/auth/web`, rotativo; CSRF por header obrigatório; CORS restrito em produção;
login web recusa não-ADMIN; rate limit; `ValidationPipe({ whitelist: true })`; diário e tratamentos filtrados pelo
dono e com `ConsentGuard`; `?next=` só aceita `/admin…`; segredos fracos recusados em produção.

## 6. O que precisa rodar na sua máquina

- [ ] `npx prisma migrate deploy` em `apps/backend` (migration `20261202000000_admin_account_actions`; aplicada
      com sucesso num Postgres zerado junto com as anteriores, via `psql`).
- [ ] `npm run test:e2e -w backend`. Novos: `admin-user-privacy`, `admin-account-actions`, `admin-privacy`,
      `admin-cover-upload`; alterado: `admin-user-removal` (DELETE agora envia motivo).
- [ ] `CONSENT_TERM_EFFECTIVE_DATE` no `.env` do backend com a data **real** de vigência do termo (o `.env.example`
      traz `2026-11-16`, data da migration de consentimento, só como exemplo).
- [ ] Roteiro manual: [`ROTEIRO-TESTE-MANUAL.md`](ROTEIRO-TESTE-MANUAL.md).
- [ ] App mobile: abrir Lazer com um item que tenha capa enviada pelo painel (o mobile só foi checado com `tsc` e lint).

## 7. A confirmar com você

- KPIs, auditoria geral, configuração do mascote, mensagens diárias, meses de conscientização e logs de emergência
  estão em `tasks/tcc-final/03-web-admin.md`, mas fora dos PRDs. Entram no TCC ou ficam fora?
- O painel não oferece suspender nem excluir contas ADMIN (o backend aceita, protegendo o último ADMIN ativo).
  Manter assim?

## 8. Correções aplicadas (histórico)

Branch `feat/GerenciadorWeb`, em ordem: build exige `VITE_API_URL` · S1 e S2 · contas (migration, ações, trilha,
filtros, telas) · privacidade (API, página, consentimentos no detalhe) · capas (upload, troca, campo no painel,
app híbrido) · `helmet` · lockfiles · Docker/nginx do painel · bundle por página · patches de dependências ·
mensagem de conta suspensa no login do app · manuais do painel · documentação de estado.
