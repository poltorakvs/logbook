import assert from 'node:assert/strict'
import { test } from 'node:test'
import { categoryOptions, categoryRecords, matchesCategories, toggleCategoryFilter } from '../src/components/calendar/categories.ts'

test('calendar category filters include descendants and combine overlapping selections', () => {
  const categories = categoryOptions(categoryRecords([]))
  const matches = (ids) => categories.filter((category) => matchesCategories(category, ids)).map(({ id }) => id)

  assert.deepEqual(matches(['maths', 'analysis', 'gym']), ['maths', 'linear-algebra', 'analysis', 'gym'])
  assert.deepEqual(matches(['analysis', 'physics']), ['analysis', 'physics'])
  assert.equal(matches([]).length, categories.length)
  assert.equal(matchesCategories(undefined, []), true)
  assert.equal(matchesCategories(undefined, ['maths']), false)
})

test('clearing an inherited category keeps sibling branches and clears its ancestors', () => {
  const categories = categoryOptions(categoryRecords([]))
  const toggle = (selected, id) => toggleCategoryFilter(categories, selected, categories.find((item) => item.id === id))

  assert.deepEqual(toggle(['study', 'training'], 'analysis'), ['training', 'linear-algebra', 'physics', 'programming'])
  assert.deepEqual(toggle(['study'], 'maths'), ['physics', 'programming'])
  assert.deepEqual(toggle(['study', 'analysis', 'training'], 'study'), ['training'])
  assert.deepEqual(toggle(['analysis'], 'study'), ['study'])
})
