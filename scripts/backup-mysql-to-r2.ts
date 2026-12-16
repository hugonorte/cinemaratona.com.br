/**
 * Backup do MySQL para o Cloudflare R2 (seção 12.5) — PENDENTE DE DECISÃO DO DESENVOLVEDOR.
 *
 * O dump (mysqldump + gzip) já está implementado. O ENVIO ao R2 usa a API S3 com assinatura
 * AWS SigV4, que exige um pacote fora da lista aprovada (ex.: @aws-sdk/client-s3 ou aws4fetch)
 * ou uma implementação à mão com WebCrypto. Até a decisão, o script só gera o arquivo local e
 * falha de propósito na etapa de envio.
 *
 *   node --env-file=.env scripts/backup-mysql-to-r2.ts
 */
import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { chmod, mkdir } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { createGzip } from 'node:zlib'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('Defina DATABASE_URL.')
  process.exit(1)
}
const db = new URL(url)
const stamp = new Date().toISOString()
const key = `mysql/${stamp.slice(0, 10)}/${stamp.slice(11, 13)}${stamp.slice(14, 16)}.sql.gz`
const localFile = `backups/${key.replaceAll('/', '_')}`

// O dump tem e-mails e hashes de senha: em hospedagem compartilhada, só o dono lê a pasta e o
// arquivo. O chmod cobre a pasta que já existia (o `mode` do mkdir só vale na criação).
await mkdir('backups', { recursive: true, mode: 0o700 })
await chmod('backups', 0o700)
const dump = spawn('mysqldump', [
  '--single-transaction',
  '--routines=false',
  '--triggers=false',
  `--host=${db.hostname}`,
  `--port=${db.port || '3306'}`,
  `--user=${decodeURIComponent(db.username)}`,
  db.pathname.slice(1),
], {
  // Senha via variável de ambiente, nunca na linha de comando (visível em `ps`).
  env: { ...process.env, MYSQL_PWD: decodeURIComponent(db.password) },
  stdio: ['ignore', 'pipe', 'inherit'],
})
await pipeline(dump.stdout, createGzip(), createWriteStream(localFile, { mode: 0o600 }))
console.log(`Dump gerado: ${localFile} (chave de destino no R2: ${key})`)

console.error(
  'Envio ao R2 não implementado: aguarda a decisão sobre o pacote de assinatura S3 (README, seção "Backup").',
)
process.exit(2)
