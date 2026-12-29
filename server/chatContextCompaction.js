const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  mdash: '—',
  ndash: '–',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  middot: '·',
  times: '×',
  divide: '÷',
}

function decodeHtmlEntities(input) {
  return String(input || '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code.startsWith('#x') || code.startsWith('#X')) {
      const value = Number.parseInt(code.slice(2), 16)
      return Number.isFinite(value) ? String.fromCodePoint(value) : match
    }
    if (code.startsWith('#')) {
      const value = Number.parseInt(code.slice(1), 10)
      return Number.isFinite(value) ? String.fromCodePoint(value) : match
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match
  })
}

export function isFullHtmlDocument(text) {
  const value = String(text || '')
  return /<!doctype\s+html|<html[\s>]|<head[\s>]|<style[\s>]/i.test(value) && /<\/(?:html|body|div|section|article|table|p|h[1-6])>/i.test(value)
}

export function extractReadableHtmlText(html) {
  const cleaned = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(head|title|style|script|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '\n')
    .replace(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]{120,}/gi, '[图片]')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, '\t')
    .replace(/<\/(?:h[1-6]|p|div|section|article|li|tr|header|footer|aside|main|blockquote|pre|dt|dd)>/gi, '\n')
    .replace(/<[^>]+>/g, '')

  return decodeHtmlEntities(cleaned)
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/ {2,}/g, ' ').replace(/ *\t */g, '\t').trim())
    .filter(Boolean)
    .join('\n')
}

function stripInlineDataUris(text) {
  return String(text || '').replace(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]{200,}/gi, '[内嵌图片已省略]')
}

function compactUserHtmlAttachments(text, keepRawCode) {
  if (typeof text !== 'string' || !text.includes('--- 文件：')) return text
  const parts = text.split(/(?=\n\n--- 文件：[^\n]+ ---\n)/)
  return parts.map((segment) => {
    const match = segment.match(/^(\n\n--- 文件：([^\n]+) ---\n)([\s\S]*)$/)
    if (!match) return segment
    const [, header, fileName, body] = match
    if (!/\.html?$/i.test(fileName.trim()) && !isFullHtmlDocument(body)) return segment
    if (keepRawCode) return `${header}${stripInlineDataUris(body)}`
    if (!isFullHtmlDocument(body) && body.length <= 12_000) return segment
    const extracted = extractReadableHtmlText(body)
    if (!extracted) return `${header}${stripInlineDataUris(body)}`
    return `${header}[已提取 HTML 网页正文，省略样式与脚本代码]\n${extracted}`
  }).join('')
}

function compactAssistantHtmlContent(text, { isLatestAssistant, keepRawCode }) {
  if (typeof text !== 'string') return text
  let content = text.replace(/<!-- dgen-deck:[A-Za-z0-9+/=]+ -->\s*$/, '')
  if (!/```html|<!doctype\s+html|<html[\s>]/i.test(content)) return stripInlineDataUris(content)
  // Always keep the latest assistant HTML (with inline base64 images stripped) so follow-up edits
  // preserve the exact page structure and styles instead of rewriting from plain text.
  if (isLatestAssistant || keepRawCode) {
    const stripped = stripInlineDataUris(content)
    if (stripped.length <= 60_000) return stripped
  }

  content = content.replace(/```html\s*\n([\s\S]*?)```/gi, (full, html) => {
    const extracted = extractReadableHtmlText(html)
    if (!extracted) return stripInlineDataUris(full)
    return `[历史已生成 HTML 网页正文内容（已自动省略样式与脚本代码）]\n${extracted}`
  })

  if (isFullHtmlDocument(content)) {
    const extracted = extractReadableHtmlText(content)
    if (extracted) return `[历史已生成 HTML 网页正文内容（已自动省略样式与脚本代码）]\n${extracted}`
  }

  return stripInlineDataUris(content)
}

export function compactChatMessagesForUpstream(messages) {
  if (!Array.isArray(messages) || !messages.length) return []
  const lastUser = [...messages].reverse().find((message) => message?.role === 'user')
  const lastUserText = typeof lastUser?.content === 'string'
    ? lastUser.content
    : Array.isArray(lastUser?.content)
      ? lastUser.content.filter((part) => part?.type === 'text').map((part) => part.text || '').join('\n')
      : ''
  const userRequestHeader = lastUserText.split('\n\n--- 文件：', 1)[0]
  const keepRawCode = /(?:html\s*代码|css\s*代码|js\s*代码|源代码|源码|样式代码|脚本代码|改\s*css|修改样式|调试代码|标签结构|class\s*名)/i.test(userRequestHeader)

  let latestAssistantIndex = -1
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === 'assistant') { latestAssistantIndex = i; break }
  }

  return messages.map((message, index) => {
    if (!message) return message
    if (message.role === 'assistant' && typeof message.content === 'string') {
      return {
        ...message,
        content: compactAssistantHtmlContent(message.content, {
          isLatestAssistant: index === latestAssistantIndex,
          keepRawCode,
        }),
      }
    }
    if (message.role === 'user') {
      if (typeof message.content === 'string') {
        return { ...message, content: compactUserHtmlAttachments(message.content, keepRawCode) }
      }
      if (Array.isArray(message.content)) {
        return {
          ...message,
          content: message.content.map((part) => part?.type === 'text' && typeof part.text === 'string'
            ? { ...part, text: compactUserHtmlAttachments(part.text, keepRawCode) }
            : part),
        }
      }
    }
    return message
  })
}
