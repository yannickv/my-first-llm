import { test } from '@japa/runner'

import { addition } from '#app/llm/add'

test('add two numbers', ({ assert }) => {
  assert.equal(addition(2, 2), 4)
})