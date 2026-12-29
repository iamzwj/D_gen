import { readFileSync } from 'node:fs'

export const communityProposalMarkdown = readFileSync(new URL('./builtin-skills/community-proposal/SKILL.md', import.meta.url), 'utf8').trim()
export const COMMUNITY_PROPOSAL_RULES = communityProposalMarkdown.split('\n---\n').slice(1).join('\n---\n').trim()
