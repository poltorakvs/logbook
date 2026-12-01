import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { standardRating, ratingText, ratingValues } from '../src/core/ratings.ts'
import { resolveMetrics } from '../src/core/analytics/metrics.ts'
import { openDatabase } from '../src/storage/database.ts'
import { createEntryRepository } from '../src/storage/repository.ts'

test('independent ratings preserve labels across edits and keep zero distinct from missing', async () => {
  const db = openDatabase('rating-scales')
  try {
    const repository = createEntryRepository(db)
    const scale = { ...standardRating, min: 0, max: 2, step: 0.5, precision: 'decimal',
      labels: [{ from: 0, to: 0.5, text: 'Low' }] }
    const category = { id: 'ratings', parentId: null, name: 'Ratings', color: '#891234', order: 0,
      fields: [{ id: 'effort', name: 'Effort', type: 'rating', rating: scale },
        { id: 'quality', name: 'Quality', type: 'rating' }] }
    const draft = { categoryId: category.id, date: '2025-01-01', title: 'Observation', notes: '' }
    assert.deepEqual(ratingValues(scale), [0, 0.5, 1, 1.5, 2])
    await repository.saveCategory(category)
    await assert.rejects(repository.save({ ...draft, values: { effort: 0.1 } }))
    const first = await repository.save({ ...draft, values: { effort: 0 } })
    const next = { ...scale, labels: [{ from: 0, to: 0.5, text: 'Very easy' }] }
    category.fields[0].rating = next
    await repository.saveCategory(category)
    await repository.save({ ...draft, values: { effort: 0.5, quality: 3 } })
    const edited = await repository.save({ ...first, notes: 'Edited', values: first.values }, first.id)
    assert.equal(ratingText(edited.ratingScales.effort, 0), '0 · Low')
    assert.equal(Object.hasOwn(edited.values, 'quality'), false)
    const metrics = resolveMetrics(await repository.list(), await repository.categories(), [])
    assert.ok(metrics.every(({ kind, observations }) => kind === 'intensity' && observations.length === 1))
    assert.deepEqual(metrics.map(({ observations }) => observations[0].value).sort((a, b) => a - b), [0, 0.5, 3])
  } finally {
    await db.delete()
  }
})
