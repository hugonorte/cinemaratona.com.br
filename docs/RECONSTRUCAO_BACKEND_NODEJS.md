# Reconstrução do backend Cinemaratona em Node.js (app único Nuxt)

> **Para quem é este documento:** um agente de código que vai reconstruir, do zero, o backend do Cinemaratona em Node.js + GraphQL, substituindo o backend atual em Laravel + Lighthouse. O backend será a **camada de API de um único app Nuxt**, que também vai conter o frontend.
>
> **Como usar:** execute as etapas na ordem. Cada etapa tem **critérios de aceite**; não avance enquanto eles não passarem. As seções 1 a 3 são referência (o que existe hoje e o que muda). As seções 4 em diante são o passo a passo.

---

## 0. Contexto, premissas e decisões já tomadas

### 0.1 O produto

Cinemaratona é uma rede social de filmes. O usuário registra filmes assistidos, monta uma lista de "quero assistir", avalia filmes (nota + texto opcional) e se conecta com amigos. Os dados dos filmes vêm da API do **TMDB** e ficam guardados no **MySQL** depois da primeira consulta (regra de negócio central, seção 0.9).

### 0.2 Premissas de desenvolvimento (obrigatórias, sem exceção)

1. **TDD (Test-Driven Development).** Nenhum código de produção é escrito antes de um teste que falha. Ciclo Red → Green → Refactor em toda funcionalidade e toda correção de bug. Vale para backend e para frontend.
2. **Vitest para os testes de backend.** É o executor de testes do ecossistema Vite, integrado ao Nuxt por `@nuxt/test-utils`. Cobre testes unitários (services, bibliotecas) e de integração (API GraphQL contra MySQL e Redis reais).
3. **Cypress para os testes E2E.** Cobre os fluxos completos pelo navegador e pela API HTTP do app em execução: cookies, autenticação, proteção CSRF e, conforme as telas forem criadas, os fluxos de interface.
4. **Node.js 24.** É a versão usada em desenvolvimento, nos testes, no CI e em produção. Fixe-a em `package.json` (campo `engines`) e num arquivo `.nvmrc`.
5. **Evitar ao máximo a instalação de pacotes npm.** Somente os pacotes da lista abaixo podem ser instalados sem consulta. **Para qualquer outro pacote, o agente deve parar e perguntar ao desenvolvedor antes de instalar**, explicando para que serve e qual alternativa sem pacote foi considerada. A regra vale para dependências diretas (`dependencies` e `devDependencies`); as dependências que esses pacotes trazem consigo não precisam de consulta.

| Pacote | Uso |
|---|---|
| `nuxt`, `typescript`, `vue-tsc` | Framework e checagem de tipos (`nuxi typecheck`) |
| `graphql`, `graphql-yoga` | Servidor GraphQL |
| `@escape.tech/graphql-armor` | Limites de segurança das queries |
| `dataloader` | Consultas em lote |
| `drizzle-orm`, `drizzle-kit`, `mysql2` | Banco de dados e migrations |
| `jose` | JWT |
| `bcryptjs` | Hash de senha |
| `@upstash/redis`, `@upstash/ratelimit` | Redis e rate limit |
| `zod` | Validação |
| `@graphql-codegen/cli`, `@graphql-codegen/typescript`, `@graphql-codegen/typescript-resolvers` | Tipos gerados do schema para o servidor |
| `vitest`, `@nuxt/test-utils` | Testes de backend |
| `cypress` | Testes E2E |
| `@nuxtjs/i18n` | Internacionalização do frontend (`pt-BR`, `en-US`, `es-ES`) |
| `wrangler` | Build e testes do preset Cloudflare (Fase 2 e job de portabilidade) |

Consequências práticas desta regra:
- **UUIDv7** é implementado em `lib/ids.ts` com `crypto.getRandomValues` (cerca de 15 linhas), sem pacote.
- **Cookies** usam as funções nativas do H3/Nitro (`getCookie`, `setCookie`, `deleteCookie`), sem plugin.
- **Limite de concorrência** nas chamadas ao TMDB é implementado à mão, sem pacote.
- O **mock do TMDB** para testes usa o módulo nativo `node:http`.
- O script que sobe o app e roda o Cypress é um script próprio em `scripts/`, sem pacote auxiliar.
- **Lint:** não há pacote de lint aprovado. Se o agente julgar necessário, pergunte ao desenvolvedor.
- Tipos gerados para o frontend (*client preset* do codegen) e o envio de backups ao R2 (seção 12.5) dependem de pacotes que **não estão na lista**: pergunte antes.

A seção 11 detalha como as premissas de teste se aplicam.

### 0.3 Arquitetura: um único app Nuxt

- **Um repositório, um app Nuxt, um deploy.** O frontend fica em `app/`. O backend fica numa **camada do Nuxt** (*Nuxt Layer*) em `layers/api/`, com código, testes e migrations próprios, isolado do frontend.
- A API GraphQL é servida pelo próprio Nuxt (motor Nitro) em **`/api/graphql`**, na **mesma origem** do site.
- O SSR do Nuxt e os services do backend rodam no mesmo processo.
- Se um dia for preciso separar a API num app próprio, a camada `layers/api` é extraída sem reescrita.

Motivos da escolha (registrados para não serem revistos sem motivo novo):
- O plano Hostinger divide CPU e RAM entre 15 sites: **um processo Node**, não dois.
- Mesma origem: sem CORS, sem subdomínio `api.`, autenticação por cookie HttpOnly que funciona no SSR.
- Na Fase 2, vira **um único Worker** na Cloudflare.

### 0.4 Stack obrigatória

| Item | Decisão | Motivo |
|---|---|---|
| Linguagem | **TypeScript** (strict) em **Node.js 24** | Premissa 0.2; a Hostinger suporta Node 18–24 |
| Framework | **Nuxt** (versão estável atual), com a API numa **Nuxt Layer** | Um app, um deploy; o Nitro compila para Node (Hostinger) e para Cloudflare Workers trocando só o *preset* |
| GraphQL | **GraphQL Yoga**, schema-first (arquivo `.graphql`), montado numa rota do Nitro | Roda em Node e em Workers; o schema atual já é SDL |
| Tipos | **GraphQL Code Generator** (tipos dos resolvers e das operações do frontend) | Resolver ou query incompatível com o schema não compila |
| Banco | **MySQL** via **Drizzle ORM** + driver **`mysql2`**; migrations com **drizzle-kit** | Leve, roda em Workers (via Hyperdrive) e fala MySQL/MariaDB/TiDB |
| Autenticação | **JWT** com a biblioteca **`jose`**, transportado em **cookies HttpOnly** | Usa WebCrypto (Node e Workers); cookies permitem SSR autenticado |
| Hash de senha | **`bcryptjs`** | JS puro (roda em Workers), compatível com os hashes bcrypt do Laravel |
| Dados dos filmes | **Tabelas `movies` e `movie_translations` no MySQL**, preenchidas a partir do TMDB na primeira consulta, nos três idiomas | Regra de negócio central (seção 0.9) |
| Internacionalização | **`@nuxtjs/i18n`** no frontend; idioma resolvido por requisição no backend (seção 8.1) | `pt-BR` (padrão), `en-US`, `es-ES` |
| Estado efêmero | **Redis** via **`@upstash/redis`** (HTTP/REST): sessões (refresh tokens), rate limit, locks e cache negativo do TMDB | Funciona em Node e Workers sem conexão TCP persistente. **Não guarda dados de filmes** |
| Rate limit | **`@upstash/ratelimit`** | Usa o mesmo Redis |
| Validação | **`zod`** | Inputs dos resolvers e variáveis de ambiente |
| Limites de segurança GraphQL | **`@escape.tech/graphql-armor`** | Profundidade, aliases, custo, tokens |
| Lotes / N+1 | **`dataloader`** | Um loader por requisição |
| IDs | **UUIDv7**, implementado em `lib/ids.ts` sem pacote | Ordenável por tempo, gerado na aplicação, portável para qualquer banco |
| Testes de backend | **Vitest** + **`@nuxt/test-utils`**, contra MySQL e Redis reais em Docker | Premissa 0.2 |
| Testes E2E | **Cypress** | Premissa 0.2 |
| Gerenciador de pacotes | **pnpm** | |
| Borda / CDN / DNS | **Cloudflare** | Fase 1: DNS + proxy + WAF. Fase 2: Workers + Hyperdrive |

Use as versões estáveis mais recentes compatíveis com Node 24 e **fixe-as** no `package.json`. Qualquer pacote fora da lista da premissa 0.2.5 exige consulta ao desenvolvedor.

### 0.5 Onde o app roda (fases de infraestrutura)

| Fase | App Nuxt (SSR + API) | Banco | Redis |
|---|---|---|---|
| **1 (agora)** | Hostinger Premium, app Node.js, preset `node-server` | MySQL da própria Hostinger | Upstash (REST) |
| **2 (quando escalar)** | Cloudflare Workers, preset `cloudflare_module` | MySQL da Hostinger via **Hyperdrive** | Upstash (REST) |
| **3 (quando o banco não couber)** | Cloudflare Workers | **MySQL-compatível fora da Hostinger** (ex.: TiDB Cloud) | Upstash (REST) |

**Este documento implementa a Fase 1**, mas todo o código de servidor deve rodar sem alteração nas Fases 2 e 3. A seção 12 descreve as migrações.

Dados reais do plano Hostinger (consultados em 12/12/2026):
- Plano Premium com **15 sites dividindo os mesmos recursos** de CPU, RAM e processos.
- **Limite de 3 GB por banco MySQL.**
- **O Premium não oferece backup manual sob demanda** (só Business para cima). Por isso a seção 12.5 cria backup próprio.
- O domínio `cinemaratona.com.br` já existe no plano como site comum, **sem banco associado**: não há dados de produção para migrar.

### 0.6 Outras regras do projeto que continuam valendo

Estas vêm de `.agents/rules/` no repositório Laravel:

1. **Nenhum segredo no código ou no git.** Tudo vem de variáveis de ambiente. O `.env` fica no `.gitignore`; só o `.env.example` (sem valores reais) vai para o repositório.
2. **Logs sem dados sensíveis.** Nunca logue senha, token, cookie, header `Authorization` ou e-mail completo.
3. **Exclusão de dados exige aprovação explícita do usuário**, em qualquer ambiente.
4. **Dados de teste são fictícios.** Nunca use dados reais.
5. Lógica de negócio fica em **services**; resolvers só validam, chamam o service e montam a resposta.
6. **Proibido consulta ao banco dentro de laço.** Use DataLoader ou consulta em lote.

### 0.7 Diretórios

- **Destino (repositório do app Nuxt):** `/mnt/sda2/sandbox/cinemaratona/site`, o mesmo diretório deste documento. Mova este arquivo para `docs/` ao inicializar o projeto. O diretório vazio `/mnt/sda2/sandbox/cinemaratona/backend` **não é usado**.
- **Backend Laravel atual (somente leitura, referência):** `/mnt/sda2/sandbox/php/laravel/cinemaratona_backend`
  Analisado no commit `6360ec3`, branch `refresh_token`, **com 104 arquivos modificados ainda não commitados**. O mapeamento considera a árvore de trabalho, não só o commit.
- **Frontend React atual (referência das telas e fluxos):** `/mnt/sda2/sandbox/react/cinemaratona`. Ele será substituído pelas páginas Nuxt deste app.

### 0.8 Credenciais do TMDB (já existentes)

As credenciais de acesso à API do TMDB **já estão no arquivo `.env` na raiz do projeto** (`/mnt/sda2/sandbox/cinemaratona/site/.env`), nestas chaves:

| Chave | Conteúdo | Uso |
|---|---|---|
| `VITE_API_ACCESS_TOKEN` | Token de leitura da API (v4), enviado como `Authorization: Bearer` | **Método padrão** para todas as chamadas ao TMDB |
| `VITE_API_KEY` | Chave da API (v3), enviada como parâmetro `api_key` | Só se algum endpoint exigir; carregue-a, mas não a use sem necessidade |

Regras:
1. **Não altere nem remova nada do `.env` existente.** Ele contém outras variáveis do desenvolvedor. Novas chaves de desenvolvimento (banco, Redis, JWT) são **acrescentadas ao final**, sem mexer nas que já existem.
2. **Antes do primeiro commit, confirme que `.env` está no `.gitignore`** e que ele não aparece em `git status` como arquivo a ser adicionado.
3. **As duas chaves são usadas somente no servidor.** O prefixo `VITE_` vem do frontend React, em que o Vite injetava essas variáveis no código do navegador. No Nuxt, que também usa Vite, **qualquer referência a `import.meta.env.VITE_API_*` em `app/` colocaria o token no bundle público**. Portanto:
   - O servidor lê os valores pelo `runtimeConfig` **privado** do Nuxt (ex.: `tmdbAccessToken`, `tmdbApiKey`), preenchido a partir dessas variáveis. Garanta que, em produção, o valor seja lido **em tempo de execução** das variáveis de ambiente do servidor, e não fixado no build.
   - É proibido referenciar essas chaves em `app/` ou em `runtimeConfig.public`.
   - **Teste obrigatório (Vitest):** depois do build, procure os valores das duas chaves em todos os arquivos de `.output/public/`. O teste falha se encontrar qualquer um deles.
4. Renomear as chaves para nomes sem o prefixo `VITE_` reduziria o risco de vazamento. Isso é decisão do desenvolvedor: sugira no relatório final, mas não renomeie.

### 0.9 Regra de negócio central: dados de filmes no MySQL, por idioma

O site é **multilíngue** (i18n, com `@nuxtjs/i18n`). Idiomas suportados no lançamento, em lista fechada:

| Código | Idioma | Observação |
|---|---|---|
| `pt-BR` | Português (Brasil) | **Padrão** |
| `en-US` | Inglês (EUA) | Também é a base dos fallbacks de texto (seção 8.4) |
| `es-ES` | Espanhol (Espanha) | |

