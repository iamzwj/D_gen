#!/usr/bin/env node
// Local file preparation only. All coordinates use the 2026-11-30 template.
import {splitObject} from './object.mjs';
import sharp from 'sharp';
import {readFile, writeFile, mkdir, readdir, stat} from 'node:fs/promises';
import {resolve, join, dirname} from 'node:path';
import {zipSync,unzipSync} from 'fflate';
import {preview} from './preview.mjs';

const specs = {cover:[957,1278,500000], pendant:[1053,1746,300000], bubble:[480,384,300000]};
export const uploadNames = Object.freeze({cover:'封面图.jpg', pendant:'封面挂件.png', bubble:'气泡挂件.png'});
const legacyNames = {cover:'cover.jpg', pendant:'pendant.png', bubble:'bubble.png'};
function requireTrue(ok, msg) {if(!ok) throw Error(msg)}
function dim(img) {return sharp(img,{limitInputPixels:60000000}).metadata()}
const decode = (img)=>sharp(img,{limitInputPixels:60000000}).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
const opt = {compressionLevel:9};
export async function inspect(data,type,limit=specs[type][2]){
  const [w,h]=specs[type], meta=await dim(data);
  requireTrue(meta.width===w && meta.height===h && (meta.pages||1)===1, type+' 画布错误，要求 '+w+'×'+h+' 单张');
  requireTrue(meta.format===(type==='cover'?'jpeg':'png'),type+' 编码不符合此工具的导出格式');
  requireTrue(data.length<=limit,type+' 文件超出 '+limit+' 字节');
  const out={width:w,height:h,bytes:data.length,format:meta.format};
  if(type==='cover') return out;
  requireTrue(meta.hasAlpha,type+' 缺少透明通道');
  const raw=(await decode(data)).data;
  let n=0,blocked=0,ui=0,waist=0,left=w,top=h,right=-1,bottom=-1,opaque=0,over=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=raw[(y*w+x)*4+3];if(!a)continue;
    n++; if(a>=64)opaque++;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    if(type==='bubble'&&y>=96&&y<312)blocked++;
    if(type==='pendant'){
      if((y>=363&&y<602&&x>=189&&x<863)||(Math.hypot(x-527,y-1371)<156))ui++;
      if(y>=1326&&y<1626&&x>=144&&x<909)waist++;
      if(y<114||x<48||x>=1005||y>=1698)over++;
    }
  }
  requireTrue(opaque>0,type+' 没有可见图案');
  requireTrue(n<w*h,type+' 没有完全透明像素，请提供真透明的 PNG');
  requireTrue(!blocked,'气泡挂件中间禁区有 '+blocked+' 个非透明像素，请检查阴影和毛边');
  out.bounds=[left,top,right+1,bottom+1];out.visiblePixels=n;
  if(type==='bubble')out.forbiddenPixels=blocked;
  else {
    out.outsideBodyPixels=over;out.nearUiPixels=ui;out.waistBoxPixels=waist;
    out.review=[];
    if(!over)out.review.push('图案未越过红包外沿，复核异形效果');
    if(ui)out.review.push('与文字或金币参考范围交叠，在手机上检查');
    if(waist)out.review.push('触及腰封遮挡区外接框，需核对弧线');
  }
  return out;
}
async function cover(path,position){
  const im=sharp(path).rotate().toColourspace('srgb');
  requireTrue((await im.stats()).isOpaque,'主图含透明像素，请先铺满背景');
  for(const quality of [95,92,89,85,80,75,70,65,60]){
    const b=await im.clone().resize(957,1278,{fit:'cover',position:position||'centre'}).jpeg({quality,mozjpeg:true}).toBuffer();
    if(b.length<=specs.cover[2])return b;
  }
  throw Error('主图仍超过 500 KB，请简化细碎纹理');
}
export async function encodePng(input,limit=300000){
  const src=sharp(input).toColourspace('srgb');
  const b=await src.clone().png(opt).toBuffer();if(b.length<=limit)return b;
  for(const colours of [256,192,128,96,64]){
    const c=await src.clone().png({...opt,palette:true,colours,dither:0.4,effort:5}).toBuffer();
    if(c.length<=limit)return c;
  }
  throw Error('PNG 超出体积预算，请减少装饰面积或细节，不要缩小整张画布');
}
async function render(root,layers,type){
  const [width,height]=specs[type];
  requireTrue(Array.isArray(layers)&&layers.length>0,'挂件图层应为非空列表');
  const images=[];
  for(const item of layers){
    const [x,y,w,h]=item.box;
    requireTrue([x,y,w,h].every(Number.isInteger)&&x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height,'图层框越界 '+item.box);
    const src=resolve(root,item.image),meta=await dim(src);
    requireTrue(meta.format==='png' && meta.hasAlpha && (meta.pages||1)===1,item.image+' 需要带透明通道的单帧 PNG');
    const {data}=await decode(src);
    let min=255,max=0;
    for(let i=3;i<data.length;i+=4){min=Math.min(min,data[i]);max=Math.max(max,data[i])}
    requireTrue(min===0 && max>=64,item.image+' 没有有效透明背景或内容');
    const cut=item.trim===false?sharp(src):sharp(src).trim({background:'#00000000',threshold:4});
    const buff=await cut.toColourspace('srgb').png().toBuffer();
    const part=await sharp(buff).resize(w,h,{fit:'inside'}).png().toBuffer({resolveWithObject:true});
    images.push({input:part.data,left:x+Math.floor((w-part.info.width)/2),top:y+Math.floor((h-part.info.height)/2)});
  }
  const png=await sharp({create:{width,height,channels:4,background:'#00000000'}}).composite(images).png().toBuffer();
  return encodePng(png);
}

