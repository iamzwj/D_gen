export const NO_ENGLISH_IMAGE_RULE =
  '画面文字语言要求（严格执行）：除非要求明确指定输出英文或双语，否则画面中所有文字、标题、标签、注释、页码、角标和装饰字必须全部使用规范简体中文，严禁自行添加任何英文单词、英文短语、英文标签（如 Page、Tip、Step 等）或英文字母装饰。'

export function promptRequestsEnglish(prompt) {
  const text = String(prompt || '')
  if (!text.trim()) return false
  const withoutNegations = text
    .replace(
      /(?:不要|禁止|严禁|不得|不可|不能|别|无需|不需要|不含|无|去掉|去除|删除)\s*(?:加|添加|出现|使用|包含|带|带有|输出)?\s*(?:任何)?\s*(?:英文|英语|英文字母|双语)/gi,
      '',
    )
    .replace(/\b(?:no|without|avoid|forbid|ban)\s+(?:any\s+)?(?:english|latin\s+letters?)\b/gi, '')
  return /(?:(?:加|用|带|含|配|写|输出|生成|加上|加入|包含|使用|做成|需要|要求)[^，。；\n]{0,12}(?:英文|英语|中英双语|双语)|(?:英文|英语|中英双语|双语)(?:版|海报|标题|副标题|文案|文字|标语|卡片|标签|排版|设计)|\b(?:in\s+english|english\s+(?:text|title|poster|copy|label|caption|subtitle)|bilingual)\b)/i.test(
    withoutNegations,
  )
}

export function applyGlobalImagePromptPolicy(prompt, { userPrompt = prompt, includeDate = true, now = new Date() } = {}) {
  const body = String(prompt || '').trim()
  const headers = []
  if (includeDate) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now)
    const date = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
    headers.push(`日期上下文（仅供理解“今天”、天气和近期活动等即时内容；除非用户明确要求，不要把这段说明或日期本身作为画面文字）：当前中国标准日期为 ${date.year}年${date.month}月${date.day}日。若用户未指定年份，不得使用过往年份或默认年份。`)
  }
  const restrictEnglish = !promptRequestsEnglish(userPrompt)
  if (restrictEnglish) headers.push(NO_ENGLISH_IMAGE_RULE)
  if (!headers.length) return body.slice(0, 30_000)
  const prefix = `${headers.join('\n')}\n\n`
  const suffix = restrictEnglish ? `\n\n${NO_ENGLISH_IMAGE_RULE}` : ''
  const maxBody = Math.max(0, 30_000 - prefix.length - suffix.length)
  return `${prefix}${body.slice(0, maxBody)}${suffix}`.trim()
}