**Quando o usuário clica no card de um filme, o backend:**
1. **Identifica o idioma da requisição** (seção 8.1).
2. **Verifica se existe o par (ID do TMDB, idioma) no MySQL**: a linha do filme em `movies` e a tradução daquele idioma em `movie_translations`.
3. **Se existir, responde com os dados do MySQL**, sem chamar o TMDB.
4. **Se não existir, busca o filme no TMDB numa única chamada que traz as traduções de todos os idiomas** (`append_to_response=translations`), **salva no MySQL os dados dos três idiomas suportados** (exceto as imagens) e responde no idioma pedido. Assim, o primeiro clique em qualquer idioma já deixa o filme pronto nos três, e um usuário de outro idioma **não dispara nova chamada ao TMDB**.

Interpretação adotada (confirme com o desenvolvedor se houver dúvida):
- **Os dados são salvos por idioma, não por usuário.** O usuário guarda só a preferência de idioma (`users.locale`); a tradução de um filme é compartilhada por todos os usuários daquele idioma.
- **"Exceto as imagens"** significa que nenhum arquivo de imagem é baixado nem armazenado. Os **caminhos** que o TMDB devolve (`poster_path`, `backdrop_path`) são guardados como texto, porque o frontend precisa deles para montar a URL no CDN do TMDB (`https://image.tmdb.org/t/p/{tamanho}{caminho}`). Como o cartaz costuma ser localizado (com o título no idioma), **o pôster é escolhido por idioma** e fica na tradução.
- **As tabelas de filmes são a fonte permanente**: os dados não expiram e não são atualizados automaticamente. Uma política de atualização é decisão do desenvolvedor e fica registrada no relatório final.
- **Traduções incompletas** (comum no TMDB, sobretudo sinopses) seguem a cadeia de fallback da seção 8.4.
- A mesma regra vale para **qualquer operação que precise de um filme**: marcar como assistido, adicionar a "quero assistir", avaliar e listar. Nenhuma delas chama o TMDB se o filme já estiver no MySQL no idioma da requisição.
- **Conteúdo criado por usuários** (reviews) não é traduzido. Só os dados de catálogo seguem o idioma.
- O **Redis não guarda dados de filmes.** Ele só serve de apoio a essa regra: lock contra buscas duplicadas no TMDB e cache negativo de IDs inexistentes.

O backend Laravel seguia uma variante desta regra: guardava o JSON do TMDB na tabela `cache` do MySQL (`CACHE_STORE=database`), num único idioma e com validade de 7 dias. A reconstrução mantém o MySQL como fonte, mas em tabelas estruturadas, por idioma e permanentes. A seção 8 detalha a implementação.

---

## 1. Inventário do backend atual (Laravel 12 + Lighthouse 6)

### 1.1 Dependências relevantes

`laravel/framework ^12`, `nuwave/lighthouse ^6.57`, `tymon/jwt-auth ^2.2`, `mll-lab/laravel-graphql-playground`. Endpoint GraphQL único em `POST /graphql`. Health check em `GET /up`.

### 1.2 Operações GraphQL (arquivo `graphql/schema.graphql`)

| Operação | Tipo | Resolver | Estado atual |
|---|---|---|---|
| `me` | Query | diretiva `@auth` | ✅ Funciona |
| `checkUserWatchedMovie(user_id, movie_id)` | Query | `Queries/CheckUserWatchedMovie` | ⚠️ Funciona, mas **grava** um filme no banco como efeito colateral; retorna `true` ou `null` (nunca `false`) |
| `checkUserAddedMovieToList(user_id, movie_id)` | Query | `Queries/CheckIfMovieIsInUsersMovieToWatchList` | ⚠️ Mesmo problema |
| `watchedMoviesByUser(user_id)` | Query | `Queries/WatchedMoviesByUser` | ❌ Quebra ao pedir `movie_id_from_api` (campo `ID!` que o model não tem). Faz 1 chamada HTTP ao TMDB **por filme** (N+1) |
| `getAllMoviesToBeWatched(user_id)` | Query | aponta para `TotalMoviesToBeWatched5` | ❌ **Classe inexistente** (erro de digitação). A classe correta é `TotalMoviesToBeWatched` |
| `TotalEvaluatedMoviesByUser(user_id)` | Query | `Queries/TotalEvaluatedMoviesByUser` | ❌ **Bug:** busca a review cujo `id` é o `user_id` e conta os atributos dela. Não conta as reviews do usuário |
| `createUser(input)` | Mutation | `Mutations/CreateUser` | ⚠️ Sem validação; e-mail duplicado gera erro 500 |
| `login(email, password)` | Mutation | `Mutations/Login` (por convenção) | ✅ Retorna `access_token`; o cookie de refresh é criado por um middleware |
| `refreshToken(refresh_token)` | Mutation | `Mutations/RefreshToken` | ⚠️ Funciona, sem revogação (ver 1.5) |
| `createReview(input)` | Mutation | `Mutations/CreateReview` | ❌ Sem `@auth`: sem token dá erro 500. Nota sem validação de faixa. O frontend envia campos que o schema rejeita |
| `markMovieAsWatched(input)` | Mutation | `Mutations/MarkMovieAsWatched` | ❌ Mesmos problemas. Marcar duas vezes gera erro 500 (violação de unique) |
| `markMovieAsMovieToBeWatched(input)` | Mutation | `Mutations/MarkMovieAsMovieToBeWatched` | ❌ Mesmos problemas. **Sem unique no banco**: aceita duplicatas |
| `exportRecommendationData(filtersJson)` | Mutation | classe inexistente | ❌ Não implementada. O service relacionado exporta **e-mails de usuários** em CSV |
| `importRecommendationResults(fileUrl)` | Mutation | classe inexistente | ❌ Não implementada |

Campos de relacionamento em `User` (via diretivas Lighthouse): `friends`, `friendRequestsSent`, `friendRequestsReceived`, `recommendations`. Em `Friendship` e `FriendRecommendation`: `user`, `friend`, `recommendedUser`. **Não existe nenhuma mutation para criar amizades**, então esses dados não podem ser criados pela API hoje.

### 1.3 Rotas REST (código morto)

`routes/api.php` define `POST /login`, `POST /refresh` e `POST /logout` (em `AuthController`), mas **o arquivo não está registrado** em `bootstrap/app.php`. Essas rotas não existem em execução. **Não as reconstrua.**

### 1.4 Tabelas (migrations em `database/migrations/`)

| Tabela | Colunas | Uso real | Reconstruir? |
|---|---|---|---|
| `users` | `id` bigint AI, `name`, `email` unique, `email_verified_at`, `password`, `remember_token`, timestamps | Sim | ✅ Sim (ver 5.2) |
| `movies` | `id` bigint **= ID do TMDB** (sem auto-increment), timestamps | Sim | ✅ Sim, **agora com os dados do filme** (seção 0.9) |
| `cache` | Chave/valor com validade; guardava o JSON do TMDB | Sim | ❌ Substituída pelos dados estruturados em `movies` |
| `user_watched_movies` | `id`, `user_id` FK, `movie_id` FK, timestamps, unique(`user_id`,`movie_id`) | Sim | ✅ Sim |
| `movies_to_be_watched` | `id`, `user_id` FK, `movie_id` FK, timestamps (**sem unique**) | Sim | ✅ Sim, com unique |
| `reviews` | `id`, `user_id` FK, `movie_id` FK, `review` text null, `rating` int null, timestamps | Sim | ✅ Sim |
| `friendships` | `id`, `user_id` FK, `friend_id` FK, `status` (pending/accepted/blocked), timestamps, unique(`user_id`,`friend_id`) | Leitura | ✅ Sim |
| `friend_recommendations` | `id`, `user_id` FK, `recommended_user_id` FK, `reason`, `score` int, timestamps, unique | Leitura | ✅ Sim |
| `refresh_tokens` | `id`, `user_id`, `token`, `expires_at` | **Nunca usada** | ❌ Substituída por Redis |
| `friend_invites` | `inviter_id`, `email`, `token`, `accepted_at` | Só em código morto | ❌ Não |
| `connections` | `user_id`, `connected_user_id`, `status` | Só em código morto (substituída por `friendships`) | ❌ Não |
| `password_reset_tokens`, `sessions`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs` | Infraestrutura do Laravel | — | ❌ Não (o Redis cobre o estado efêmero) |
| `user_favorite_movie` | Migration vazia | — | ❌ Não |

### 1.5 Autenticação JWT atual (comportamento real)

Configuração efetiva (`config/jwt.php`; o `.env` só define `JWT_SECRET`):
- Algoritmo **HS256** com `JWT_SECRET`.
- **TTL do access token: 1 minuto. TTL do refresh: 2 minutos.** São os valores padrão do arquivo, provavelmente não intencionais.
- Claims: `iss`, `iat`, `exp`, `nbf`, `sub`, `jti`, `prv`.
- Blacklist **desligada**: logout não invalida nada.

Fluxo:
1. `login` valida a senha e retorna `{ access_token, user }`. O frontend guarda o access token em memória e o envia no header `Authorization: Bearer`.
2. O middleware `SetRefreshTokenCookie` inspeciona o *texto* da query. Se contém `mutation` e `login`/`refreshToken` e a resposta tem `user`, ele gera outro JWT com a claim `token_type: "refresh"` e grava no cookie `refresh_token` (`HttpOnly`, `SameSite=Strict`, `Secure` só em produção, `Path=/`).
3. `refreshToken` lê o cookie `refresh_token` (ou o argumento `refresh_token`), verifica `token_type == "refresh"`, emite um novo access token e um novo refresh no cookie.

**Falhas que a reconstrução precisa corrigir:**
- **O refresh token também é aceito como access token**, porque o guard não verifica `token_type`. Um refresh token roubado dá acesso completo.
- Refresh **sem estado**: não há rotação real nem detecção de reuso. Um refresh token antigo continua válido até expirar.
- Não há logout no servidor.
- O cookie é criado por inspeção textual da query: frágil e gera dois tokens no `refreshToken`.

### 1.6 Integração com o TMDB (`app/Services/MovieService.php`)

- `findOrCreate(data)`: lê `movie_id_from_api` (ou `movie_id`) e faz `firstOrCreate` em `movies` com `id = tmdbId`. **Não verifica se o filme existe no TMDB.**
- `getMovieDetails(tmdbId)`: `GET https://api.themoviedb.org/3/movie/{id}` com `Authorization: Bearer TMDB_TOKEN`, sem parâmetro de idioma (o TMDB responde em en-US). O cache é de **7 dias** na chave `tmdb_movie_{id}`, guardando o JSON **inteiro**. Erro HTTP lança exceção.
- O model `Movie` expõe `title`, `poster` (o `poster_path` relativo, ex.: `/abc.jpg`) e `release_date` como atributos calculados que chamam `getMovieDetails` **a cada acesso**.

### 1.7 Outras configurações com efeito no comportamento

- **CORS:** `allowed_origins: ['*']` com `supports_credentials: true`.
- **Lighthouse:** `transactional_mutations: true` (toda mutation roda em transação), `batchload_relations: true`, `persisted_queries: true`, **sem limite de profundidade ou complexidade**, e `debug` incluindo **stack trace nos erros** (vaza detalhes internos).
- **Cache, sessão e fila** usam o driver `database`.

### 1.8 Código morto ou incompleto: não reconstruir

- `app/GraphQL/Mutations/FriendMutation.php`: referencia models e classes de e-mail inexistentes (`FriendInvite`, `FriendRequest`, `Connection`, `FriendInviteMail`, `FriendRequestMail`) e não está no schema.
- `app/GraphQL/Mutations/LoginMutation.php`: inteiramente comentado.
- `app/GraphQL/Queries/MeQuery.php`: não referenciado (o `me` usa `@auth`).
- `app/Services/Recommendations/*`: `ExternalPipelineEngine` retorna uma URL fixa. `DynamicDataExportService` exporta CSV com **e-mails** de usuários. **Não exponha isso na API pública.** Se o usuário pedir, implemente como script de linha de comando (fora do escopo desta reconstrução).

### 1.9 Testes existentes (referência de comportamento)

Em `tests/Feature/`:
- `GraphQLAuthTest`: registro; login retornando `access_token` + `user` **e definindo o cookie de refresh**; login inválido com a mensagem exata **`Invalid credentials`**; refresh pelo cookie definindo novo cookie.
- `RegisterAndLoginTest`: registro seguido de login.
- `MovieServiceTest`: `findOrCreate` grava só o ID; detalhes vêm do cache sem HTTP; com cache vazio, chama o TMDB e grava no cache.
- `Models/FriendshipTest`, `Models/FriendRecommendationTest`: criação e relacionamentos.

Reescreva os equivalentes em Vitest (seção 11).

### 1.10 Funcionalidades documentadas, mas não implementadas

`.agents/rules/business-rules.md` e `General_Functional_Requirements.md` descrevem:
- **Nota obrigatória de 1 a 5** ao registrar um filme assistido; review em texto opcional.
- **Visibilidade por registro:** Privado / Amigos / Público.
- **Feed** cronológico com as atividades públicas e "só amigos" dos amigos; nunca as privadas.
- **Enviar, aceitar e recusar** pedidos de amizade (amizade bidirecional).

Elas **não fazem parte desta reconstrução**, mas o modelo de dados (seção 5) já prepara a coluna de visibilidade para não exigir migração depois. A seção 13 detalha o que fica para depois.

---

## 2. Contrato de referência com o frontend

O frontend React atual será **substituído pelas páginas Nuxt deste mesmo app**. Mesmo assim, as operações que ele usa são a referência para portar as telas. Ele chama:

