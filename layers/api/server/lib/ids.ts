/**
 * UUIDv7 (RFC 9562) sem pacote: 48 bits de timestamp em ms + 74 bits aleatórios.
 * Usa apenas `crypto.getRandomValues` (Node e Workers).
 */
export function uuidv7(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const ms = Date.now()
  // 48 bits de timestamp, big-endian.
  bytes[0] = Math.floor(ms / 2 ** 40) & 0xFF
  bytes[1] = Math.floor(ms / 2 ** 32) & 0xFF
  bytes[2] = (ms >>> 24) & 0xFF
  bytes[3] = (ms >>> 16) & 0xFF
  bytes[4] = (ms >>> 8) & 0xFF
  bytes[5] = ms & 0xFF
  bytes[6] = (bytes[6]! & 0x0F) | 0x70 // versão 7
  bytes[8] = (bytes[8]! & 0x3F) | 0x80 // variante RFC 4122
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: string): boolean {
  return UUID_RE.test(value)
}
