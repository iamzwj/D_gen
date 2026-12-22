export const templates = {
  single: { name:'单人', heading:'百炼成锋', label:'单日签约', fields:[
    ['person','姓名'], ['region','所属片区']
  ], pose:'单人正面抱臂，完整头顶至腰部，白衬衫，不穿外套' },
  store: { name:'门店', heading:'百川聚势', label:'门店效率成绩单', fields:[
    ['store','门店名称']
  ], metrics:[
    ['average','月人均业绩','万元/月'], ['orders','月人均综合单量','单'], ['rate','月新增客户成交转化率','%']
  ] },
  area: { name:'片区', heading:'千钧定局', label:new Date().getFullYear()+'全年累计业绩突破', fields:[
    ['region','片区名称'], ['team','团队构成']
  ], metrics:[
    ['perPerson','人均业绩','万元/月'], ['inventory','累计存量单量','单'], ['rentals','累计租赁单量','单'], ['newHomes','累计新房单量','单']
  ] }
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
  if (key === 'area') {
    ctx.drawImage(background,0,0,852,1846)
  } else {
    if (single) ctx.drawImage(background,0,-67,878,1913)
    else {
      // Keep both gold bands, but move them outside the information blocks.
      const cuts = [[0,0],[1500,1500],[1610,1742],[1846,1846]]
      for(let i=1;i<cuts.length;i++){
        const [sy,dy]=cuts[i-1], [end,bottom]=cuts[i]
        ctx.drawImage(background,0,sy*background.height/1846,background.width,(end-sy)*background.height/1846,0,dy,852,bottom-dy)
      }
    }
    // Preserve the original title and subtitle together, stopping above the sample portraits.
    const [leftEdge,rightEdge] = single ? [533,330] : [516,438]
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0,0); ctx.lineTo(852,0); ctx.lineTo(852,rightEdge)
    if (single) ctx.lineTo(758,436)
    ctx.lineTo(0,leftEdge); ctx.closePath()
    ctx.clip()
    ctx.drawImage(sample,0,0,852,1846)
    ctx.restore()
  }
  const [x,y,w,h] = bounds
  const base = single ? 1300 : store ? 1190 : 1134
  const scale = Math.min((single ? 690 : 762)/w, (base-(single?490:510))/h)
  ctx.save()
  if (single) {
    ctx.beginPath()
    ctx.moveTo(0,0); ctx.lineTo(852,0); ctx.lineTo(852,1060); ctx.lineTo(0,1340); ctx.closePath()
    ctx.clip()
  }
  if (key==='area' && ctx.canvas?.width) {
    ctx.save()
    ctx.translate(426,base-4)
    ctx.scale(w*scale/2,14)
    const contact=ctx.createRadialGradient(0,0,0,0,0,1)
    contact.addColorStop(0,'rgba(0,0,0,.68)')
    contact.addColorStop(1,'rgba(0,0,0,0)')
    ctx.fillStyle=contact
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  ctx.drawImage(cutout,x,y,w,h,(852-w*scale)/2,base-h*scale,w*scale,h*scale)
  ctx.restore()
  function text(str,left,top,size,width,align='center',color='#fff4df') {
    ctx.fillStyle=color
    ctx.font='900 '+size+'px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.textAlign=align
    ctx.fillText(str,left,top,width)
  }
  if (single || store) {
    const center = 426, top = single ? 1450 : 1270, width = single ? 340 : 510
    text(single ? v.person : v.store, center, single ? 1350 : 1248, 45, 730, 'center')
    if (single) text(v.region, center, 1400, 33, 730, 'center')
    ctx.fillStyle = '#f7dfb8'
    ctx.fillRect(center - width / 2, top, width, 67)
    text(v.label, center, top + 51, 46, width - 30, 'center', '#111')
  } else {
    text(v.region,426,1186,39,752)
    text(v.label,426,1254,50,760)
    text(v.team,426,1520,28,760)
  }
  const baseline = single ? 1650 : store ? 1478 : 1430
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
    ctx.beginPath(); ctx.roundRect(center-step/2+8,1554,step-16,174,14)
    ctx.fillStyle='#161310'; ctx.fill(); ctx.stroke()
    text(label,center,1599,store && i===2 ? 21 : 23,step-52)
    text(v[id]+(unit==='%'?'%':''),center,1666,60,step-36)
    if(unit!=='%') text(unit,center,1707,23,step-32)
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