| Arquivo do React (`src/api/`) | Operação | Campos pedidos |
|---|---|---|
| `loginAPI.ts` | `login(email, password)` | `access_token`, `user { id name email }` |
| `refreshTokenApi.ts` | `refreshToken` (sem argumento) | `access_token`, `user { id name }` |
| `createUserApi.ts` | `createUser(input)` | `id name email` |
| `currentUserApi.ts` | `me` | `id name email` |
| `createReviewApi.ts` | `createReview(input)` | `id review` |
| `movie/watched/markMovieAsWatchedApi.ts` | `markMovieAsWatched(input)` | `user_id movie_id` |
| `movie/toWatch/markMovieAsMovieToWatchApi.ts` | `markMovieAsMovieToBeWatched(input)` | `user_id movie_id` |
| `movie/watched/checkUserWatchedMovieApi.ts` | `checkUserWatchedMovie(user_id, movie_id)` | escalar |
| `movie/toWatch/checkUserAddedMovieToList.ts` | `checkUserAddedMovieToList(user_id, movie_id)` | escalar |
| `movie/watched/getAllMoviesWatched.ts` | `watchedMoviesByUser(user_id)` | `total movies { id movie_id_from_api title release_date poster }` |
| `movie/toWatch/getAllMoviesToBeWatched.ts` | `getAllMoviesToBeWatched(user_id)` | mesma forma |
| `review/getTotalReviewsFromAUser.ts` | `TotalEvaluatedMoviesByUser(user_id)` | `total user_id` |

**Detalhes do filme (clique no card):** o React **não chama o backend** para isso. Em `src/api/movieDetails.ts`, ele busca `https://api.themoviedb.org/3/movie/{id}?language=pt-br` direto do navegador e usa os campos `title`, `original_title`, `overview`, `release_date`, `poster_path`, `vote_average`, `genres` e `origin_country`. Na reconstrução, esse fluxo passa a ser a query **`movie(id)`** do backend, que aplica a regra da seção 0.9 e devolve esses mesmos campos (além de `tagline`), **no idioma da requisição**.

Fluxos de autenticação do React que as páginas Nuxt devem reproduzir:
- Restaurar a sessão ao abrir o site (`AuthInitializer.tsx`). **No Nuxt, isso passa a acontecer no SSR**, pelo middleware da seção 7.6.
- Renovar o token e repetir a requisição ao receber HTTP 401 (`fetchWithAuthRetry.tsx`).

### 2.1 Política de contrato

1. **Preserve os nomes das operações, dos argumentos e o formato das respostas**, incluindo nomes legados como `TotalEvaluatedMoviesByUser` e `getAllMoviesToBeWatched`. Isso torna mecânica a migração das telas do React.
2. **Os campos que o React enviava e o schema nunca aceitou** (`user_id`, `title`, `release_date`, `poster` nos inputs) **não entram no novo schema**. Não há mais consumidor externo que dependa deles.
3. **IDs de usuário e de review passam a ser strings UUIDv7.** Os IDs de filme continuam numéricos (são IDs do TMDB). O frontend Nuxt sempre envia IDs via `variables`, nunca por interpolação no texto da query.
4. Timestamps (`created_at`, `updated_at`) são strings **ISO 8601 UTC** (ex.: `2026-12-12T17:00:00.000Z`).
5. **O frontend Nuxt nunca chama o TMDB do navegador com o token.** O React fazia isso com `VITE_API_ACCESS_TOKEN`, expondo a credencial no bundle. Os detalhes de um filme vêm da query `movie(id)`; as demais consultas ao catálogo do TMDB (busca, populares etc.) também passarão pelo servidor (seção 13, item 5).

---

## 3. O que muda: resumo das correções

| # | Problema atual | Correção |
|---|---|---|
| 1 | Refresh token aceito como access token | Segredos separados para access e refresh, claim `typ` verificada (seção 7) |
| 2 | TTL de 1 e 2 minutos | Access de 15 minutos e refresh de 30 dias, configuráveis |
| 3 | Sem revogação e sem logout | Refresh com rotação, lista de permissão no Redis e detecção de reuso; mutation `logout` |
| 4 | Access token em memória no JavaScript | **Cookies HttpOnly na mesma origem** (inacessíveis a scripts), com refresh transparente no servidor |
| 5 | Expirado responde 200 | Erros `UNAUTHENTICATED` respondem **HTTP 401** |
| 6 | Mutations sem auth obrigatória | Toda mutation de domínio exige autenticação; o usuário vem do token, **nunca** do input |
| 7 | Queries `check*` gravam no banco | Leituras puras; retornam `true`/`false` |
| 8 | `getAllMoviesToBeWatched` e `TotalEvaluatedMoviesByUser` quebrados | Implementação correta |
| 9 | `movie_id_from_api` inexistente | Resolvido como o ID do TMDB |
| 10 | N+1 de HTTP ao TMDB, cache com validade e um único idioma | **Dados do filme no MySQL, por idioma** (seção 0.9); listas resolvidas com `JOIN`, sem chamar o TMDB |
| 10b | Detalhes do filme buscados no TMDB pelo navegador | Nova query `movie(id)` no backend, aplicando a regra da seção 0.9 |
| 10c | Sem internacionalização | Três idiomas; preferência global por usuário (`users.locale`) e idioma resolvido por requisição |
| 11 | Duplicatas e erro 500 em marcações repetidas | Chave primária composta e operação idempotente |
| 12 | Nota sem validação | Nota obrigatória, inteiro de 1 a 5 |
| 13 | Filme gravado sem existir no TMDB | Validação no TMDB antes de gravar |
| 14 | Stack trace nos erros, sem limites de query | Erros mascarados em produção, `graphql-armor`, introspecção desligada em produção |
| 15 | CORS `*` com credenciais | **Sem CORS**: a API só atende a própria origem, com proteção CSRF |
| 16 | E-mail exposto em qualquer `User` | `email` só é visível para o próprio usuário |
| 17 | Login sem rate limit | Rate limit por IP e por e-mail |
| 18 | Cache e fila no banco | Redis |

---

## 4. Etapa 1: preparar o projeto

### 4.1 Estrutura de diretórios

```text
site/                                   # repositório do app Nuxt
├── nuxt.config.ts                      # app; estende a camada layers/api
├── package.json
├── tsconfig.json
├── codegen.ts                          # GraphQL Code Generator (servidor e cliente)
├── drizzle.config.ts
├── vitest.config.ts                    # projetos: unit e integration
├── cypress.config.ts
├── docker-compose.yml                  # MySQL + Redis + proxy REST do Redis + mock do TMDB
├── .env.example
├── .gitignore
├── README.md
├── docs/
│   └── RECONSTRUCAO_BACKEND_NODEJS.md  # este documento
├── app/                                # FRONTEND (fora do escopo deste documento, exceto o mínimo da seção 10.4)
│   ├── pages/
│   ├── composables/
│   └── ...
├── layers/
│   └── api/                            # BACKEND (escopo deste documento)
│       ├── nuxt.config.ts
│       ├── server/
│       │   ├── api/
│       │   │   └── graphql.ts          # rota /api/graphql
│       │   ├── routes/
│       │   │   └── up.get.ts           # health check /up
│       │   ├── middleware/
│       │   │   └── auth.ts             # identifica o usuário e renova tokens (seção 7.6)
│       │   ├── graphql/
│       │   │   ├── schema.graphql
│       │   │   ├── generated/          # saída do codegen (não editar)
│       │   │   ├── yoga.ts
│       │   │   ├── context.ts
│       │   │   ├── loaders.ts
│       │   │   ├── errors.ts
│       │   │   └── resolvers/
│       │   │       ├── index.ts
│       │   │       ├── auth.resolvers.ts
│       │   │       ├── user.resolvers.ts
│       │   │       ├── movie.resolvers.ts
│       │   │       ├── review.resolvers.ts
│       │   │       └── friendship.resolvers.ts
│       │   ├── services/
│       │   │   ├── auth.service.ts
│       │   │   ├── user.service.ts
│       │   │   ├── tmdb.service.ts     # cliente HTTP do TMDB (só busca e mapeia)
│       │   │   ├── movie.service.ts    # regra da seção 0.9 (MySQL primeiro, TMDB se faltar)
│       │   │   ├── watch.service.ts    # assistidos e "quero assistir"
│       │   │   ├── review.service.ts
│       │   │   ├── visibility.service.ts
│       │   │   └── friendship.service.ts
│       │   ├── db/
│       │   │   ├── schema.ts
│       │   │   ├── client.ts
│       │   │   └── migrations/
│       │   └── lib/
│       │       ├── env.ts
│       │       ├── jwt.ts
│       │       ├── password.ts
│       │       ├── auth-cookies.ts
│       │       ├── redis.ts
│       │       ├── ratelimit.ts
│       │       ├── ids.ts
│       │       ├── locale.ts           # idiomas suportados e resolução do idioma (seção 8.1)
│       │       ├── client-ip.ts
│       │       └── logger.ts
│       └── tests/                      # Vitest do backend
│           ├── unit/
│           ├── integration/
│           └── helpers/
├── cypress/
│   ├── e2e/
│   │   ├── api/                        # E2E da API via HTTP (esta reconstrução)
│   │   └── ui/                         # E2E das telas (conforme forem criadas)
│   ├── support/
│   └── fixtures/
├── tests/
│   └── mocks/
│       └── tmdb-server.ts              # servidor HTTP falso do TMDB (node:http), conta as requisições recebidas
└── scripts/
    ├── db-migrate.ts
    ├── backup-mysql-to-r2.ts
    ├── seed-dev.ts
    ├── sync-tmdb-genres.ts             # nomes de gêneros nos três idiomas (seção 8.5)
    └── run-e2e.ts                      # compila, sobe o app, espera /up e roda o Cypress (sem pacote auxiliar)
```

A camada `layers/api` é registrada em `nuxt.config.ts` via `extends` (ou pelo registro automático do diretório `layers/`, se a versão instalada do Nuxt fizer isso). Os arquivos de `layers/api/server/` são mesclados ao servidor do app.

### 4.2 Passos

1. Inicialize um app Nuxt com TypeScript strict em `/mnt/sda2/sandbox/cinemaratona/site`, com **Node.js 24** (`engines` no `package.json` e `.nvmrc`), e mova este documento para `docs/`. **O diretório já contém um `.env`** (seção 0.8): não o sobrescreva.
2. Crie a camada `layers/api` e registre-a.
3. Instale **somente** os pacotes da lista da premissa 0.2.5. Para qualquer outro, pare e pergunte ao desenvolvedor.
4. Configure o **`@nuxtjs/i18n`**: idiomas `pt-BR` (padrão), `en-US` e `es-ES`, importados das constantes de `layers/api/server/lib/locale.ts` (uma única fonte); estratégia `prefix_except_default` (pt-BR sem prefixo; `/en-US/...` e `/es-ES/...`); detecção do idioma do navegador com cookie. Crie os arquivos de mensagens dos três idiomas só com os textos das páginas mínimas (seção 10.4). O cliente GraphQL do frontend envia o header `X-Locale` com o idioma atual.
5. Configure `nuxt.config.ts`:
   - `nitro.preset` lido de `NITRO_PRESET`, com padrão `node-server`.
   - `compatibilityDate` atual.
   - `runtimeConfig` com as variáveis privadas da seção 12.1 (nenhuma delas em `public`).
   - **Nenhuma API exclusiva do Node** no código de `layers/api/server/` (sem `fs`, sem módulos nativos). **Tudo precisa rodar também no preset `cloudflare_module`.**
6. Crie o `docker-compose.yml` para desenvolvimento e testes:
   - **MySQL** com a mesma família e versão do servidor da Hostinger. **Antes, confirme a versão real** executando `SELECT VERSION();` no banco da Hostinger. Hospedagem compartilhada costuma usar **MariaDB**, e o comportamento difere do MySQL 8 em detalhes como collations.
   - **Redis** (`redis:7-alpine`).
   - **Proxy REST compatível com Upstash** (`hiett/serverless-redis-http`) apontando para o Redis local, para que `@upstash/redis` funcione sem conta no Upstash.
   - **Mock do TMDB** (`tests/mocks/tmdb-server.ts`), um servidor `node:http` com respostas fixas que **conta as requisições recebidas por caminho** (para os testes provarem quando o TMDB foi ou não chamado). Nos testes e no E2E, `TMDB_BASE_URL` aponta para ele. Isso é necessário porque as chamadas ao TMDB saem do servidor, onde o `cy.intercept` do Cypress não alcança.
7. Scripts no `package.json`: `dev`, `build`, `build:cf` (com `NITRO_PRESET=cloudflare_module`), `preview`, `codegen`, `db:generate`, `db:migrate`, `test` (Vitest), `test:unit`, `test:integration`, `test:e2e` (executa `scripts/run-e2e.ts`: Cypress headless contra o app compilado), `test:e2e:open`, `test:all`, `typecheck`.
8. O `.gitignore` inclui `.env`, `.output`, `.nuxt`, `node_modules`, `cypress/videos`, `cypress/screenshots` e dumps de backup. **Confirme que o `.env` existente não entra no git** antes do primeiro commit.
9. Acrescente ao final do `.env` existente as chaves de desenvolvimento da seção 12.1 que faltarem (apontando para os serviços do Docker), **sem alterar nem remover as que já existem**.

**Critérios de aceite:**
- `pnpm build` e `pnpm build:cf` terminam sem erro.
- `GET /up` responde `200` com `{"status":"ok"}`.
- `docker compose up` sobe MySQL, Redis, o proxy REST e o mock do TMDB.
- `pnpm test` e `pnpm test:e2e` rodam (ainda com zero ou poucos testes) sem erro de configuração.
- `node --version` no ambiente de desenvolvimento e no CI retorna v24.
- `package.json` contém apenas pacotes da lista da premissa 0.2.5 (ou aprovados explicitamente pelo desenvolvedor, com a aprovação registrada no `README.md`).

---

## 5. Etapa 2: banco de dados (MySQL portável)

