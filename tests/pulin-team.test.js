import test from 'node:test'
import assert from 'node:assert/strict'
import {mergeTeamFaces,reportAspect,cleanAreaFloor,teamDirection, checkContour, checkMatches} from '../src/pulinTeam.js'
import {drawReport} from '../src/pulinTemplates.js'

test('team matching accepts arbitrary order and rejects missing, duplicate, ambiguous and unknown faces',()=>{
  checkMatches([[.65,.32],[.28,.73]],2)
  for(const rows of [[[.2,.8]],[[.2,.8],[.3,.7]],[[.2,.21],[.6,.3]],[[.8,.6],[.2,.7]]])
    assert.throws(()=>checkMatches(rows,2))
})

test('hard side cuts and missing feet are blocked while store waist crops are allowed',()=>{
  const data=new Uint8Array(100*100*4)
  checkContour(data,100,[10,10,80,90],false)
  assert.throws(()=>checkContour(data,100,[10,10,80,90],true))
  for(const x of [10,89]){
    data.fill(0)
    for(let y=35;y<60;y++)data[(y*100+x)*4+3]=255
    assert.throws(()=>checkContour(data,100,[10,10,80,80],false))
  }
})

for(const template of ['area','store']) test(template+' retains data, order and safe margins',()=>{
  const store=template==='store'
  const direction=teamDirection(template,8)
  assert.match(direction,store?/编号1、2、3、4.*编号5、6、7、8/:/仅拍摄前8张人物板/)
  assert.match(direction,/全员白色长袖衬衫/)
  assert.match(direction,/朴邻工装规范/)
  const texts=[], cards=[], draws=[]
  const ctx=new Proxy({
    measureText:()=>({width:820}),fillText:(...a)=>texts.push(a),
    drawImage:(...a)=>draws.push(a),roundRect:(...a)=>cards.push(a),
    createLinearGradient:()=>({addColorStop(){}})
  },{get:(obj,k)=>obj[k]||(()=>{})})
  const entries={store:'s广州北方公元组',region:'广州一片区',amount:'10000000',label:'业绩标题',team:'团队构成',average:'1.5',orders:'2.14',rate:'10.5',perPerson:'4.1',inventory:'133',rentals:'444',newHomes:'31'}
  drawReport(ctx,{template,entries:{[template]:entries}},{width:852,height:1846},{},{},[0,0,900,500])
  if (!store) {
    const [, , , , , , top, , height] = draws.at(-1)
    assert.equal(draws.length,2)
    assert.deepEqual(draws[0].slice(1),[0,0,852,1846])
    assert.equal(top+height,1134)
    assert.ok(top>=510)
    assert.match(direction,/自然身材比例/)
    assert.doesNotMatch(direction,/低凳|不超过身高/)
    assert.match(direction,/全身合影，黑皮鞋完整落地/)
    assert.ok(Math.abs(draws.at(-1)[7]/height-900/500)<1e-8)
  }
  assert.match(direction,/不磨皮、不减龄/)
  assert.equal(cards.length,store?3:4)
  assert.ok(draws.at(-1)[5]>=45)
  assert.ok(cards.every(([,y,,h])=>y+h<1742))
  const labels=texts.map(([t])=>t)
  for(const val of ['10,000,000+','万元/月','单',...(store?['s广州北方公元组','10.5%','2.14','1.5']:['广州一片区','4.1','133','444','31'])])assert.ok(labels.includes(val))
})

test('area matte keeps shoes and hair but removes translucent floor',()=>{
  const pixels=new Uint8ClampedArray(400)
  pixels[3]=90
  pixels[355]=255
  pixels[399]=90
  cleanAreaFloor(pixels,10,10)
  assert.deepEqual([pixels[3],pixels[355],pixels[399]],[90,255,0])
})

test('area layout never mixes seated and standing rows',()=>{
  for(let count=2;count<=8;count++){
    const prompt=teamDirection('area',count)
    assert.match(prompt,/全员单排站立/)
    assert.doesNotMatch(prompt,/前排|后排|凳|坐|头高|10%/)
    assert.equal(reportAspect('area',count),['3:4','3:4','1:1','4:3','4:3','3:2','3:2'][count-2])
    assert.equal(reportAspect('store',count),['1:1','4:3','4:3','4:3','4:3','3:2','3:2'][count-2])
  }
  assert.equal(reportAspect('single',1),'3:4')
})

test('checkContour also catches eroded border cuts near the edge of high-res cutouts', () => {
  const data = new Uint8Array(1000 * 1000 * 4)
  assert.throws(() => checkContour(data, 1000, [3, 40, 990, 900], false), /裁切/)
  assert.throws(() => checkContour(data, 1000, [40, 40, 957, 900], false), /裁切/)
  checkContour(data, 1000, [60, 40, 880, 900], false)
})

test('area recheck merges overlapping faces without inventing absent people',()=>{
  const boxes=(xs,score=.8)=>xs.map(x=>({x,y:165,w:72,h:90,score}))
  const first=boxes([199,821,1084,308,970,697])
  const tiles=boxes([310,571,445,196,571,445,698,824,700,824,966,1075],.9)
  assert.equal(mergeTeamFaces([...first,...tiles]).length,8)
  assert.equal(mergeTeamFaces([...first,...tiles.filter(f=>f.x!==445)]).length,7)
  assert.match(teamDirection('area',8),/交叠.*圆徽由系统后期自动精准合成/)
})

test('teamDirection binds explicit per-person gender accessories and forbids collar strap/bow',()=>{
  const dir=teamDirection('area',3,['female','male','female'])
  assert.match(dir,/1号为女性必须佩戴朴邻领花/)
  assert.match(dir,/2号为男性必须佩戴浅暖麦橙色长领带/)
  assert.match(dir,/3号为女性必须佩戴朴邻领花/)
  assert.match(dir,/浅暖麦橙色/)
  assert.match(dir,/绝不画出颈带、白色卡扣/)
  assert.match(dir,/男款长领带/)
})
