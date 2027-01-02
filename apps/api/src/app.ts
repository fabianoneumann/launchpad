import fastify from 'fastify'
import fastifyJwt from '@fastify/jwt'
import fastifyCookie from '@fastify/cookie'
import fastifyCors from '@fastify/cors'
import fastifyHelmet from '@fastify/helmet'
import fastifyRateLimit from '@fastify/rate-limit'
import fastifySwagger from '@fastify/swagger'
import fastifySwaggerUI from '@fastify/swagger-ui'
import {
  validatorCompiler,
  serializerCompiler,
  jsonSchemaTransform,
} from 'fastify-type-provider-zod'
import { env } from '@/env'
import { ACCESS } from '@/lib/token-audience'
import { AppError } from '@/shared/errors/app-error'
import { authRoutes } from '@/modules/auth/auth.routes'
import { usersRoutes } from '@/modules/users/users.routes'
import { PrismaUsersRepository } from '@/repositories/prisma/prisma-users-repository'

export const app = fastify({
  logger:
    env.NODE_ENV === 'dev'
      ? {
          transport: { target: 'pino-pretty', options: { colorize: true } },
          serializers: { user: (u) => ({ id: u.id, role: u.role }) },
        }
      : {
          serializers: { user: (u) => ({ id: u.id, role: u.role }) },
        },
})

app.setValidatorCompiler(validatorCompiler)
app.setSerializerCompiler(serializerCompiler)

// The documentation lists the routes and what each one takes, with no login: it stays out of production.
if (env.NODE_ENV !== 'production') {
  app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Launchpad API',
        description: 'API do sistema Launchpad',
        version: '1.0.0',
      },
    },
    transform: jsonSchemaTransform,
  })

  app.register(fastifySwaggerUI, { routePrefix: '/documentation' })
}

app.register(fastifyHelmet)

app.register(fastifyCors, {
  origin: env.NODE_ENV === 'production' ? (env.CORS_ORIGIN ?? false) : true,
  credentials: true,
})

if (env.NODE_ENV === 'production') {
  app.register(fastifyRateLimit, {
    max: 500,
    timeWindow: '1 minute',
  })
}

// Without a `cookie` here, `jwtVerify()` reads only the `Authorization` header. With one, it would take the
// login cookie, of 7 days, whenever the header is missing: only `verifyRefreshCookie` reads it, by name.
// A token is an access one unless it says otherwise, and one that does not say what it is for is refused.
app.register(fastifyJwt, {
  secret: env.JWT_SECRET,
  sign: {
    expiresIn: '10m',
    aud: ACCESS,
  },
  verify: {
    allowedAud: ACCESS,
    requiredClaims: ['aud'],
  },
})

app.register(fastifyCookie)

app.decorate('usersRepository', new PrismaUsersRepository())

app.register(authRoutes)
app.register(usersRoutes)

app.get('/health', async (_, reply) => {
  return reply.send({ status: 'ok' })
})

app.setErrorHandler((error, request, reply) => {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({ message: error.message })
  }

  if (
    error instanceof Error &&
    'statusCode' in error &&
    typeof (error as { statusCode: unknown }).statusCode === 'number'
  ) {
    const statusCode = (error as { statusCode: number }).statusCode
    return reply.status(statusCode).send({ message: error.message })
  }

  request.log.error(error)

  return reply.status(500).send({ message: 'Erro interno do servidor.' })
})
