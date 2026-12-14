import test from 'node:test'
import assert from 'node:assert/strict'
import { readTextModelHealth, TEXT_MODEL_OPTIONS } from '../server/textModelHealth.js'

test('a failed or timed out scheduled check does not disable configured text models', () => {
  const report = {
    checkedAt: '2026-12-14T05:30:00Z',
    results: [
      { category: 'text', model: 'gemini-3.7-flash', status: 'failed' },
      { category: 'text', model: 'gemini-4-hydrogen', status: 'timeout' },
      { category: 'text', model: 'gpt-6.1-sol', status: 'available' },
    ],
  }
  const health = readTextModelHealth({ readMarket: () => ({ reports: [report] }) })
  const result = health()
  assert.deepEqual(result.models, TEXT_MODEL_OPTIONS)
  assert.ok(result.allModels.every(model => !model.disabled && !model.status))
  assert.equal(result.checkedAt, report.checkedAt)
})
