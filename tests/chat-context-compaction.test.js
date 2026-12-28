import test from 'node:test'
import assert from 'node:assert/strict'
import { compactChatMessagesForUpstream, extractReadableHtmlText } from '../server/chatContextCompaction.js'

const sampleHtml = (title, body) => `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    ${'.card { background: #123456; padding: 24px; border-radius: 12px; }\n'.repeat(200)}
  </style>
  <script>console.log(${JSON.stringify('x'.repeat(2000))})</script>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${body}</p>
    <table><tr><th>指标</th><th>目标</th></tr><tr><td>触达人数</td><td>5000+</td></tr></table>
    <img src="data:image/png;base64,${'A'.repeat(4000)}" alt="logo"/>
  </main>
</body>
</html>`

test('extractReadableHtmlText strips styles, scripts, and base64 images while preserving structure', () => {
  const html = sampleHtml('中国平安社区营销方案', '核心策略：社区暖冬服务日')
  const text = extractReadableHtmlText(html)
  assert.ok(text.includes('中国平安社区营销方案'))
  assert.ok(text.includes('核心策略：社区暖冬服务日'))
  assert.ok(text.includes('触达人数\t5000+'))
  assert.ok(!text.includes('.card {'))
  assert.ok(!text.includes('console.log'))
  assert.ok(!text.includes('AAAA'))
  assert.ok(text.length < html.length / 10)
})

test('compactChatMessagesForUpstream shrinks uploaded HTML files and prior HTML replies dramatically', () => {
  const pingan = sampleHtml('中国平安社区营销方案', '平安家庭保障走进社区')
  const unicom = sampleHtml('中国联通社区营销方案', '联通千兆宽带升级体验')
  const oldReply = '```html\n' + sampleHtml('历史万科方案', '历史方案正文内容') + '\n```\n<!-- dgen-deck:AAAA -->'
  const messages = [
    { role: 'user', content: '先做一个万科物业社区方案' },
    { role: 'assistant', content: oldReply },
    {
      role: 'user',
      content: `同样的融合、技能和经验，分别把以上两个方案做个新的框架和内容\n\n--- 文件：中国平安社区营销方案(1).html ---\n${pingan}\n\n--- 文件：中国联通社区营销方案(1).html ---\n${unicom}`,
    },
  ]

  const beforeLen = JSON.stringify(messages).length
  const compacted = compactChatMessagesForUpstream(messages)
  const afterLen = JSON.stringify(compacted).length

  assert.ok(afterLen < beforeLen / 10, `expected >10x reduction, got ${beforeLen} -> ${afterLen}`)
  assert.ok(compacted[1].content.includes('历史方案正文内容'))
  assert.ok(!compacted[1].content.includes('dgen-deck'))
  assert.ok(!compacted[1].content.includes('.card {'))
  assert.ok(compacted[2].content.includes('平安家庭保障走进社区'))
  assert.ok(compacted[2].content.includes('联通千兆宽带升级体验'))
  assert.ok(!compacted[2].content.includes('<!DOCTYPE html>'))
})

test('compactChatMessagesForUpstream keeps raw HTML code when user explicitly asks to edit CSS/code', () => {
  const html = sampleHtml('测试页面', '内容')
  const messages = [
    { role: 'assistant', content: '```html\n' + html + '\n```' },
    { role: 'user', content: '请帮我修改样式代码，把 .card 的 CSS 代码圆角改小一点' },
  ]
  const compacted = compactChatMessagesForUpstream(messages)
  assert.ok(compacted[0].content.includes('.card {'))
  assert.ok(!compacted[0].content.includes('A'.repeat(500)))
})
