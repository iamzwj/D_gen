#!/usr/bin/env node
import fs from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {zipSync,unzipSync} from 'fflate';
import {deliver,normalized} from './auto.mjs';
import {uploadNames} from './pack.mjs';
import {css,scenes} from './preview.mjs';

const base=new URL('../assets/frames/',import.meta.url);
const presets=JSON.parse(await fs.readFile(new URL('frames.json',base),'utf8'));
const asset=name=>fs.readFile(new URL(name,base));
const gradient=Buffer.alloc(957*1278*4);
for(let y=0;y<620;y++){
  const alpha=Math.max(0,Math.min(1,y<448?1-(y-265)*.19/183:(620-y)*.81/172));
  for(let x=0;x<957;x++)gradient[(y*957+x)*4+3]=Math.round(alpha*255);
}
async function place(image,f){
  const [x,y,w,h]=f.window;
  const {data,width:iw,height:ih,clear}=image;
  const cutout=clear>.1;
  const size=cutout?Math.min(.96*w/iw,.76*h/ih):Math.max(w/iw,.82*h/ih);
  const dw=Math.max(1,Math.round(iw*size)),dh=Math.max(1,Math.round(ih*size));
  const px=Math.floor((w-dw)/2),py=Math.round(cutout?Math.max(510-y,.645*h-.5*dh):.625*h-.5*dh);
  const pieces=[];
  if(!cutout){
    const back=await sharp(data).resize(w,h,{fit:'cover'}).blur(28).png().toBuffer();
    pieces.push({input:back,left:x,top:y});
  }
  const left=Math.max(0,-px),top=Math.max(0,-py);
  const shot=await sharp(data).resize(dw,dh,{fit:'fill'}).extract({left,top,width:Math.min(w,dw),height:Math.min(h-Math.max(0,py),dh-top)}).png().toBuffer();
  pieces.push({input:shot,left:x+Math.max(0,px),top:y+Math.max(0,py)});
  if(!cutout){
    const tint=Buffer.from(gradient),ink=Buffer.from(f.ink.slice(1),'hex');
    for(let i=0;i<620*957*4;i+=4){tint[i]=ink[0];tint[i+1]=ink[1];tint[i+2]=ink[2]}
    pieces.push({input:tint,raw:{width:957,height:1278,channels:4},top:0,left:0});
  }
  pieces.push({input:await asset(f.key+'-frame.webp'),top:0,left:0});
  return sharp({create:{width:957,height:1278,channels:3,background:f.ink}}).composite(pieces).png().toBuffer();
}
export async function photo(input,dest,only){
  const image=await normalized(input);
  if(Math.max(image.width/image.height,image.height/image.width)>16)throw Error('图片过于狭长，请先截取主体');
  const list=presets.filter(f=>!only||[f.key,f.name].includes(only));
  if(!list.length)throw Error('造型可用 '+presets.map(f=>f.key).join('、'));
  await fs.mkdir(dest);
  const files={},tiles=[],reports={};
  for(const f of list){
    const dir=join(dest,f.key);
    await fs.mkdir(dir);
    await fs.writeFile(join(dir,'art.png'),await place(image,f));
    const plan={cover:'art.png',bubbleY:54};
    for(const [kind,w,h] of [['pendant',1053,1746],['bubble',480,384]]){
      const file=kind+'.png';
      await fs.writeFile(join(dir,file),await asset(f.key+'-'+file));
      plan[kind]=[{image:file,trim:false,box:[0,0,w,h]}];
    }
    await fs.writeFile(join(dir,'plan.json'),JSON.stringify(plan,null,2)+'\n');
    reports[f.key]=await deliver(dir);
    const obj={};
    for(const [kind,name] of Object.entries(uploadNames)){
      const data=await fs.readFile(join(dir,'result/upload',name));
      files[f.name+'/'+name]=data;obj[kind]=data;
    }
    const {packet,chat}=scenes(obj,54);
    tiles.push('<section>'+packet+'<h2>'+f.name+'</h2>'+chat+'</section>');
  }
  const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>一图成红包 · 原图试装</title><style>'+css+'*{box-sizing:border-box}body{max-width:1220px;margin:24px auto;padding:0 12px;font-family:"PingFang SC",sans-serif;color:#602018;background:#faf5ec}main{display:flex;gap:20px;justify-content:center;flex-wrap:wrap}section{text-align:center;width:min(260px,92vw)}h2{font-size:17px}button{font:inherit;padding:8px 12px;background:#fffaf0;color:#922714;border:1px solid #d2b096;border-radius:7px;cursor:pointer}button[aria-pressed=true]{background:#952515;color:#fff}nav{margin-bottom:24px}</style><h1>一图成红包</h1><nav><button data-key="long">长提示</button> <button data-key="clean">隐藏界面</button> <button data-key="off">隐藏挂件</button></nav><main>'+tiles.join('')+'</main><p>试装在本机完成，请在手机上检查气泡取景和文字遮挡。</p><script>document.querySelectorAll("button").forEach(b=>b.onclick=()=>b.setAttribute("aria-pressed",document.body.classList.toggle(b.dataset.key)))</script></html>';
  await fs.writeFile(join(dest,'preview.html'),html);
  const zip=zipSync(files,{level:0}),unpacked=unzipSync(zip);
  if(!Object.keys(files).every(k=>files[k].equals(unpacked[k])))throw Error('ZIP 内容校验失败');
  await fs.writeFile(join(dest,'hongbao.zip'),zip);
  return reports;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  photo(...process.argv.slice(2)).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1});
