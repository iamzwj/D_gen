export function reportAspect(template, count) {
  if (template === 'single') return '3:4'
  if (template === 'store') return count >= 7 ? '3:2' : count >= 3 ? '4:3' : '1:1'
  return count >= 7 ? '3:2' : count >= 5 ? '4:3' : count <= 3 ? '3:4' : '1:1'
}

export function teamDirection(template, count, genders = []) {
  const store = template === 'store'
  const numbers = Array.from({ length: count }, (_, i) => i + 1)
  const explicitAccessories = numbers
    .map((num, idx) => {
      const g = genders[idx]
      if (g === 'female') return `${num}号为女性必须佩戴朴邻领花`
      if (g === 'male') return `${num}号为男性必须佩戴浅暖麦橙色长领带`
      return ''
    })
    .filter(Boolean)
  const accessoryLine = explicitAccessories.length
    ? `人物领饰逐一指定：${explicitAccessories.join('，')}；其余按原照真实性别，女性不论发长一律按末图佩戴领花，男性按末图右侧佩戴长领带。`
    : '男士按末图右侧佩戴浅暖麦橙色长领带。每位女士不论发长一律严格复刻末图左侧朴邻领花实物，按中间示例佩戴。'

  if (!store) return [
    '仅拍摄前' + count + '张人物板对应的' + count + '人，写实职业团队全身合影，黑皮鞋完整落地。',
    '全员单排站立，肩并肩自然展开，平视拍摄，保持真实成年人的自然身材比例，完整拍到每个人的头顶和鞋底。',
    '每张人物板的原照与特写是同一个人，每人只出现一次，按参考顺序从左到右排列，保留各自的五官、年龄、发型和眼镜，不磨皮、不减龄。',
    '全员白色长袖衬衫、黑西裤。' + accessoryLine + '女款领花为浅暖麦橙色（偏暖黄浅橙，带少量斜向深橙细短纹）粗织纹，两片宽短尖尾在领口上下交叠，系带藏入衣领，绝不画出颈带、白色卡扣、普通丝巾、蝴蝶结、横向双耳或长飘带。领花顶部交叠处保持平整纯橙色织纹，严禁在领花上画大圆徽、飞鸟、徽章或大纽扣（圆徽由系统后期自动精准合成）。末图为朴邻工装规范（左至右：女款领花本体、白衬衫佩戴效果、男款长领带），只参考服饰。',
    '均匀棚拍光，纯绿色 #00ff00 无缝背景和地面，整组人物居中，左右两侧各留出至少10%纯绿空边，最外侧两人双肩与手臂完整不被侧边裁切，无文字、道具、投影或绿色反光。'
  ].join('')

  const split = count >= 4 ? Math.ceil(count / 2) : count
  const rows = split === count ? '从左至右按编号排列' :
    '前排从左至右编号' + numbers.slice(0, split).join('、') + '，后排从左至右编号' + numbers.slice(split).join('、') + '。后排站立，左右错开，逐人保留完整面部和领口。'
  return [
    '仅拍摄前' + count + '张人物板对应的' + count + '人，每板原照与特写属于同一人。' + rows,
    '右侧脸部特写是该编号唯一面貌依据，左侧原照用于核对发型和身形。只统一着装与布光，保留眼距、脸宽、下颌线、眼尾纹、胡茬和自然肤质，不磨皮、不减龄、不套用同一种笑容。逐一保留每个编号的脸型五官、年龄、眼镜、发际线、马尾等发型，禁止漏人、替换、混脸、复制或输出编号。',
    '全员白色长袖衬衫、黑西裤，不穿任何外套或西装。' + accessoryLine,
    '最后一张仅作朴邻工装规范，左至右依次为「女款领花本体」「白衬衫佩戴效果」「男款长领带」。复刻浅暖麦橙色粗织纹双尖短领花，两片交叠下垂，系带藏于衣领下。领花顶部交叠处保持平整纯橙色织纹，严禁画大圆徽、飞鸟、徽章或大纽扣（圆徽由系统后期自动合成）。绝不画出颈带、白色卡扣、普通丝巾、蝴蝶结、长飘带或另加胸章。',
    '中景拉远拍摄半身合影（拍到髋部以下），整组人物居中且总宽度不超过画面宽度的72%，左右两侧各留出至少14%宽的纯绿空边，头顶留出至少10%纯绿空边。最外侧两人的肩膀、大臂、手肘与衣袖必须完整保留在纯绿背景内部，手臂自然收于身侧，严禁任何手臂或衣袖触碰、贴近或被画面左右边缘裁切。',
    '相邻人物分别自然垂手、身前交叠、单手插袋，最多一人抱臂，肢体独立不穿插。统一棚拍光向，纯#00ff00背景，无文字无阴影无绿色反光。'
  ].join('')
}

