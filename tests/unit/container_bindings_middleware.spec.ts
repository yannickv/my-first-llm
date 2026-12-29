import { test } from '@japa/runner'
import { Logger } from '@adonisjs/core/logger'
import { HttpContext } from '@adonisjs/core/http'

import ContainerBindingsMiddleware from '#middleware/container_bindings_middleware'

test.group('ContainerBindingsMiddleware', () => {
  test('binds HttpContext and Logger to the container then calls next', async ({ assert }) => {
    const bound = new Map<unknown, unknown>()
    const ctx = {
      containerResolver: {
        bindValue: (key: unknown, value: unknown) => bound.set(key, value),
      },
      logger: { name: 'fake-logger' },
    }

    const middleware = new ContainerBindingsMiddleware()

    let nextCalled = false
    const result = await middleware.handle(ctx as never, async () => {
      nextCalled = true
      return 'next-result'
    })

    assert.isTrue(nextCalled)
    assert.equal(result, 'next-result')
    assert.equal(bound.get(HttpContext), ctx)
    assert.equal(bound.get(Logger), ctx.logger)
  })
})
