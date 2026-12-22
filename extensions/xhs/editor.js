;(async()=>{
  const send=msg=>chrome.runtime.sendMessage(msg)
  const pause=ms=>new Promise(r=>setTimeout(r,ms))
  async function waitFor(read,error,ms=25000){
    const until=Date.now()+ms
    while(Date.now()<until){
      const result=read()
      if(result)return result
      await pause(250)
    }
    throw Error(error)
  }
  let note=await send({type:'start'})
  if(!note)return
  const tip=document.createElement('button')
  tip.type='button'
  tip.style.cssText='position:fixed;z-index:2147483647;top:12px;left:50%;transform:translateX(-50%);padding:12px 20px;background:#25262d;color:white;max-width:80vw;border:none;border-radius:12px;box-shadow:0 4px 18px #0003;cursor:pointer;font-size:14px'
  tip.onclick=()=>tip.remove()
  document.body.append(tip)
  const show=text=>{tip.textContent='D-Gen · '+text+'  ×'}
  if(note.login){
    show('请先登录，登录后将继续填写')
    await waitFor(()=>location.pathname!=='/login','登录超时',14*60000).catch(()=>null)
    note=await send({type:'start'})
    if(!note || note.login)return show('请回到 D-Gen 重新打开')
  }
  if(note.redirect){location.assign(note.redirect);return}
  const title=()=>document.querySelector('input[placeholder*="填写标题"]')
  const body=()=>document.querySelector('.tiptap[contenteditable=true]')
  const count=()=>Number(document.querySelector('.title-area .status')?.textContent.trim().split('/')[0])
  try{
    show('正在准备图片')
    const input=await waitFor(()=>{
      if(title() || body())throw Error('已有草稿，未覆盖内容')
      return [...document.querySelectorAll('input[type=file][multiple]')].find(el=>/png|image/i.test(el.accept))
    },'请检查登录状态和上传图文入口')
    const files=new DataTransfer()
    const ordered=new Array(note.count)
    let cursor=0,done=0,failed=false
    show('正在读取图片 0 / '+note.count)
    async function read(){
      while(!failed && cursor<note.count){
        const i=cursor++
        const result=await send({type:'file',i}).catch(()=>null)
        if(failed)return
        if(!result?.jpeg){
          failed=true
          throw Error('第 '+(i+1)+' 张图片读取失败，请回到 D-Gen 重试')
        }
        const bytes=Uint8Array.from(atob(result.jpeg),c=>c.charCodeAt(0))
        ordered[i]=new File([bytes],'0'+(i+1)+'.jpg',{type:'image/jpeg'})
        show('已读取图片 '+(++done)+' / '+note.count)
      }
    }
    await Promise.all(Array.from({length:Math.min(3,note.count)},read))
    for(const file of ordered)files.items.add(file)
    if(!input.isConnected || input.files.length || title())throw Error('页面已有改动，未覆盖内容')
    show('正在上传，请暂勿编辑')
    input.files=files.files
    input.dispatchEvent(new Event('change',{bubbles:true}))
    await waitFor(()=>title()&&body()&&count()===note.count,'图片数量未确认，请检查上传结果',90000)
    if(title().value || body().textContent.trim())throw Error('已有文字，未覆盖内容')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title(),note.title)
    title().dispatchEvent(new Event('input',{bubbles:true}))
    const editor=body()
    editor.focus()
    const insert=text=>document.execCommand('insertText',false,text)
    const chunks=note.body.split(/(#[^#\s，。！？、,！?]{1,30})/gu)
    let plain=false
    for(const part of chunks){
      if(!part)continue
      if(document.activeElement!==editor)throw Error('编辑已中断，请核对正文')
      if(!/^#[^#\s]+$/u.test(part)){insert(part);continue}
      insert('#')
      insert(part.slice(1))
      const match=await waitFor(()=>[...document.querySelectorAll('[role=tooltip] *')].find(e=>!e.childElementCount && e.getClientRects().length && e.textContent.trim()===part),'',1600).catch(()=>null)
      if(match){match.click();await pause(200);editor.focus()}
      else {plain=true;insert(' ')}
    }
    await pause(600)
    const normalize=t=>t.replace(/\s/g,'')
    if(title()?.value!==note.title || !body() || normalize(body().innerText)!==normalize(note.body) || count()!==note.count)
      throw Error('请核对图片数量、标题及正文，部分内容可能未填入')
    show('已填入 '+note.count+' 张图和文案，请核对'+(plain?'话题、':'')+'账号及内容后手动发布')
  }catch(e){show(e.message||'填写中断，请检查编辑器')}
  finally{await send({type:'clear'})}
})()
