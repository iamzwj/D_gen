import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILTIN_SKILLS, skillTargets } from '../server/builtinSkills.js'
import { htmlPresentationPhase, isMagazineReportRequest, shouldUseDefaultMagazineLayout } from '../server/htmlDeck.js'
import { extractPresentation, presentationPreview } from '../src/htmlPresentation.js'
test('magazine skill is available to chat and can deliver isolated HTML presentations', () => {
 const skill = BUILTIN_SKILLS.find(item => item.id === 'magazine-editorial-layout')
 assert.ok(skill)
 assert.ok(skillTargets(skill).includes('chat'))
 assert.match(skill.markdown, /HTML 演示稿/)
 assert.match(skill.markdown, /不编造/)
 const html = extractPresentation('方案\n```html\n<html><head></head><body><section>演示内容</section></body></html>\n```')
 assert.ok(html.includes('演示内容'))
 assert.match(presentationPreview(html), /Content-Security-Policy/)
})

test('all HTML defaults to magazine layout unless special style or edit-only HTML attachment', () => {
 assert.equal(htmlPresentationPhase([{ role: 'user', content: '做个HTML总结报告' }], '做个HTML总结报告', undefined, true).directHtml, true)
 assert.equal(isMagazineReportRequest('帮我做一份HTML报告'), true)
 assert.equal(isMagazineReportRequest('帮我做一份HTML演示稿'), false)
 // Attachment content mentioning PPT/幻灯片 must not disable magazine layout for the user prompt.
 assert.equal(shouldUseDefaultMagazineLayout('帮我把这份材料做成HTML\n\n--- 文件：plan.pptx ---\n--- 幻灯片 1 ---', '帮我把这份材料做成HTML'), true)
 // Special visual style or explicit color overrides default magazine layout.
 assert.equal(shouldUseDefaultMagazineLayout('用科技风做个HTML页面', '用科技风做个HTML页面'), false)
 assert.equal(shouldUseDefaultMagazineLayout('帮我改成暗黑风网页', '帮我改成暗黑风网页'), false)
 assert.equal(shouldUseDefaultMagazineLayout('做个HTML，主色换成红色', '做个HTML，主色换成红色'), false)
 // Uploaded HTML with edit-only request keeps original layout.
 assert.equal(shouldUseDefaultMagazineLayout('只改标题和日期\n\n--- 文件：report.html ---\n<h1>旧标题</h1>', '只改标题和日期'), false)
 // Uploaded HTML with explicit redesign still uses magazine layout.
 assert.equal(shouldUseDefaultMagazineLayout('重新排版这份文件\n\n--- 文件：report.html ---\n<h1>旧标题</h1>', '重新排版这份文件'), true)
})