// Require a unique nearest source for each face. Never force a leftover match.
export function checkMatches(distances, count) {
  if (distances.length !== count) throw new Error('合照检测到' + distances.length + '人，与上传的' + count + '人不符，请重新生成')
  const uncertain = new Set()
  const seen = new Set()
  for (const row of distances) {
    const [best, second] = [...row].sort((a, b) => a - b)
    const index = row.indexOf(best)
    if (row.length !== count || !Number.isFinite(best) || best > .56 || second - best < .04 || seen.has(index))
      uncertain.add(index)
    seen.add(index)
  }
  for (let i = 0; i < count; i++) if (!seen.has(i)) uncertain.add(i)
  if (uncertain.size) {
    const positions = [...uncertain].map(i => i + 1).sort((a, b) => a - b)
    throw Object.assign(new Error('请核对上传的第 ' + positions.join('、') + ' 位与合照中的人物是否一致。'), { positions })
  }
}

export function checkContour(pixels, stride, [x, y, w, h], full) {
  const clipped = () => { throw new Error('合照轮廓存在裁切，请重新生成') }
  const borderMargin = stride >= 200 ? Math.max(2, Math.floor(stride * 0.005)) : 0
  if (x <= borderMargin || !y || x + w >= stride - borderMargin || (full && y + h >= pixels.length / (stride * 4))) clipped()
  for (const edge of [x, x + w - 1]) {
    let run = 0
    for (let j = y; j < y + h; j++) {
      const offset = (j * stride + edge) * 4 + 3
      const direction = edge === x ? 4 : -4
      run = Math.max(pixels[offset], pixels[offset + direction], pixels[offset + 2 * direction]) > 150 ? run + 1 : 0
      if (run > h * .12) clipped()
    }
  }
}

// JPEG recompression slightly changes the preview stored by the image service.
export function samePanel(a, b) {
  if (!a.length || a.length !== b.length) return false
  let deviation = 0
  for (let i = 0; i < a.length; i++) deviation += Math.abs(a[i] - b[i])
  return deviation / a.length < 3
}

// Suppress translucent floor spill while preserving opaque shoes and legs.
export function cleanAreaFloor(data, width, height) {
  let bottom = -1
  for (let i = data.length - 1; i >= 3; i -= 4) {
    if (data[i] >= 220) { bottom = Math.floor(i / (4 * width)); break }
  }
  if (bottom < 0) return
  for (let i = Math.max(0, bottom - Math.ceil(height * .14)) * width * 4 + 3; i < data.length; i += 4) {
    const alpha = data[i]
    if (alpha < 220) data[i] = Math.max(0, (alpha - 120) * 2.2)
  }
}

// Match repeated detections in the original image coordinates, never by identity.
export function mergeTeamFaces(found) {
  const unique = []
  for (const face of [...found].sort((a, b) => b.score - a.score)) {
    if (!unique.some(other => Math.abs(face.x - other.x) < .55 * Math.max(face.w, other.w)
      && Math.abs(face.y - other.y) < .55 * Math.max(face.h, other.h))) unique.push(face)
  }
  return unique
}
