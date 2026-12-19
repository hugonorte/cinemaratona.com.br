import { describe, expect, it } from 'vitest'
import { SSR_FORWARDED_HEADERS } from '../../composables/useGraphql.ts'

describe('useGraphql (SSR)', () => {
  it('repassa x-origin-verify junto com cookie e cf-connecting-ip nas chamadas internas do SSR', () => {
    expect(SSR_FORWARDED_HEADERS).toContain('x-origin-verify')
    expect(SSR_FORWARDED_HEADERS).toContain('cookie')
    expect(SSR_FORWARDED_HEADERS).toContain('cf-connecting-ip')
    expect(SSR_FORWARDED_HEADERS).toContain('accept-language')
  })
})
