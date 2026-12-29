import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('badge de nota sobre o thumbnail em ProfileMovieCard', () => {
  it('renderiza o badge de nota dentro do container do pôster e fora do corpo do título', () => {
    const card = read('app/components/profile/ProfileMovieCard.vue')
    const template = card.slice(card.indexOf('<template>'), card.indexOf('</template>'))
    const posterStart = template.indexOf('class="profile-movie-card__poster"')
    const bodyStart = template.indexOf('class="profile-movie-card__body"')
    const posterSection = template.slice(posterStart, bodyStart)
    const bodySection = template.slice(bodyStart)

    expect(posterStart).toBeGreaterThan(-1)
    expect(bodyStart).toBeGreaterThan(posterStart)
    expect(posterSection).toContain('class="profile-movie-card__rating"')
    expect(posterSection).toContain(':aria-label="t(\'profile.ratingLabel\', { n: rating })"')
    expect(bodySection).not.toContain('profile-movie-card__rating')
  })

  it('posiciona o badge de nota de forma absoluta sobre o pôster com fundo legível', () => {
    const card = read('app/components/profile/ProfileMovieCard.vue')
    const style = card.slice(card.indexOf('<style'))

    expect(style).toMatch(/&__poster\s*\{[^}]*position:\s*relative;/)
    expect(style).toMatch(/&__rating\s*\{[^}]*@include glass;[^}]*position:\s*absolute;/)
  })
})
