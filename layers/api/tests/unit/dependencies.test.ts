import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** Lista da premissa 0.2.5 da documentação. Qualquer outro pacote exige aprovação explícita. */
const ALLOWED = new Set([
  'nuxt', 'typescript', 'vue-tsc',
  'graphql', 'graphql-yoga',
  '@escape.tech/graphql-armor',
  'dataloader',
  'drizzle-orm', 'drizzle-kit', 'mysql2',
  'jose',
  'bcryptjs',
  '@upstash/redis', '@upstash/ratelimit',
  'zod',
  '@graphql-codegen/cli', '@graphql-codegen/typescript', '@graphql-codegen/typescript-resolvers',
  'vitest', '@nuxt/test-utils',
  'cypress',
  '@nuxtjs/i18n',
  'wrangler',
])

/** Pacotes aprovados pelo desenvolvedor, registrados no README (seção "Pacotes aprovados"). */
function approvedInReadme(): Set<string> {
  const readme = readFileSync(new URL('../../../../README.md', import.meta.url), 'utf8')
  const section = readme.split(/^## Pacotes aprovados/m)[1]?.split(/^## /m)[0] ?? ''
  return new Set([...section.matchAll(/^\s*[-*]\s+`([^`]+)`/gm)].map(m => m[1]!))
}

describe('dependências diretas (premissa 0.2.5)', () => {
  it('só contém pacotes da lista aprovada', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8'))
    const direct = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]
    const approved = approvedInReadme()
    const extra = direct.filter(name => !ALLOWED.has(name) && !approved.has(name))
    expect(extra).toEqual([])
  })

  it('versões fixadas (sem ^ ou ~)', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8'))
    for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/)
    }
  })

  it('Node 24 fixado em engines e .nvmrc', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8'))
    expect(pkg.engines.node).toMatch(/24/)
    expect(readFileSync(new URL('../../../../.nvmrc', import.meta.url), 'utf8').trim()).toBe('24')
  })
})
