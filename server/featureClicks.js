import Database from 'better-sqlite3'
import path from 'node:path'

const labels = {
  chat:'新聊天', strategy:'活动策划 · 方案', content:'活动策划 · 文案', poster:'活动策划 · 生图',
  slides:'活动策划 · 演示稿', html:'生成 HTML', compliance:'合规审核', image:'对话生图', batch:'批量生图',
  textVideo:'文生视频', reference:'参考生视频', imageVideo:'首帧生视频', frames:'首尾帧视频',
  edit:'视频编辑', extend:'视频延长', film:'故事成片',
  uniform:'工装照', single:'朴邻战报 · 单人', store:'朴邻战报 · 门店', area:'朴邻战报 · 片区',
  recruit:'朴邻招聘海报', xhs:'研选小红书图文', qr:'二维码批量制作',
  'digital-human-clone':'数字人 · 形象克隆', 'digital-human-video':'数字人 · 口播视频'
}
const day = time => new Date(time + 8 * 3600000).toISOString().slice(0,10)

export function installFeatureClicks(app, {dataDir, requireAuth, requireAdmin, now = Date.now}) {
  const db = new Database(path.join(dataDir,'feature-clicks.sqlite'))
  db.exec('CREATE TABLE IF NOT EXISTS clicks (date TEXT, feature TEXT, n INTEGER, PRIMARY KEY(date,feature)); CREATE TABLE IF NOT EXISTS start (id INTEGER PRIMARY KEY, date TEXT); CREATE TABLE IF NOT EXISTS user_activity (date TEXT, user_id TEXT, PRIMARY KEY(date,user_id))')
  db.prepare('INSERT OR IGNORE INTO start VALUES (1,?)').run(day(now()))
  const since = db.prepare('SELECT date FROM start WHERE id=1').get().date
  const increment = db.prepare('INSERT INTO clicks VALUES (?,?,1) ON CONFLICT(date,feature) DO UPDATE SET n=n+1')
  const recordUser = db.prepare('INSERT OR IGNORE INTO user_activity (date, user_id) VALUES (?,?)')
  const read = db.prepare('SELECT * FROM clicks WHERE date BETWEEN ? AND ?')
  const readTotals = db.prepare('SELECT feature, SUM(n) AS total FROM clicks GROUP BY feature')
  const readActivity = db.prepare('SELECT date, user_id AS userId FROM user_activity')
  app.post('/api/feature-clicks', requireAuth, (req,res)=>{
    const feature = req.body?.feature
    if(typeof feature !== 'string' || !Object.hasOwn(labels,feature)) return res.sendStatus(400)
    const today = day(now())
    increment.run(today,feature)
    if(req.user?.id) recordUser.run(today,String(req.user.id))
    return res.sendStatus(204)
  })
  app.get('/api/admin/feature-clicks', requireAdmin, (req,res)=>{
    const end = now()
    const dates = Array.from({length:7},(_,i)=>day(end-(6-i)*86400000))
    const counts = new Map(read.all(dates[0],dates[6]).map(r=>[r.feature+r.date,r.n]))
    const rows = Object.entries(labels).map(([key,label])=>{
      const values = dates.map(d=>d<since ? null : counts.get(key+d) ?? 0)
      return {label,values,total:values.reduce((a,b)=>a+(b??0),0)}
    })
    res.set('Cache-Control','no-store').json({dates,rows:rows.sort((a,b)=>b.total-a.total)})
  })
  db.readUserActivity = () => readActivity.all()
  db.readFeatureTotals = () => {
    const totals = Object.fromEntries(readTotals.all().map(r => [r.feature, Number(r.total) || 0]))
    const sum = (...keys) => keys.reduce((acc, k) => acc + (totals[k] || 0), 0)
    return {
      since,
      chat: sum('chat', 'strategy', 'content'),
      html: sum('html', 'slides'),
      video: sum('textVideo', 'reference', 'imageVideo', 'frames', 'edit', 'extend', 'film', 'digital-human-clone', 'digital-human-video'),
      compliance: sum('compliance'),
      tools: [
        { key: 'uniform', label: '工装照制作', count: sum('uniform') },
        { key: 'pulinReport', label: '朴邻战报制作', count: sum('single', 'store', 'area') },
        { key: 'recruit', label: '朴邻招聘海报', count: sum('recruit') },
        { key: 'xhs', label: '研选小红书图文', count: sum('xhs') },
        { key: 'qr', label: '二维码批量制作', count: sum('qr') },
      ],
      raw: totals,
    }
  }
  return db
}
