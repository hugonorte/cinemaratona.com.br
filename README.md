# Cinemaratona

Rede social de filmes: um único app **Nuxt 4** (frontend em `app/`) com a API **GraphQL** numa
*Nuxt Layer* (`layers/api/`), servida em `/api/graphql` na mesma origem do site.

A especificação completa está em [docs/RECONSTRUCAO_BACKEND_NODEJS.md](docs/RECONSTRUCAO_BACKEND_NODEJS.md).

## Requisitos

- Node.js **24** (`.nvmrc`) e pnpm 10
- Docker (MariaDB, Redis, proxy REST do Redis e mock do TMDB)

## Primeiros passos

```bash
pnpm install
docker compose up -d          # MariaDB :3307, Redis :6379, proxy REST :8079, mock do TMDB :4010
pnpm db:migrate               # aplica as migrations no banco de DATABASE_URL
pnpm tmdb:genres              # nomes dos gêneros nos três idiomas (3 chamadas ao TMDB)
pnpm db:seed                  # usuários fictícios: alice@, bruno@, carmen@example.test (senha: senha-dev-123)
pnpm dev                      # http://localhost:3000 — GraphiQL em /api/graphql (dev)
```

O `.env` de desenvolvimento já contém as credenciais do TMDB e as chaves locais (veja
`.env.example` para a lista completa). O `.env` **nunca** vai para o git.

## Scripts

| Script | O que faz |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm preview` | Desenvolvimento, build `node-server` e execução do build |
| `pnpm build:cf` | Build com o preset `cloudflare_module` (Fase 2) |
| `pnpm codegen` | Gera os tipos dos resolvers e o SDL embutido a partir de `schema.graphql` |
| `pnpm db:generate` / `pnpm db:migrate` | Gera migration a partir de `db/schema.ts` / aplica as migrations |
| `pnpm db:seed` / `pnpm tmdb:genres` | Dados fictícios de dev / sincroniza nomes de gêneros |
| `pnpm test` (`test:unit`, `test:integration`) | Vitest: unitários e integração contra MySQL e Redis reais |
| `pnpm test:e2e` | Compila, sobe o app com TTL de access curto e roda o Cypress (`--skip-build`, `--spec`) |
| `pnpm test:e2e:cf` | Job de portabilidade: build Workers no `wrangler dev` + specs de API |
| `pnpm test:e2e:open` | Cypress interativo |
| `pnpm typecheck` | `nuxt typecheck` (vue-tsc) |

Os testes de integração usam o banco `cinemaratona_test` (apagado a cada execução) e um mock do
TMDB em processo; o E2E usa `cinemaratona_e2e` e o mock do Docker. Nenhum teste chama a API real.

## Arquitetura (resumo)

```
app/                     frontend Nuxt (/, /login, /perfil/{username}; /me redireciona ao próprio perfil)
i18n/locales/            mensagens pt-BR (padrão), en-US, es-ES
layers/api/              backend
  server/api/graphql.ts  rota /api/graphql (Yoga), CSRF, Origin, limite de corpo
  server/routes/up.get.ts health check (/up e /up?deep=1)
  server/middleware/auth.ts sessão por cookie, refresh transparente, idioma da requisição
  server/graphql/        schema.graphql, resolvers, loaders (DataLoader), erros, Yoga
  server/services/       regras de negócio (auth, filmes/TMDB, listas, reviews, visibilidade)
  server/db/             schema Drizzle e migrations (drizzle-kit)
  server/lib/            env, jwt, senha, cookies, redis, rate limit, ids, idioma, logs
  tests/                 Vitest (unit, integration, helpers)
cypress/                 E2E (api/ e ui/)
tests/mocks/             mock do TMDB (node:http)
scripts/                 migrate, seed, gêneros, E2E, backup
```

Pontos centrais:
- **Filmes no MySQL, por idioma** (seção 0.9): `movie(id)` lê do MySQL; se faltar, uma única
  chamada ao TMDB grava os três idiomas. Lock, cache negativo e rate limit no Redis.
- **Sessão**: JWT em cookies HttpOnly (`cr_at`/`cr_rt` em dev; `__Host-` em produção), refresh com
  rotação e detecção de reuso no Redis, CSRF por header `X-Requested-With: cinemaratona`.
- **Frontend**: o cliente GraphQL (`app/composables/useGraphql.ts`) já envia o header anti-CSRF
  e `X-Locale`, e repassa cookies no SSR. Mensagens de erro são traduzidas por `extensions.code`.
- **Perfil público** (`/perfil/{username}`): `users.username` é único, gerado do nome no
  cadastro (`ana-souza`, `ana-souza-2`...). "Seguir" é num sentido só (`friendships` A→B
  `accepted`): para A, B é amigo; para B, A é seguidor. A visibilidade `friends` exige que os
  dois se sigam. O feed lê `user_activities` (histórico gravado a cada ação); favoritos,
  reviews e feed paginam com `offset`/`limit` (5 por página). Notas vão de 1 a 10.
- **Portabilidade**: o código de `layers/api/server` roda em Node e em Workers. Em Workers, o
  binding `HYPERDRIVE` abre uma conexão por requisição (`db/client.ts`).

## Banco

- Docker: **MariaDB 11.8** (hospedagem compartilhada da Hostinger usa MariaDB).
- **Versão da Hostinger: ainda não confirmada.** O site não tem banco associado; ao criar o banco
  (seção 12.2), rode `SELECT VERSION();`, registre aqui e ajuste a tag em `docker-compose.yml`.

## Backup

`scripts/backup-mysql-to-r2.ts` gera o dump compactado, mas o **envio ao R2 está pendente**: exige
um pacote de assinatura S3 fora da lista aprovada (ou implementação à mão com WebCrypto).
Decisão do desenvolvedor. Teste de restauração: ainda não realizado.

## Pacotes aprovados

Pacotes fora da lista da premissa 0.2.5 aprovados pelo desenvolvedor (o teste
`dependencies.test.ts` lê esta seção). Formato: `` - `nome-do-pacote` — motivo e data ``.

- `sass` — compilador Dart Sass (devDependency) para os estilos `.scss` do frontend; sem Tailwind (regra em `.agents/rules/frontend-styles.md`). Aprovado em 2026-12-12.

## Decisões pendentes

Veja o relatório de entrega (seção 14 da documentação). Em resumo: política de atualização dos
dados de filmes, cadeia de fallback das traduções, renomear `VITE_API_*` para nomes sem o prefixo
`VITE_`, envio do backup ao R2, versão do MariaDB da Hostinger e termos de uso do TMDB.
