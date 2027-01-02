import { createHmac } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { app } from '@/app'
import { env } from '@/env'
import type { User } from '@/generated/prisma/client'
import { ACCESS, REFRESH } from '@/lib/token-audience'
import { verifyJWT } from './verify-jwt'
import { verifyJWTOptional } from './verify-jwt-optional'

// The real app, with its own login plugins, and no database: the person comes from here.
const PERSON = {
  id: '3f0c9b1e-6a52-4d8e-9c1a-2b7d5e8f4a10',
  name: 'Person',
  email: 'person@test.com',
  role: 'ADMIN',
  locale: 'pt-BR',
  token_version: 3,
  validated_at: new Date(),
  created_at: new Date(),
  updated_at: new Date(),
} as User

const logout = vi.hoisted(() => vi.fn())
vi.mock('@/shared/factories/make-logout-service', () => ({
  makeLogoutService: () => ({ execute: logout }),
}))
vi.mock('@/shared/factories/make-refresh-token-service', () => ({
  makeRefreshTokenService: () => ({ execute: async () => ({ user: PERSON }) }),
}))
vi.mock('@/shared/factories/make-authenticate-service', () => ({
  makeAuthenticateService: () => ({ execute: async () => ({ user: PERSON }) }),
}))
vi.mock('@/shared/factories/make-admin-authenticate-service', () => ({
  makeAdminAuthenticateService: () => ({ execute: async () => ({ user: PERSON }) }),
}))

app.get('/test/protected', { onRequest: [verifyJWT] }, async (request) => ({
  sub: request.user.sub,
}))
app.get('/test/optional', { onRequest: [verifyJWTOptional] }, async (request) => ({
  sub: request.user?.sub ?? null,
}))

const claims = { role: 'ADMIN' as const, tokenVersion: 3, sub: PERSON.id }

