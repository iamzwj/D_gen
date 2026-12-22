export function teamDirection(template, count) {
  const store = template === 'store'
  const split = count >= 4 ? Math.ceil(count / 2) : count
  const numbers = Array.from({length:count}, (_, i) => i + 1)
  const rows = split === count ? '从左至右按编号排列' :
    '前排从左至右编号'+numbers.slice(0,split).join('、')+'，后排从左至右编号'+numbers.slice(split).join('、')+'。后排站立，面部从前排肩部间隙露出，逐人保留完整面部和领口。'
  return [
    '仅拍摄前'+count+'张人物板对应的'+count+'人，每板原照与特写属于同一人。'+rows,
    '右侧脸部特写是该编号唯一面貌依据，左侧原照用于核对发型和身形。只统一着装与布光，保留眼距、脸宽、下颌线、眼尾纹、胡茬和自然肤质，不磨皮、不减龄、不套用同一种笑容。逐一保留每个编号的脸型五官、年龄、眼镜、发际线、马尾等发型，禁止漏人、替换、混脸、复制或输出编号。',
    '全员白色长袖衬衫、黑西裤，不穿任何外套或西装。男士浅橙色行政长领带。女士不论发长一律按末图佩戴领花。',
    '最后一张仅作朴邻工装规范，左为原件、中为佩戴方式、右为圆徽。复刻浅蜜桃橙细织纹双尖短领花，两片交叠下垂，系带藏于衣领下，顶部居中一枚米色小圆徽带深灰向右飞鸟。禁止改成普通丝巾、蝴蝶结、长飘带或另加胸章。',
    store ? '半身合影拍到髋部以下，最外两个人手臂收于身侧，双肩、双臂、肘部完整，禁止侧边裁切。' :
      '全身合影，黑皮鞋完整落地，同一地面透视。'+(count>=4?'前排中央坐黑色低凳，膝盖自然弯曲，两脚鞋底与凳腿全部接触地面，旁人自然站立。两排紧凑错位，前后鞋底高度差不超过身高的5%，不悬腿，不踮脚。':'自然站立。'),
    '相邻人物分别自然垂手、身前交叠、单手插袋，最多一人抱臂，肢体独立不穿插。统一棚拍光向和暖金轮廓光，四边至少留10%纯绿安全区，纯#00ff00背景，无文字无阴影。'
  ].join('')
}

// Require a unique nearest source for each face. Never force a leftover match.
export function checkMatches(distances, count) {
  if (distances.length !== count) throw new Error('合照检测到'+distances.length+'人，与上传的'+count+'人不符，请重新生成')
  const uncertain = new Set()
  const seen = new Set()
  for (const row of distances) {
    const [best, second] = [...row].sort((a,b)=>a-b)
    const index = row.indexOf(best)
    if (row.length !== count || !Number.isFinite(best) || best > .56 || second-best < .04 || seen.has(index))
      uncertain.add(index)
    seen.add(index)
  }
  for(let i=0;i<count;i++) if(!seen.has(i)) uncertain.add(i)
  if(uncertain.size) {
    const positions=[...uncertain].map(i=>i+1).sort((a,b)=>a-b)
    throw Object.assign(new Error('请核对上传的第 '+positions.join('、')+' 位与合照中的人物是否一致。'),{positions})
  }
}

export function checkContour(pixels, stride, [x,y,w,h], full) {
  const clipped = () => { throw new Error('合照轮廓存在裁切，请重新生成') }
  if (!x || !y || x+w >= stride || (full && y+h >= pixels.length/(stride*4))) clipped()
  for (const edge of [x, x+w-1]) {
    let run=0
    for(let j=y;j<y+h;j++){
      const offset=(j*stride+edge)*4+3
      const direction=edge===x?4:-4
      run=Math.max(pixels[offset],pixels[offset+direction],pixels[offset+2*direction])>150 ? run+1 : 0
      if(run>h*.14) clipped()
    }
  }
}

// JPEG recompression slightly changes the preview stored by the image service.
export function samePanel(a,b) {
  if(!a.length || a.length!==b.length) return false
  let deviation=0
  for(let i=0;i<a.length;i++) deviation+=Math.abs(a[i]-b[i])
  return deviation/a.length<3
}
