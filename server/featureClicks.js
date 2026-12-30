import Database from 'better-sqlite3'
import path from 'node:path'

// Ordered strictly by sidebar entry hierarchy: [group, key, label]
const FEATURE_ENTRIES = [
  ['新聊天', 'chat', '聊天 / 问答'],
  ['新聊天', 'html', '生成 HTML'],

  ['活动策划', 'strategy', '方案'],
  ['活动策划', 'content', '文案'],
  ['活动策划', 'poster', '生图'],
  ['活动策划', 'slides', '演示稿'],

  ['图片创作', 'batch', '批量生图'],
  ['图片创作', 'image', '对话生图'],

  ['视频创作', 'textVideo', '文生视频'],
  ['视频创作', 'reference', '参考生视频'],
  ['视频创作', 'imageVideo', '首帧生视频'],
  ['视频创作', 'frames', '首尾帧视频'],
  ['视频创作', 'edit', '视频编辑'],
  ['视频创作', 'extend', '视频延长'],
  ['视频创作', 'montage', '图片混剪'],
  ['视频创作', 'film', '故事成片'],
  ['视频创作', 'digital-human-clone', '数字人 · 形象克隆'],
  ['视频创作', 'digital-human-video', '数字人 · 口播视频'],

  ['合规审核', 'compliance', '合规审核'],

  ['实用工具', 'uniform', '商务/工装照制作'],
  ['实用工具', 'single', '朴邻战报 · 单人'],
  ['实用工具', 'store', '朴邻战报 · 门店'],
  ['实用工具', 'area', '朴邻战报 · 片区'],
  ['实用工具', 'annualMemory', '朴邻年终回顾'],
  ['实用工具', 'recruit', '朴邻招聘海报'],
  ['实用工具', 'xhs', '研选小红书图文'],
  ['实用工具', 'avatarFrame', '头像框制作'],
  ['实用工具', 'wechatHongbao', '微信异形红包'],
  ['实用工具', 'qr', '二维码批量制作'],
]

const labels = Object.fromEntries(FEATURE_ENTRIES.map(([, key, label]) => [key, label]))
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
    const rows = FEATURE_ENTRIES.map(([group, key, label])=>{
      const values = dates.map(d=>d<since ? null : counts.get(key+d) ?? 0)
      return {key, group, label, values, total:values.reduce((a,b)=>a+(b??0),0)}
    })
    res.set('Cache-Control','no-store').json({dates,rows})
  })
  db.readUserActivity = () => readActivity.all()
  db.readFeatureTotals = () => {
    const totals = Object.fromEntries(readTotals.all().map(r => [r.feature, Number(r.total) || 0]))
    const sum = (...keys) => keys.reduce((acc, k) => acc + (totals[k] || 0), 0)
    return {
      since,
      chat: sum('chat', 'strategy', 'content'),
      html: sum('html', 'slides'),
      video: sum('textVideo', 'reference', 'imageVideo', 'frames', 'edit', 'extend', 'montage', 'film', 'digital-human-clone', 'digital-human-video'),
      compliance: sum('compliance'),
      tools: [
        { key: 'uniform', label: '商务/工装照制作', count: sum('uniform') },
        { key: 'pulinReport', label: '朴邻战报制作', count: sum('single', 'store', 'area') },
        { key: 'annualMemory', label: '朴邻年终回顾', count: sum('annualMemory') },
        { key: 'recruit', label: '朴邻招聘海报', count: sum('recruit') },
        { key: 'xhs', label: '研选小红书图文', count: sum('xhs') },
        { key: 'avatarFrame', label: '头像框制作', count: sum('avatarFrame') },
        { key: 'wechatHongbao', label: '微信异形红包', count: sum('wechatHongbao') },
        { key: 'qr', label: '二维码批量制作', count: sum('qr') },
      ],
      raw: totals,
    }
  }
  return db
}
