import path from 'node:path'
import fs from 'node:fs'
import Database from 'better-sqlite3'

export function installConversationHistory(app, { dataDir, requireAuth }) {
  const file = path.join(dataDir, 'conversation-history.sqlite')
  fs.closeSync(fs.openSync(file, 'a', 0o600))
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.exec(`CREATE TABLE IF NOT EXISTS conversation_history (
    owner TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
    summary TEXT, record TEXT, PRIMARY KEY (owner, id)
  )`)
  const list = db.prepare('SELECT id, revision, summary FROM conversation_history WHERE owner = ?')
  const read = db.prepare('SELECT record, revision FROM conversation_history WHERE owner = ? AND id = ?')
  const put = db.prepare(`INSERT INTO conversation_history VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(owner, id) DO UPDATE SET revision=excluded.revision, summary=excluded.summary, record=excluded.record
    WHERE conversation_history.record IS NOT NULL`)
  const remove = db.prepare(`INSERT INTO conversation_history VALUES (?, ?, ?, NULL, NULL)
    ON CONFLICT(owner, id) DO UPDATE SET revision=excluded.revision, summary=NULL, record=NULL`)
  const route = '/api/conversation-history'
  app.get(route, requireAuth, (req, res) => res.set('Cache-Control', 'no-store').json({
    records: list.all(req.user.id).map(row => ({
      ...(row.summary ? JSON.parse(row.summary) : { deleted: true }), id: row.id, cloudRevision: row.revision,
    })),
  }))
  app.get(`${route}/:id`, requireAuth, (req, res) => {
    const row = read.get(req.user.id, req.params.id)
    if (!row?.record) return res.status(404).json({ error: '对话不存在' })
    const record = JSON.parse(row.record)
    res.set('Cache-Control', 'no-store').json({ record, cloudRevision: row.revision })
  })
  app.put(`${route}/:id`, requireAuth, (req, res) => {
    const { record, importOnly, metadataOnly } = req.body || {}
    const id = req.params.id
    if (!id || id.length > 200 || record?.id !== id || !['chat', 'strategy', 'image', 'compliance', 'pulin-report', 'uniform-photo'].includes(record.type)) {
      return res.status(400).json({ error: '对话数据无效' })
    }
    const prior = read.get(req.user.id, id)
    if (prior && !prior.record) return res.status(410).json({ error: '对话已删除' })
    if (importOnly && prior) return res.json({ cloudRevision: prior.revision })
    if (metadataOnly && !prior) return res.status(404).json({ error: '对话不存在' })
    const entry = metadataOnly ? { ...JSON.parse(prior.record), ...record } : record
    if (!Array.isArray(entry.messages)) return res.status(400).json({ error: '对话正文无效' })
    const encoded = JSON.stringify(entry)
    if (Buffer.byteLength(encoded) > 8 * 1024 * 1024) return res.status(413).json({ error: '单条对话超过 8 MB' })
    const { type, title, createdAt, updatedAt, pinned, pinnedAt, archived, archivedAt, status, unreadComplete } = entry
    const summary = { type, title, createdAt, updatedAt, pinned, pinnedAt, archived, archivedAt, status, unreadComplete }
    const revision = Math.max(Date.now(), (prior?.revision || 0) + 1)
    put.run(req.user.id, id, revision, JSON.stringify(summary), encoded)
    res.json({ cloudRevision: revision })
  })
  app.delete(`${route}/:id`, requireAuth, (req, res) => {
    if (!req.params.id || req.params.id.length > 200) return res.status(400).json({ error: '对话编号无效' })
    const prior = read.get(req.user.id, req.params.id)
    const revision = Math.max(Date.now(), (prior?.revision || 0) + 1)
    remove.run(req.user.id, req.params.id, revision)
    res.json({ ok: true, cloudRevision: revision })
  })
  const readAllRecords = db.prepare('SELECT owner, summary, record FROM conversation_history WHERE record IS NOT NULL')
  const htmlRe = /<!doctype\s+html|<html[\s>]/i
  db.readUsageSummary = () => {
    const summary = {
      chat: 0,
      html: 0,
      compliance: 0,
      uniform: 0,
      pulinReport: 0,
      activityDays: [], // { userId, date }
      byUser: {},
    }
    const ensureUser = (owner) => {
      if (!owner) return null
      const key = String(owner)
      if (!summary.byUser[key]) {
        summary.byUser[key] = { chat: 0, html: 0, compliance: 0, uniform: 0, pulinReport: 0 }
      }
      return summary.byUser[key]
    }
    const dayKey = (value) => {
      const date = new Date(value)
      return Number.isFinite(date.getTime())
        ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
        : ''
    }
    for (const row of readAllRecords.all()) {
      let type = ''
      let updatedAt = ''
      try {
        const meta = row.summary ? JSON.parse(row.summary) : null
        type = meta?.type || ''
        updatedAt = meta?.updatedAt || meta?.createdAt || ''
      } catch {
        continue
      }
      const userStats = ensureUser(row.owner)
      if (row.owner && updatedAt) {
        const d = dayKey(updatedAt)
        if (d) summary.activityDays.push({ userId: String(row.owner), date: d })
      }
      if (type === 'uniform-photo') {
        summary.uniform += 1
        if (userStats) userStats.uniform += 1
        continue
      }
      if (type === 'pulin-report') {
        summary.pulinReport += 1
        if (userStats) userStats.pulinReport += 1
        continue
      }
      if (!['chat', 'strategy', 'compliance'].includes(type)) continue
      try {
        const rec = JSON.parse(row.record)
        const messages = Array.isArray(rec?.messages) ? rec.messages : []
        const userTurns = messages.filter((m) => m?.role === 'user').length
        const turnCount = Math.max(1, userTurns)
        if (type === 'compliance') {
          summary.compliance += turnCount
          if (userStats) userStats.compliance += turnCount
        } else {
          summary.chat += turnCount
          if (userStats) userStats.chat += turnCount
        }
        for (const msg of messages) {
          if (msg?.role !== 'assistant') continue
          const text = typeof msg.content === 'string'
            ? msg.content
            : Array.isArray(msg.content)
              ? msg.content.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('\n')
              : ''
          if (text && htmlRe.test(text)) {
            summary.html += 1
            if (userStats) userStats.html += 1
          }
        }
      } catch {
        if (type === 'compliance') {
          summary.compliance += 1
          if (userStats) userStats.compliance += 1
        } else {
          summary.chat += 1
          if (userStats) userStats.chat += 1
        }
      }
    }
    return summary
  }
  return db
}
