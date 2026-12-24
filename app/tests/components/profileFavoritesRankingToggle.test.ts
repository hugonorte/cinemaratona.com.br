import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('toggle "Adicionar ao ranking" na tela de Filmes favoritos', () => {
  it('useRanking aceita opção enabled para evitar busca desnecessária para visitantes', () => {
    const useRanking = read('app/composables/useRanking.ts')

    expect(useRanking).toContain('enabled?: Ref<boolean>')
    expect(useRanking).toContain('immediate:')
  })

  it('ProfileFavoritesList exibe toggle de ranking apenas para o dono (own) no slot #actions', () => {
    const favorites = read('app/components/profile/ProfileFavoritesList.vue')

    expect(favorites).toContain('useRanking(')
    expect(favorites).toContain('v-if="own"')
    expect(favorites).toContain('#actions')
    expect(favorites).toContain('name="trophy"')
    expect(favorites).toContain(':aria-pressed=')
    expect(favorites).toContain('profile.ranking.add')
    expect(favorites).toContain('profile.ranking.remove')
    expect(favorites).toContain('profile.ranking.full')
    expect(favorites).toContain('favorite-ranking-toggle-')
    expect(favorites).toContain('ranking.add(')
    expect(favorites).toContain('ranking.remove(')
  })

  it.each(['pt-BR', 'en-US', 'es-ES'])('locale %s contém profile.ranking.add e profile.ranking.remove', (locale) => {
    const json = JSON.parse(read(`i18n/locales/${locale}.json`)) as {
      profile?: { ranking?: Record<string, unknown> }
    }
    expect(json.profile?.ranking?.add).toBeTruthy()
    expect(json.profile?.ranking?.remove).toBeTruthy()
  })
})
