import { test } from '@japa/runner'

import { addition } from '#app/llm/add'

test.group('addition', () => {
  test('add two numbers', ({ assert }) => {
    assert.equal(addition(2, 2), 4)
  })

  test('adds negative numbers', ({ assert }) => {
    assert.equal(addition(-2, 3), 1)
    assert.equal(addition(-5, -5), -10)
  })

  test('adds zero', ({ assert }) => {
    assert.equal(addition(0, 0), 0)
    assert.equal(addition(7, 0), 7)
    assert.equal(addition(0, -7), -7)
  })

  test('adds floating point numbers', ({ assert }) => {
    assert.equal(addition(0.5, 0.25), 0.75)
    assert.equal(addition(1.1, 2.2), 3.3000000000000003)
  })

  test('adds large numbers', ({ assert }) => {
    assert.equal(addition(Number.MAX_SAFE_INTEGER, 1), 9007199254740992)
  })
})
