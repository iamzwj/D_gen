import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import {randomUUID,createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const id='[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}'
const output=new RegExp('^(?:'+id+'|image-[a-zA-Z0-9_-]+)-[0-9]+(?:[.]before-logo)?(?:[.](?:png|jpg|jpeg|webp|gif|avif))?(?:[.]thumb[.]webp)?$','i')
const reference=new RegExp('^'+id+'-reference-[0-9]+[.](png|jpe?g|webp)$','i')
const film=/^(?:(?:frame(?:-tail)?|asset|shot|clip)-[\w-]+|film(?:-[\w-]+)?|assembly|mixed|(?:check|previous)-[\w-]+-v\d+|audio-[\w-]+-v\d+)\.(?:png|webp|jpg|mp4|m4a)$/i
export async function retain(root, apply=false, now=Date.now()){
 const cutoff=now-15*86400000
 const summary={apply,bytes:0,errors:0}
 const copies=new Map()
 const count=k=>summary[k]=(summary[k]||0)+1
 async function walk(dir,type){
  const stat=await fs.lstat(dir).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(!stat?.isDirectory())return
  const inPreviewDir=type==='films'&&path.basename(dir)==='.media-previews'
  for(const item of await fs.readdir(dir,{withFileTypes:true})){
   const file=path.join(dir,item.name)
   if(item.isDirectory() && type==='films'){await walk(file,type);continue}
   if(!item.isFile())continue
   const name=item.name
   const product=type==='films'?(inPreviewDir?/\.webp$/i.test(name):film.test(name)):type==='waterfall'&&output.test(name)&&/\.(png|jpe?g|webp|gif|avif)$/i.test(name)
   const ref=type==='waterfall'?reference.test(name):type==='films'?/^asset-(upload|character)-[\w-]+\.png$/.test(name):/^[\da-f-]{36}\.(png|jpg|jpeg|webp)$/i.test(name)
   if(!ref&&!product)continue
   if(product && (ref || name.includes('-reference-')))continue
   try {
    const st=await fs.lstat(file)
    if(!st.isFile()||st.mtimeMs>=cutoff)continue
    const same=async()=>{const s=await fs.lstat(file);return s.ino===st.ino&&s.mtimeMs===st.mtimeMs}
    if(product){
     if(apply && await same())await fs.unlink(file)
     else if(apply)continue
     count(type+(name.endsWith('.thumb.webp')?'Preview':'Output'))
     summary.bytes+=st.size
    }else{
     count('references')
     if(!apply)continue
     const original=await fs.readFile(file)
     const digest=createHash('sha256').update(original).digest('hex')+path.extname(file)+st.mode+':'+st.uid+':'+st.gid
     if(copies.has(digest)){
      const src=copies.get(digest)
      const tmp=file+'.'+randomUUID()+'.tmp'
      try{
       await fs.link(src,tmp)
       if(!await same())continue
       await fs.rename(tmp,file)
       count('deduplicated')
      }finally{await fs.rm(tmp,{force:true})}
      continue
     }
     const img=sharp(file,{limitInputPixels:64000000})
     const meta=await img.metadata()
     if(meta.pages>1)continue
     if(Math.max(meta.width,meta.height)<=960){copies.set(digest,file);continue}
     const data=await img.rotate().resize(960,960,{fit:'inside',withoutEnlargement:true})
       .toFormat(meta.format,meta.format==='png'?{palette:true,quality:85}:{quality:85}).toBuffer()
     if(data.length>=st.size){copies.set(digest,file);continue}
     await sharp(data).raw().toBuffer()
     const temp=file+'.'+randomUUID()+'.tmp'
     try{
      await fs.writeFile(temp,data,{mode:st.mode&511,flag:'wx'})
      if(!await same())continue
      await fs.rename(temp,file)
      copies.set(digest,file)
      count('compressed');summary.bytes+=st.size-data.length
     }finally{await fs.rm(temp,{force:true})}
    }
   }catch(e){if(e.code!=='ENOENT'){count('errors');console.warn(type,e.code||'decode')}}
  }
 }
 for(const [folder,type] of [['waterfall-assets','waterfall'],['films','films'],['video-assets','video']])await walk(path.join(root,folder),type)
 return summary
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const summary=await retain(path.resolve('data'),process.argv[2]==='--apply')
 console.log('RETENTION',JSON.stringify(summary))
 if(summary.errors)process.exitCode=1
}
