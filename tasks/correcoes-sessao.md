# Correções da sessão de check-up (29/12/2026)

Base: `origin/main` @ `9ee2d33`. Planos de origem: `tasks/fixes-manual/` 01, 02 e 03 (branches locais antigas). Commits locais, sem push e sem PR.

## Stage de Execução — Entregáveis

| # | Entregável | Onde | Status |
|---|---|---|---|
| 1 | Datas locais (diário, mascote, calendário, tratamentos), com testes portados para Vitest | branch `fix/DatasLocaisMain` | ✅ |
| 2 | Sync automático de lembretes não desloga com sessão expirada | branch `fix/LembretesSegundoPlano` | ✅ |
| 3 | Memória e limite diário do mascote no servidor; migração aditiva; app sem cópia local | branch `fix/MascotePrivacidade` | ✅ |
| 4 | `/checkup` confere a pasta e orienta no 404 | `painel-projetos`, branch `fix/CheckupPastaE404` | ✅ |

Lembretes já cobertos pela `main` (não duplicados): reconciliação por id, limpeza de avisos antigos, término, edição, exclusão, saída da conta e consentimento.

**Conflito conhecido:** datas × mascote em `Mascot/Chat/index.tsx`. Ficar com a versão do mascote (o trecho de data do limite deixou de existir).

## Stage de Execução — Validação

| Critério | Resultado | Observação |
|---|---|---|
| Datas sem `toISOString()` para "hoje" | ✅ | resta `mascot.service.ts`, que lê `@db.Date` (correto) |
| Lembretes sem agendamento duplicado | ✅ | testes do mobile passam |
| Sem histórico/limite no AsyncStorage | ✅ | só a limpeza das chaves antigas |
| Limite por conta no servidor | ✅ | unitários 120, e2e 94; schema × migrações sem diferença |
| `tsc` | ⚠️ | mobile: 1 erro em `ResetPassword.tsx`, arquivo não alterado |
| Lint | ✅ | 0 erros |

## Pendências

- Teste em aparelho: datas depois das 21h, lembretes com sessão expirada, chat do mascote.
- Textos do mascote são provisórios (revisão jurídica do CESMAC). A versão do termo não mudou: quem já aceitou não vê o texto novo.
- Do plano 03, fora deste corte: retenção por prazo, apagar conversas ao revogar, versão de termo por finalidade, SecureStore no login, botão de contatos na resposta de emergência.
