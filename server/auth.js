import { migrateSession, sessionExpiry } from './sessionExpiry.js'
import { UNASSIGNED_MARKETING_ACCOUNTS } from './unassignedMarketingAccounts.js'
import { isSuperAdmin, SUPER_ADMIN_EMAIL } from '../shared/adminAccount.js'
import { DEFAULT_DAILY_CREDITS } from '../shared/modelCredits.js'
import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes, randomInt } from 'node:crypto'
import tls from 'node:tls'

const REMOVED_TEST_EMAILS = new Set(['yanxuanjia@onewo.com', 'pulin@onewo.com'])

const EMAIL_PATTERN = /^[^\s@]+@onewo\.com$/i
const CODE_TTL = 10 * 60 * 1000
// This account is seeded once so it can log in without the registration flow.
// Store only a slow password hash here; a user-selected password is never reset on restart.
const BUILTIN_USERS = [
  {
    id: 'built-in-richart-onewo',
    email: 'richart@onewo.com',
  },
]
const MARKETING_DAILY_CREDITS = 500
const DAILY_CREDIT_OVERRIDES = new Map([
  ['cheny453@onewo.com', 999],
  [SUPER_ADMIN_EMAIL, 999],
  ['yem15@onewo.com', 500],
])
const PULIN_ACCOUNTS = new Set([
  'bixx01@onewo.com',
  'caily@onewo.com',
  'chengr20@onewo.com',
  'chenruiy@onewo.com',
  'chensq05@onewo.com',
  'chenst08@onewo.com',
  'chenx257@onewo.com',
  'chenxc08@onewo.com',
  'chenyt46@onewo.com',
  'c-liangnx01@onewo.com',
  'duj35@onewo.com',
  'dul27@onewo.com',
  'gaoby@onewo.com',
  'gengqh@onewo.com',
  'gongat@onewo.com',
  'gongt@onewo.com',
  'guansp02@onewo.com',
  'guojx09@onewo.com',
  'hancx06@onewo.com',
  'helz01@onewo.com',
  'hongh15@onewo.com',
  'huangyh35@onewo.com',
  'huyy48@onewo.com',
  'jiangx71@onewo.com',
  'jiaoybj@onewo.com',
  'jinkm01@onewo.com',
  'kuangxf01@onewo.com',
  'langsq02@onewo.com',
  'lih590@onewo.com',
  'lil104@onewo.com',
  'lil417@onewo.com',
  'linr26@onewo.com',
  'linyl33@onewo.com',
  'liq152@onewo.com',
  'liss131@onewo.com',
  'liuwp14@onewo.com',
  'liwq13@onewo.com',
  'lixh24@onewo.com',
  'lqingh@onewo.com',
  'lumy21@onewo.com',
  'moqs01@onewo.com',
  'pengy51@onewo.com',
  'rongjpbj@onewo.com',
  'shaox01@onewo.com',
  'shenxy09@onewo.com',
  'shih06@onewo.com',
  'songsh06@onewo.com',
  'sunj42@onewo.com',
  'sunm58@onewo.com',
  'tangl105@onewo.com',
  'tanqin@onewo.com',
  'tansw@onewo.com',
  'tianym@onewo.com',
  'tongt14@onewo.com',
  'wangj99@onewo.com',
  'wangjun04@onewo.com',
  'wangli01@onewo.com',
  'wangw78@onewo.com',
  'wangyl105@onewo.com',
  'wangyl266@onewo.com',
  'wangys20@onewo.com',
  'weiyx14@onewo.com',
  'weny49@onewo.com',
  'wuhl13@onewo.com',
  'wukl05@onewo.com',
  'wupp01@onewo.com',
  'wuwj34@onewo.com',
  'xiexx05@onewo.com',
  'xieyjz01@onewo.com',
  'xiongzx01@onewo.com',
  'xuht@onewo.com',
  'yeq29@onewo.com',
  'yusy22@onewo.com',
  'zhaiyn@onewo.com',
  'zhaiyx07@onewo.com',
  'zhangq432@onewo.com',
  'zhangrs02@onewo.com',
  'zhangwy37@onewo.com',
  'zhangyq86@onewo.com',
  'zhangyw93@onewo.com',
  'zhanxj01@onewo.com',
  'zhaoyj64@onewo.com',
  'zhengmz01@onewo.com',
  'zhengsm@onewo.com',
  'zhengyx26@onewo.com',
  'zhongly07@onewo.com',
  'zhoumw@onewo.com',
  'zhudn03@onewo.com',
  'zhujh66@onewo.com',
  'zhul09@onewo.com',
])
export const REGISTRATION_WHITELIST = new Set([
  'caoyh21@onewo.com', 'chenj529@onewo.com', 'chent05@onewo.com', 'huangpd01@onewo.com', 'shenxx09@onewo.com', 'tangf16@onewo.com', 'wangyc48@onewo.com',
  'zhoumt10@onewo.com', 'chenjl76@onewo.com', 'cheny453@onewo.com',
  'helg03@onewo.com', 'huangjq59@onewo.com', 'ligy70@onewo.com',
  'lind01@onewo.com', 'changyy06@onewo.com', 'yem15@onewo.com', SUPER_ADMIN_EMAIL, 'zhouz76@onewo.com',
  ...PULIN_ACCOUNTS,
  ...UNASSIGNED_MARKETING_ACCOUNTS,
])

