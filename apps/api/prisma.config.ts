import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Fallback allows `prisma generate` to run without DATABASE_URL.
    // It points at a host that never resolves (.invalid), so a migrate or reset
    // run without DATABASE_URL fails instead of reaching whatever listens on localhost.
    url: process.env.DATABASE_URL ?? 'postgresql://placeholder.invalid:5432/placeholder',
  },
})
