import type { FastifyRequest, FastifyReply } from 'fastify'
import { makeAdminAuthenticateService } from '@/shared/factories/make-admin-authenticate-service'
import { REFRESH } from '@/lib/token-audience'
import { InvalidCredentialsError } from '@/shared/errors/invalid-credentials-error'

export async function adminAuthenticateController(request: FastifyRequest, reply: FastifyReply) {
  const { email, password } = request.body as { email: string; password: string }

  const service = makeAdminAuthenticateService()

  try {
    const { user } = await service.execute({ email, password })

    const token = await reply.jwtSign(
      { role: user.role, tokenVersion: user.token_version },
      { sign: { sub: user.id } },
    )

    const refreshToken = await reply.jwtSign(
      { role: user.role, tokenVersion: user.token_version },
      { sign: { sub: user.id, expiresIn: '7d', aud: REFRESH } },
    )

    request.log.info({ event: 'user.login_success', userId: user.id, role: user.role })

    return reply
      .setCookie('refreshToken', refreshToken, {
        path: '/',
        secure: true,
        sameSite: true,
        httpOnly: true,
      })
      .status(200)
      .send({ token, user })
  } catch (err) {
    if (err instanceof InvalidCredentialsError) {
      request.log.warn({ event: 'user.login_failed', email, ip: request.ip })
    }
    throw err
  }
}