### 5.1 Regras de portabilidade (obrigatórias)

Estas regras garantem que o mesmo schema e as mesmas queries funcionem no MySQL/MariaDB da Hostinger e num serviço MySQL-compatível externo (ex.: TiDB) na Fase 3:

1. **Chaves primárias geradas na aplicação (UUIDv7)**, armazenadas em `CHAR(36) CHARACTER SET ascii COLLATE ascii_bin`. Não use `AUTO_INCREMENT` nas tabelas novas. Exceção: `movies`, cuja chave é o ID do TMDB (chave natural).
2. **Collation explícita `utf8mb4_unicode_ci`** em todas as tabelas de texto. **Não use `utf8mb4_0900_ai_ci`**, que só existe no MySQL 8.
3. **Sem stored procedures, triggers, events ou views.** Toda a lógica fica no código.
4. **Sem `FULLTEXT`, sem funções JSON e sem `CHECK` como garantia de regra.** As regras de domínio são validadas na aplicação. Guardar JSON **como texto** (`TEXT`/`MEDIUMTEXT`) é permitido, desde que seja lido e interpretado só pela aplicação, nunca consultado com funções JSON do banco.
5. **`ENUM` proibido.** Use `VARCHAR` validado na aplicação.
6. **Timestamps em `DATETIME(3)` UTC**, preenchidos pela aplicação (não use `ON UPDATE CURRENT_TIMESTAMP`). Configure a conexão com `timezone: 'Z'`.
7. **Chaves estrangeiras com `ON DELETE CASCADE`** são permitidas.
8. **Todas as migrations versionadas pelo drizzle-kit.** Nenhuma alteração manual no phpMyAdmin.
9. Toda a configuração de conexão vem de `DATABASE_URL`. Trocar de banco é trocar essa variável.

### 5.2 Tabelas

Implemente em `layers/api/server/db/schema.ts`:

**`users`**
| Coluna | Tipo | Regras |
|---|---|---|
| `id` | CHAR(36) ascii | PK, UUIDv7 |
| `name` | VARCHAR(255) | NOT NULL |
| `email` | VARCHAR(255) | NOT NULL, UNIQUE, gravado em minúsculas e sem espaços nas pontas |
| `email_verified_at` | DATETIME(3) | NULL (reservado; não há verificação de e-mail ainda) |
| `password_hash` | VARCHAR(255) | NOT NULL, bcrypt |
| `locale` | VARCHAR(10) | NOT NULL, padrão `'pt-BR'`. Preferência global de idioma; só aceita valores da lista da seção 0.9 |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |

**`movies`**: dados do filme que **não dependem de idioma** (regra da seção 0.9). Uma linha só é criada junto com as traduções dos três idiomas.
| Coluna | Tipo | Regras |
|---|---|---|
| `tmdb_id` | BIGINT UNSIGNED | PK (ID do TMDB) |
| `original_title` | VARCHAR(500) | NOT NULL |
| `original_language` | VARCHAR(16) | NULL (código ISO 639-1, ex.: `en`) |
| `release_date` | DATE | NULL (o TMDB devolve `""` quando não há data; grave `NULL`) |
| `runtime` | SMALLINT UNSIGNED | NULL (minutos) |
| `vote_average` | DECIMAL(5,3) | NULL |
| `vote_count` | INT UNSIGNED | NULL |
| `origin_country_json` | TEXT | NOT NULL, JSON `["US","BR"]` (lido só pela aplicação) |
| `default_poster_path` | VARCHAR(255) | NULL. Pôster padrão do TMDB, usado quando não há pôster no idioma. **Caminho**, não a imagem |
| `backdrop_path` | VARCHAR(255) | NULL. Imagem de fundo (normalmente sem texto, por isso única). **Caminho**, não a imagem |
| `tmdb_payload` | MEDIUMTEXT | NOT NULL. Resposta principal do TMDB em JSON, **sem** os blocos `translations` e `images` (já processados nas outras tabelas e grandes demais para guardar inteiros) |
| `fetched_at` | DATETIME(3) | NOT NULL. Quando os dados foram obtidos do TMDB |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |

**`movie_translations`**: dados de texto **por idioma**.
| Coluna | Tipo | Regras |
|---|---|---|
| `tmdb_id` | BIGINT UNSIGNED | FK → `movies.tmdb_id`, CASCADE |
| `locale` | VARCHAR(10) | `pt-BR`, `en-US` ou `es-ES` |
| `title` | VARCHAR(500) | NOT NULL |
| `overview` | TEXT | NULL (sinopse) |
| `tagline` | VARCHAR(500) | NULL |
| `poster_path` | VARCHAR(255) | NULL. Pôster escolhido para o idioma (seção 8.4). **Caminho**, não a imagem |
| `source_locale` | VARCHAR(16) | NOT NULL. De onde veio o texto: o próprio idioma, outra variante (ex.: `es-MX`), `en-US` ou `original` |
| `is_fallback` | BOOLEAN | NOT NULL, padrão `false`. `true` se o título ou a sinopse vieram de outro idioma |
| `fetched_at` | DATETIME(3) | NOT NULL |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |
- **PK composta (`tmdb_id`, `locale`)**.

**`movie_genres`**
| Coluna | Tipo | Regras |
|---|---|---|
| `movie_id` | BIGINT UNSIGNED | FK → `movies.tmdb_id`, CASCADE |
| `genre_id` | INT UNSIGNED | ID do gênero no TMDB |
| `position` | SMALLINT UNSIGNED | NOT NULL. Ordem em que o TMDB lista os gêneros |
- **PK composta (`movie_id`, `genre_id`)**. Índice em `genre_id` (prepara um futuro filtro por gênero).

**`genre_translations`**: nome de cada gênero por idioma (seção 8.5).
| Coluna | Tipo | Regras |
|---|---|---|
| `genre_id` | INT UNSIGNED | ID do gênero no TMDB |
| `locale` | VARCHAR(10) | `pt-BR`, `en-US` ou `es-ES` |
| `name` | VARCHAR(100) | NOT NULL (ex.: `Ação`, `Action`, `Acción`) |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |
- **PK composta (`genre_id`, `locale`)**. Sem chave estrangeira a partir de `movie_genres`, porque a PK é composta: a integridade é garantida pela aplicação (seção 8.5).

**Nenhum arquivo de imagem é baixado ou armazenado** (seção 0.9).

Estimativa de tamanho: ~3 KB por filme em `movies` e ~1,5 KB por tradução, ou seja, ~7,5 KB por filme com os três idiomas e ~75 MB para 10 mil filmes. Isso cabe com folga no limite de 3 GB do plano, mas entra no monitoramento da seção 12.6.

**`user_watched_movies`**
| Coluna | Tipo | Regras |
|---|---|---|
| `user_id` | CHAR(36) ascii | FK → `users.id`, CASCADE |
| `movie_id` | BIGINT UNSIGNED | FK → `movies.tmdb_id`, CASCADE |
| `visibility` | VARCHAR(16) | NOT NULL, padrão `'public'` (valores: `private`, `friends`, `public`) |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |
- **PK composta (`user_id`, `movie_id`)**. Índice em `movie_id`.

**`movies_to_be_watched`**: mesma estrutura de `user_watched_movies`, incluindo PK composta e `visibility`. A PK composta elimina as duplicatas que o sistema atual permite.

**`reviews`**
| Coluna | Tipo | Regras |
|---|---|---|
| `id` | CHAR(36) ascii | PK, UUIDv7 |
| `user_id` | CHAR(36) ascii | FK → `users.id`, CASCADE |
| `movie_id` | BIGINT UNSIGNED | FK → `movies.tmdb_id`, CASCADE |
| `rating` | TINYINT UNSIGNED | NOT NULL, 1 a 5 (validado na aplicação) |
| `review` | TEXT | NULL |
| `visibility` | VARCHAR(16) | NOT NULL, padrão `'public'` |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |
- **UNIQUE (`user_id`, `movie_id`)**: uma avaliação por usuário por filme. Índices em `(user_id, created_at)` e `movie_id`.

**`friendships`**
| Coluna | Tipo | Regras |
|---|---|---|
| `id` | CHAR(36) ascii | PK, UUIDv7 |
| `user_id` | CHAR(36) ascii | FK → `users.id`, CASCADE (quem pediu) |
| `friend_id` | CHAR(36) ascii | FK → `users.id`, CASCADE (quem recebeu) |
| `status` | VARCHAR(16) | NOT NULL, padrão `'pending'` (`pending`, `accepted`, `blocked`) |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |
- UNIQUE (`user_id`, `friend_id`); índice em `(friend_id, status)`. A aplicação impede `user_id = friend_id`.

**`friend_recommendations`**
| Coluna | Tipo | Regras |
|---|---|---|
| `id` | CHAR(36) ascii | PK, UUIDv7 |
| `user_id` | CHAR(36) ascii | FK → `users.id`, CASCADE |
| `recommended_user_id` | CHAR(36) ascii | FK → `users.id`, CASCADE |
| `reason` | VARCHAR(255) | NOT NULL |
| `score` | INT | NOT NULL, padrão 0 |
| `created_at`, `updated_at` | DATETIME(3) | NOT NULL |
- UNIQUE (`user_id`, `recommended_user_id`).

### 5.3 Conexão (`layers/api/server/db/client.ts`)

- Em Node: pool do `mysql2` a partir de `DATABASE_URL`, com `connectionLimit` vindo de `DB_POOL_MAX` (padrão **5**: a hospedagem compartilhada limita conexões simultâneas por usuário), `timezone: 'Z'` e `charset: 'utf8mb4'`.
- **Na Hostinger, use host `127.0.0.1`**, não `localhost` (que pode resolver para IPv6 sem permissão no MySQL). O host `srvNNNN.hstgr.io` é só para acesso externo.
- Prepare um caminho de código para a Fase 2: quando houver binding `HYPERDRIVE` no ambiente Cloudflare, crie a conexão a partir de `env.HYPERDRIVE.connectionString`, com a opção **`disableEval: true`** do `mysql2` (exigida em Workers), uma conexão por requisição.
- Exponha `withTransaction(fn)`. **Toda mutation que grava em mais de uma tabela roda dentro de uma transação** (equivalente ao `transactional_mutations` do Lighthouse).

**Critérios de aceite (escreva os testes antes, em Vitest):**
- `pnpm db:generate` gera a migration inicial; `pnpm db:migrate` a aplica num banco vazio do Docker.
- Reaplicar não falha nem duplica nada.
- Teste de integração confirma PKs compostas, UNIQUEs e cascatas (apagar um usuário remove suas marcações e reviews).

---

## 6. Etapa 3: schema GraphQL

Crie `layers/api/server/graphql/schema.graphql` com o conteúdo abaixo. Configure o codegen para gerar os tipos dos resolvers, com o contexto tipado. (Tipos para as operações do frontend exigem um pacote fora da lista da premissa 0.2.5: pergunte antes.)

Carregue o SDL no servidor **sem usar `fs`**, para continuar compatível com Workers: use os *server assets* do Nitro, ou importe o arquivo como texto no build.

```graphql
type Query {
  "Usuário autenticado. Requer autenticação."
  me: User

  """
  Detalhes de um filme pelo ID do TMDB (clique no card), no idioma da requisição (seção 8.1).
  Aplica a regra de negócio central: MySQL primeiro; se não existir, busca no TMDB e salva os três idiomas.
  """
  movie(id: ID!): Movie!

  "true se o filme está na lista de assistidos de user_id e é visível para quem pergunta."
  checkUserWatchedMovie(user_id: ID!, movie_id: ID!): Boolean

  "true se o filme está na lista 'quero assistir' de user_id e é visível para quem pergunta."
  checkUserAddedMovieToList(user_id: ID!, movie_id: ID!): Boolean

  watchedMoviesByUser(user_id: ID!): WatchedMoviesPayload!
  getAllMoviesToBeWatched(user_id: ID!): MoviesToBeWatchedPayload!
  TotalEvaluatedMoviesByUser(user_id: ID!): TotalEvaluatedMoviesByUserPayload
}

type Mutation {
  createUser(input: RegisterInput!): User!
  "Define os cookies de sessão. O access_token também volta no corpo para clientes que não usam cookie."
  login(email: String!, password: String!): AuthPayload!
  "Renova a sessão a partir do cookie de refresh. O argumento serve a clientes que não usam cookie."
  refreshToken(refresh_token: String): AuthPayload!
  "Revoga a sessão atual e apaga os cookies. Sempre retorna true."
  logout: Boolean!

  "Altera a preferência global de idioma do usuário autenticado."
  updateMyLocale(locale: Locale!): User!

  createReview(input: CreateReviewInput!): Review!
  markMovieAsWatched(input: GeneralMovieInput!): UserMoviePayload!
  markMovieAsMovieToBeWatched(input: GeneralMovieInput!): UserMoviePayload!
}

type User {
  id: ID!
  name: String!
  "Visível somente para o próprio usuário; para os demais, retorna null."
  email: String
  "Preferência global de idioma. Visível somente para o próprio usuário; para os demais, retorna null."
  locale: Locale
  created_at: String!
  updated_at: String!
  friends: [User!]!
  friendRequestsSent: [Friendship!]!
  friendRequestsReceived: [Friendship!]!
  recommendations: [FriendRecommendation!]!
}

type Movie {
  "ID do TMDB."
  id: ID!
  "ID do TMDB (mesmo valor de id, mantido por compatibilidade)."
  movie_id_from_api: ID!
  "Idioma dos textos retornados (título, sinopse, tagline, gêneros, pôster)."
  locale: Locale!
  "true se o título ou a sinopse vieram de outro idioma por falta de tradução (seção 8.4)."
  translation_fallback: Boolean!
  title: String!
  original_title: String
  "Sinopse."
  overview: String
  tagline: String
  "Data no formato AAAA-MM-DD."
  release_date: String
  "Duração em minutos."
  runtime: Int
  vote_average: Float
  vote_count: Int
  original_language: String
  genres: [Genre!]!
  "Códigos de país (ISO 3166-1), ex.: US, BR."
  origin_country: [String!]!
  "Caminho relativo do pôster do idioma no TMDB (ex.: /abc.jpg). Mesmo valor de poster_path."
  poster: String
  "Caminho relativo do pôster do idioma no TMDB (nome usado pela API do TMDB)."
  poster_path: String
  "Caminho relativo da imagem de fundo no TMDB."
  backdrop_path: String
  "Quando o filme foi gravado no MySQL."
  created_at: String
  updated_at: String
}

type Genre {
  id: ID!
  "Nome no idioma da requisição."
  name: String!
}

"Idiomas suportados. Valores de enum GraphQL não aceitam hífen; o mapeamento para os códigos é fixo."
enum Locale {
  "pt-BR (padrão)"
  PT_BR
  "en-US"
  EN_US
  "es-ES"
  ES_ES
}

type AuthPayload {
  access_token: String!
  user: User!
}

type Review {
  id: ID!
  "ID do TMDB."
  movie_id: ID!
  review: String
  rating: Int
  user_id: ID
}

type UserMoviePayload {
  "ID do TMDB."
  movie_id: ID!
  user_id: ID!
}

type WatchedMoviesPayload {
  total: Int!
  movies: [Movie!]!
}

type MoviesToBeWatchedPayload {
  total: Int!
  movies: [Movie!]!
}

type TotalEvaluatedMoviesByUserPayload {
  total: Int!
  user_id: ID!
}

type Friendship {
  id: ID!
  user_id: ID!
  friend_id: ID!
  status: String!
  created_at: String!
  updated_at: String!
  user: User!
  friend: User!
}

type FriendRecommendation {
  id: ID!
  user_id: ID!
  recommended_user_id: ID!
  reason: String!
  score: Int!
  created_at: String!
  updated_at: String!
  user: User!
  recommendedUser: User!
}

input RegisterInput {
  name: String!
  email: String!
  password: String!
  "Opcional. Se omitido, usa o idioma da requisição (seção 8.1)."
  locale: Locale
}

input GeneralMovieInput {
  "ID do TMDB."
  movie_id_from_api: ID!
}

input CreateReviewInput {
  "ID do TMDB."
  movie_id_from_api: ID!
  "Inteiro de 1 a 5."
  rating: Int!
  review: String
}
```

