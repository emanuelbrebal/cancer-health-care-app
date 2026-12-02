# Roteiro de teste manual — branch `feat/GerenciadorWeb`

Marque cada item ao testar. Onde houver diferença do esperado, anote o passo e o que apareceu.

## 0. Preparar

```bash
npm install                                   # na raiz
cd apps/backend
npx prisma migrate deploy                     # aplica 20261202000000_admin_account_actions
npm run test:e2e                              # Postgres de teste (docker-compose.test.yml) no ar
npm run start:dev
# outro terminal
npm run start:web                             # na raiz; apps/web/.env com VITE_API_URL=http://localhost:3000
```

No `apps/backend/.env`: `CONSENT_TERM_EFFECTIVE_DATE=<data real do termo>` e, se quiser, `UPLOAD_DIR=./uploads`.
Tenha: 1 conta ADMIN (a sua), 1 segunda conta ADMIN, 2 pacientes e 1 cuidador (o seed serve).

- [ ] Todos os e2e passaram (anotar o total).

## 1. Contas (PRD 04)

| # | Passo | Esperado |
|---|---|---|
| 1.1 | Usuários: filtrar **Status: Suspensa** e **Perfil: Cuidador** | Lista e total mudam; URL guarda os filtros |
| 1.2 | Buscar por parte do nome; depois por parte do e-mail; depois pelo e-mail completo | Nome acha; parte do e-mail **não** acha; e-mail completo acha |
| 1.3 | Abrir uma conta pela lista e clicar **Voltar para a lista** | Volta com os mesmos filtros |
| 1.4 | DevTools › Rede › resposta de `/users` | Sem `phone_number`, `birthday`, `profile_picture` |
| 1.5 | Suspender um paciente sem motivo; depois com motivo | Sem motivo: erro no campo. Com motivo: “Conta suspensa…”, status Suspensa, “pelo painel” e motivo visíveis |
| 1.6 | No app (ou Postman), login desse paciente, inclusive aceitando reativar | Recusado com “Esta conta foi suspensa pela equipe do OncoMente…” |
| 1.7 | No painel, **Reativar conta** | “Conta reativada.”; o paciente entra com a mesma senha e encontra o diário |
| 1.8 | Paciente suspende a própria conta pelo app; abrir no painel | Detalhe mostra “pelo próprio titular”, sem motivo; o paciente consegue reativar no login |
| 1.9 | Excluir um paciente: etapa 1 sem motivo; com motivo; etapa 2 com e-mail errado e depois certo | Só avança com motivo; “Excluir” só libera com o e-mail exato; volta à lista com “Conta excluída.” |
| 1.10 | Abrir a sua própria conta e a de outro ADMIN | Sem botões de suspender/excluir, com a explicação |
| 1.11 | Postman: `PATCH /users/<id de outro>` com seu token ADMIN | 403 |

## 2. Privacidade (PRD 05)

| # | Passo | Esperado |
|---|---|---|
| 2.1 | Menu **Privacidade** | Versão e data do termo; contas do app = pacientes + cuidadores (sem ADMIN) |
| 2.2 | Conferir no banco: `SELECT count(*) FROM "User" WHERE role IN ('PATIENT','CAREGIVER');` | Igual ao total da tela (ou “< 5”) |
| 2.3 | Com poucos usuários | Grupos de 1–4 aparecem como “< 5” e o complemento como “oculto” |
| 2.4 | Paciente concede e revoga “Dados de saúde” no app; abrir a conta no painel | Estado atual e **Histórico de mudanças** batem; nenhuma ação de alterar |
| 2.5 | **Registro de exclusões** depois do 1.9 | Linha com data, perfil, motivo e código; sem nome nem e-mail |
| 2.6 | Postman: rotas `/admin/consents/summary`, `/admin/deletions` com token de paciente | 403 |

## 3. Capas

| # | Passo | Esperado |
|---|---|---|
| 3.1 | Novo livro › Capa › enviar um PDF renomeado para `.jpg` | “Envie uma imagem JPEG, PNG ou WebP.” |
| 3.2 | Enviar uma imagem acima de 5 MB | “A imagem pode ter até 5 MB.” |
| 3.3 | Enviar uma foto do celular (paisagem) | Prévia em retrato 2:3, recortada no centro; **Salvar** desabilitado durante o envio |
| 3.4 | Salvar e abrir o item no app | Capa aparece na lista e no detalhe |
| 3.5 | Trocar a capa e salvar | Arquivo antigo some de `apps/backend/uploads/covers/` |
| 3.6 | Inativar e reativar o item | Capa continua |
| 3.7 | Lazer › nova atividade com capa | Prévia 16:9; no app, imagem ocupa a largura |
| 3.8 | Item do seed (capa empacotada) | Campo mostra “Capa empacotada no app”; app continua com a capa local |
| 3.9 | Parar o backend e abrir Lazer no app | Itens com capa enviada mostram a ilustração padrão, sem quebrar |

## 4. Geral

| # | Passo | Esperado |
|---|---|---|
| 4.1 | Navegar por todas as telas com F5 em cada uma | Sessão mantida; cada página carrega |
| 4.2 | `curl -I http://localhost:3000/` | `X-Content-Type-Options: nosniff`, sem `X-Powered-By` |
| 4.3 | (Opcional) `docker compose -f docker-compose.prod.yml --profile painel build` | Backend e painel constroem; `curl -I http://localhost:8080/admin` mostra a CSP |
| 4.4 | (Opcional) `ADMIN_EMAIL=… ADMIN_PASSWORD=… node apps/web/scripts/axe-audit.mjs` | 0 violações |
