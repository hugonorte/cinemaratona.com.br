import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// O dump tem e-mails e hashes de senha: em hospedagem compartilhada, só o dono pode ler.
const SCRIPT = fileURLToPath(new URL('../../../../scripts/backup-mysql-to-r2.ts', import.meta.url))

let dir: string

/** Roda o script numa pasta temporária, com um `mysqldump` falso no PATH (sem banco real). */
function runBackup() {
  const bin = join(dir, 'bin')
  mkdirSync(bin)
  writeFileSync(join(bin, 'mysqldump'), '#!/bin/sh\necho "-- dump falso"\n')
  chmodSync(join(bin, 'mysqldump'), 0o755)
  return spawnSync(process.execPath, [SCRIPT], {
    cwd: dir,
    env: { PATH: `${bin}:${process.env.PATH}`, DATABASE_URL: 'mysql://u:p@127.0.0.1:3306/db' },
    encoding: 'utf8',
  })
}

const mode = (path: string) => statSync(path).mode & 0o777

describe('scripts/backup-mysql-to-r2.ts', () => {
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'cr-backup-')) })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it.skipIf(process.platform === 'win32')('cria a pasta backups com 0700 e o dump com 0600', () => {
    const res = runBackup()
    // Sai com 2 de propósito: o envio ao R2 ainda não foi implementado.
    expect(res.status, res.stderr).toBe(2)
    const files = readdirSync(join(dir, 'backups'))
    expect(files).toHaveLength(1)
    expect(mode(join(dir, 'backups'))).toBe(0o700)
    expect(mode(join(dir, 'backups', files[0]!))).toBe(0o600)
  })

  it.skipIf(process.platform === 'win32')('restringe também uma pasta backups que já existia aberta', () => {
    mkdirSync(join(dir, 'backups'), { mode: 0o755 })
    chmodSync(join(dir, 'backups'), 0o755)
    const res = runBackup()
    expect(res.status, res.stderr).toBe(2)
    expect(mode(join(dir, 'backups'))).toBe(0o700)
  })
})
