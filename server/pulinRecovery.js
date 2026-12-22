import {withinGenerationHistory} from '../shared/generationHistory.js'

// Earlier clients cleared the task ID when the local portrait check failed.
// Only expose the caller's own matching report references, never the entire task.
export function reportCandidates(tasks,userId,template,count) {
  const style=template==='store'?'半身合影拍到髋部以下':template==='area'?'全身合影，黑皮鞋完整落地':''
  if(!userId || !style || !Number.isInteger(count) || count<1 || count>8) return []
  return tasks.filter(t=>t.userId===userId && t.surface==='conversation' && t.removeBackground &&
    t.status==='succeeded' && withinGenerationHistory(t) && t.referenceImages?.length===count+1 &&
    t.prompt?.startsWith('仅拍摄前'+count+'张人物板') && t.prompt.includes(style) &&
    t.slots?.some(s=>s.status==='succeeded' && s.url))
    .sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,8)
    .map(t=>({id:t.id,references:t.referenceImages.slice(0,count)}))
}
