# Regras de Redis (Upstash), Rate Limiting e Proteção contra Crawlers

Regra global do backend do Cinemaratona (`layers/api/server/` e `public/robots.txt`). Vale para
qualquer agente ou pessoa que altere rate limits, cache de descoberta, integração com Upstash Redis
ou regras de rastreamento.

## Contexto e histórico (dez/2026 — incidente de cota no Upstash)

Durante a primeira semana de alpha test, o banco Upstash Redis atingiu **536 mil comandos** (estourando
a cota mensal de 500 mil do Free Tier e causando HTTP 500 no login), mesmo com tráfego humano mínimo
e apenas ~3 KB armazenados.

A análise dos gráficos do Upstash confirmou a causa raiz:
- A assinatura dominante de comandos foi `GET` (2×) + `EVALSHA` (1×) + `INCRBY` (1×) + `PEXPIRE`,
  correspondente ao script Lua do `@upstash/ratelimit` em modo `slidingWindow` (**4 a 5 comandos por chamada**).
- Com `ephemeralCache: false`, IPs/bots já bloqueados (HTTP 429) continuavam consumindo comandos no Upstash
  a cada nova requisição.
- Rotas públicas SSR (`/filmes`, `/dica-rapida`, `/movie/[id]`) disparavam `enforceRateLimit` em toda visita
  de crawlers sem cache prévio em `movieList` e `quickTip`.

As mitigações foram aplicadas no commit `d989099` e complementadas na Cloudflare com **Modo Bot Fight**
ativo e no Upstash com **Pay as You Go** (teto de emergência configurado).

## Regras obrigatórias

### 1. Rate limiting (`layers/api/server/lib/ratelimit.ts`)
- **Sempre manter `ephemeralCache: new Map()`** ao instanciar `Ratelimit`, para que IPs já bloqueados
  sejam barrados em memória sem gastar comandos no Upstash.
- **Usar `Ratelimit.fixedWindow`** nos limites de leitura e descoberta (`tmdbSearchIp`, `tmdbFetchIp`,
  `searchUsersUser`), reduzindo o custo por chamada de ~4–5 para ~2 comandos.
- **Manter `Ratelimit.slidingWindow`** apenas nos limites críticos de autenticação e escrita
  (`loginEmailIp`, `loginEmail`, `loginIp`, `oauthIp`, `createUserIp`, `refreshIp`, `writeUser`).
- Sempre manter `analytics: false` no `@upstash/ratelimit` e `enableTelemetry: false` no `@upstash/redis`.

### 2. Cache de descoberta e uso do Redis (`layers/api/server/graphql/resolvers/discovery.resolvers.ts`)
- **O Redis guarda apenas estado efêmero** (sessões/refresh tokens, OAuth state, rate limits, locks e
  cache negativo de filmes inexistentes). **Nunca grave dados de filmes vindos do TMDB no Redis.**
- Nas queries públicas SSR de descoberta (`movieList` e `quickTip`), **consulte sempre o cache em
  memória (`createTtlCache`) antes de chamar `enforceRateLimit` e o TMDB**.
- **Nunca armazene falhas do TMDB (`null`) no cache em memória**; apenas respostas válidas entram no cache.
- Em testes que simulam `TMDB_UNAVAILABLE`, limpe o cache com `resetDiscoveryCache()` para evitar falsos
  positivos por reutilização de chaves de testes anteriores.

### 3. Proteção contra crawlers (`public/robots.txt` e Cloudflare)
- **Manter bloqueado o rastreamento de query strings combinatórias** em `/filmes?*` e `/dica-rapida?*`
  nos três idiomas (`/filmes?*`, `/en-US/filmes?*`, `/es-ES/filmes?*`, `/dica-rapida?*`,
  `/en-US/dica-rapida?*`, `/es-ES/dica-rapida?*`) para `*`, `OAI-SearchBot`, `PerplexityBot` e
  `Claude-SearchBot`.
- As páginas base (`/`, `/filmes`, `/dica-rapida`, `/movie/{id}` e `/sitemap.xml`) permanecem liberadas
  para SEO e AEO.
- Manter o **Modo Bot Fight** ativo na Cloudflare (*Segurança → Configurações*).
