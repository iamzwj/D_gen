import fs from 'node:fs'
import path from 'node:path'
import { DEFAULT_TEXT_MODEL } from '../shared/defaultTextModel.js'

export const TEXT_MODEL_OPTIONS = [
  DEFAULT_TEXT_MODEL,
  { value: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash' },
  { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
  { value: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
  { value: 'gpt-6.1-sol', label: 'GPT-6.1 Sol' },
  { value: 'gpt-6.1-terra', label: 'GPT-6.1 Terra' },
  { value: 'gpt-5.6-terra', label: 'GPT-5.6 Terra' },
]
export function readTextModelHealth({ dataDir, readMarket }) {
  let saved
  try {
    saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'text-model-health.json'), 'utf8'))
  } catch { /* The first scheduled report may still be pending. */ }

  return () => {
    const report = readMarket().reports[0]
    const results = report?.results.filter(result => result.category === 'text')
    // The scheduled report is a point-in-time observation, not a routing allowlist.
    // Live requests still validate configured model IDs and use upstream fallback.
    return {
      models: TEXT_MODEL_OPTIONS,
      allModels: TEXT_MODEL_OPTIONS,
      checkedAt: results?.length ? report.checkedAt : saved?.checkedAt || null,
    }
  }
}