Removidos em relação ao schema atual: `exportRecommendationData` e `importRecommendationResults` (não implementados e expunham dados pessoais); `user_id` nos inputs (o usuário vem do token); o tipo `TotalMoviesWatched` e o input `LoginInput` (não usados); as declarações manuais das diretivas do Lighthouse.

**Critérios de aceite:**
- `pnpm codegen` gera tipos sem erro, e `pnpm typecheck` passa com os resolvers tipados.
- Um teste de snapshot do schema (Vitest) falha se alguém mudar o contrato sem querer.

---

## 7. Etapa 4: autenticação JWT com cookies na mesma origem

### 7.1 Senhas (`layers/api/server/lib/password.ts`)

- `bcryptjs` com custo `BCRYPT_COST` (padrão **10**). Em Workers, o bcrypt em JS consome CPU cobrada; custo 10 é o equilíbrio entre segurança e custo.
- Rejeite senha com mais de **72 bytes** em UTF-8 (limite do bcrypt) e com menos de **8 caracteres**.
- Ao verificar um hash com prefixo `$2y$` (formato do Laravel), trate-o como `$2b$` (o algoritmo é o mesmo).
- **Rehash transparente:** se o login for válido e o hash tiver custo diferente de `BCRYPT_COST`, regrave o hash.

### 7.2 Tokens (`layers/api/server/lib/jwt.ts`)

Dois tipos de token, com **segredos distintos**:

| | Access token | Refresh token |
|---|---|---|
| Algoritmo | HS256 | HS256 |
| Segredo | `JWT_ACCESS_SECRETS` | `JWT_REFRESH_SECRETS` |
| `typ` | `"access"` | `"refresh"` |
| Validade | `JWT_ACCESS_TTL_SECONDS` (padrão 900 = 15 min) | `JWT_REFRESH_TTL_SECONDS` (padrão 2592000 = 30 dias) |
| Claims | `iss`, `aud`, `sub` (userId), `iat`, `nbf`, `exp`, `jti`, `typ` | as mesmas + `fam` (ID da família de rotação) |

**Rotação de chaves:** as variáveis `JWT_*_SECRETS` contêm uma lista `kid:segredo,kid:segredo`. **O primeiro item assina** (com `kid` no header) e **todos são aceitos na verificação**. Para rotacionar: adicione uma chave nova no início, faça o deploy e, depois do TTL do refresh, remova a antiga. Cada segredo precisa ter pelo menos 32 bytes aleatórios.

A verificação sempre confere assinatura, `iss`, `aud`, `exp`, `nbf` e `typ`. **Um token com `typ` diferente do esperado é rejeitado.**

Não há compatibilidade com tokens emitidos pelo Laravel. Após o corte, todos fazem login de novo (os tokens atuais duram 2 minutos, então o impacto é nulo).

### 7.3 Transporte: cookies HttpOnly

Como o site e a API estão na mesma origem, **os dois tokens viajam em cookies HttpOnly**. O JavaScript do navegador nunca lê nem guarda tokens, o que elimina o roubo de token por XSS.

| | Cookie do access token | Cookie do refresh token |
|---|---|---|
| Nome (produção) | `__Host-cr_at` | `__Host-cr_rt` |
| Nome (dev e testes) | `cr_at` | `cr_rt` |
| `HttpOnly` | Sim | Sim |
| `Secure` | Sim (em produção) | Sim (em produção) |
| `SameSite` | **`Lax`** | **`Lax`** |
| `Path` | `/` | `/` |
| `Domain` | Ausente (preso ao host) | Ausente |
| `Max-Age` | validade do access, em segundos | validade do refresh, em segundos |

Por que estas escolhas:
- **`Path=/`:** as páginas renderizadas no servidor (ex.: `/perfil`) precisam receber os cookies para identificar o usuário no SSR.
- **`SameSite=Lax`, e não `Strict`:** com `Strict`, quem chega ao site por um link externo (Google, WhatsApp) teria a primeira página renderizada como deslogado. `Lax` envia o cookie em navegações de topo e continua bloqueando o envio em `POST` vindo de outro site.
- O prefixo **`__Host-`** obriga o navegador a exigir `Secure`, `Path=/` e ausência de `Domain`, impedindo que um subdomínio sobrescreva o cookie.

Clientes que não usam cookie (testes, um eventual app mobile) continuam podendo enviar `Authorization: Bearer <access_token>`. O `access_token` também é devolvido no corpo de `login` e `refreshToken` para esse caso. **O frontend Nuxt não deve guardar esse valor.**

### 7.4 Proteção contra CSRF

Autenticação por cookie exige proteção contra CSRF:
1. **`SameSite=Lax`** impede que outro site envie `POST` com os cookies.
2. **Exija o header `X-Requested-With: cinemaratona`** (ou equivalente fixo) em toda requisição a `/api/graphql`. Use a opção de prevenção de CSRF do Yoga, que exige um header que formulários HTML não conseguem enviar. O cliente GraphQL do frontend adiciona esse header automaticamente.
3. **Mutations só por `POST`** com `Content-Type: application/json` (é o padrão do Yoga; não habilite mutations por `GET`).
4. **Verifique o header `Origin`** em requisições `POST`: se presente e diferente da origem do app (`APP_ORIGIN`), responda 403.
5. **Sem CORS:** não envie headers `Access-Control-Allow-*`. Navegadores bloqueiam chamadas de outras origens.

### 7.5 Refresh com rotação e detecção de reuso (Redis)

Chaves no Redis (prefixo `REDIS_PREFIX`, padrão `cr:`):
- `auth:rt:{jti}` → `{ userId, fam }`, TTL = validade do refresh. É a **lista de permissão**: um refresh só é aceito se a chave existir.
- `auth:fam:{fam}:revoked` → `1`, TTL = validade do refresh.
- `auth:rt-grace:{jti}` → o par recém-emitido, TTL de **10 s** (tolerância de concorrência, abaixo).

Função central `rotateRefresh(refreshToken)` em `auth.service.ts`:
1. Verifica o JWT com o segredo de refresh e `typ = "refresh"`.
2. Se `auth:fam:{fam}:revoked` existir → rejeita.
3. Se `auth:rt-grace:{jti}` existir → devolve o par guardado ali (mesma rotação, pedida em paralelo).
4. **Consome atomicamente** `auth:rt:{jti}` (`GETDEL`). Se a chave não existir, mas a assinatura for válida, é **reuso de um token já rotacionado**: marque a família inteira como revogada e rejeite.
5. Confirma que o usuário ainda existe.
6. Emite um novo par (mesmo `fam`), grava o novo `jti` em `auth:rt:` e o par em `auth:rt-grace:{jti antigo}`.

A tolerância de 10 s existe porque o navegador pode disparar várias requisições ao mesmo tempo com o access token expirado (ex.: SSR e chamadas do cliente). Sem ela, a segunda requisição pareceria reuso e derrubaria a sessão.

### 7.6 Middleware de autenticação (`layers/api/server/middleware/auth.ts`)

Roda em **toda requisição** ao servidor, exceto arquivos estáticos (`/_nuxt/**`, `/favicon.ico`, `/robots.txt` etc.) e `/up`:
1. Se houver `Authorization: Bearer`, verifique como access token. Válido → `event.context.viewer = { id }`. **Esse caminho não usa cookies nem faz refresh.**
2. Sem `Authorization`: leia o cookie de access. Válido → `viewer = { id }`.
3. Access ausente ou expirado **e** cookie de refresh presente → chame `rotateRefresh`:
   - Sucesso: defina os dois cookies novos **na resposta desta mesma requisição** e preencha `viewer`.
   - Falha: apague os dois cookies e siga como anônimo.
4. Sem nenhum token → anônimo (`viewer = null`).
5. Com o `viewer` definido, **resolva o idioma da requisição** conforme a seção 8.1 e guarde em `event.context.locale`.

Consequências:
- **As páginas SSR já chegam ao navegador autenticadas**, com cookies renovados quando preciso. O equivalente ao `AuthInitializer` do React acontece no servidor.
- **O refresh é transparente** para as chamadas GraphQL do cliente: um access expirado com refresh válido é renovado sem erro.
- O SSR chama a API GraphQL internamente com os cookies da requisição. Use as funções de fetch do Nuxt que repassam os cookies, ou chame os services diretamente no servidor. Como o refresh já foi feito pelo middleware, **nenhum `Set-Cookie` precisa ser propagado** de chamadas internas.

### 7.7 Mutations de sessão

- **`login(email, password)`:** valida as credenciais, gera uma família nova (`fam` = UUIDv7), emite o par, grava `auth:rt:{jti}`, **define os dois cookies** e retorna `{ access_token, user }`. Credenciais inválidas → `UNAUTHENTICATED` com a mensagem exata **`Invalid credentials`** (não revele se o e-mail existe).
- **`refreshToken(refresh_token)`:** usa o cookie de refresh; sem cookie, usa o argumento. Sem token → `UNAUTHENTICATED` com mensagem `Refresh token not found`. Chama `rotateRefresh`. Sucesso → define os cookies e retorna `AuthPayload`. Falha → apaga os cookies e retorna `UNAUTHENTICATED` com mensagem `Invalid refresh token`. Com o middleware fazendo o refresh transparente, o frontend Nuxt raramente precisa desta mutation; ela continua existindo para clientes sem cookie.
- **`logout`:** se houver refresh válido, revoga a família e apaga o `jti`. Sempre apaga os dois cookies e retorna `true`.

### 7.8 HTTP 401

Nos resolvers, `requireViewer(ctx)` lança `UNAUTHENTICATED` (mensagem `Unauthenticated.`, a mesma do Lighthouse) quando `viewer` é nulo. **Toda resposta que contenha erro com `code: UNAUTHENTICATED` deve ter status HTTP 401** (extensão `http: { status: 401 }` dos erros do Yoga). O cliente GraphQL do frontend trata 401 como "sessão encerrada" e redireciona para o login.

Operações que **não** exigem autenticação: `movie` (dados públicos de catálogo), `createUser`, `login`, `refreshToken`, `logout`, `checkUserWatchedMovie`, `checkUserAddedMovieToList`, `watchedMoviesByUser`, `getAllMoviesToBeWatched` e `TotalEvaluatedMoviesByUser` (estas cinco filtram por visibilidade, seção 9.3). Todas as outras exigem.

### 7.9 Rate limit (`layers/api/server/lib/ratelimit.ts`)

Com `@upstash/ratelimit` (janela deslizante):
- `login`: **5 tentativas / 15 min por e-mail** e **20 / 15 min por IP**.
- `createUser`: **5 / hora por IP**.
- `refreshToken` e refresh pelo middleware: **30 / 5 min por IP**.
- **Buscas no TMDB por filme ainda não gravado** (o caminho "não existe no MySQL" da seção 0.9): **60 / 10 min por IP**. Só conta quando há chamada ao TMDB; leituras de filmes já gravados não têm esse limite. Isso impede que alguém varra IDs aleatórios para esgotar a cota do TMDB ou encher o banco.
- Excedido → erro `RATE_LIMITED` (HTTP 429) com a mensagem `Muitas tentativas. Tente novamente mais tarde.`

**IP do cliente (`lib/client-ip.ts`):** atrás da Cloudflare, use `CF-Connecting-IP`. Sem ele, use o primeiro IP de `X-Forwarded-For`; por último, o IP da conexão. Na Fase 1, o servidor de origem deve aceitar tráfego só via Cloudflare para que o header não seja falsificável. Se não for possível na Hostinger, registre essa limitação no relatório.

