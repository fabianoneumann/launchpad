import 'dotenv/config'
import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

// Defaults let the unit tests run on a clean machine, with no .env.
// The e2e tests use the database from docker-compose (same URL) or the one in .env.
const testEnv = {
  NODE_ENV: 'test',
  JWT_SECRET: process.env.JWT_SECRET ?? 'test-secret-not-for-production',
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://docker:docker@localhost:5432/launchpad',
}

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    clearMocks: true,
    restoreMocks: true,
    env: testEnv,
  },
})
