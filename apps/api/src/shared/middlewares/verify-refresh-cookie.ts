import type { FastifyReply, FastifyRequest } from 'fastify'
import { REFRESH } from '@/lib/token-audience'
import { refuseRevoked } from './verify-jwt'

/**
 * The login cookie, for the two routes that deal with the session itself: renewing it and ending it.
 * Ending it cannot ask for the access token, which may have expired while the screen was idle.
 */
export async function verifyRefreshCookie(request: FastifyRequest, reply: FastifyReply) {
  try {
    request.user = request.server.jwt.verify(request.cookies.refreshToken ?? '', {
      allowedAud: REFRESH,
    })
  } catch {
    return reply.status(401).send({ message: 'Não autorizado.' })
  }

  return refuseRevoked(request, reply)
}
