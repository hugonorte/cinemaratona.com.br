/**
 * Dados FICTÍCIOS para desenvolvimento local: três usuários com amizade e recomendação.
 * Recusa-se a rodar com NODE_ENV=production. Idempotente (usa INSERT IGNORE).
 *
 *   pnpm db:seed
 *
 * Senha de todos os usuários de exemplo: definida em SEED_PASSWORD (padrão: "senha-dev-123").
 */
import bcrypt from 'bcryptjs'
import mysql from 'mysql2/promise'

if (process.env.NODE_ENV === 'production') {
  console.error('seed-dev não roda em produção.')
  process.exit(1)
}
const url = process.env.DATABASE_URL
if (!url) {
  console.error('Defina DATABASE_URL.')
  process.exit(1)
}

// IDs UUIDv7 fixos para o seed ser idempotente.
const USERS = [
  { id: '0193b3c2-0000-7000-8000-000000000001', name: 'Alice Exemplo', username: 'alice-exemplo', email: 'alice@example.test', locale: 'pt-BR' },
  { id: '0193b3c2-0000-7000-8000-000000000002', name: 'Bruno Exemplo', username: 'bruno-exemplo', email: 'bruno@example.test', locale: 'en-US' },
  { id: '0193b3c2-0000-7000-8000-000000000003', name: 'Carmen Ejemplo', username: 'carmen-ejemplo', email: 'carmen@example.test', locale: 'es-ES' },
]

const password = process.env.SEED_PASSWORD ?? 'senha-dev-123'
const hash = await bcrypt.hash(password, Number(process.env.BCRYPT_COST ?? 10))
const now = new Date()

const conn = await mysql.createConnection({ uri: url, timezone: 'Z' })
try {
  await conn.query(
    'INSERT IGNORE INTO users (id, name, username, email, password_hash, locale, created_at, updated_at) VALUES ?',
    [USERS.map(u => [u.id, u.name, u.username, u.email, hash, u.locale, now, now])],
  )
  await conn.query(
    'INSERT IGNORE INTO friendships (id, user_id, friend_id, status, created_at, updated_at) VALUES ?',
    [[
      ['0193b3c2-0000-7000-8000-0000000000f1', USERS[0]!.id, USERS[1]!.id, 'accepted', now, now],
      ['0193b3c2-0000-7000-8000-0000000000f2', USERS[2]!.id, USERS[0]!.id, 'pending', now, now],
    ]],
  )
  await conn.query(
    'INSERT IGNORE INTO friend_recommendations (id, user_id, recommended_user_id, reason, score, created_at, updated_at) VALUES ?',
    [[['0193b3c2-0000-7000-8000-0000000000a1', USERS[1]!.id, USERS[2]!.id, 'Gostos parecidos', 80, now, now]]],
  )
  console.log(`Seed aplicado: ${USERS.map(u => u.email).join(', ')}`)
}
finally {
  await conn.end()
}
