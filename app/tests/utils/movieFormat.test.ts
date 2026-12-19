import { describe, expect, it } from 'vitest'
import { formatMetaDescription, scoreTier } from '../../utils/movieFormat'

describe('scoreTier (cor da nota média)', () => {
  it.each([
    [10, 'excellent'],
    [9, 'excellent'],
    [8.96, 'excellent'], // aparece como 9,0
    [8.9, 'good'],
    [7, 'good'],
    [6.96, 'good'], // aparece como 7,0
    [6.9, 'average'],
    [5, 'average'],
    [4.9, 'poor'],
    [0.5, 'poor'],
  ])('%s → %s', (value, tier) => {
    expect(scoreTier(value)).toBe(tier)
  })
})

describe('formatMetaDescription', () => {
  it('retorna apenas o lead quando a sinopse está vazia', () => {
    expect(formatMetaDescription('Veja onde assistir Duna (2021).', null)).toBe('Veja onde assistir Duna (2021).')
    expect(formatMetaDescription('Veja onde assistir Duna (2021).', '   ')).toBe('Veja onde assistir Duna (2021).')
  })

  it('combina lead e sinopse quando cabe no limite', () => {
    expect(formatMetaDescription('Onde assistir Duna (2021) (Max).', 'Um jovem herda um planeta desértico.'))
      .toBe('Onde assistir Duna (2021) (Max). Um jovem herda um planeta desértico.')
  })

  it('trunca em limite de palavra com reticências sem passar de max caracteres', () => {
    const overview = 'Em um futuro distante, uma família nobre assume o controle de um planeta desértico onde se encontra a substância mais valiosa e disputada de todo o universo conhecido.'
    const out = formatMetaDescription('Onde assistir Duna (2021) (Max).', overview, 155)
    expect(out.length).toBeLessThanOrEqual(155)
    expect(out.endsWith('…')).toBe(true)
    expect(out).not.toMatch(/\s…$/)
  })
})