function isLoginEmail(email) {
  return EMAIL_PATTERN.test(email) || UNASSIGNED_MARKETING_ACCOUNTS.has(email)
}

function normalizeEmail(value) { return String(value || '').trim().toLowerCase() }
function identityFor(email) {
  const normalized = normalizeEmail(email)
  if (['lind01@onewo.com', 'changyy06@onewo.com'].includes(normalized)) return 'yanxuanjia'
  if (PULIN_ACCOUNTS.has(normalized)) return 'pulin'
  return REGISTRATION_WHITELIST.has(normalized) ? 'marketing' : null
}
function isMarketingDepartmentAccount(email) {
  const normalized = normalizeEmail(email)
  return !UNASSIGNED_MARKETING_ACCOUNTS.has(normalized) && identityFor(normalized) === 'marketing'
}
function dailyCreditLimit(email) {
  const normalized = normalizeEmail(email)
  const override = DAILY_CREDIT_OVERRIDES.get(normalized)
  const base = isMarketingDepartmentAccount(normalized) ? MARKETING_DAILY_CREDITS : DEFAULT_DAILY_CREDITS
  return override ? Math.max(override, base) : base
}
function currentCreditDay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
function tokenHash(value) { return createHash('sha256').update(value).digest('hex') }
function bearer(req) {
  const match = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)
  return match?.[1] || ''
}

