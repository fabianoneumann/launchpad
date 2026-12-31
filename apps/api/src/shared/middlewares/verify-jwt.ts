import type { FastifyReply, FastifyRequest } from 'fastify'

/** The access token, from the `Authorization` header: the login cookie does not open a route (`app.ts`). */
export async function verifyJWT(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify()
  } catch {
    return reply.status(401).send({ message: 'Não autorizado.' })
  }

  return refuseRevoked(request, reply)
}

/** A token with a good signature is refused when its session has ended (`token_version`). */
export async function refuseRevoked(request: FastifyRequest, reply: FastifyReply) {
  const user = await request.server.usersRepository.findById(request.user.sub)

  if (!user || user.token_version !== request.user.tokenVersion) {
    return reply.status(401).send({ message: 'Não autorizado.' })
  }
}
