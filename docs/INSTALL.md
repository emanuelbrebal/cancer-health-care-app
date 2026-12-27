# Instalação do OncoMente

Para a equipe técnica que vai hospedar a API e o painel e distribuir o app. Os passos do servidor foram ensaiados em 22/12/2026 a partir de um clone limpo; **HTTPS com domínio e o APK não foram ensaiados**.

## 1. Requisitos

- Git, Docker e Docker Compose v2.
- Para o APK: Node.js 22.22 ou mais novo, npm 10+ e uma conta Expo (EAS).
- Em produção: dois endereços no mesmo domínio (ex.: `api.exemplo.br` e `admin.exemplo.br`) com HTTPS.
- Opcional: chave da Groq (mascote) e conta SMTP ("Esqueci a senha").

## 2. Obter o código e criar o `.env`

```bash
git clone https://github.com/emanuelbrebal/cancer-health-care-app
cd cancer-health-care-app
```

Crie um arquivo `.env` **na raiz** (nunca versione). Gere cada segredo com:

```bash
docker run --rm node:22-alpine node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Para `POSTGRES_PASSWORD`, use só letras e números (ela entra numa URL).

| Variável | Obrigatória | Exemplo | Efeito |
|---|---|---|---|
| `POSTGRES_PASSWORD` | sim | 48 letras e números | Senha do banco |
| `JWT_SECRET` | sim | valor gerado | Assina as sessões; 32+ caracteres |
| `PSEUDONYM_KEY` | sim | outro valor gerado | Pseudônimo dos registros; 32+, diferente do `JWT_SECRET`. **Nunca troque** depois do primeiro uso |
| `VITE_API_URL` | sim, com painel | `https://api.exemplo.br` | Endereço da API gravado no build do painel |
| `CORS_ORIGINS` | sim, com painel | `https://admin.exemplo.br` | Origens web autorizadas |
| `CONSENT_TERM_EFFECTIVE_DATE` | recomendada | `2026-11-16` | Data de vigência do termo, exibida no painel. Use a data real |
| `CONSENT_TERM_VERSION` | não | `1.0` | Versão do termo de consentimento |
| `JWT_ACCESS_TTL` | não | `15m` | Validade do token de acesso |
| `REFRESH_TTL_DAYS` | não | `7` | Validade da sessão |
| `POSTGRES_USER`, `POSTGRES_DB` | não | `postgres`, `oncomente` | Usuário e nome do banco |
| `GROQ_API_KEY` | não | chave da Groq | Sem ela o mascote não responde pela IA |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | não | dados do provedor | Sem eles o e-mail de redefinição não sai |

## 3. Subir

```bash
docker compose -f docker-compose.prod.yml --profile painel up -d --build
docker compose -f docker-compose.prod.yml logs backend
```

O log deve mostrar as migrations aplicadas e `Nest application successfully started`. A API fica na porta 3000 e o painel na 8080.

- [ ] `http://SERVIDOR:3000/` responde `Hello World!`.
- [ ] `http://SERVIDOR:8080/` abre o login.

Para testar na própria máquina, use `VITE_API_URL=http://localhost:3000` e `CORS_ORIGINS=http://localhost:8080`.

## 4. Primeiro administrador

```bash
docker compose -f docker-compose.prod.yml exec backend npm run admin:create
```

O comando pergunta e-mail e senha (12+ caracteres, não aparece na tela). Rodar de novo com o mesmo e-mail não altera nada. Depois, entre no painel com essa conta.

## 5. HTTPS

Coloque um proxy (Caddy, Nginx ou o balanceador do provedor) na frente das portas 3000 e 8080, com HSTS. Feche essas portas para a internet. O painel e a API precisam estar no mesmo domínio: o cookie de sessão é `SameSite=Strict`.

## 6. App Android (APK)

1. Em `apps/mobile/eas.json`, troque `https://api.oncomente.invalid` pela URL da API nos perfis `preview` e `production`. Com o valor provisório o build falha de propósito.
2. Faça o commit (o EAS exige).
3. Na raiz:

```bash
npm ci
cd apps/mobile
npx eas-cli login
npx eas-cli build --profile preview --platform android
```

4. Baixe o APK pelo link do EAS e instale no aparelho (permita fontes desconhecidas).

Para mudar o endereço da API é preciso gerar outro APK.

## 7. Backup e restauração

Faça backup do banco **e** das capas. São dados de saúde (LGPD, art. 11): guarde cifrado e com acesso restrito.

```bash
docker compose -f docker-compose.prod.yml exec -T database pg_dump -U postgres -Fc oncomente > oncomente.dump
docker compose -f docker-compose.prod.yml exec -T backend tar -C /app -czf - uploads > uploads.tar.gz
```

Restaurar (para a API antes):

```bash
docker compose -f docker-compose.prod.yml stop backend
docker compose -f docker-compose.prod.yml exec -T database pg_restore -U postgres -d oncomente --clean --if-exists < oncomente.dump
docker compose -f docker-compose.prod.yml start backend
docker compose -f docker-compose.prod.yml exec -T backend tar -C /app -xzf - < uploads.tar.gz
```

## 8. Atualizar e voltar atrás

```bash
# antes: faça o backup
git pull
docker compose -f docker-compose.prod.yml --profile painel up -d --build
```

As migrations rodam na subida. Não existe migration de volta: para reverter, volte o código para o commit anterior e restaure o backup.

## 9. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| `Defina ... no .env da raiz` | Variável obrigatória vazia |
| API reinicia sem parar | `JWT_SECRET` ou `PSEUDONYM_KEY` curta, ou iguais |
| Build do painel falha | `VITE_API_URL` vazia |
| Painel não mantém o login | Painel e API em domínios diferentes, ou `CORS_ORIGINS` sem a URL do painel |
| Erro 429 | Limite de tentativas (login: 5 por minuto) ou, com `LOGIN_LOCKED`, 5 senhas erradas para o mesmo e-mail (15 minutos; reiniciar a API também libera) |
| App não conecta | APK gerado com outra URL |

## Responsabilidades legais de quem hospeda

Quem opera o sistema é o controlador dos dados (LGPD): nomeie o encarregado e publique o contato, revise a política e os termos antes de abrir ao público, atenda os pedidos dos titulares e avalie a transferência internacional de dados para a Groq.
