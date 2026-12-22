# API do OncoMente

Especificação completa em [`openapi.json`](openapi.json). Em desenvolvimento, o Swagger fica em `http://localhost:3000/api`.

Autenticação: `Authorization: Bearer <access_token>`, obtido em `POST /auth/login`.

| Método | Rota | Acesso |
|---|---|---|
| GET | `/` | público |
| POST | `/auth/register` | público |
| POST | `/auth/login` | público |
| POST | `/auth/refresh` | público |
| POST | `/auth/logout` | público |
| PATCH | `/auth/change-password` | autenticado |
| POST | `/auth/forgot-password` | público |
| POST | `/auth/reset-password` | público |
| POST | `/auth/web/login` | painel (cabeçalho `X-Requested-With`) |
| POST | `/auth/web/refresh` | painel (cabeçalho `X-Requested-With`) |
| POST | `/auth/web/logout` | painel (cabeçalho `X-Requested-With`) |
| GET | `/users` | ADMIN |
| POST | `/users/me/suspend` | autenticado |
| DELETE | `/users/me` | autenticado |
| GET | `/users/{id}` | titular ou ADMIN |
| PATCH | `/users/{id}` | só o titular |
| DELETE | `/users/{id}` | ADMIN |
| POST | `/admin/users/{id}/suspend` | ADMIN |
| POST | `/admin/users/{id}/reactivate` | ADMIN |
| POST | `/books` | ADMIN |
| GET | `/books` | público |
| GET | `/books/{id}` | público |
| PATCH | `/books/{id}` | ADMIN |
| DELETE | `/books/{id}` | ADMIN |
| POST | `/movies` | ADMIN |
| GET | `/movies` | público |
| GET | `/movies/{id}` | público |
| PATCH | `/movies/{id}` | ADMIN |
| DELETE | `/movies/{id}` | ADMIN |
| POST | `/series` | ADMIN |
| GET | `/series` | público |
| GET | `/series/{id}` | público |
| PATCH | `/series/{id}` | ADMIN |
| DELETE | `/series/{id}` | ADMIN |
| GET | `/genres` | público |
| POST | `/genres` | ADMIN |
| PATCH | `/genres/{id}` | ADMIN |
| DELETE | `/genres/{id}` | ADMIN |
| GET | `/admin/genres` | ADMIN |
| PATCH | `/admin/genres/{id}/reactivate` | ADMIN |
| GET | `/admin/books` | ADMIN |
| GET | `/admin/books/{id}` | ADMIN |
| PATCH | `/admin/books/{id}/reactivate` | ADMIN |
| GET | `/admin/movies` | ADMIN |
| GET | `/admin/movies/{id}` | ADMIN |
| PATCH | `/admin/movies/{id}/reactivate` | ADMIN |
| GET | `/admin/series` | ADMIN |
| GET | `/admin/series/{id}` | ADMIN |
| PATCH | `/admin/series/{id}/reactivate` | ADMIN |
| POST | `/leisures` | ADMIN |
| GET | `/leisures` | público |
| GET | `/leisures/{id}` | público |
| PATCH | `/leisures/{id}` | ADMIN |
| DELETE | `/leisures/{id}` | ADMIN |
| GET | `/admin/leisures` | ADMIN |
| GET | `/admin/leisures/{id}` | ADMIN |
| PATCH | `/admin/leisures/{id}/reactivate` | ADMIN |
| POST | `/daily-logs` | autenticado + consentimento de saúde |
| GET | `/daily-logs` | autenticado + consentimento de saúde |
| GET | `/daily-logs/search` | autenticado + consentimento de saúde |
| GET | `/daily-logs/report/pdf` | autenticado + consentimento de saúde |
| GET | `/daily-logs/{id}` | autenticado + consentimento de saúde |
| PATCH | `/daily-logs/{id}` | autenticado + consentimento de saúde |
| DELETE | `/daily-logs/{id}` | autenticado + consentimento de saúde |
| POST | `/personal/treatments` | autenticado + consentimento de saúde |
| GET | `/personal/treatments` | autenticado + consentimento de saúde |
| GET | `/personal/treatments/{id}` | autenticado + consentimento de saúde |
| PATCH | `/personal/treatments/{id}` | autenticado + consentimento de saúde |
| DELETE | `/personal/treatments/{id}` | autenticado + consentimento de saúde |
| POST | `/ai-support/ask` | autenticado + consentimento do mascote |
| GET | `/ai-support/context` | autenticado + consentimento do mascote |
| GET | `/consents` | autenticado |
| GET | `/consents/history` | autenticado |
| PUT | `/consents/{purpose}` | autenticado |
| GET | `/admin/consents/summary` | ADMIN |
| GET | `/admin/users/{id}/consents` | ADMIN |
| GET | `/admin/deletions` | ADMIN |
| POST | `/admin/uploads/cover` | ADMIN |
