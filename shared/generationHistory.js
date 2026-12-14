const retentionMs = 30 * 24 * 60 * 60 * 1000

export function withinGenerationHistory(record, now = Date.now()) {
  const timestamp = record.completedAt ?? record.createdAt
  const time = typeof timestamp === 'number' ? timestamp : Date.parse(timestamp)
  return !Number.isFinite(time) || time >= now - retentionMs
}
