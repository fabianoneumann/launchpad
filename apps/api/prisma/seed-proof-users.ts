// Proof data for issue #73 (the user sheet over the list). It is NOT part of the seed:
// the admin e2e suite resets the database and runs only `prisma/seed.ts`, so this script
// is run again after it. Every account is invented (example.com) and active.
//
//   pnpm --filter @launchpad/api exec tsx prisma/seed-proof-users.ts
//
// The list is ordered by `created_at` descending. The 21 accounts are created with a
// `created_at` older than the oldest seed account, in this order from newest to oldest:
// the long name, the long e-mail, the fourteen, the five.
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'

// It writes accounts with a known password and rewrites the role of whoever has one of the
// proof e-mails: it runs only against a database on this machine.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

function databaseHost(url: string | undefined) {
  try {
    return url ? new URL(url).hostname : null
  } catch {
    return null
  }
}

const host = databaseHost(process.env.DATABASE_URL)
// A local port can lead elsewhere (a tunnel, a port-forward): production is refused by name.
if (process.env.NODE_ENV === 'production') {
  console.error('Refused: the proof accounts never go to production (NODE_ENV=production).')
  process.exit(1)
}
if (host === null || !LOCAL_HOSTS.includes(host)) {
  console.error(
    `Refused: the proof accounts go only to a local database (localhost). DATABASE_URL points to ${host ?? 'nothing readable'}.`,
  )
  process.exit(1)
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

type Role = 'ADMIN' | 'MEMBER' | 'USER'

interface ProofUser {
  name: string
  email: string
  role: Role
  validated?: boolean
}

const proofUsers: ProofUser[] = [
  {
    name: 'Maria Antonieta de Albuquerque Cavalcanti e Vasconcelos Neta',
    email: 'maria.neta@example.com',
    role: 'MEMBER',
  },
  {
    name: 'Pedro Lins',
    email:
      'pedro.henrique.de.albuquerque.cavalcanti.vasconcelos@departamento-financeiro.example.com',
    role: 'USER',
  },
  { name: 'Aline Prates', email: 'aline.prates@example.com', role: 'MEMBER' },
  { name: 'Bruno Tavares', email: 'bruno.tavares@example.com', role: 'USER' },
  { name: 'Cecília Moura', email: 'cecilia.moura@example.com', role: 'USER', validated: false },
  { name: 'Davi Antunes', email: 'davi.antunes@example.com', role: 'MEMBER' },
  { name: 'Elisa Borba', email: 'elisa.borba@example.com', role: 'USER' },
  { name: 'Fábio Queiroz', email: 'fabio.queiroz@example.com', role: 'ADMIN' },
  { name: 'Giovana Leme', email: 'giovana.leme@example.com', role: 'USER' },
  { name: 'Heitor Sampaio', email: 'heitor.sampaio@example.com', role: 'USER', validated: false },
  { name: 'Íris Cardoso', email: 'iris.cardoso@example.com', role: 'MEMBER' },
  { name: 'Jonas Viana', email: 'jonas.viana@example.com', role: 'USER' },
  { name: 'Lara Pimentel', email: 'lara.pimentel@example.com', role: 'USER' },
  { name: 'Murilo Rezende', email: 'murilo.rezende@example.com', role: 'MEMBER' },
  { name: 'Nádia Falcão', email: 'nadia.falcao@example.com', role: 'USER' },
  { name: 'Otávio Brandão', email: 'otavio.brandao@example.com', role: 'USER' },
  { name: 'Paula Guedes', email: 'paula.guedes@example.com', role: 'USER' },
  { name: 'Renan Lobato', email: 'renan.lobato@example.com', role: 'USER' },
  { name: 'Sofia Arruda', email: 'sofia.arruda@example.com', role: 'USER' },
  { name: 'Tiago Bezerra', email: 'tiago.bezerra@example.com', role: 'USER' },
  { name: 'Vera Quintela', email: 'vera.quintela@example.com', role: 'USER' },
]

const MINUTE = 60_000

async function main() {
  const proofEmails = proofUsers.map((u) => u.email)
  const oldestSeed = await prisma.user.findFirst({
    where: { email: { notIn: proofEmails } },
    orderBy: { created_at: 'asc' },
  })
  if (!oldestSeed) {
    throw new Error('Run the seed first: the proof accounts are dated before the seed accounts.')
  }

  const password_hash = await bcrypt.hash('123456', 6)
  const base = oldestSeed.created_at.getTime() - 60 * MINUTE

  for (const [index, user] of proofUsers.entries()) {
    const created_at = new Date(base - index * MINUTE)
    const data = {
      name: user.name,
      role: user.role,
      created_at,
      validated_at: user.validated === false ? null : created_at,
      deleted_at: null,
    }
    await prisma.user.upsert({
      where: { email: user.email },
      update: data,
      create: { ...data, email: user.email, password_hash },
    })
  }

  console.log(`Proof data ready: ${proofUsers.length} accounts.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
