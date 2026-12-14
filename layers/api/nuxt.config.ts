import { fileURLToPath } from 'node:url'

const preset = process.env.NITRO_PRESET || 'node-server'
const isCloudflare = preset.startsWith('cloudflare')

// Camada de backend: API GraphQL em /api/graphql, health check em /up e middleware de sessão.
// Todo o código de server/ precisa rodar nos presets `node-server` e `cloudflare_module`:
// nada de `fs`, módulos nativos ou outras APIs exclusivas do Node.
export default defineNuxtConfig({
  // Os valores reais NÃO são definidos aqui: o servidor lê as variáveis de ambiente em tempo de
  // execução (lib/env.ts), então nada fica fixado no build. Estas chaves privadas existem só para
  // documentar o contrato; nenhuma delas vai para `runtimeConfig.public`.
  runtimeConfig: {
    tmdbAccessToken: '',
    tmdbApiKey: '',
  },

  nitro: {
    preset,
    // Workers: troca o safer-buffer (incompatível com o workerd) por um shim (layers/api/shims).
    alias: isCloudflare
      ? { 'safer-buffer': fileURLToPath(new URL('./shims/safer-buffer.mjs', import.meta.url)) }
      : {},
    routeRules: {
      '/api/**': { headers: { 'cache-control': 'no-store' } },
      '/up': { headers: { 'cache-control': 'no-store' } },
    },
    // Workers (Fase 2): APIs de Node via nodejs_compat.
    cloudflare: {
      nodeCompat: true,
      deployConfig: false,
    },
  },
})
