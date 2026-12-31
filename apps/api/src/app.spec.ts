import { afterEach, describe, expect, it, vi } from 'vitest'

/** The app as it starts in this environment: `app.ts` decides what it registers when it is read. */
async function appIn(nodeEnv: 'production' | 'test') {
  vi.stubEnv('NODE_ENV', nodeEnv)
  vi.resetModules()
  const { app } = await import('@/app')
  await app.ready()
  return app
}

describe('app', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const pages = [
    '/documentation',
    '/documentation/json',
    '/documentation/yaml',
    '/documentation/static/swagger-ui.css',
  ]
  // each test reads the whole app again, which a slow machine does in more than the 5 s of a test
  const timeout = 30_000

  it('should keep the API documentation out of production', { timeout }, async () => {
    const app = await appIn('production')

    for (const url of pages) {
      expect((await app.inject({ url })).statusCode, url).toBe(404)
    }
    // the rest of the API is there
    expect((await app.inject({ url: '/health' })).statusCode).toBe(200)
    await app.close()
  })

  it('should serve the API documentation outside production', { timeout }, async () => {
    const app = await appIn('test')

    for (const url of pages) {
      expect((await app.inject({ url })).statusCode, url).toBe(200)
    }
    expect((await app.inject({ url: '/documentation/json' })).json().paths).toHaveProperty(
      '/auth/login',
    )
    await app.close()
  })
})
