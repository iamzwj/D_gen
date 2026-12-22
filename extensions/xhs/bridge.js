document.documentElement.dataset.dgenXhs='1'
document.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-dgen-note]')
  if(!event.isTrusted || !button || button.disabled || button.dataset.busy) return
  button.dataset.busy='1'
  try {
    const result=await chrome.runtime.sendMessage({type:'open',note:JSON.parse(button.dataset.dgenNote)})
    if(!result?.ok) throw Error()
    button.textContent='已打开，请在小红书核对'
  } catch {
    button.textContent='打开失败，请刷新 D-Gen 重试'
    delete button.dataset.busy
  }
},true)