export function installAuth(app, { dataDir }) {
  function listAccountIdentities() {
    return [...REGISTRATION_WHITELIST].map(email => ({ email, identity: UNASSIGNED_MARKETING_ACCOUNTS.has(email) ? null : identityFor(email), test: false }))
  }
  const storeFile = path.join(dataDir, 'auth.json')
  fs.mkdirSync(dataDir, { recursive: true })
  let store = { users: [], codes: [], sessions: [], cloudCards: [] }
  try { store = { ...store, ...JSON.parse(fs.readFileSync(storeFile, 'utf8')) } } catch (error) { if (error.code !== 'ENOENT') throw error }

  function writeStore(value) {
    const temporary = storeFile + '.tmp'
    fs.writeFileSync(temporary, JSON.stringify(value, null, 2), { mode: 0o600 })
    fs.renameSync(temporary, storeFile)
  }
  function save() { writeStore(store) }
  let storeChanged = false
  const startupTime = Date.now()
  for (const session of store.sessions) {
    if (migrateSession(session, startupTime)) storeChanged = true
  }
  // Issue once per existing installation. Never restore redeemed or retired cards.
  if (fs.existsSync(storeFile) && !store.cloudBatch20261215) {
    const batch = JSON.parse(fs.readFileSync(new URL('./cloudBatch20261215.json', import.meta.url), 'utf8'))
    const known = new Set([...store.cloudCards.map(c => c.hash), ...(store.retiredCloudCardHashes || [])])
    store.cloudCards.push(...batch.filter(c => !known.has(c.hash)))
    store.cloudBatch20261215 = true
    storeChanged = true
  }
  const removedUserIds = new Set(store.users.filter((user) => REMOVED_TEST_EMAILS.has(normalizeEmail(user.email))).map((user) => user.id))
  if (removedUserIds.size) {
    store.users = store.users.filter((user) => !removedUserIds.has(user.id))
    store.sessions = store.sessions.filter((session) => !removedUserIds.has(session.userId))
    store.codes = store.codes.filter((item) => !REMOVED_TEST_EMAILS.has(normalizeEmail(item.email)))
    storeChanged = true
  }
  for (const builtInUser of BUILTIN_USERS) {
    if (store.users.some((user) => user.email === builtInUser.email)) continue
    const creditLimit = dailyCreditLimit(builtInUser.email)
    store.users.push({
      ...builtInUser,
      credits: creditLimit,
      creditLimit,
      creditsUpdatedOn: currentCreditDay(),
      createdAt: new Date().toISOString(),
    })
    storeChanged = true
  }
  for (const user of store.users) {
    const limit = dailyCreditLimit(user.email)
    if (!Number.isInteger(user.credits) || user.credits < 0 || user.creditsUpdatedOn !== currentCreditDay() || user.creditLimit !== limit) {
      // Carry today's spending forward when an existing account's quota changes.
      const validDayBalance = user.creditsUpdatedOn === currentCreditDay() &&
        Number.isInteger(user.credits) && user.credits >= 0 && Number.isInteger(user.creditLimit)
      const spentToday = validDayBalance ? Math.max(0, user.creditLimit - user.credits) : 0
      user.credits = Math.max(0, limit - spentToday)
      user.creditsUpdatedOn = currentCreditDay()
      user.creditLimit = limit
      storeChanged = true
    }
  }
  // One-time permanent credit adjustment. Persist the receipt and balance atomically.
  if (process.env.NODE_ENV === 'production' && !store.permanentGrant20261217Yem15) {
    const matches = store.users.filter(u => normalizeEmail(u.email) === 'yem15@onewo.com')
    const recipient = matches[0]
    const before = recipient?.permanentCredits ?? 0
    if (matches.length === 1 && Date.parse(recipient.createdAt) < Date.parse('2026-12-17T00:00:00+08:00')
        && Number.isSafeInteger(before) && before >= 0 && Number.isSafeInteger(before + 900)) {
      recipient.permanentCredits = before + 900
      store.permanentGrant20261217Yem15 = { userId: recipient.id, amount: 900, before, after: before + 900, at: new Date().toISOString() }
      storeChanged = true
    }
  }
  // One-time permanent credit adjustment. Persist the receipt and balance atomically.
  if (process.env.NODE_ENV === 'production' && !store.permanentGrant20261225Cheny453) {
    const matches = store.users.filter(u => normalizeEmail(u.email) === 'cheny453@onewo.com')
    const recipient = matches[0]
    const before = recipient?.permanentCredits ?? 0
    if (matches.length === 1 && Number.isSafeInteger(before) && before >= 0 && Number.isSafeInteger(before + 5000)) {
      recipient.permanentCredits = before + 5000
      store.permanentGrant20261225Cheny453 = { userId: recipient.id, amount: 5000, before, after: before + 5000, at: new Date().toISOString() }
      storeChanged = true
    }
  }
  // One-time permanent credit adjustment. Persist the receipt and balance atomically.
  if (process.env.NODE_ENV === 'production' && !store.permanentGrant20261231Zhangwj159) {
    const matches = store.users.filter(u => normalizeEmail(u.email) === 'zhangwj159@onewo.com')
    const recipient = matches[0]
    const before = recipient?.permanentCredits ?? 0
    if (matches.length === 1 && Number.isSafeInteger(before) && before >= 0 && Number.isSafeInteger(before + 3000)) {
      recipient.permanentCredits = before + 3000
      store.permanentGrant20261231Zhangwj159 = { userId: recipient.id, amount: 3000, before, after: before + 3000, at: new Date().toISOString() }
      storeChanged = true
    }
  }
  if (storeChanged) save()
  function cleanup() {
    const now = Date.now()
    store.codes = store.codes.filter((item) => item.expiresAt > now)
    store.sessions = store.sessions.filter((item) => item.expiresAt > now)
  }
  function refreshDailyCredits(user) {
    const today = currentCreditDay()
    if (user.creditsUpdatedOn === today) return false
    user.credits = dailyCreditLimit(user.email)
    user.creditsUpdatedOn = today
    user.creditLimit = dailyCreditLimit(user.email)
    return true
  }
  function sessionFor(req) {
    cleanup()
    const hash = tokenHash(bearer(req))
    const session = store.sessions.find((item) => item.tokenHash === hash)
    if (!session) return null
    const user = store.users.find((item) => item.id === session.userId)
    if (user && REMOVED_TEST_EMAILS.has(normalizeEmail(user.email))) return null
    if (user && refreshDailyCredits(user)) save()
    return user ? { session, user } : null
  }
  function publicUser(user) { return { id: user.id, email: user.email, identity: identityFor(user.email), hideIdentityLabel: UNASSIGNED_MARKETING_ACCOUNTS.has(user.email), credits: user.credits + (user.permanentCredits || 0), permanentCredits: user.permanentCredits || 0, spentCredits: user.spentCredits || 0, createdAt: user.createdAt } }
  function listUsers() {
    let changed = false
    for (const user of store.users) if (refreshDailyCredits(user)) changed = true
    if (changed) save()
    return store.users.map(publicUser)
  }
  function ensureWhitelisted(email) {
    if (!REGISTRATION_WHITELIST.has(email)) {
      const error = new Error('没有权限，请联系管理员zhangwj159')
      error.status = 403
      throw error
    }
  }
  function recordSpent(user, delta) {
    if (!delta) return
    if (delta > 0) {
      user.spentCredits = (user.spentCredits || 0) + delta
      store.totalSpentCredits = (store.totalSpentCredits || 0) + delta
    } else {
      const refunded = -delta
      user.spentCredits = Math.max(0, (user.spentCredits || 0) - refunded)
      store.totalSpentCredits = Math.max(0, (store.totalSpentCredits || 0) - refunded)
    }
  }
  function seedTotalSpentCredits(amount) {
    if (store.totalSpentCredits != null) return store.totalSpentCredits
    store.totalSpentCredits = Math.max(0, Math.round(Number(amount) || 0))
    save()
    return store.totalSpentCredits
  }
  function getCreditSummary() {
    const totalSpentCredits = Math.max(0, Number(store.totalSpentCredits) || 0)
    return {
      totalSpentCredits,
      estimatedCostYuan: Number((totalSpentCredits * 0.03).toFixed(2)),
    }
  }
  function spendCredits(userId, amount, receipt = {}) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) {
      const error = new Error('登录已过期，请重新登录')
      error.status = 401
      throw error
    }
    refreshDailyCredits(user)
    if (user.credits + (user.permanentCredits || 0) < amount) {
      const error = new Error(`积分不足，本次需要 ${amount} 分`)
      error.status = 402
      throw error
    }
    const daily = Math.min(user.credits, amount)
    const permanent = amount - daily
    Object.assign(receipt, { day: currentCreditDay(), permanent })
    user.credits -= daily
    user.permanentCredits = (user.permanentCredits || 0) - permanent
    recordSpent(user, amount)
    save()
    return publicUser(user)
  }
  function refundCredits(userId, amount, receipt, previouslyRefunded = 0) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) return null
    refreshDailyCredits(user)
    if (amount) {
      const permanent = Math.min(amount, Math.max(0, (receipt?.permanent || 0) - previouslyRefunded))
      user.permanentCredits = (user.permanentCredits || 0) + permanent
      if (!receipt || receipt.day === currentCreditDay()) {
        user.credits = Math.min(dailyCreditLimit(user.email), user.credits + amount - permanent)
      }
      recordSpent(user, -amount)
      save()
    }
    return publicUser(user)
  }
  function getUserCredits(userId) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) return 0
    if (refreshDailyCredits(user)) save()
    return user.credits + (user.permanentCredits || 0)
  }
  function chargeAvailableCredits(userId, amount) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) return { charged: 0, remaining: 0, exhausted: true }
    refreshDailyCredits(user)
    const available = user.credits + (user.permanentCredits || 0)
    const charge = Math.min(available, Math.max(0, Math.round(amount)))
    if (charge > 0) {
      const daily = Math.min(user.credits, charge)
      const permanent = charge - daily
      user.credits -= daily
      user.permanentCredits = (user.permanentCredits || 0) - permanent
      recordSpent(user, charge)
      save()
    }
    const remaining = user.credits + (user.permanentCredits || 0)
    const roundedAmount = Math.max(0, Math.round(amount))
    return { user: publicUser(user), charged: charge, remaining, exhausted: charge < roundedAmount || remaining <= 0 }
  }
  function issueSession(user, remember) {
    refreshDailyCredits(user)
    const token = randomBytes(32).toString('base64url')
    const expiresAt = sessionExpiry(Date.now(), remember)
    store.sessions.push({ tokenHash: tokenHash(token), userId: user.id, remember, expiresAt })
    save()
    return { token, expiresAt, user: publicUser(user) }
  }
  async function sendEmail({ to, subject: rawSubject, html }) {
    const host = process.env.SMTP_HOST
    const username = process.env.SMTP_USERNAME
    const password = process.env.SMTP_PASSWORD
    if (!host || !username || !password) return false
    const socket = tls.connect({ host, port: Number(process.env.SMTP_PORT || 465), servername: host, rejectUnauthorized: true })
    socket.setTimeout(20_000)
    let buffer = ''
    const waiting = []
    function drainResponses() {
      while (waiting.length) {
        const lines = buffer.split('\r\n')
        if (lines.length < 2) break
        let end = -1
        for (let index = 0; index < lines.length - 1; index += 1) if (/^\d{3} /.test(lines[index])) { end = index; break }
        if (end < 0) break
        const response = lines.slice(0, end + 1).join('\r\n')
        buffer = lines.slice(end + 1).join('\r\n')
        waiting.shift()(response)
      }
    }
    socket.on('data', (chunk) => { buffer += chunk.toString('utf8'); drainResponses() })
    const read = () => new Promise((resolve, reject) => {
      const cleanupListeners = () => {
        socket.off('error', onError)
        socket.off('timeout', onTimeout)
        socket.off('close', onClose)
      }
      const onError = (error) => { cleanupListeners(); socket.destroy(); reject(error) }
      const onTimeout = () => { cleanupListeners(); socket.destroy(); reject(new Error('SMTP 连接超时')) }
      const onClose = () => { cleanupListeners(); reject(new Error('SMTP 连接意外关闭')) }
      socket.once('error', onError)
      socket.once('timeout', onTimeout)
      socket.once('close', onClose)
      waiting.push((response) => { cleanupListeners(); resolve(response) })
      drainResponses()
    })
    const command = async (value, expected, stage = '连接') => {
      if (value) socket.write(`${value}\r\n`)
      const response = await read()
      if (!expected.some((code) => response.startsWith(String(code)))) {
        console.error('smtp-rejected', { stage, code: response.slice(0, 3) })
        const error = new Error(stage === '账号验证'
          ? '邮件服务暂不可用，请联系管理员zhangwj159检查发信账号的 SMTP 授权'
          : '邮件发送失败，请联系管理员zhangwj159处理')
        error.status = 503
        throw error
      }
    }
    try {
      await command('', [220])
      await command(`EHLO ${process.env.SMTP_HELO || 'onewo.com'}`, [250])
      await command('AUTH LOGIN', [334], '账号验证')
      await command(Buffer.from(username).toString('base64'), [334], '账号验证')
      await command(Buffer.from(password).toString('base64'), [235], '账号验证')
      await command(`MAIL FROM:<${username}>`, [250])
      await command(`RCPT TO:<${to}>`, [250, 251])
      await command('DATA', [354])
      const subject = `=?UTF-8?B?${Buffer.from(String(rawSubject || '')).toString('base64')}?=`
      const senderName = `=?UTF-8?B?${Buffer.from('D-Gen 蝶发AI工作台').toString('base64')}?=`
      socket.write(`From: ${senderName} <${username}>\r\nTo: <${to}>\r\nSubject: ${subject}\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n${String(html || '').replace(/\r?\n\./g, '\r\n..')}\r\n.\r\n`)
      const delivered = await read()
      if (!delivered.startsWith('250')) throw new Error('邮件服务器未接受邮件')
      await command('QUIT', [221]).catch(() => {})
      return true
    } finally { socket.end() }
  }
  async function sendCode(email, code) {
    const html = `<div style="font-family:sans-serif;color:#1a2e1f"><h2>欢迎使用D-Gen 蝶发AI工作台</h2><p>你的登录验证码是：</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>验证码 10 分钟内有效。如非本人操作，请忽略此邮件。</p></div>`
    return sendEmail({ to: email, subject: 'D-Gen 登录验证码', html })
  }

  const ipBuckets = new Map()
  function hitRateLimit(bucketKey, maxRequests, windowMs) {
    const now = Date.now()
    const recent = (ipBuckets.get(bucketKey) || []).filter((ts) => ts > now - windowMs)
    if (recent.length >= maxRequests) {
      ipBuckets.set(bucketKey, recent)
      return true
    }
    recent.push(now)
    ipBuckets.set(bucketKey, recent)
    if (ipBuckets.size > 5000) {
      for (const [k, list] of ipBuckets) if (!list.some((ts) => ts > now - windowMs)) ipBuckets.delete(k)
    }
    return false
  }
  const clientIp = (req) => String(req.ip || req.socket?.remoteAddress || 'unknown').trim()

  const pendingCodeEmails = new Set()
  app.post('/api/auth/login/code', async (req, res, next) => {
    try {
      cleanup()
      if (hitRateLimit(`code:${clientIp(req)}`, 10, 10 * 60_000)) return res.status(429).json({ error: '获取验证码过于频繁，请稍后再试' })
      const email = normalizeEmail(req.body.email)
      if (!isLoginEmail(email)) return res.status(400).json({ error: '请输入受邀的企业邮箱' })
      try { if (!store.users.some(user => user.email === email)) ensureWhitelisted(email) } catch (error) { return res.status(error.status || 403).json({ error: error.message }) }
      const recent = store.codes.find((item) => item.email === email && item.sentAt > Date.now() - 60_000)
      if (recent) return res.status(429).json({ error: `验证码已发送，请 ${Math.max(1, Math.ceil((recent.sentAt + 60_000 - Date.now()) / 1000))} 秒后重试` })
      if (pendingCodeEmails.has(email)) return res.status(429).json({ error: '验证码正在发送，请稍候' })
      const code = String(randomInt(100000, 1000000))
      pendingCodeEmails.add(email)
      try {
        if (!await sendCode(email, code)) return res.status(503).json({ error: '验证码邮件服务暂不可用，请联系管理员zhangwj159' })
        store.codes = store.codes.filter((item) => item.email !== email)
        store.codes.push({ email, codeHash: tokenHash(code), purpose: 'login', attempts: 0, sentAt: Date.now(), expiresAt: Date.now() + CODE_TTL })
        save()
        res.json({ ok: true })
      } finally { pendingCodeEmails.delete(email) }
    } catch (error) { next(error) }
  })

  function verifyCode(email, code) {
    cleanup()
    const record = store.codes.find((item) => item.email === email && item.purpose === 'login')
    if (!record || record.expiresAt <= Date.now()) return { error: '验证码已过期，请重新获取' }
    if (record.attempts >= 5) return { error: '验证码错误次数过多，请重新获取', status: 429 }
    if (record.codeHash !== tokenHash(code)) {
      record.attempts += 1
      save()
      return { error: '验证码不正确' }
    }
    return { record }
  }

  app.post('/api/auth/login', (req, res) => {
    if (req.body?.acceptedDisclaimer !== true) return res.status(400).json({ error: '请阅读后勾选同意《免责声明》再登录' })
    const email = normalizeEmail(req.body.email)
    const code = String(req.body.code || '').trim()
    if (!isLoginEmail(email)) return res.status(400).json({ error: '请输入受邀的企业邮箱' })
    let user = store.users.find(item => item.email === email)
    try { if (!user) ensureWhitelisted(email) } catch (error) { return res.status(error.status || 403).json({ error: error.message }) }
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: '请输入 6 位验证码' })
    const verification = verifyCode(email, code)
    if (verification.error) return res.status(verification.status || 400).json({ error: verification.error })
    store.codes = store.codes.filter(item => item !== verification.record)
    if (!user) {
      const creditLimit = dailyCreditLimit(email)
      user = { id: randomBytes(16).toString('hex'), email, credits: creditLimit, creditLimit, creditsUpdatedOn: currentCreditDay(), createdAt: new Date().toISOString() }
      store.users.push(user)
    }
    res.json(issueSession(user, Boolean(req.body.remember)))
  })

  app.get('/api/auth/me', (req, res) => {
    const auth = sessionFor(req)
    if (!auth) return res.status(401).json({ error: '登录已过期，请重新登录' })
    res.json({ user: publicUser(auth.user), expiresAt: auth.session.expiresAt, serverNow: Date.now() })
  })

  app.post('/api/auth/logout', (req, res) => {
    const hash = tokenHash(bearer(req))
    store.sessions = store.sessions.filter((item) => item.tokenHash !== hash)
    save()
    res.json({ ok: true })
  })

  function requireAuth(req, res, next) {
    const auth = sessionFor(req)
    if (!auth) return res.status(401).json({ error: '请先登录' })
    req.user = publicUser(auth.user)
    next()
  }

  function requireAdmin(req, res, next) {
    const auth = sessionFor(req)
    if (!auth) return res.status(401).json({ error: '请先登录' })
    if (!isSuperAdmin(auth.user)) return res.status(403).json({ error: '无权访问后台管理' })
    req.user = publicUser(auth.user)
    next()
  }

  const creditsPerCloudPoint = 2
  const normalizeCard = (value) => typeof value === 'string' ? value.trim().toUpperCase() : ''
  const validCard = (code) => /^[A-Z0-9_-]{8,128}$/.test(code)
  const cardDetails = ({ cloudPoints, faceCredits }) => ({ cloudPoints, credits: faceCredits ?? cloudPoints * creditsPerCloudPoint })

  function cardRequest(req, res, redeem) {
    if (hitRateLimit(`card:${req.user.id}`, 20, 10 * 60_000)) return res.status(429).json({ error: '卡密查询或兑换过于频繁，请稍后再试' })
    const code = normalizeCard(req.body?.code)
    if (!validCard(code)) return res.status(400).json({ error: '卡密格式不正确，请只粘贴卡密' })
    const card = store.cloudCards.find((item) => item.hash === tokenHash(code))
    if (!card) return res.status(404).json({ error: '未找到此卡密，请核对卡密或确认管理员已导入' })
    if (card.redeemedAt) return res.status(409).json({ error: '此卡密已兑换' })
    const details = cardDetails(card)
    if (!redeem) return res.json(details)
    if (req.body?.expectedCredits !== details.credits) return res.status(409).json({ error: '兑换比例已变更，请重新查询后确认' })
    const user = store.users.find((item) => item.id === req.user.id)
    const updatedUser = { ...user, permanentCredits: (user.permanentCredits || 0) + details.credits }
    const updatedCard = { ...card, redeemedAt: new Date().toISOString(), redeemedBy: user.id, credited: details.credits }
    const updatedStore = {
      ...store,
      users: store.users.map((item) => item === user ? updatedUser : item),
      cloudCards: store.cloudCards.map((item) => item === card ? updatedCard : item),
    }
    writeStore(updatedStore)
    store = updatedStore
    return res.json({ ...details, user: publicUser(updatedUser) })
  }

  app.post('/api/auth/cloud-cards/preview', requireAuth, (req, res) => cardRequest(req, res, false))
  app.post('/api/auth/cloud-cards/redeem', requireAuth, (req, res) => cardRequest(req, res, true))
  app.post('/api/admin/cloud-cards', requireAdmin, (req, res) => {
    res.json({ cards: store.cloudCards.map(({ hash, suffix, masked, code, redeemedAt, redeemedBy, credited, cloudPoints, faceCredits }) => ({
      id: hash, suffix, masked, canCopy: Boolean(code && !redeemedAt), redeemedAt, credited, cloudPoints, faceCredits: redeemedAt && credited != null ? credited : cardDetails({ cloudPoints, faceCredits }).credits,
      account: store.users.find((user) => user.id === redeemedBy)?.email,
    })) })
  })
  app.post('/api/admin/cloud-cards/export', requireAdmin, (_req, res) => {
    res.set('Cache-Control', 'no-store')
    const accounts = new Map(store.users.map(({ id, email }) => [id, email]))
    const cards = [...store.cloudCards].sort((a, b) => (b.redeemedAt || '').localeCompare(a.redeemedAt || ''))
    res.json({ cards: cards.map(({ code, masked, suffix, cloudPoints, redeemedAt, redeemedBy, credited }) => ({
      code: (!redeemedAt && code) || masked || '***' + String(suffix || '').slice(-4),
      cloudPoints,
      redeemedAt,
      credited,
      account: accounts.get(redeemedBy) || '',
    })) })
  })
  app.post('/api/admin/cloud-cards/copy', requireAdmin, (req, res) => {
    res.set('Cache-Control', 'no-store')
    const card = store.cloudCards.find(({ hash }) => hash === req.body?.id)
    if (card?.redeemedAt) return res.status(409).json({ error: '此卡已兑换' })
    if (!card?.code) return res.status(404).json({ error: '此卡没有保存完整卡密' })
    res.json({ code: card.code })
  })
  app.post('/api/admin/cloud-cards/import', requireAdmin, (req, res) => {
    const replace = req.body?.replace === true
    const input = req.body?.cards
    if (!Array.isArray(input) || !input.length || input.length > 1000) return res.status(400).json({ error: '每批须有 1 至 1000 张卡' })
    const known = new Set([...store.cloudCards.map((card) => card.hash), ...(store.retiredCloudCardHashes || [])])
    const retiredHashes = replace ? [...known] : null
    const added = []
    for (const item of input) {
      const code = normalizeCard(item?.code)
      const cloudPoints = item?.cloudPoints
      if (!validCard(code) || !Number.isSafeInteger(cloudPoints) || cloudPoints < 1 || cloudPoints > 1000000) return res.status(400).json({ error: '存在无效卡密或面额' })
      const hash = tokenHash(code)
      if (known.has(hash)) return res.status(409).json({ error: '卡密重复，整批未导入' })
      known.add(hash)
      added.push({ hash, code, masked: code.length >= 10 ? code.slice(0, 5) + '***' + code.slice(-4) : '***' + code.slice(-4), suffix: code.slice(-6), cloudPoints })
    }
    const updatedStore = {
      ...store,
      cloudCards: replace ? added : [...store.cloudCards, ...added],
      ...(replace ? { retiredCloudCardHashes: retiredHashes } : {}),
    }
    writeStore(updatedStore)
    store = updatedStore
    res.json({ count: added.length, replaced: replace })
  })

  return { requireAuth, requireAdmin, listUsers, listAccountIdentities, spendCredits, refundCredits, chargeAvailableCredits, getUserCredits, seedTotalSpentCredits, getCreditSummary, sendEmail }
}
