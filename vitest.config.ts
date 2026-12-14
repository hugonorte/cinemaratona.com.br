import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// `h3` é dependência do Nitro (não é dependência direta do projeto). Com o pnpm ele não fica na
// raiz de node_modules; apontamos o Vitest para a cópia usada pelo Nuxt.
const pnpmDir = fileURLToPath(new URL('./node_modules/.pnpm/', import.meta.url))
const h3Dir = readdirSync(pnpmDir).filter(d => /^h3@1\./.test(d)).sort().pop()
if (!h3Dir) throw new Error('h3 não encontrado em node_modules/.pnpm')

// O pacote `graphql` 16 tem build ESM (.mjs) e CJS sem campo `exports`: o Vite resolveria o .mjs
// para o nosso código e o Node, o .js para as dependências, criando duas cópias (e falhas de
// instanceof). Forçamos a mesma entrada que o Node usa.
const graphqlEntry = fileURLToPath(new URL('./node_modules/graphql/index.js', import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      { find: /^h3$/, replacement: `${pnpmDir}${h3Dir}/node_modules/h3` },
      { find: /^graphql$/, replacement: graphqlEntry },
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          // Funções puras do frontend (app/utils) têm testes em app/tests (fora dos auto-imports do Nuxt).
          include: ['layers/api/tests/unit/**/*.test.ts', 'app/tests/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['layers/api/tests/integration/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['layers/api/tests/helpers/global-setup.ts'],
          setupFiles: ['layers/api/tests/helpers/setup-env.ts'],
          // Os arquivos compartilham o mesmo banco de teste: um por vez, cada um começa limpo.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 600_000,
        },
      },
    ],
  },
})