**Critérios de aceite:**

*Vitest (unidade e integração):*
- `jwt.ts`: token de refresh rejeitado como access e vice-versa; token assinado com chave antiga da lista é aceito; `iss`/`aud` errados rejeitados.
- `password.ts`: hash `$2y$` gerado pelo PHP é aceito; senha de 73 bytes rejeitada; rehash quando o custo difere.
- `rotateRefresh`: rotação normal; reuso fora da tolerância revoga a família; dois pedidos paralelos dentro de 10 s recebem o mesmo par.
- Rate limit de login dispara na 6ª tentativa para o mesmo e-mail.

*Cypress (E2E via `cy.request` em `cypress/e2e/api/`):*
- Login define os dois cookies com todos os atributos da seção 7.3, e o corpo traz `access_token` e `user`.
- Login com senha errada → mensagem exata `Invalid credentials`.
- Com o cookie de access expirado (simule TTL curto no ambiente de teste) e o de refresh válido, uma query `me` **funciona** e a resposta traz cookies novos.
- Com os dois cookies inválidos, `me` → HTTP **401**.
- `POST /api/graphql` sem o header anti-CSRF → rejeitado; com `Origin` de outro site → 403.
- `logout` apaga os cookies, e o refresh antigo deixa de funcionar.

---

## 8. Etapa 5: dados de filmes no MySQL a partir do TMDB, por idioma (regra de negócio central)

Esta etapa implementa a regra da seção 0.9. **Escreva primeiro os testes dos critérios de aceite do final da seção** (TDD).

### 8.1 Idioma da requisição (`layers/api/server/lib/locale.ts`)

- Constantes **únicas** para todo o app (o `nuxt.config.ts` do i18n importa as mesmas): `SUPPORTED_LOCALES = ['pt-BR', 'en-US', 'es-ES']` e `DEFAULT_LOCALE = 'pt-BR'`.
- O middleware de autenticação (seção 7.6), **depois de identificar o `viewer`**, resolve o idioma nesta ordem de prioridade:
  1. **Usuário autenticado:** `users.locale` (a preferência global do usuário).
  2. **Header `X-Locale`:** enviado pelo cliente GraphQL do frontend com o idioma atual do `@nuxtjs/i18n` (vale para visitantes anônimos, inclusive durante o SSR).
  3. **Header `Accept-Language`**, casando pelo idioma quando a variante não for suportada: `pt-PT` → `pt-BR`, `es-MX` → `es-ES`, `en-GB` → `en-US`.
  4. `DEFAULT_LOCALE`.
- **Qualquer valor fora da lista é ignorado**: nunca gera erro, nunca é gravado e nunca é enviado ao TMDB.
- O resultado fica em `event.context.locale` e no contexto GraphQL (`ctx.locale`). As respostas de `/api/graphql` incluem o header `Content-Language` com o idioma usado.
- **Alinhamento com o frontend:** ao fazer login e ao chamar `updateMyLocale`, o frontend troca o idioma do `@nuxtjs/i18n` para o do usuário. Assim, a interface e os dados ficam no mesmo idioma.

### 8.2 Cliente do TMDB (`layers/api/server/services/tmdb.service.ts`)

Responsabilidade única: buscar e mapear. **Não acessa o banco.**
- **Uma única chamada por filme:**
  `GET {TMDB_BASE_URL}/movie/{id}?language=en-US&append_to_response=translations,images&include_image_language=pt,en,es,null`
  com `Authorization: Bearer <VITE_API_ACCESS_TOKEN>` (seção 0.8).
  - `language=en-US` faz a resposta principal vir em inglês, que é a base dos fallbacks de texto.
  - `translations` traz título, sinopse e tagline de todos os idiomas disponíveis.
  - `images` com `include_image_language` traz a **lista de caminhos** de pôsteres em português, inglês, espanhol e sem texto. São metadados, não imagens: nenhum arquivo é baixado.
- Timeout de 5 s (`AbortSignal.timeout`). Uma nova tentativa apenas em erro de rede ou 5xx.
- Resultado tipado e discriminado: `{ kind: 'found', movie }`, `{ kind: 'not_found' }` (HTTP 404) ou `{ kind: 'unavailable' }` (timeout, erro de rede, 5xx, 429).
- `fetchGenres(locale)`: `GET {TMDB_BASE_URL}/genre/movie/list?language={locale}` (seção 8.5).
- **Nenhuma requisição a `image.tmdb.org`** ou a qualquer outro endereço de imagem.

### 8.3 Dados neutros (`movies` e `movie_genres`)

Da resposta principal: `original_title`, `original_language`, `release_date` (`""` vira `NULL`), `runtime`, `vote_average`, `vote_count`, `origin_country` (como texto JSON), `poster_path` (vira `default_poster_path`) e `backdrop_path`. Os IDs de `genres` vão para `movie_genres`, preservando a ordem em `position`. O `tmdb_payload` recebe a resposta principal **sem** `translations` e `images`.

### 8.4 Traduções por idioma (`movie_translations`) e cadeia de fallback

Para **cada** idioma suportado `L` (ex.: `es-ES`, com idioma `es` e região `ES`), monte uma linha:

| Campo | Regra, na ordem |
|---|---|
| Tradução base | 1) Entrada de `translations` com o mesmo idioma **e** região (`es`/`ES`). 2) Entrada com o mesmo idioma e outra região (ex.: `es`/`MX`). 3) Nenhuma |
| `title` | 1) Título da tradução base, se não vazio. 2) `original_title`, se `original_language` for o idioma de `L`. 3) Título da resposta principal (en-US). 4) `original_title` |
| `overview` | 1) Sinopse da tradução base, se não vazia. 2) Sinopse da resposta principal (en-US). 3) `NULL` |
| `tagline` | Tagline da tradução base, ou `NULL`. **Sem fallback** (é texto de marketing; mostrar em outro idioma não ajuda) |
| `poster_path` | 1) O pôster de `images.posters` com `iso_639_1` igual ao idioma de `L`, com maior `vote_average` (desempate por `vote_count`). 2) `default_poster_path` |
| `source_locale` | O código da tradução base usada (ex.: `es-MX`); `en-US` se o texto veio da resposta principal; `original` se veio de `original_title` |
| `is_fallback` | `true` se o `title` ou o `overview` não vieram da tradução do próprio idioma `L` |

Para `en-US`, a tradução base e a resposta principal coincidem; o resultado precisa ser o mesmo.

### 8.5 Nomes de gêneros (`genre_translations`)

- `scripts/sync-tmdb-genres.ts` chama `fetchGenres` uma vez por idioma (**3 chamadas no total, não por filme**) e faz upsert em `genre_translations`. Rode no deploy, depois das migrations, e no setup dos testes (contra o mock).
- Ao gravar um filme, se algum `genre_id` dele não tiver nome em algum idioma suportado (gênero novo no TMDB), chame `fetchGenres` para os idiomas faltantes e grave antes de responder.
- Na API, `Movie.genres` devolve os nomes no idioma de `ctx.locale`, na ordem de `position`.

### 8.6 Fluxo `getMovie(tmdbId, locale)` (`layers/api/server/services/movie.service.ts`)

1. **Consulta o MySQL:** `movies` com `JOIN` em `movie_translations` para (`tmdb_id`, `locale`).
2. **Se existir, retorna.** Fim. **O TMDB não é chamado.**
3. Se o filme existir em `movies` mas faltar a tradução do idioma (só acontece quando um idioma novo for adicionado à lista), siga para o passo 5 e, ao final, **grave apenas as traduções faltantes**, sem alterar os dados neutros.
4. Se o filme não existir, consulta o cache negativo no Redis (`tmdb:missing:{id}`). Se existir → `NOT_FOUND` com a mensagem `Filme não encontrado no TMDB.`
5. Aplica o rate limit de buscas no TMDB (seção 7.9).
6. **Adquire o lock** `lock:tmdb:{id}` (`SET NX EX 10`), para que requisições simultâneas pelo mesmo filme, **em qualquer idioma**, gerem **uma única** chamada ao TMDB. Quem não conseguir o lock espera 200 ms e volta ao passo 1, até 5 vezes; depois disso, segue sem o lock.
7. **Busca no TMDB (seção 8.2):**
   - `found` → **numa transação**, grava `movies`, `movie_genres` e as **três** linhas de `movie_translations` com `INSERT IGNORE` (se outra requisição gravou antes, mantém as linhas existentes). Garante os nomes de gêneros (8.5). Relê do MySQL no idioma pedido e retorna.
   - `not_found` → grava `tmdb:missing:{id}` com TTL de `TMDB_NEGATIVE_CACHE_TTL_SECONDS` (padrão 3600) e retorna `NOT_FOUND`.
   - `unavailable` → **não grava nada** e retorna `TMDB_UNAVAILABLE` (HTTP 503) com a mensagem `Não foi possível obter os dados do filme agora. Tente novamente.`
8. Libera o lock.

### 8.7 Leitura em lote e listas

- `movieByTmdbIdLoader`, por requisição, com chave (`tmdbId`, `locale`): **uma única consulta** com `JOIN` para todos os IDs. Para os ausentes (caso raro), aplica o fluxo 8.6 com **no máximo 5 buscas simultâneas ao TMDB**, limite implementado à mão (premissa 0.2.5).
- `genresByMovieLoader` com chave (`tmdbId`, `locale`): uma única consulta `movie_genres` + `genre_translations`.
- As listas (`watchedMoviesByUser`, `getAllMoviesToBeWatched`) fazem `JOIN` com `movies` e `movie_translations` no idioma de `ctx.locale`. A chave estrangeira garante que todo filme de uma lista já está gravado, e o passo 7 sempre grava os três idiomas.

### 8.8 Gravações que dependem de um filme

`markMovieAsWatched`, `markMovieAsMovieToBeWatched` e `createReview` chamam `getMovie(tmdbId, ctx.locale)` **antes** de gravar:
- Filme já no MySQL → segue sem chamar o TMDB.
- Filme ausente → o fluxo 8.6 busca e grava nos três idiomas; depois a operação segue.
- `NOT_FOUND` → a operação falha com `BAD_USER_INPUT` e a mensagem `Filme não encontrado no TMDB.`
- `TMDB_UNAVAILABLE` → a operação falha com o mesmo erro 503. **Não há como gravar a marcação sem o filme**, porque a chave estrangeira exige a linha em `movies`.

### 8.9 Papel do Redis nesta etapa

Somente: o lock do passo 6, o cache negativo do passo 4 e o rate limit. **Nenhum dado de filme é guardado no Redis.**

### 8.10 Termos de uso do TMDB

Guardar dados do TMDB em banco próprio está sujeito aos termos de uso da API do TMDB (incluindo a exigência de atribuição na interface). Antes do deploy em produção, **leia os termos vigentes** e registre no relatório final qualquer restrição encontrada sobre armazenamento ou prazo de retenção.

**Critérios de aceite (Vitest, com o mock do TMDB contando as requisições):**
- **Filme já no MySQL no idioma pedido:** `movie(id)` retorna os dados do MySQL e o mock registra **zero** requisições.
- **Primeiro clique (pt-BR):** **exatamente uma** requisição a `/movie/{id}` com `append_to_response=translations,images`; grava 1 linha em `movies`, as linhas de `movie_genres` e **3 linhas** em `movie_translations`; a resposta vem em pt-BR.
- **Clique seguinte em en-US e em es-ES:** **zero** requisições; cada resposta vem no seu idioma.
- **Fallbacks:** com o mock sem sinopse em es-ES, `overview` em es-ES = sinopse en-US e `is_fallback = true`; sem tradução es-ES, mas com es-MX, usa es-MX e `source_locale = 'es-MX'`; sem título em pt-BR e com `original_language = 'pt'`, usa `original_title`.
- **Pôster por idioma:** o pt-BR recebe o pôster `pt` de maior nota; sem pôster `pt`, recebe `default_poster_path`.
- **Gêneros:** `genres` volta com nomes no idioma pedido (ex.: `Ação` / `Action` / `Acción`), na ordem do TMDB.
- **Idioma da requisição:** usuário autenticado com `locale = es-ES` recebe es-ES mesmo enviando `X-Locale: en-US`; anônimo com `X-Locale: en-US` recebe en-US; `X-Locale: fr-FR` é ignorado e vale o `Accept-Language`; `Accept-Language: pt-PT` resulta em pt-BR; sem nada, pt-BR.
- **Tradução faltante com filme existente:** uma requisição ao TMDB; só as traduções faltantes são gravadas e os dados neutros ficam iguais.
- **Sem imagens:** o mock não recebe nenhuma requisição fora de `/movie/{id}` e `/genre/movie/list`, e nenhum arquivo é escrito em disco.
- **Concorrência:** 10 consultas simultâneas ao mesmo filme ausente, em idiomas variados, geram **uma** requisição ao TMDB e **uma** linha em `movies`.
- **Filme inexistente (404):** `NOT_FOUND`; nada é gravado; uma nova consulta dentro de 1 hora não chama o TMDB.
- **TMDB fora do ar:** `TMDB_UNAVAILABLE` (HTTP 503); nada é gravado.
- **Marcação de filme ausente:** `markMovieAsWatched` grava o filme nos três idiomas e depois a marcação.
- **Lista de 50 filmes:** uma consulta SQL para filmes e traduções, uma para gêneros e **zero** requisições ao TMDB.

---

## 9. Etapa 6: resolvers e regras de negócio

### 9.1 Regras gerais

- O resolver valida o input com `zod`, chama o service e mapeia o resultado. Nada de SQL no resolver.
- **O usuário autenticado vem sempre de `ctx.viewer`.**
- IDs inválidos (UUID malformado, ID do TMDB não numérico ou ≤ 0) → `BAD_USER_INPUT`.
- Listas são ordenadas por `created_at` **decrescente**.
- Cada lista retorna no máximo `LIST_MAX_ITEMS` itens (padrão 500); `total` sempre traz a contagem completa. Paginação por cursor fica para depois (seção 13).

