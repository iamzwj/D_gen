export function extractPresentation(content) {
  const text = String(content || '')
  const fenced = text.match(/```(?:html)?[ \t]*\n([\s\S]*?)```/i)?.[1]?.trim()
  const html = fenced && /<html\b/i.test(fenced) ? fenced : text.match(/(?:<!doctype\s+html[^>]*>\s*)?<html\b[\s\S]*?<\/html\s*>/i)?.[0]
  return html && /<html\b/i.test(html) && /<\/html\s*>/i.test(html) ? html : ''
}

// Work in an inert document so previewing a saved response cannot load its resources.
function cleanLogoLabels(html) {
  if (typeof document === 'undefined' || !html.includes('alt="品牌 Logo"') || !html.includes('万科物业')) return html
  const doc = document.implementation.createHTMLDocument('')
  doc.documentElement.innerHTML = html
  const logo = doc.querySelector('img[alt="品牌 Logo"][src^="data:image/"]')
  if (!logo) return html
  const label = /^(?:万科物业(?:vankeservice)?|vankeservice(?:万科物业)?)$/i
  const inline = 'span,b,strong,em,i,small,br'
  let changed = false
  let anchor = logo
  for (let level = 0; level < 3 && anchor.parentElement !== doc.body; level++) {
    const parent = anchor.parentElement
    if (!parent || parent.matches('h1,h2,h3,h4,h5,h6,p,main,article')) break
    for (const key of ['nextSibling', 'previousSibling']) {
      let node = anchor[key]
      while (node) {
        const next = node[key]
        if (node.nodeType === 1) {
          if (!node.matches(inline + ',div') || node.querySelector(':not(' + inline + ')')) break
        } else if (node.nodeType !== 3) break
        const text = node.textContent.replace(/\s/g, '')
        if (text && !label.test(text)) break
        if (text) {
          node.remove()
          changed = true
        }
        node = next
      }
    }
    if (parent.textContent.trim() || parent.children.length !== 1 || parent.matches('header,section')) break
    anchor = parent
  }
  return changed ? doc.documentElement.outerHTML : html
}

export function presentationPreview(html) {
  const isMagazine = /<!--\s*dgen-magazine-report\s*-->/i.test(html)
  const sanitized = isMagazine
    ? html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '').replace(/<meta\b[^>]*http-equiv\s*=\s*['"]?refresh['"]?[^>]*>/gi, '')
    : html
  const scriptSrc = isMagazine ? "script-src 'none'" : "script-src 'unsafe-inline'"
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${scriptSrc}; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">`
  return '<!doctype html>' + csp + cleanLogoLabels(sanitized).replace(/^\s*<!doctype\s+html[^>]*>/i, '')
}

const genericPresentationTitles = /^(?:(?:HTML|杂志风)\s*)?(?:长页|网页|演示稿|活动方案|报告|文档)$/i
const titleEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function cleanPresentationFilename(value) {
  return value.replace(/<[^>]*>/g, ' ').replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, key) => {
    if (!key.startsWith('#')) return titleEntities[key.toLowerCase()]
    const code = key[1].toLowerCase() === 'x' ? Number.parseInt(key.slice(2), 16) : Number(key.slice(1))
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' '
  }).replace(/\p{Cc}/gu, ' ').replace(/[<>:"/\\|?*]/g, ' ').replace(/\.html?\s*$/i, '').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '')
}

export function presentationFilename(html, fallback = 'HTML 文档') {
  const text = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
  const candidates = [
    text.match(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i)?.[1],
    text.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1],
  ]
  const title = candidates.filter(Boolean).map(cleanPresentationFilename).find(value =>
    value && !genericPresentationTitles.test(value) && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value))
  const stem = Array.from(title || cleanPresentationFilename(fallback) || 'HTML 文档').slice(0, 80).join('').replace(/[. ]+$/, '')
  return `${stem}.html`
}
