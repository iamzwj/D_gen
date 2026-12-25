import {useEffect, useRef, useState} from 'react'
import {init, use} from 'echarts/core'
import {HeatmapChart} from 'echarts/charts'
import {GridComponent, TooltipComponent, VisualMapComponent} from 'echarts/components'
import {SVGRenderer} from 'echarts/renderers'
import {getFeatureClicks} from './api.js'

use([HeatmapChart,GridComponent,TooltipComponent,VisualMapComponent,SVGRenderer])

// Apache ECharts heatmap-cartesian, adapted for Beijing dates and feature totals.
export default function FeatureHeatmap() {
  const chart = useRef(null)
  const [data,setData] = useState(null)
  const [version,refresh] = useState(0)
  const [error,setError] = useState(false)
  useEffect(()=>{
    const ctrl = new AbortController()
    setError(false)
    getFeatureClicks(ctrl.signal).then(result=>{if(!ctrl.signal.aborted)setData(result)})
      .catch(()=>{if(!ctrl.signal.aborted)setError(true)})
    return ()=>ctrl.abort()
  },[version])
  useEffect(()=>{
    if(!data || error) return
    const {dates,rows} = data
    const cells = rows.flatMap((row,y)=>row.values.map((v,x)=>[x,y,v??-1]))
    const graph = init(chart.current,null,{renderer:'svg'})
    const draw = ()=>{
      const color = getComputedStyle(chart.current).color
      graph.setOption({
        animation:false,
        grid:{top:36,left:145,right:46,bottom:46},
        tooltip:{
          confine:true,
          enterable:false,
          renderMode:'html',
          extraCssText:'pointer-events:none;',
          position:(point,_params,_dom,_rect,size)=>{
            const [w,h] = size.contentSize
            const [vw,vh] = size.viewSize
            const x = Math.min(Math.max(8, point[0] - w / 2), Math.max(8, vw - w - 8))
            const above = point[1] - h - 14
            const y = above >= 4 ? above : Math.min(Math.max(4, point[1] + 16), Math.max(4, vh - h - 4))
            return [x,y]
          },
          formatter:({value:[x,y,v]})=>
            `${rows[y].label} · ${dates[x]}<br/>${v<0?'无数据':v+' 次'}`
        },
        xAxis:{type:'category',position:'top',data:dates.map(d=>d.slice(5).replace('-','/')),axisLabel:{color,interval:0},axisTick:{show:false},axisLine:{show:false}},
        yAxis:[{type:'category',inverse:true,data:rows.map(r=>r.label)},{type:'category',inverse:true,data:rows.map(r=>String(r.total)),name:'合计',nameLocation:'start',nameTextStyle:{color}}]
          .map(a=>({...a,axisLabel:{color,interval:0},axisLine:{show:false},axisTick:{show:false}})),
        visualMap:{min:0,max:Math.max(1,...cells.map(c=>c[2])),orient:'horizontal',left:'center',bottom:3,text:['多','少'],textStyle:{color},inRange:{color:['rgba(125,142,165,0.15)','#76bfff','#007aff','#00419f']},outOfRange:{color:'transparent'}},
        series:[{type:'heatmap',data:cells,itemStyle:{borderWidth:2,borderColor:getComputedStyle(chart.current).backgroundColor,borderRadius:5},
          label:{show:true,color,formatter:p=>p.value[2]<0?'–':''},emphasis:{itemStyle:{borderColor:color}}}]
      })
    }
    draw()
    const size = new ResizeObserver(()=>graph.resize())
    size.observe(chart.current)
    const theme = new MutationObserver(draw)
    theme.observe(document.documentElement,{attributes:true})
    return ()=>{size.disconnect();theme.disconnect();graph.dispose()}
  },[data,error])
  return <>
    <div className="admin-account-actions"><span style={{marginRight:'auto'}}>近 7 天 · 北京时间</span><button onClick={()=>refresh(n=>n+1)}>刷新数据</button></div>
    {error ? <div role="alert">加载失败，请刷新数据</div> : !data ? <div>加载中…</div> :
      <div style={{overflowX:'auto'}}><div ref={chart} style={{minWidth:570,height:data.rows.length*31+82,color:'var(--ink)',backgroundColor:'var(--dp-panel)'}}/></div>}
  </>
}
