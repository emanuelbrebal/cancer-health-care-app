# Pendências do Gerenciador Web (`apps/web`)

> Levantamento de 2026-12-02 sobre a `main` @ `dfb38ad` (merge do PR #59, `feat/AdminCatalogo`).
> Fonte de comportamento: `docs/prd-web-admin/` (PRDs 01–05). Planos já escritos em `tasks/`.
> Item sem base no código aparece como **a confirmar**.

## 1. Visão geral

- **Stack:** React 19 + Vite 7 + Tailwind 4 + react-router 8 + Formik/Yup + axios + Zustand (sessão só em memória).
  Monorepo Lerna/npm workspaces; API NestJS + Prisma em `apps/backend`, consumida por `VITE_API_URL`.
- **Sessão:** `POST /auth/web/{login,refresh,logout}` com refresh em cookie `HttpOnly; Secure; SameSite=Strict; Path=/auth/web`,
  header anti-CSRF `X-Requested-With: oncomente-admin`, refresh single-flight (`src/services/http.ts`).
- **Qualidade hoje:** `lint` limpo, `test` 55/55 (Vitest), `build` ok (bundle único de 502 kB).
- **Conclusão estimada:** ~70% do escopo dos PRDs (01, 02 e 03 completos; 04 parcial; 05 e capas não iniciados).

**Os maiores bloqueios**
1. ~~API entrega ao painel telefone, nascimento e foto~~ — resolvido em `fix/AdminUserPrivacy` (S1).
2. ~~ADMIN edita e-mail/dados de qualquer conta~~ — resolvido em `fix/AdminUserPrivacy` (S2).
3. Suspender/reativar conta, motivo da exclusão e PRD 05 (consentimentos) ainda não existem no backend.

## 2. Casos de uso

Legenda: ✅ pronto · 🟡 parcial · ❌ não existe · ⚠️ existe mas não está integrado

| Caso de uso | Estado | Evidência | O que falta |
|---|---|---|---|
| Login só ADMIN, logout, restaurar sessão (F5) | ✅ | `auth-web.controller.ts:31-77`; `src/services/auth.ts` | — |
| Esqueci / redefinir / trocar senha | ✅ | `pages/auth/*`, `pages/account/ChangePasswordPage.tsx`; `auth.controller.ts:59-77` | — |
| Rota protegida com `?next=` sem open redirect | ✅ | `routes/RequireAdmin.tsx`; `routes/paths.ts` (`safeNext`) | — |
| Encerrar após 30 min sem interação | ✅ | `hooks/useInactivityLogout.ts` | — |
| Livros/filmes/séries: listar (filtros, paginação no servidor), criar, editar (diff), inativar, reativar | ✅ | `ContentListPage.tsx`, `MediaEditPage.tsx`; `media/admin/admin-media.controllers.ts` | — |
| Gêneros por tipo: CRUD + reativar | ✅ | `GenresPage.tsx`; `media/genres/genres.controller.ts` | — |
| Lazer: listar, criar, editar, inativar, reativar | ✅ | `LeisureFormPage.tsx`; `leisures/admin-leisures.controller.ts` | — |
| Capa da mídia/lazer por upload | ❌ | campo texto `image_path` em `MediaEditPage.tsx:368`; plano `tasks/admin-capas.md` | endpoint de upload + `sharp`, campo de arquivo, app híbrido |
| Usuários: lista com e-mail mascarado | 🟡 | `UsersListPage.tsx:50-61` (filtro/paginação no cliente, `limit` 500) | busca/filtros por status e paginação no servidor (W04-2, R4) |
| Usuários: detalhe somente leitura | 🟡 | `UserDetailPage.tsx:95-104` | status, data de suspensão, "mostrar e-mail" (W04-3) |
| Suspender / reativar conta | ⚠️ | botão "Em breve" em `UserDetailPage.tsx:112-116`; sem rota no backend | `POST /admin/users/:id/{suspend,reactivate}` + tela (W04-4/5) |
| Excluir conta (2 etapas, digitar e-mail) | 🟡 | `UserDetailPage.tsx`; `user.controller.ts:80-86`, `user.service.ts:75` | motivo obrigatório (W04-6, P11) |
| Trilha das ações do admin (suspender, reativar, excluir) | ❌ | sem registro em `user.service.ts:75-90` | registro pseudonimizado (W04 crit. 6) |
| Privacidade: agregados de consentimento, exclusões | ❌ | sem `/admin/consents/*`; plano `tasks/admin-privacidade.md` | PRD 05 inteiro |
| KPIs, auditoria geral, mascote, mensagens diárias, meses de conscientização, logs de emergência | ❌ | listados em `tasks/tcc-final/03-web-admin.md`; **fora** do escopo dos PRDs (`docs/prd-web-admin/README.md`) | **a confirmar comigo** se entram no TCC |

## 3. Integração frontend ↔ backend

- [x] Todas as chamadas de `src/services/{auth,content,users}.ts` têm rota correspondente no backend (conferido contra os controllers).
- [ ] **P1 · M** — `GET /users` sem `status`, `search`, `page`: o painel baixa até 500 contas e filtra no cliente (`user.controller.ts:34-39`).
- [ ] **P1 · P** — `DELETE /users/:id` não aceita `reason`, embora `UsersService.remove(id, reason?)` exista (`user.controller.ts:82`).
- [x] **P1 · P** — Lista e detalhe de usuários usam o tipo `ManagedUser` (sem telefone, nascimento e foto; com `status` e `suspendedAt`) — feito com o S1.
- Endpoints do backend sem tela no painel: `consents/*`, `daily-logs/*`, `personal/treatments/*`, `ai-support/*` — **correto**, são do app (o PRD proíbe dados de saúde no painel).

## 4. Rotas e telas

- [x] Rotas `/admin/*` todas sob `RequireAdmin`; rota desconhecida → `NotFoundPage` dentro do layout, fora dele → login.
- [x] Telas com loading, erro e vazio (listas, formulários, detalhe); axe 0 violações em 18 telas (`tasks/web-admin-validacao.md`).
- [ ] **P1 · M** — Menu sem "Privacidade" (PRD 05) e detalhe de conta sem seção de consentimentos — chegam com o PRD 05.
- [ ] **P2 · P** — Ilustração do login ainda é ícone Lucide (D13, `tasks/gerenciador-web.md`).
- [ ] **P2 · P** — Bundle único de 502 kB: `lazy()` por rota nas páginas de conteúdo e usuários.

## 5. Segurança e LGPD

| # | Achado | Severidade | Evidência | Correção sugerida | Prioridade |
|---|---|---|---|---|---|
| S1 ✅ | Painel recebe telefone, nascimento, foto (base64 até 2 MB) e e-mail completo de **todas** as contas; o front só não exibe. Fere W04-1/W04-3 e a minimização (LGPD art. 6º, III) | Alta | `user/user.mapper.ts:4-16` usado em `user.controller.ts:38,64` | `AdminUserMapper` (id, nome, e-mail, role, pronome, status, suspendedAt, createdAt) nas rotas de admin; manter o mapper atual para o dono da conta | **P0 · P** |
| S2 ✅ | ADMIN altera nome, **e-mail** e telefone de qualquer conta. Com "Esqueci a senha" no e-mail trocado, um admin comprometido toma a conta de um paciente | Alta | `user.controller.ts:67-77` (`req.user.role !== 'ADMIN'`) | `PATCH /users/:id` só para o próprio titular; o mobile já usa o próprio id (`OnboardingForm/index.tsx:87`) | **P0 · P** |
| S3 | API sem headers de segurança (sem `helmet`: `X-Content-Type-Options`, `Strict-Transport-Security` etc.) | Média | `bootstrap/configure-app.ts`; `helmet` ausente em `apps/backend/package.json` | `app.use(helmet())` em `configureApp` + e2e | P1 · P |
| S4 | Painel sem forma de deploy definida: não há serviço web no `docker-compose.prod.yml` nem config de hosting com CSP, `X-Frame-Options`/`frame-ancestors` e fallback SPA | Média | `docker-compose.prod.yml`; `docs/release/06-deploy-checklist.md:56` | `Dockerfile` nginx servindo `dist/` com CSP (`default-src 'self'; connect-src <API>`), `frame-ancestors 'none'` e `try_files … /index.html` | P1 · M |
| S5 | Papel e status vêm do JWT: conta excluída ou rebaixada segue com acesso até o token expirar (≤ 15 min) | Baixa | `auth/strategies/jwt.strategy.ts` (`validate`), `roles.guard.ts` | aceitável com TTL de 15 min; rever ao fazer W04-4 (suspensão já revoga refresh) | P2 · P |
| S6 | Exclusão/suspensão pelo admin sem trilha de quem fez e por quê | Média | `user.service.ts:75-90` | registro pseudonimizado (autor, alvo por `PSEUDONYM_KEY`, motivo, data) — `tasks/admin-contas.md` pergunta 2 | P1 · M |
| S7 | `npm audit`: `cross-spawn` (crítica) e `js-yaml` (alta) | Baixa | via `eslint` (dev), não vão para o bundle | `npm audit fix` na raiz | P2 · P |

**O que já está bem resolvido (mantido como evidência para a banca)**
- [x] Access token só em memória; refresh em cookie `HttpOnly`/`SameSite=Strict`/`Path=/auth/web`, rotativo, revogado no logout (`auth-web.controller.ts`, `session.service.ts`).
- [x] CSRF: `SameSite=Strict` + header obrigatório (`guards/admin-web-client.guard.ts`); CORS com `credentials` só para `CORS_ORIGINS` em produção (`configure-app.ts:15-20`).
- [x] Login web recusa não-ADMIN no servidor e revoga a sessão emitida (`auth.service.ts:94-118`); rate limit global + 5/min no login.
- [x] Escrita de mídia, lazer e gêneros com `JwtAuthGuard + RolesGuard + @Roles(ADMIN)`; `ValidationPipe({ whitelist: true })` descarta `role`/`password` no corpo.
- [x] Diário e tratamentos filtrados pelo dono e com `ConsentGuard` (`daily-logs.service.ts:65-78`); o painel não tem rota para eles.
- [x] `?next=` só aceita `/admin…` (`routes/paths.ts`, `safeNext`); nenhum `dangerouslySetInnerHTML`, `localStorage` ou `console` com token em `apps/web/src`.
- [x] Produção recusa `JWT_SECRET`/`PSEUDONYM_KEY` fracos (`main.ts`); Swagger só fora de produção; nenhum `.env` versionado.

## 6. Correções aplicadas

- [x] `apps/web/vite.config.ts` — o build de produção falha sem `VITE_API_URL`. Antes, o fallback de `src/services/http.ts` gerava em silêncio um painel apontando para `http://localhost:3000`. Verificado: sem a variável → erro claro; com `VITE_API_URL=https://api.exemplo.br` → URL no bundle; `lint` e `test` (55/55) seguem verdes.
- [x] `apps/web/README.md` — linha do `build` avisa da exigência.

**Branch `fix/AdminUserPrivacy` (P0)**
- [x] S1 — `apps/backend/src/user/admin-user.mapper.ts` (novo): `GET /users` e `GET /users/:id` de outra conta devolvem só id, nome, e-mail, perfil, pronome, status, suspendedAt e createdAt. O titular segue recebendo o próprio perfil completo. No web, tipo `ManagedUser` em `src/types/user.ts`.
- [x] S2 — `apps/backend/src/user/user.controller.ts`: `PATCH /users/:id` só para o titular (o ADMIN recebe 403).
- [x] Testes: `src/user/user.controller.spec.ts` (6 unitários, passando) e `test/admin-user-privacy.e2e-spec.ts` (5 e2e, **ainda não rodados**: o ambiente de análise não baixa os motores do Prisma — rodar `npm run test:e2e -w backend` localmente).

## 7. Plano de ataque

**P0 — antes de apresentar o painel**
- [x] S1 · `AdminUserMapper` nas rotas de admin + `ManagedUser` no front (P)
- [x] S2 · `PATCH /users/:id` só para o titular (P)
- [ ] Rodar `npm run test:e2e -w backend` localmente para confirmar `admin-user-privacy.e2e-spec.ts`

**P1 — para dar o painel como concluído**
- [ ] `tasks/admin-contas.md` — suspender/reativar, status, motivo, filtros no servidor, trilha (S6) (M). Responder antes as 2 perguntas bloqueadoras do plano.
- [ ] `tasks/admin-capas.md` — capas por upload (M).
- [ ] `tasks/admin-privacidade.md` — PRD 05 (M). Responder as 2 perguntas bloqueadoras.
- [ ] S3 `helmet` na API (P) e S4 deploy do painel com headers (M).
- [ ] Documentação desatualizada: `docs/requisitos-implementados.md:81-87` diz "painel web ainda não entregue / RF-W03 Especificado"; `docs/prd-web-admin/README.md:3` e `tasks/tcc-final/03-web-admin.md:3` ainda descrevem o template do Vite (P).
- [ ] Manual de uso do painel: `docs/manual-de-uso.md` só cobre o app; plano `tasks/manual-de-uso.md` (M).

**P2 — melhoria**
- [ ] S5 revalidar papel/status por requisição (P) · S7 `npm audit fix` (P) · code splitting (P) · ilustração do login D13 (P).
- [ ] **A confirmar comigo:** KPIs, auditoria geral, mascote, mensagens diárias, meses de conscientização e logs de emergência entram no TCC ou ficam fora, como dizem os PRDs?
