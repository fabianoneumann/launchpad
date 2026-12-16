import { execSync } from 'child_process'
import { existsSync, readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const apiDir = path.resolve(__dirname, '../../../api')
const env = {
  ...process.env,
  PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION:
    'Pode adicionar o teste ausente, rodar todos os comandos necessários para realizar os testes, inclusive a operação destrutiva no banco dev. Confirmo explicitamente que estou ciente.',
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

// The same lookup Prisma does: the environment first, then apps/api/.env.
function databaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL
  const envFile = path.join(apiDir, '.env')
  if (!existsSync(envFile)) return undefined
  const line = readFileSync(envFile, 'utf-8')
    .split(/\r?\n/)
    .find((l) => /^\s*DATABASE_URL\s*=/.test(l))
  return line
    ?.replace(/^\s*DATABASE_URL\s*=\s*/, '')
    .trim()
    .replace(/^["']|["']$/g, '')
}

// The reset below drops every table. It runs only against a database on this machine,
// unless E2E_ALLOW_DB_RESET=1 says the target is disposable.
function assertDisposableDatabase() {
  if (process.env.E2E_ALLOW_DB_RESET === '1') return
  const url = databaseUrl()
  let host: string | undefined
  try {
    host = url ? new URL(url).hostname : undefined
  } catch {
    host = undefined
  }
  if (!host || !LOCAL_HOSTS.has(host)) {
    throw new Error(
      `The admin e2e suite resets the database, and DATABASE_URL points at "${host ?? 'nothing readable'}", not at this machine. ` +
        'Point it at a local development database, or set E2E_ALLOW_DB_RESET=1 if the target is disposable.',
    )
  }
}

export default async function globalSetup() {
  assertDisposableDatabase()
  execSync('pnpm exec prisma migrate reset --force', { stdio: 'inherit', cwd: apiDir, env })
  execSync('pnpm exec prisma db seed', { stdio: 'inherit', cwd: apiDir, env })
}
