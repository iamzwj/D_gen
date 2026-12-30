const normalize = (value) => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export function automaticChatSkill(skills, request, target = 'chat') {
  const text = normalize(request)
  if (target === 'chat' && /招商(?:方案|通案|提案)|社区营销方案|社区渠道招商/u.test(text)) {
    const proposal = skills.find(skill => skill.id === 'community-proposal-generator' && skill.targets?.includes('chat'))
    if (proposal) return proposal
  }
  if ((target === 'chat' || target === 'image') && /微信(?:异形)?红包|异形红包|红包封面|红包挂件|气泡挂件/u.test(text)) {
    const hongbao = skills.find(skill => skill.id === 'wechat-hongbao' && skill.targets?.includes(target))
    if (hongbao) return hongbao
  }
  const matches = skills.filter(skill => {
    if (!skill.targets?.includes(target) || skill.builtIn) return false
    const name = normalize(skill.title)
    const phrase = name.replace(/(?:风格|排版|skill)$/u, '')
    return name.length >= 4 && (text.includes(name) || (phrase.length >= 4 && text.includes(phrase)))
  })
  return matches.length === 1 ? matches[0] : null
}
