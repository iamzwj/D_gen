import {templateKey, reportValues} from './pulinTemplates.js'

export function snapshot(draft, sources, account) {
  const template = templateKey(draft)
  return { template, values:{...reportValues(draft)}, people:[...sources], account }
}

export function previousReport(draft, id, time, account) {
  if (!draft?.report || draft.resultInfo) return null
  const saved = draft.reportDraft || draft
  const template = draft.resultTemplate || templateKey(saved)
  const selected = (draft.wardrobeHistory || []).filter(p => draft.selectedWardrobe?.includes(p.id)).map(p=>p.url)
  const people = draft.teamPipeline?.sources || [...selected,...(draft.people || [])]
  return { ...snapshot({...saved,template}, people.slice(0,template==='single'?1:8),account),
    id:'legacy-'+id, time:time || '', report:draft.report }
}

export function editReport(item) {
  const {template,values,people} = item
  return {
    template, mode:template==='single'?'single':'multiple',
    entries:{[template]:{...values}}, people:[...people], selectedWardrobe:[],
    report:'', reportStatus:'idle', reportError:'', reportDraft:null,
    reportTaskId:null, teamPipeline:null, resultInfo:null, resultTemplate:null
  }
}