### 9.2 Comportamento de cada operação

**`createUser(input)`**
- Validação: `name` com 1 a 255 caracteres depois de `trim`; `email` válido, normalizado para minúsculas; `password` conforme 7.1.
- E-mail já existente → `CONFLICT` com a mensagem `E-mail já cadastrado.`
- `locale`: o valor informado ou, se omitido, `ctx.locale` (seção 8.1).
- Retorna o `User`. **Não faz login automático** (o comportamento atual é o mesmo).

**`login`, `refreshToken`, `logout`**: seção 7.7.

**`updateMyLocale(locale)`**
- Requer autenticação.
- Grava `users.locale` e retorna o `User`. A partir da próxima requisição, os dados de catálogo vêm no novo idioma (seção 8.1). O frontend troca o idioma da interface ao receber a resposta.

**`me`**: requer autenticação; retorna o usuário de `viewer`. Usuário apagado → `UNAUTHENTICATED`.

**`movie(id)`** (clique no card do filme)
- Não exige autenticação.
- `id` deve ser um inteiro positivo; caso contrário, `BAD_USER_INPUT`.
- Chama `getMovie(id, ctx.locale)` (seção 8.6): **MySQL primeiro; se não existir, TMDB e gravação no MySQL dos três idiomas.**
- Mapeamento: `id` e `movie_id_from_api` = `tmdb_id`; `locale` = `ctx.locale`; `title`, `overview`, `tagline`, `poster` e `poster_path` vêm de `movie_translations` no idioma; `translation_fallback` = `is_fallback`; `genres` com os nomes de `genre_translations` no idioma; `origin_country` do texto JSON; os demais campos de `movies`; `release_date` no formato `AAAA-MM-DD`; `created_at`/`updated_at` da linha em `movies`.
- Erros: `NOT_FOUND` (filme inexistente no TMDB) e `TMDB_UNAVAILABLE` (seção 8.6).

**`markMovieAsWatched(input)`** e **`markMovieAsMovieToBeWatched(input)`**
- Requer autenticação.
- Chama `getMovie(movie_id_from_api, ctx.locale)` (seção 8.8): garante que o filme está no MySQL, buscando no TMDB só se faltar.
- Insere em `user_watched_movies` ou `movies_to_be_watched` com `visibility = 'public'`.
- **Idempotente:** se já existir, não dá erro; retorna o mesmo payload.
- Retorna `{ movie_id: <tmdbId>, user_id: <viewer.id> }`.
- Não remove o filme da lista "quero assistir" ao marcar como assistido (o comportamento atual também não remove). Registre isso como ponto de decisão no relatório.

**`createReview(input)`**
- Requer autenticação.
- `rating` é obrigatório: inteiro de 1 a 5. Fora da faixa → `BAD_USER_INPUT` com a mensagem `A nota deve ser um inteiro de 1 a 5.`
- `review` opcional, com no máximo 5.000 caracteres depois de `trim`; string vazia vira `null`.
- **Upsert** por (`user_id`, `movie_id`): se já existir avaliação, atualiza nota e texto e mantém o `id`.
- Chama `getMovie(movie_id_from_api, ctx.locale)` antes de gravar (seção 8.8).
- Retorna `Review` com `movie_id` = ID do TMDB.
- Não marca o filme como assistido automaticamente (o comportamento atual também não marca).

**`checkUserWatchedMovie(user_id, movie_id)`** e **`checkUserAddedMovieToList(user_id, movie_id)`**
- Leitura pura. **Nunca grava.**
- Retorna `true` se a linha existe **e** é visível para o `viewer` (9.3); caso contrário, `false`.

**`watchedMoviesByUser(user_id)`** e **`getAllMoviesToBeWatched(user_id)`**
- Usuário inexistente → `NOT_FOUND` com a mensagem `Usuário não encontrado.` (a mesma de hoje).
- Retorna `{ total, movies }`, considerando apenas as linhas visíveis para o `viewer`.
- Os filmes vêm de um **`JOIN` com `movies` e `movie_translations` no idioma de `ctx.locale`** na mesma consulta da lista; os gêneros, do `genresByMovieLoader`. **Nenhuma chamada ao TMDB.** O mapeamento de cada `Movie` é o mesmo de `movie(id)`.

**`TotalEvaluatedMoviesByUser(user_id)`**
- Usuário inexistente → `NOT_FOUND` com a mensagem `Usuário não encontrado.`
- `total` = número de **reviews do usuário** visíveis para o `viewer` (corrige o bug atual).

**Campos de `User`**
- `email` e `locale`: o valor se `viewer.id === user.id`; senão `null`.
- `friends`: usuários com amizade `accepted` **em qualquer direção** (a regra de negócio diz que a amizade é bidirecional; o código atual só considera uma direção).
- `friendRequestsSent` / `friendRequestsReceived`: amizades `pending` em que o usuário é `user_id` / `friend_id`.
- `recommendations`: as linhas de `friend_recommendations` do usuário.
- **Os quatro campos acima só são resolvidos para o próprio usuário.** Para os demais, retornam lista vazia. Isso fica assim até existir um modelo de privacidade para amizades.
- Todos via DataLoader (`userByIdLoader`, `friendsByUserLoader` etc.). **Nenhuma query dentro de laço.**

### 9.3 Visibilidade (`layers/api/server/services/visibility.service.ts`)

Implemente agora a regra completa, mesmo que, por enquanto, todos os registros sejam gravados como `public`:

| `visibility` | Quem vê |
|---|---|
| `public` | Qualquer pessoa, inclusive anônimos |
| `friends` | O dono e quem tem amizade `accepted` com ele (em qualquer direção) |
| `private` | Somente o dono |

Aplique o filtro **no SQL** (cláusula `WHERE`), não filtrando em memória depois.

### 9.4 Erros padronizados (`layers/api/server/graphql/errors.ts`)

| `extensions.code` | HTTP | Uso |
|---|---|---|
| `UNAUTHENTICATED` | 401 | Sem sessão, token inválido ou expirado, refresh inválido |
| `FORBIDDEN` | 403 | Autenticado sem permissão; `Origin` inválido |
| `BAD_USER_INPUT` | 400 | Validação |
| `NOT_FOUND` | 404 | Recurso inexistente |
| `CONFLICT` | 409 | Unicidade |
| `RATE_LIMITED` | 429 | Rate limit |
| `TMDB_UNAVAILABLE` | 503 | Filme ausente no MySQL e TMDB inacessível (seção 8.6) |
| `INTERNAL_SERVER_ERROR` | 500 | Qualquer outro, com mensagem genérica em produção |

Em produção, **erros inesperados são mascarados** (mensagem genérica). O erro real vai para o log com um ID de correlação, que também é devolvido em `extensions.requestId`.

**Erros e internacionalização:** as mensagens de erro do backend ficam fixas (em português, e `Invalid credentials` por compatibilidade). **O frontend exibe o texto traduzido a partir de `extensions.code`**, usando os arquivos de mensagens do `@nuxtjs/i18n`. Nunca dependa do texto da mensagem para decidir o que mostrar.

**Critérios de aceite:** cada operação da seção 9.2 tem testes de integração em Vitest cobrindo o caminho feliz, a validação e a autorização. A matriz de visibilidade (3 níveis × dono / amigo / estranho / anônimo) é testada para as cinco queries públicas.

---

## 10. Etapa 7: servidor GraphQL, renderização, segurança e observabilidade

### 10.1 Yoga (`layers/api/server/graphql/yoga.ts` e `layers/api/server/api/graphql.ts`)

- Rota **`/api/graphql`** aceitando `POST` (e `GET` apenas para queries e para o GraphiQL em desenvolvimento).
- Converta o evento do Nitro/H3 numa `Request` Web padrão e devolva a `Response` do `yoga.fetch`, passando `event.context.viewer` e os helpers de cookie para o contexto GraphQL. **Não use APIs específicas do Node** nesse caminho, para que a rota rode igual em Workers.
- Plugins e opções:
  - **`graphql-armor`**: profundidade máxima 8, até 15 aliases, até 50 diretivas, até 1.000 tokens e custo máximo 5.000.
  - **Prevenção de CSRF** conforme 7.4.
  - **Introspecção e GraphiQL** controlados por `GRAPHQL_INTROSPECTION` (padrão `false` em produção).
  - **Erros mascarados** em produção.
  - **CORS desligado.**
  - Limite de corpo da requisição: 100 KB.

### 10.2 Regras de renderização e cache HTTP

O app combina SSR para páginas dinâmicas e SSG para páginas estáticas. Para o escopo deste documento, garanta:
- `routeRules` para `/api/**` com `Cache-Control: no-store`.
- **Toda resposta que dependa do usuário** (qualquer página SSR renderizada com `viewer` não nulo) sai com `Cache-Control: private, no-store`. Configure isso no middleware de autenticação ou num hook de resposta.
- Páginas estáticas futuras usam `prerender` em `routeRules`, **uma vez por idioma** (as URLs já são separadas pelo prefixo do idioma). As regras de cada página ficam com quem construir o frontend.

### 10.3 Logs (`layers/api/server/lib/logger.ts`)

- Uma linha JSON por evento: `level`, `msg`, `requestId`, `operationName`, `durationMs`, `userId` (se houver), `status`.
- **Redação obrigatória** de `password`, `access_token`, `refresh_token`, `authorization`, `cookie`, `set-cookie` e `email` em qualquer nível de aninhamento.
- Use apenas `console` por baixo (funciona em Node e Workers).

### 10.4 Health check e frontend mínimo

- `GET /up` responde `{"status":"ok"}`. Com `?deep=1`, também testa MySQL (`SELECT 1`) e Redis (`PING`) e responde 503 se algum falhar.
- Crie apenas o mínimo de frontend para validar o SSR autenticado e o i18n: uma página `/login` com formulário, uma página `/me` que, renderizada no servidor, mostra o nome do usuário ou redireciona para `/login`, e um seletor de idioma em `/me` que chama `updateMyLocale`. As três telas existem nos três idiomas (`/login`, `/en-US/login`, `/es-ES/login` etc.). Elas servem aos testes E2E de UI da seção 11.3. As demais telas ficam fora do escopo.

**Critérios de aceite:**
- Uma query com profundidade 9 é rejeitada (Vitest).
- Uma introspecção em produção é rejeitada (Vitest).
- Os logs de um login não contêm senha, token, cookie nem e-mail (Vitest).
- Respostas de `/api/graphql` têm `Cache-Control: no-store`, e a página `/me` autenticada tem `private, no-store` (Cypress).

---

## 11. Etapa 8: testes (TDD, Vitest e Cypress)

### 11.1 Fluxo TDD obrigatório

Para **cada** item das seções 5 a 10:
1. **Red:** escreva o teste (Vitest ou Cypress, conforme 11.2) e confirme que ele **falha pelo motivo esperado**.
2. **Green:** escreva o mínimo de código para passar.
3. **Refactor:** melhore o código com todos os testes verdes.

Faça commits pequenos que mostrem o ciclo (teste e implementação podem ir no mesmo commit, desde que o teste tenha sido escrito antes). Nenhum PR ou entrega com código de produção sem teste correspondente.

### 11.2 O que vai em cada ferramenta

| Tipo | Ferramenta | Onde | Cobre |
|---|---|---|---|
| Unitário de backend | **Vitest** | `layers/api/tests/unit/` | `lib/*` (jwt, password, client-ip, logger), regras dos services com dependências simuladas |
| Integração de backend | **Vitest** + `@nuxt/test-utils` | `layers/api/tests/integration/` | Operações GraphQL contra **MySQL e Redis reais** do Docker, com o mock do TMDB; migrations; visibilidade; DataLoaders |
| E2E da API | **Cypress** (`cy.request`) | `cypress/e2e/api/` | O app compilado em execução: cookies e seus atributos, refresh transparente, 401, CSRF, `Cache-Control` |
| E2E de interface | **Cypress** | `cypress/e2e/ui/` | Fluxos pelo navegador: login, sessão restaurada no SSR, logout. Toda tela nova nasce com um teste Cypress que falha |

### 11.3 Detalhes de configuração

**Vitest**
- `vitest.config.ts` com dois projetos: `unit` (ambiente Node, sem banco) e `integration` (usa os serviços do Docker).
- Na integração, cada arquivo de teste começa com o banco limpo (transação revertida ou `TRUNCATE` por arquivo) e com o prefixo de Redis exclusivo do teste.
- O TMDB **sempre** responde pelo mock (`TMDB_BASE_URL` apontando para `tests/mocks/tmdb-server.ts`). Nenhum teste chama a API real.
- Reescreva os testes do Laravel listados na seção 1.9.
- **Teste de vazamento de credenciais** (seção 0.8): depois do build, nenhum arquivo de `.output/public/` contém os valores de `VITE_API_ACCESS_TOKEN` ou `VITE_API_KEY`.
- **Teste de dependências:** compare as dependências diretas do `package.json` com a lista da premissa 0.2.5 (mais as aprovadas e registradas no `README.md`). O teste falha se houver qualquer outro pacote.

