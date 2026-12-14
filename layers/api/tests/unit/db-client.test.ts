import { describe, expect, it } from 'vitest'
import { hyperdriveUri } from '../../server/db/client.ts'

describe('hyperdriveUri', () => {
  it('remove parâmetros de TLS que o mysql2 não aceita (o Hyperdrive cuida do TLS até a origem)', () => {
    const uri = hyperdriveUri('mysql://u:p@hyperdrive.local:3306/db?ssl-mode=REQUIRED&sslmode=require&charset=utf8mb4')
    const url = new URL(uri)
    expect(url.searchParams.has('ssl-mode')).toBe(false)
    expect(url.searchParams.has('sslmode')).toBe(false)
    expect(url.searchParams.get('charset')).toBe('utf8mb4')
    expect(url.username).toBe('u')
    expect(url.pathname).toBe('/db')
  })
})
