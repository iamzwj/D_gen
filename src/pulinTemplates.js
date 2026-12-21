export const templates = {
  single: { name:'单人', heading:'百炼成锋', label:'单日签约', fields:[
    ['person','姓名'], ['region','所属片区']
  ], pose:'单人正面抱臂，完整头顶至腰部，白衬衫，不穿外套' },
  store: { name:'门店', heading:'百川聚势', label:'门店效率成绩单', fields:[
    ['store','门店名称']
  ], metrics:[
    ['average','月人均业绩','万元/月'], ['orders','月人均综合单量','单'], ['rate','月新增客户成交转化率','%']
  ], pose:'半身团队合影，头顶至腰部，超过三人分前后两排紧凑错落，男士黑西装，女士白衬衫' },
  area: { name:'片区', heading:'千钧定局', label:new Date().getFullYear()+'全年累计业绩突破', fields:[
    ['region','片区名称'], ['team','团队构成']
  ], metrics:[
    ['perPerson','人均业绩','万元/月'], ['inventory','累计存量单量','单'], ['rentals','累计租赁单量','单'], ['newHomes','累计新房单量','单']
  ], pose:'团队一排站立，中心略靠前，抱臂，完整头顶到鞋，白衬衫黑西裤' }
}

export function templateKey(draft) {
  return draft.template || (draft.mode === 'single' ? 'single' : 'area')
}

export function reportFields(key) {
  const spec = templates[key]
  return [...spec.fields, ['label','业绩标题'], ['amount','业绩金额（元）'], ...spec.metrics || []]
}

export function reportValues(draft) {
  const key = templateKey(draft)
  const values = {label:templates[key].label, ...draft.entries?.[key]}
  if (key === 'area' && !draft.entries?.area) {
    for (const id of ['region','team','perPerson','inventory','rentals','newHomes']) values[id] = draft[id] || ''
    values.amount = draft.performance || ''
  }
  return values
}

export function validateReport(key, values) {
  for (const [id,label,unit] of reportFields(key)) {
    const raw = (values[id] || '').trim()
    if (!raw) throw new Error('请填写'+label)
    if (unit || id === 'amount') {
      const number = raw.replaceAll('，',',')
      if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(number)
        || (['inventory','rentals','newHomes'].includes(id) && number.includes('.'))
        || (id === 'rate' && Number(number.replaceAll(',','')) > 100))
        throw new Error('请检查'+label)
    }
  }
}

export function drawReport(ctx, draft, background, sample, cutout, bounds) {
  const key = templateKey(draft)
  const spec = templates[key]
  const v = reportValues(draft)
  const single = key === 'single', store = key === 'store'
  if (single) ctx.drawImage(background,0,-67,878,1913)
  else ctx.drawImage(background,0,0,852,1846)
  // Preserve the original title and subtitle together, stopping above the sample portraits.
  const [leftEdge,rightEdge] = single ? [533,330] : store ? [516,438] : [491,427]
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0,0); ctx.lineTo(852,0); ctx.lineTo(852,rightEdge)
  if (single) ctx.lineTo(758,436)
  ctx.lineTo(0,leftEdge); ctx.closePath()
  ctx.clip()
  ctx.drawImage(sample,0,0,852,1846)
  ctx.restore()
  const [x,y,w,h] = bounds
  const base = single ? 1300 : store ? 1200 : 1150
  const scale = Math.min((single ? 690 : 818)/w, (base-490)/h)
  ctx.save()
  if (single) {
    ctx.beginPath()
    ctx.moveTo(0,0); ctx.lineTo(852,0); ctx.lineTo(852,1060); ctx.lineTo(0,1340); ctx.closePath()
    ctx.clip()
  }
  ctx.drawImage(cutout,x,y,w,h,(852-w*scale)/2,base-h*scale,w*scale,h*scale)
  ctx.restore()
  if (store) {
    const fade = ctx.createLinearGradient(0,1080,0,1200)
    fade.addColorStop(0,'#14141400'); fade.addColorStop(1,'#141414')
    ctx.fillStyle=fade; ctx.fillRect(0,1080,852,120)
  }
  function text(str,left,top,size,width,align='center',color='#fff4df') {
    ctx.fillStyle=color
    ctx.font='900 '+size+'px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.textAlign=align
    ctx.fillText(str,left,top,width)
  }
  if (single || store) {
    const left=65, top=single?1450:1270, width=single?340:510
    text(single?v.person:v.store,left,single?1350:1248,45,730,'left')
    if(single) text(v.region,left,1400,33,730,'left')
    ctx.fillStyle='#f7dfb8'
    ctx.fillRect(left,top,width,67)
    text(v.label,left+width/2,top+51,46,width-30,'center','#111')
  } else {
    text(v.region,426,1230,39,752)
    text(v.label,426,1300,54,760)
    text(v.team,426,1540,28,760)
  }
  const baseline = single ? 1650 : 1464
  const shade = ctx.createLinearGradient(0,baseline-145,0,baseline+65)
  shade.addColorStop(0,'#100d0a00')
  shade.addColorStop(.22,'#100d0aaa')
  shade.addColorStop(.85,'#100d0acc')
  shade.addColorStop(1,'#100d0a00')
  ctx.fillStyle = shade
  ctx.fillRect(0,baseline-145,852,210)
  const [whole, fraction] = v.amount.trim().replace(/[,，]/g,'').split('.')
  const amount = BigInt(whole).toLocaleString('en-US') + (fraction ? '.' + fraction : '')
  drawGoldAmount(ctx, amount+'+', baseline)
  spec.metrics?.forEach(([id,label,unit],i)=>{
    const step=800/spec.metrics.length, center=26+step*(i+.5)
    ctx.strokeStyle='#f6dfbd'; ctx.lineWidth=2
    ctx.beginPath(); ctx.roundRect(center-step/2+8,1560,step-16,172,14); ctx.stroke()
    text(label,center,1603,24,step-34)
    text(v[id]+(unit==='%'?'%':''),center,1672,62,step-36)
    if(unit!=='%') text(unit,center,1711,24,step-32)
  })
}

// Work in local coordinates to keep the bevel and gradient aligned across templates.
function drawGoldAmount(ctx, value, baseline) {
  ctx.save()
  ctx.font = '900 150px "Arial Black", "Helvetica Neue", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const width = ctx.measureText(value).width
  ctx.translate(416, baseline)
  ctx.transform(Math.min(1.1, 728 / width), 0, -0.17, 1, 0, 0)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#61452c'
  ctx.lineWidth = 6
  ctx.shadowColor = '#000'
  ctx.shadowOffsetY = 9
  ctx.shadowBlur = 14
  ctx.strokeText(value, 0, 4)
  ctx.shadowColor = 'transparent'
  const gold = ctx.createLinearGradient(0,-112,0,4)
  for (const [stop,color] of [[0,'#fffef5'],[.34,'#f9e2bf'],[.56,'#fff5df'],[.96,'#dfb37c'],[1,'#fff1c9']]) {
    gold.addColorStop(stop,color)
  }
  ctx.strokeStyle = '#fff3d8'
  ctx.lineWidth = 6
  ctx.strokeText(value, 0, 0)
  ctx.strokeStyle = ctx.fillStyle = gold
  ctx.lineWidth = 4
  ctx.strokeText(value, 0, 0)
  ctx.fillText(value, 0, 0)
  ctx.restore()
}
