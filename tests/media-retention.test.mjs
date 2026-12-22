import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import {randomUUID} from 'node:crypto'
import {retain} from '../scripts/media-retention.mjs'
test('expiry protects history, uploads, recent outputs, outside paths and readable references',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'retention-'))
 t.after(()=>fs.rm(root,{recursive:true,force:true}))
 const now=Date.now(),old=new Date(now-16*86400000)
 const add=async(name,data='test',date=old)=>{
  const f=path.join(root,name)
  await fs.mkdir(path.dirname(f),{recursive:true})
  await fs.writeFile(f,data);await fs.utimes(f,date,date);return f
 }
 const prefix='waterfall-assets/'+randomUUID()+'-'
 const expired=await Promise.all([prefix+'0.png',prefix+'0.thumb.webp',prefix+'0.png.thumb.webp',prefix+'0.before-logo.png','films/1/shot-1-id.mp4','films/1/film.mp4','films/1/asset-char_1-v2.png','films/1/frame-shot_1-v1.png','films/1/frame-tail-shot_1-v1.png','films/1/check-shot_1-v1.jpg','films/1/previous-shot_1-v1.jpg','films/1/.media-previews/frame-shot_1-v1.png-10-10.webp','waterfall-assets/image-123-0.jpg'].map(f=>add(f)))
 const protectedFiles=await Promise.all(['films/1/project.json','films/1/upload-a.mp4','films/1/asset-upload-1.png','films/1/asset-character-1.png','video-assets/'+randomUUID()+'.mp4','waterfall-tasks.json',prefix+'other.png'].map(f=>add(f)))
 protectedFiles.push(await add(prefix+'1.png','test',new Date(now)))
 await fs.symlink(protectedFiles[0],path.join(root,prefix+'5.png'))
 const png=await sharp({create:{width:1800,height:1300,channels:3,background:'red'}}).png().toBuffer()
 const a=await add(prefix+'reference-0.png',png),b=await add(prefix+'reference-1.png',png)
 await retain(root,false,now)
 for(const f of expired)await fs.access(f)
 const report=await retain(root,true,now)
 assert.equal(report.errors,0)
 for(const f of expired)await assert.rejects(fs.access(f),{code:'ENOENT'})
 for(const f of protectedFiles)assert.equal(await fs.readFile(f,'utf8'),'test')
 assert.equal((await sharp(a).metadata()).width,960)
 assert.equal((await fs.stat(a)).ino,(await fs.stat(b)).ino)
 assert.equal((await retain(root,true,now)).bytes,0)
})
