import { describe, expect, it } from 'vitest'
import { scoreTier } from '../../utils/movieFormat'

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
