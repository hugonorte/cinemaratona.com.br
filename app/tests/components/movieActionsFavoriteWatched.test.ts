import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('botões Assistido e Favorito na página de detalhes do filme', () => {
  it('MovieActions usa variant="outline" no botão Marcar como assistido (mesmo fundo de Favorito e Quero assistir quando desclicado)', () => {
    const actions = read('app/components/movie/MovieActions.vue')

    expect(actions).not.toContain(':variant="watched ? \'outline\' : \'primary\'"')
    expect(actions).toMatch(/variant="outline"[\s\S]*data-cy="movie-watched"/)
    expect(actions).toContain(':class="{ \'movie-actions__button--on\': watched }"')
  })

  it('useMovieUserState marca o filme como assistido ao marcá-lo como favorito', () => {
    const state = read('app/composables/useMovieUserState.ts')
    const toggleFavoriteBlock = state.slice(state.indexOf('async function toggleFavorite()'))

    expect(toggleFavoriteBlock).toContain('!state.value.favorite')
    expect(toggleFavoriteBlock).toContain('!state.value.watched')
    expect(toggleFavoriteBlock).toContain('favorites.isFavorite(m.id)')
    expect(toggleFavoriteBlock).toContain('patch({ watched: true })')
    expect(toggleFavoriteBlock).toContain('\'markMovieAsWatched\'')
  })
})
