import {useRef,useState} from 'react'

export default function YanxuanPublish({rooms,copy,base}) {
  const modal=useRef(null)
  const [order,setOrder]=useState([])
  const [title,setTitle]=useState('')
  const [body,setBody]=useState('')
  const [installed,setInstalled]=useState(false)
  const [session,setSession]=useState(0)
  function open(){
    const [first,...rest]=copy.trim().split(/\r?\n/)
    setTitle(first.replace(/^(?:标题[：:]|#+\s+|\*\*)/,'').replace(/\*\*$/,'').trim())
    setBody(rest.join('\n').trim().replace(/^正文[：:]\s*/,''))
    setOrder(rooms)
    setInstalled(document.documentElement.dataset.dgenXhs==='1')
    setSession(v=>v+1)
    modal.current.showModal()
  }
  const note={title:title.trim(),body:body.trim(),images:order.map(r=>r.url)}
  const valid=note.title && note.body && title.length<=20 && body.length<=1000
  function move(i,to){
    const next=[...order]
    next.splice(to,0,...next.splice(i,1))
    setOrder(next)
  }
  return <>
    <button type="button" className="yx-ghost-btn" disabled={!rooms.length} onClick={open}>发到小红书</button>
    <dialog ref={modal} className="yx-note" aria-label="发到小红书">
      <header><strong>发到小红书</strong><button type="button" aria-label="关闭" onClick={()=>modal.current.close()}>×</button></header>
      <div className="yx-note-grid">{order.map((room,i)=><div key={room.url}>
        <button type="button" title="设为封面" aria-label={room.space+'设为封面'} onClick={()=>move(i,0)}>
          <img src={base+(room.thumbnailUrl||room.url)} alt={room.space}/>{!i&&<small>封面</small>}
        </button>
        <div><button type="button" disabled={!i} aria-label={room.space+'前移'} onClick={()=>move(i,i-1)}>‹</button>
          {room.space}
          <button type="button" disabled={i===order.length-1} aria-label={room.space+'后移'} onClick={()=>move(i,i+1)}>›</button></div>
      </div>)}</div>
      <label>标题 <span>{title.length}/20</span><input value={title} onChange={e=>setTitle(e.target.value)}/></label>
      <label>正文 <span>{body.length}/1000</span><textarea rows="6" value={body} onChange={e=>setBody(e.target.value)}/></label>
      {!installed ? <section><a href="/dgen-xhs-1.0.1.zip" download>下载 Chrome 发布助手</a>
        <p>解压后，打开 Chrome 扩展程序管理页，开启开发者模式，点击“加载已解压的扩展程序”，选择解压目录，再刷新 D-Gen。</p></section> :
        <footer><span>{!valid?'请补全标题和正文并检查字数':'在小红书核对账号、图片和话题后手动发布'}</span>
        <button type="button" key={session} disabled={!valid} data-dgen-note={JSON.stringify(note)}>打开小红书并填写</button></footer>}
    </dialog>
  </>
}
