import assert from 'node:assert/strict'
import { test } from 'node:test'
import { categoryOptions, categoryRecords, matchesCategories } from '../src/components/calendar/categories.ts'

test('calendar category filters include descendants and combine overlapping selections', () => {
  const categories = categoryOptions(categoryRecords([]))
  const matches = (ids) => categories.filter((category) => matchesCategories(category, ids)).map(({ id }) => id)

  assert.deepEqual(matches(['maths', 'analysis', 'gym']), ['maths', 'linear-algebra', 'analysis', 'gym'])
  assert.deepEqual(matches(['analysis', 'physics']), ['analysis', 'physics'])
  assert.equal(matches([]).length, categories.length)
  assert.equal(matchesCategories(undefined, []), true)
  assert.equal(matchesCategories(undefined, ['maths']), false)
})