async function checkDir(dir){
  const results={};
  const entries=new Set(await readdir(dir));
  for(const [type,label] of Object.entries(uploadNames)){
    // Also accept exports made before the switch to WeChat's field names.
    const file=entries.has(label)?label:entries.has(legacyNames[type])?legacyNames[type]:null;
    if(!file){
      requireTrue(type!=='cover','缺少封面图.jpg');
      continue;
    }
    results[type]=await inspect(await readFile(join(dir,file)),type);
  }
  return results;
}
async function empty(path){
  await mkdir(path,{recursive:true});
  requireTrue((await readdir(path)).length===0,'目标目录非空，请换一个输出目录');
}
async function make(input,dir){
  const plan=JSON.parse(await readFile(input,'utf8')),root=dirname(resolve(input));
  if(plan.master&&(plan.cover||plan.pendant))throw Error('指定 master 后不能再提供 cover 或 pendant，气泡可独立配置');
  if(!plan.master&&(plan.guides!==undefined||plan.subjectBand!==undefined))throw Error('guides 和 subjectBand 仅适用于 master 原稿');
  const images=plan.master ? await splitObject(resolve(root,plan.master),plan,cover,encodePng) :
    {cover:await cover(resolve(root,plan.cover),plan.position)};
  for(const key of ['pendant','bubble'])if(plan[key])images[key]=await render(root,plan[key],key);
  for(const key of Object.keys(images))if(key!=='strip')await inspect(images[key],key);
  await empty(dir);
  const upload=join(dir,'upload');await mkdir(upload);
  for(const [key,b] of Object.entries(images))if(key!=='strip')await writeFile(join(upload,uploadNames[key]),b,{flag:'wx'});
  const report=await checkDir(upload);
  if(images.strip){
    await mkdir(join(dir,'optional'));
    const p=join(dir,'optional','bubble-background.jpg');
    await writeFile(p,images.strip,{flag:'wx'});
    const meta=await dim(p);
    requireTrue(meta.width===720&&meta.height===264&&meta.format==='jpeg','气泡图错误');
    report.optional={width:720,height:264,bytes:images.strip.length,usage:'仅在平台允许更换气泡图时使用'};
  }
  await writeFile(join(dir,'preview.html'),preview(images,plan.bubbleY),{flag:'wx'});
  await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  return report;
}
// Only take locally rendered PNG frames, never remote archives.
async function frames(folder,out,kind){
  requireTrue(['cover','pendant'].includes(kind),'序列类型只能是 cover 或 pendant');
  const [w,h]=specs[kind],cap=kind==='cover'?50000000:20000000;
  const files=(await readdir(folder)).filter(f=>!f.startsWith('.')).sort();
  requireTrue(files.length>=24&&files.length<=72,'序列需要 24 至 72 张 PNG');
  const entries=Object.create(null);let sum=0;
  for(const [i,f] of files.entries()){
    requireTrue(f===String(i+1).padStart(5,'0')+'.png','请从 00001.png 开始连续命名，发现 '+f);
    const full=join(folder,f);
    requireTrue((await stat(full)).size<=cap,'帧文件过大');
    const b=await readFile(full),m=await dim(b);
    requireTrue(m.width===w&&m.height===h&&m.format==='png'&&(m.pages||1)===1,'帧格式或画布错误 '+f);
    if(kind==='pendant')await inspect(b,'pendant',cap);
    else requireTrue((await sharp(b).stats()).isOpaque,'封面帧须铺满背景 '+f);
    entries[f]=b; sum+=b.length;requireTrue(sum<=cap,'序列帧原始合计超出本工具保守预算，请先优化 PNG');
  }
  const data=zipSync(entries,{level:0});
  requireTrue(data.length<=cap,'ZIP 文件过大');
  const check=unzipSync(data);
  requireTrue(Object.keys(check).length===files.length&&files.every(f=>Buffer.from(check[f]).equals(entries[f])),'ZIP 回读失败');
  await writeFile(out,data,{flag:'wx'});
  return {type:kind,frames:files.length,bytes:data.length,fps:24,seconds:files.length/24};
}
export async function run([op,src,dest,kind]){
  if(op==='build'&&src&&dest)return make(src,dest);
  if(op==='verify'&&src)return checkDir(src);
  if(op==='frames'&&src&&dest&&kind)return frames(src,dest,kind);
  throw Error('用法  build plan.json 输出目录  |  verify 输出目录/upload  |  frames 帧目录 输出.zip pendant 或 cover');
}
import {fileURLToPath} from 'node:url';
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  run(process.argv.slice(2)).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1});
}
