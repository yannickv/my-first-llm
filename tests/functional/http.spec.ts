import { test } from '@japa/runner'

test.group('HTTP', () => {
  test('GET / returns a welcome message', async ({ assert, client }) => {
    const response = await client.get('/')

    assert.equal(response.status(), 200)
    assert.equal(response.text(), 'It works!')
  })

  test('GET /does-not-exist returns a 404 JSON error', async ({ assert, client }) => {
    const response = await client.get('/does-not-exist').header('accept', 'application/json')

    assert.equal(response.status(), 404)
    assert.isString(response.body().message)
  })

  test('GET /does-not-exist returns an HTML error page by default', async ({ assert, client }) => {
    const response = await client.get('/does-not-exist')

    assert.equal(response.status(), 404)
    assert.equal(response.headers()['content-type'], 'text/html; charset=utf-8')
  })
})
