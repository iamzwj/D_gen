const source='https://17design.fun'
const creator='https://creator.xiaohongshu.com'
const publish=creator+'/publish/publish?from=homepage&target=image'
const store=chrome.storage.session
const idFor=id=>'note-'+id
async function clear(id){
  await store.remove(idFor(id))
  await chrome.alarms.clear(idFor(id))
}
chrome.tabs.onRemoved.addListener(id=>clear(id))
chrome.alarms.onAlarm.addListener(({name})=>store.remove(name))

async function handle(m,sender){
  if(sender.frameId!==0 || !sender.tab) return
  if(sender.origin===source && m.type==='open'){
    const {title,body,images}=m.note
    if(!Array.isArray(images)||!images.length||images.length>6||
      images.some(path=>typeof path!=='string'||!/^\/api\/yanxuan-xhs\/assets\/room-[a-f0-9-]{36}-[1-6]\.png$/i.test(path))||
      typeof title!=='string'||!title.trim()||title.length>20||
      typeof body!=='string'||!body.trim()||body.length>1000) return
    const tab=await chrome.tabs.create({url:'about:blank'})
    const expires=Date.now()+15*60000
    await store.set({[idFor(tab.id)]:{title,body,images,expires}})
    await chrome.alarms.create(idFor(tab.id),{when:expires})
    await chrome.tabs.update(tab.id,{url:publish})
    return {ok:true}
  }
  if(sender.origin!==creator) return
  const id=sender.tab.id,key=idFor(id)
  const note=(await store.get(key))[key]
  if(!note||note.expires<Date.now()) return
  if(m.type==='start'){
    if(new URL(sender.url).pathname==='/login')return {login:true}
    if(new URL(sender.url).pathname!=='/publish/publish')return {redirect:publish}
    if(note.started)return
    await store.set({[key]:{...note,started:true}})
    return {title:note.title,body:note.body,count:note.images.length}
  }
  if(m.type==='clear') {await clear(id);return {ok:true}}
  if(m.type==='file'&&Number.isInteger(m.i)&&note.images[m.i]){
    const url=source+note.images[m.i].replace(/\.png$/,'.share.jpg')
    let bytes
    for(let attempt=0;attempt<2;attempt++){
      try{
        const response=await fetch(url,{credentials:'omit',redirect:'error',cache:'force-cache',signal:AbortSignal.timeout(27000)})
        if(!response.ok)throw Error()
        bytes=new Uint8Array(await response.arrayBuffer())
        if(bytes.length>32*1024*1024||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error()
        break
      }catch(error){if(attempt)throw error}
    }
    let data=''
    for(let i=0;i<bytes.length;i+=32768)data+=String.fromCharCode(...bytes.subarray(i,i+32768))
    return {jpeg:btoa(data)}
  }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  handle(m,s).then(result=>reply(result||null),()=>reply(null))
  return true
})
