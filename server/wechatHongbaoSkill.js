import { readFileSync } from 'node:fs'

export const wechatHongbaoMarkdown = readFileSync(new URL('./builtin-skills/wechat-hongbao/SKILL.md', import.meta.url), 'utf8').trim()
const autoScript = readFileSync(new URL('./builtin-skills/wechat-hongbao/scripts/auto.mjs', import.meta.url), 'utf8')
const masterSpecMatch = autoScript.match(/const masterSpec='([^']+)'/)
const chatSpecMatch = autoScript.match(/const chatSpec='([^']+)'/)

export const WECHAT_HONGBAO_MASTER_SPEC = masterSpecMatch?.[1] || ''
export const WECHAT_HONGBAO_CHAT_SPEC = chatSpecMatch?.[1] || ''

export const WECHAT_HONGBAO_RULES = [
  wechatHongbaoMarkdown.split('\n---\n').slice(1).join('\n---\n').trim(),
  WECHAT_HONGBAO_MASTER_SPEC ? `\n## 原版母图约束（来自 scripts/auto.mjs）\n${WECHAT_HONGBAO_MASTER_SPEC}` : '',
  WECHAT_HONGBAO_CHAT_SPEC ? `\n## 原版气泡挂件约束（来自 scripts/auto.mjs）\n${WECHAT_HONGBAO_CHAT_SPEC}` : '',
].filter(Boolean).join('\n')