describe('access token and login cookie', () => {
  const findById = app.usersRepository.findById
  let access: string
  let cookie: string

  beforeAll(async () => {
    app.usersRepository.findById = async (id) => (id === PERSON.id ? PERSON : null)
    await app.ready()
    access = app.jwt.sign(claims)
    cookie = app.jwt.sign(claims, { expiresIn: '7d', aud: REFRESH })
  })

  afterAll(async () => {
    app.usersRepository.findById = findById
    await app.close()
  })

  it('should open a protected route to the access token in the header', async () => {
    const response = await app.inject({
      url: '/test/protected',
      headers: { authorization: `Bearer ${access}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ sub: PERSON.id })
  })

  it('should refuse the access token of a session that has ended', async () => {
    const response = await app.inject({
      url: '/test/protected',
      headers: { authorization: `Bearer ${app.jwt.sign({ ...claims, tokenVersion: 2 })}` },
    })

    expect(response.statusCode).toBe(401)
  })

  it('should refuse a protected route when only the login cookie comes', async () => {
    for (const headers of [{}, { authorization: 'Basic abc' }, { authorization: cookie }]) {
      const response = await app.inject({
        url: '/test/protected',
        headers,
        cookies: { refreshToken: cookie },
      })

      expect(response.statusCode, JSON.stringify(headers)).toBe(401)
    }
  })

  it('should not recognize anyone by the cookie on a route with optional login', async () => {
    const response = await app.inject({
      url: '/test/optional',
      cookies: { refreshToken: cookie },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ sub: null })
  })

  it('should renew and end the session by a good cookie, even with an expired access token', async () => {
    const anHourAgo = Math.floor(Date.now() / 1000) - 60 * 60
    const request = {
      headers: { authorization: `Bearer ${app.jwt.sign({ ...claims, iat: anHourAgo })}` },
      cookies: { refreshToken: cookie },
    }

    const renewed = await app.inject({ method: 'PATCH', url: '/auth/token/refresh', ...request })
    expect(renewed.statusCode).toBe(200)
    expect(app.jwt.verify(renewed.json().token)).toMatchObject(claims)

    const ended = await app.inject({ method: 'DELETE', url: '/auth/logout', ...request })
    expect(ended.statusCode).toBe(204)
    expect(logout).toHaveBeenCalledWith({ userId: PERSON.id })
  })

  it('should renew and end the session by the cookie, not by the header', async () => {
    for (const [method, url] of [
      ['PATCH', '/auth/token/refresh'],
      ['DELETE', '/auth/logout'],
    ] as const) {
      const response = await app.inject({
        method,
        url,
        headers: { authorization: `Bearer ${access}` },
      })

      expect(response.statusCode, url).toBe(401)
    }
  })

  it('should refuse an expired, a tampered and a revoked cookie when renewing and ending', async () => {
    const past = Math.floor(Date.now() / 1000) - 8 * 24 * 60 * 60
    const refused = {
      expired: app.jwt.sign({ ...claims, iat: past }, { expiresIn: '7d', aud: REFRESH }),
      tampered: `${cookie.slice(0, -4)}AAAA`,
      revoked: app.jwt.sign({ ...claims, tokenVersion: 2 }, { expiresIn: '7d', aud: REFRESH }),
    }

    for (const [name, refreshToken] of Object.entries(refused)) {
      for (const [method, url] of [
        ['PATCH', '/auth/token/refresh'],
        ['DELETE', '/auth/logout'],
      ] as const) {
        const response = await app.inject({ method, url, cookies: { refreshToken } })

        expect(response.statusCode, `${url}, ${name}`).toBe(401)
      }
    }
  })

  /** What each side answers to a token in its place: the protected route, the optional one, renewing and ending. */
  async function answers(token: string) {
    const headers = { authorization: `Bearer ${token}` }
    const cookies = { refreshToken: token }
    const route = await app.inject({ url: '/test/protected', headers })
    const optional = await app.inject({ url: '/test/optional', headers })
    const renewed = await app.inject({ method: 'PATCH', url: '/auth/token/refresh', cookies })
    const ended = await app.inject({ method: 'DELETE', url: '/auth/logout', cookies })
    return [route.statusCode, optional.json().sub, renewed.statusCode, ended.statusCode]
  }
  const AS_ACCESS = [200, PERSON.id, 401, 401]
  const AS_REFRESH = [401, null, 200, 204]

  it('should refuse each token in the place of the other', async () => {
    expect(await answers(access)).toEqual(AS_ACCESS)
    expect(await answers(cookie)).toEqual(AS_REFRESH)
  })

  it('should refuse, on both sides, a token that does not say what it is for', async () => {
    // by hand, as they were signed before: the library puts an `aud` in every one now
    const signed = (more: object) => {
      const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
      const now = Math.floor(Date.now() / 1000)
      const times = { iat: now, exp: now + 600 }
      const text = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ ...claims, ...times, ...more })}`
      return `${text}.${createHmac('sha256', env.JWT_SECRET).update(text).digest('base64url')}`
    }

    expect(await answers(signed({ aud: ACCESS }))).toEqual(AS_ACCESS)
    expect(await answers(signed({}))).toEqual([401, null, 401, 401])
  })

  it('should give one token of each kind to who signs in or renews', async () => {
    const payload = { email: PERSON.email, password: '123456' }
    const responses = {
      login: await app.inject({ method: 'POST', url: '/auth/login', payload }),
      admin: await app.inject({ method: 'POST', url: '/auth/admin/login', payload }),
      renewed: await app.inject({
        method: 'PATCH',
        url: '/auth/token/refresh',
        cookies: { refreshToken: cookie },
      }),
    }

    for (const [name, response] of Object.entries(responses)) {
      expect(response.statusCode, name).toBe(200)
      const given = response.cookies.find((one) => one.name === 'refreshToken')!.value
      expect(await answers(response.json().token), name).toEqual(AS_ACCESS)
      expect(await answers(given), name).toEqual(AS_REFRESH)
    }
  })
})
