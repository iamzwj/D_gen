#!/usr/bin/env node
// Model calls belong to the host. Only normalized local images go into a job.
import fs from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {zipSync,unzipSync,strToU8} from 'fflate';
import {run,uploadNames} from './pack.mjs';
const json=data=>JSON.stringify(data,null,2)+'\n';
const check=(bool,msg)=>{if(!bool)throw Error(msg)};
export async function normalized(input){
  const im=sharp(input,{limitInputPixels:60000000,failOn:'error'});
  const m=await im.metadata();
  check(['png','jpeg','heif','webp','avif','tiff'].includes(m.format)&&(m.pages||1)===1,'请使用静态照片或插画。无法解码时请转为 JPG 或 PNG');
  const {data,info}=await im.rotate().resize(2560,2560,{fit:'inside',withoutEnlargement:true}).toColourspace('srgb').png().toBuffer({resolveWithObject:true});
  const alpha=await sharp(data).ensureAlpha().extractChannel('alpha').raw().toBuffer();
  let clear=0,max=0;
  for(const v of alpha){if(v<28)clear++;if(v>max)max=v}
  check(max>30,'图片全透明');
  return {data,width:info.width,height:info.height,clear:clear/alpha.length};
}
// Creative choices belong to the assistant. Only an explicit request reads the catalog.
const masterSpec='此图用于微信异形红包。画完整透明单体 PNG，竖幅接近 1053:1746，轮廓随创意自然越过边缘。画面约 21%–35% 高度中央要衬得住浅色昵称和祝福语。约 79% 高度正中会有系统开钮，下部会叠加朱红色口袋。重要细节避开遮挡，保持原有宽高比。保留设计所需的留白。不要画界面、按钮、水印、额外文字或棋盘格。';
const chatSpec='只画聊天气泡的独立透明挂件。以完成的主图统一造型、笔触和光色，缩至手机尺寸仍能看清。输出透明 PNG，单一横向轮廓，完整不截断。不要画背景、气泡、界面和投影。';
const clean=(v,key)=>{
  if(v===undefined)return '';
  check(typeof v==='string',key+' 应为文本');
  return v.trim();
};
async function example(design){
  const table=await fs.readFile(new URL('../references/design.md',import.meta.url),'utf8');
  const rows=table.split('\n').filter(t=>/^\| \d\d /.test(t)).map(s=>s.split('|').slice(1,5).map(v=>v.trim()));
  const row=rows.find(t=>parseInt(t[0],10)===Number(design)||t[0].slice(3)===design);
  check(row,'找不到这个构图编号或标题');
  return row;
}
export async function idea(dir,brief,src){
  if(typeof brief==='string')brief={text:brief};
  check(brief&&typeof brief==='object'&&!Array.isArray(brief),'需要自然语言描述或创意记录');
  const text=clean(brief.text,'text'),scene=clean(brief.scene,'scene'),chat=clean(brief.chat,'chat');
  const features=clean(brief.features,'features');
  check(text||scene||features,'请给出一句话，或由助手先看图记录特征');
  const ref=src&&src!=='-'?await normalized(src):null;
  const pick=brief.design!==undefined?await example(brief.design):null;
  const title=clean(brief.title,'title')||pick?.[0]||'自由创作';
  const identity=ref?'按指定用途参考原图。保留主体辨识特征、比例和原有左右关系，用户要求改变的部分按本次描述处理。':'';
  const base=[text,identity,features].filter(Boolean).join('\n');
  const chosen=pick?'按用户点名的构图参考其空间关系，原例人物和情节服从本次描述。'+pick[2]:'';
  const master=[base,scene,chosen,masterSpec].filter(Boolean).join('\n');
  const peek=[chat||text||scene||features,identity,features&&chat?features:'',pick&&!chat?pick[1]:'',chatSpec].filter(Boolean).join('\n');
  const job={mode:pick?'catalog':'free',title,text,features,scene,chat,master,peek};
  if(brief.kind)job.kind=clean(brief.kind,'kind');
  if(ref){job.width=ref.width;job.height=ref.height}
  await fs.mkdir(dir);
  if(ref)await fs.writeFile(join(dir,'reference.png'),ref.data);
  await fs.writeFile(join(dir,'request.json'),json(job));
  return job;
}
// Compatible with existing callers. A category is metadata, never a layout choice.
export async function prepare(src,dir,kind,features,design){
  check(features?.trim(),'需要先观察参考图并描述需要保留的特征');
  return idea(dir,{kind,features,design},src);
}
async function transparent(src){
  const im=sharp(src,{limitInputPixels:60000000});
  const m=await im.metadata();
  check(m.hasAlpha&&m.format==='png'&&(m.pages||1)===1,'需要透明 PNG，不能用白底或棋盘格代替');
  const a=await im.clone().extractChannel('alpha').raw().toBuffer();
  let l=m.width,r=-1,t=m.height,b=-1,clear=0;
  for(let i=0;i<a.length;i++){
    if(!a[i])clear++;
    if(a[i]<40)continue;
    const x=i%m.width,y=Math.floor(i/m.width);
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  check(clear>=a.length*.003&&r>l&&b>t,'透明轮廓不完整，请重出透明单体图');
  const w=r-l+1,h=b-t+1;
  // The master and bubble renderers trim after validating the transparent margin.
  return {data:await im.toColourspace('srgb').png().toBuffer(),ratio:w/h};
}
export async function deliver(dir){
  const path=join(dir,'result');
  const report=await run(['build',join(dir,'plan.json'),path]);
  const files={};
  for(const name of [...Object.values(uploadNames).map(file=>'upload/'+file),'preview.html','report.json',...(report.optional?['optional/bubble-background.jpg']:[])]){
    files[name]=new Uint8Array(await fs.readFile(join(path,name)));
  }
  files['说明.txt']=strToU8('打开 upload 文件夹，把封面图.jpg、封面挂件.png、气泡挂件.png 分别上传到微信后台的同名栏位。预览只供本地检查。'+(report.optional?'另附 optional 气泡背景，需后台支持更换气泡图并符合来源要求。':'聊天使用独立挂件，后台请按预览选取主图区域。')+'请用手机复核遮挡并确认素材授权。');
  const zip=zipSync(files,{level:4}),test=unzipSync(zip);
  check(Object.keys(files).every(k=>Buffer.from(test[k]).equals(files[k])),'ZIP 校验失败');
  await fs.writeFile(join(dir,'hongbao.zip'),zip,{flag:'wx'});
  return report;
}
export async function finish(job,masterPath,dest,peekPath,options={},proof=false){
  const {title}=JSON.parse(await fs.readFile(join(job,'request.json'),'utf8'));
  const m=await transparent(masterPath);
  const top=peekPath?await transparent(peekPath):null;
  check(options.guides||m.ratio>.48&&m.ratio<.77,'主图比例不适合整物拆分，请按 3:5 重新构图或给出分段设置');
  const height=Math.round(Math.min(1736,Math.max(1650,1042/m.ratio)));
  const plan={master:'master.png',box:[5,Math.floor((1746-height)/2),1042,height],matte:'#82271d',textShade:0.25,waistStart:1180};
  if(options.guides===undefined)plan.subjectBand=[31,69,50];
  for(const k of ['box','matte','subjectBand','guides','waistStart','textShade','bubbleY'])if(Object.hasOwn(options,k))plan[k]=options[k];
  if(proof)plan.coverOnly=true;
  if(top){
    const w=Math.min(430,Math.max(88,Math.round(top.ratio*93)));
    plan.bubble=[{image:'peek.png',box:[456-w,2,w,93]}];
    plan.bubbleY=options.bubbleY??55;
  }
  await fs.mkdir(dest);
  await fs.writeFile(join(dest,'master.png'),m.data);
  if(top)await fs.writeFile(join(dest,'peek.png'),top.data);
  await fs.writeFile(join(dest,'plan.json'),json(plan));
  const report=proof?await run(['build',join(dest,'plan.json'),join(dest,'result')]):await deliver(dest);
  return {title,output:dest,report};
}
async function cli([action,...args]){
  if(action==='idea'&&args.length>=2){
    const [dir,text,src]=args;
    return idea(dir,text,src);
  }
  if(action==='brief'&&args.length>=2){
    const [dir,file,src]=args;
    return idea(dir,JSON.parse(await fs.readFile(file,'utf8')),src);
  }
  if(action==='proof'&&args.length>=3){
    const [job,master,out,config]=args;
    return finish(job,master,out,null,config?JSON.parse(await fs.readFile(config,'utf8')):{},true);
  }
  if(action==='layers'&&args.length===1){
    const plan=JSON.parse(await fs.readFile(join(args[0],'plan.json'),'utf8'));
    check(plan.cover&&plan.pendant?.length&&plan.bubble?.length&&!plan.master,'分层交付需要主图和两类挂件');
    return deliver(args[0]);
  }
  if(action==='start'&&args.length>=4)return prepare(...args);
  if(action==='finish'&&args.length>=3){
    const [job,master,out,peek,config]=args;
    return finish(job,master,out,peek==='-'?null:peek,config?JSON.parse(await fs.readFile(config,'utf8')):{});
  }
  throw Error('用法  idea 新任务目录 描述 [原图] | brief 新任务目录 创意文件 [原图] | proof 任务目录 透明母图 新试装目录 [排版配置] | finish 任务目录 透明母图 新成品目录 [挂件或 -] [排版配置] | layers 分层目录 | start 原图 新任务目录 分类 特征 [指定编号]');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  cli(process.argv.slice(2)).then(r=>console.log(json(r))).catch(e=>{console.error(e.message);process.exitCode=1});