**Cypress**
- `cypress.config.ts` com `baseUrl` do app compilado (ex.: `http://localhost:3000`).
- `pnpm test:e2e`: compila o app, sobe com `pnpm preview` usando as variáveis de teste (TTL de access curto, por exemplo 5 s, para testar o refresh), espera `GET /up` responder e roda `cypress run`.
- `setupNodeEvents` expõe tarefas `db:reset` e `db:seed` que acessam o MySQL de teste, para que cada spec comece de um estado conhecido.
- Comandos customizados em `cypress/support/`: `cy.gql(query, variables)` (já envia o header anti-CSRF) e `cy.login(email, password)`.
- **Não use `cy.intercept` para simular o TMDB:** as chamadas saem do servidor. Use o mock do TMDB.
- Specs mínimos desta reconstrução:
  - `api/auth.cy.ts`: todos os critérios Cypress da seção 7.9.
  - `api/movies.cy.ts`: marcar como assistido, listar, verificar, marcação idempotente.
  - `api/reviews.cy.ts`: avaliar, reavaliar (upsert), nota fora da faixa.
  - `api/movie-details.cy.ts`: **a regra de negócio central** de ponta a ponta. Consulta `movie(id)` de um filme ausente com `X-Locale: pt-BR` (o contador do mock do TMDB sobe para 1, e as três traduções aparecem no MySQL, verificadas por uma tarefa `db:query`); consulta de novo em `en-US` e `es-ES` (o contador continua em 1, e os textos mudam de idioma); filme inexistente; TMDB fora do ar.
  - `ui/session.cy.ts`: login pela página `/login`; `/me` renderizada no servidor já autenticada (verifique o HTML recebido, antes da hidratação); sessão mantida após recarregar com o access expirado; logout.
  - `ui/i18n.cy.ts`: `/en-US/login` e `/es-ES/login` mostram os textos no idioma; um usuário troca o idioma em `/me` (o valor persiste em `users.locale`); depois de sair e entrar de novo, a interface abre no idioma escolhido.

**Portabilidade para Workers**
- Um job de CI compila com `pnpm build:cf`, sobe o resultado com `wrangler dev` (com `localConnectionString` do Hyperdrive apontando para o MySQL do Docker e o proxy REST do Redis) e roda os specs de `cypress/e2e/api/` contra ele.

**Critérios de aceite:** `pnpm test`, `pnpm test:e2e` e `pnpm typecheck` passam por inteiro, e o job de portabilidade passa.

---

## 12. Etapa 9: deploy da Fase 1 (Hostinger + Cloudflare) e caminho para as Fases 2 e 3

> **Operações que alteram infraestrutura (criar ou substituir site, banco, DNS, variáveis de ambiente, deploy) exigem aprovação explícita do usuário antes de cada execução.** O usuário tem acesso aos MCPs da Hostinger nesta máquina; use-os somente depois da aprovação.

### 12.1 Variáveis de ambiente

Crie o `.env.example` com todas estas chaves e **sem valores reais**:

```dotenv
NODE_ENV=production
# PORT é definida pela Hostinger; não fixe.

# App
APP_ORIGIN=https://cinemaratona.com.br

# Banco
DATABASE_URL=mysql://USUARIO:SENHA@127.0.0.1:3306/NOME_DO_BANCO
DB_POOL_MAX=5

# Redis (Upstash REST; em dev e testes, o proxy local do docker-compose)
REDIS_REST_URL=
REDIS_REST_TOKEN=
REDIS_PREFIX=cr:

# JWT — formato "kid:segredo,kid:segredo"; o primeiro assina
JWT_ACCESS_SECRETS=
JWT_REFRESH_SECRETS=
JWT_ISSUER=https://cinemaratona.com.br
JWT_AUDIENCE=cinemaratona
JWT_ACCESS_TTL_SECONDS=900
JWT_REFRESH_TTL_SECONDS=2592000

# Senhas
BCRYPT_COST=10

# GraphQL
GRAPHQL_INTROSPECTION=false
LIST_MAX_ITEMS=500
LOG_LEVEL=info

# TMDB (somente no servidor; seção 0.8)
# Já existem no .env de desenvolvimento com estes nomes. Em produção, defina-as nas variáveis do servidor.
VITE_API_ACCESS_TOKEN=
VITE_API_KEY=
TMDB_BASE_URL=https://api.themoviedb.org/3
TMDB_NEGATIVE_CACHE_TTL_SECONDS=3600
# Idiomas suportados e idioma padrão NÃO são variáveis de ambiente: são constantes em lib/locale.ts (seção 8.1).

# Backup (Cloudflare R2, API compatível com S3)
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BACKUP_BUCKET=cinemaratona-backups
```

Os nomes dos cookies derivam de `NODE_ENV` (seção 7.3) e não são configuráveis. `layers/api/server/lib/env.ts` valida todas as variáveis com `zod` na inicialização e **falha no boot** se faltar alguma obrigatória. Nenhuma delas pode ir para o `runtimeConfig.public` do Nuxt. As duas chaves `VITE_API_*` seguem as regras da seção 0.8: só no servidor, lidas em tempo de execução.

### 12.2 Hostinger (app Nuxt + MySQL)

1. **O site `cinemaratona.com.br` já existe no plano** (tipo "outro", sem banco). Antes de qualquer mudança: verifique o conteúdo atual, faça backup dele e **peça aprovação ao usuário**. Depois, configure o domínio como aplicação Node.js no hPanel (ou recrie o site como app Node.js, se a conversão não for possível).
2. Crie um banco MySQL e um usuário dedicados, com senha forte gerada.
3. Execute `SELECT VERSION();` e registre a versão no `README.md`. Se divergir da usada no Docker, ajuste o `docker-compose.yml` e rode os testes de novo.
4. Defina as variáveis de ambiente pelo hPanel ou pelo MCP (`hosting_nodejs_replace-environment-variables`). **Atenção: essa operação substitui o conjunto inteiro de variáveis.** Envie sempre a lista completa.
5. **Migrations e gêneros:** rode `pnpm db:migrate` e depois `scripts/sync-tmdb-genres.ts` a partir da máquina local, com acesso remoto ao MySQL **liberado temporariamente só para o IP local**. Remova a regra de acesso remoto logo depois.
6. Build com o preset `node-server`; o ponto de entrada é `.output/server/index.mjs`. O servidor escuta na `PORT` fornecida pela Hostinger.
7. Confirme `GET https://cinemaratona.com.br/up?deep=1` → 200 e rode os specs `cypress/e2e/api/` contra a produção **somente com um usuário de teste criado para isso** e apagado ao final (com aprovação do usuário).

### 12.3 Redis (Upstash)

Crie um banco Redis no Upstash na **região mais próxima do datacenter da Hostinger** (São Paulo, se houver). Use as credenciais **REST**. Configure um **budget** mensal no painel para evitar cobrança inesperada.

### 12.4 Cloudflare (Fase 1: DNS, proxy e WAF)

1. Adicione `cinemaratona.com.br` à Cloudflare e troque os nameservers no registrador (para `.com.br`, é o **Registro.br**).
2. **Antes de trocar os nameservers, recrie na Cloudflare todos os registros DNS atuais**, especialmente **MX/SPF/DKIM do e-mail**. Sem isso, o e-mail para de funcionar.
3. `cinemaratona.com.br` e `www` → servidor Hostinger, **com proxy ativo**. Redirecione `www` para o domínio sem `www` (os cookies `__Host-` ficam presos a um único host).
4. SSL/TLS no modo **Full (strict)**. Confirme que a Hostinger emitiu certificado válido para o domínio.
5. **WAF, regra de rate limiting** (o plano gratuito permite uma): caminho `/api/graphql`, 60 requisições em 10 s por IP, bloqueio por 10 s.
6. **Não ative** "Bot Fight Mode" nem desafios em `/api/graphql`: eles quebram chamadas de API.
7. **Cache:** a Cloudflare não armazena HTML por padrão; mantenha assim. Os arquivos de `/_nuxt/` são versionados por hash e podem ser cacheados longamente.

### 12.5 Backup (obrigatório, porque o Premium não tem backup manual)

`scripts/backup-mysql-to-r2.ts`:
1. Executa `mysqldump --single-transaction --routines=false --triggers=false` do banco do app e compacta com gzip.
2. Envia ao bucket R2 `R2_BACKUP_BUCKET` com nome `mysql/AAAA-MM-DD/HHmm.sql.gz`. **O envio ao R2 (API S3, com assinatura AWS SigV4) exige um pacote fora da lista da premissa 0.2.5: pergunte ao desenvolvedor** qual usar, ou se prefere que a assinatura seja implementada à mão com WebCrypto.
3. Remove o arquivo local.

Configure **cron diário** no hPanel. No R2, crie uma regra de ciclo de vida apagando objetos com mais de **30 dias**. **Teste a restauração uma vez** num banco Docker local e registre o resultado no `README.md`.

### 12.6 Gatilhos para sair da Fase 1

Monitore e avise o usuário quando ocorrer qualquer um destes:
- Banco do app acima de **2 GB** (o limite do plano é 3 GB por banco).
- Avisos de restrição no plano Hostinger (captcha, bloqueio temporário, restrição de banco), consultáveis pelo MCP `hosting_service-notices_list`. **Um captcha da Hostinger quebra as chamadas a `/api/graphql`**: é o gatilho mais urgente.
- Tempo de resposta p95 das páginas SSR ou de `/api/graphql` acima de 800 ms de forma consistente.

### 12.7 Fase 2: app inteiro para Cloudflare Workers (referência)

1. `pnpm build:cf` (preset `cloudflare_module`), com a flag de compatibilidade `nodejs_compat` no `wrangler`. O Worker serve SSR, API e arquivos estáticos.
2. Crie um **Hyperdrive** apontando para o MySQL da Hostinger. Isso exige liberar acesso remoto ao MySQL para qualquer host (`%`), porque a Cloudflare não tem IP fixo: use senha forte e um usuário com permissões mínimas. **Verifique antes se o MySQL da Hostinger aceita TLS** em conexões remotas e registre o resultado.
3. Passe o binding `HYPERDRIVE` para o caminho de conexão da seção 5.3.
4. Redis, JWT, cookies e CSRF não mudam.
5. Aponte `cinemaratona.com.br` para o Worker (domínio personalizado) e desligue o app Node na Hostinger depois de validar.

### 12.8 Fase 3: banco para fora da Hostinger (referência)

1. Crie o banco de destino MySQL-compatível (ex.: TiDB Cloud Starter, na região mais próxima).
2. `mysqldump` do banco da Hostinger → importação no destino.
3. Troque `DATABASE_URL` (ou o Hyperdrive).
4. Rode as suítes de integração (Vitest) e E2E da API (Cypress) contra o novo banco antes do corte.
5. Se o destino for TiDB, revise: as chaves estrangeiras são suportadas nas versões atuais (confirme na versão contratada), e as regras da seção 5.1 já evitam as incompatibilidades conhecidas.

---

## 13. Fora do escopo desta reconstrução (próximos passos)

Não implemente nada desta lista sem pedido explícito. O modelo de dados já está preparado para os três primeiros itens. Tudo o que vier daqui também segue as premissas da seção 0.2.

1. **Escolher a visibilidade** ao marcar ou avaliar um filme (argumento `visibility` nos inputs). A coluna já existe com padrão `public`.
2. **Mutations de amizade:** enviar, aceitar, recusar e bloquear. Usar `friendships`; não recriar `friend_invites` nem `connections`.
3. **Feed** cronológico das atividades visíveis dos amigos, com paginação por cursor.
4. **Paginação por cursor** em todas as listas.
5. **Demais queries de catálogo do TMDB no servidor** (busca, populares, melhores avaliados, elenco, provedores de streaming), substituindo as chamadas que o React fazia do navegador. Os **detalhes do filme** já estão no escopo (query `movie(id)`). Listas como "populares" mudam com frequência e não se encaixam na tabela permanente `movies`: defina com o desenvolvedor onde guardá-las antes de implementar.
6. **As telas do frontend** em `app/`, portadas do React.
7. Recuperação de senha e verificação de e-mail.
8. Exportação de dados para recomendações, como script de linha de comando (nunca como mutation pública).
9. Upload de imagens de usuário (avatar etc.) para o Cloudflare R2 com URLs pré-assinadas.
10. **Adicionar um idioma:** incluir o código em `SUPPORTED_LOCALES`, criar o arquivo de mensagens do `@nuxtjs/i18n` e rodar `scripts/sync-tmdb-genres.ts`. As traduções de filmes já gravados são preenchidas sob demanda pelo passo 3 do fluxo 8.6. Se for preciso preenchê-las de uma vez, crie um script de preenchimento com rate limit próprio (o TMDB tem limite de requisições).

---

## 14. Entrega final

Ao concluir, entregue ao usuário um relatório com:

1. Resultado de `pnpm test` (Vitest), `pnpm test:e2e` (Cypress), `pnpm typecheck`, `pnpm build`, `pnpm build:cf` e do job de portabilidade.
2. Evidência do TDD: lista dos testes escritos por etapa.
3. URL em produção e o resultado do `GET /up?deep=1`, se o deploy tiver sido aprovado e feito.
4. Versão do MySQL/MariaDB da Hostinger encontrada.
5. Resultado do teste de restauração do backup.
6. **Decisões que ficaram para o usuário confirmar**, com o padrão adotado:
   - Dados de filmes sem atualização automática (seção 0.9).
   - Cadeia de fallback das traduções (seção 8.4), em especial usar a sinopse em inglês quando falta a do idioma.
   - Prioridade do idioma: a preferência do usuário vence o idioma da página (seção 8.1).
   - URLs com prefixo de idioma no formato `/en-US/...` e `/es-ES/...`, e pt-BR sem prefixo.
   - Caminhos de imagem (`poster_path`, `backdrop_path`) guardados como texto; nenhuma imagem armazenada.
   - Restrições encontradas nos termos de uso do TMDB sobre armazenamento (seção 8.10).
   - Renomear `VITE_API_ACCESS_TOKEN` e `VITE_API_KEY` para nomes sem o prefixo `VITE_` (seção 0.8).
   - Pacotes fora da lista que foram solicitados, com a resposta do desenvolvedor.
   - Visibilidade padrão `public`.
   - Uma avaliação por usuário por filme, com upsert.
   - Marcar como assistido não remove da lista "quero assistir".
   - Limite de `LIST_MAX_ITEMS` sem paginação.
7. Qualquer item deste documento que não tenha sido possível cumprir, com o motivo.
