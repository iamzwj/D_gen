#!/usr/bin/env node
// Render a short specular light pass over chosen positions, at 24 frames/s.
// Usage: node sparkle.mjs 封面挂件.png lights.json NEW-FOLDER
import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {inspect,run} from './pack.mjs';
const [file,plan,dest]=process.argv.slice(2);
if(!file||!plan||!dest)throw Error('用法  node sparkle.mjs 封面挂件.png lights.json 输出目录');
const b=await readFile(file);await inspect(b,'pendant');
const {lights,frames=48}=JSON.parse(await readFile(plan,'utf8'));
if(!Number.isInteger(frames)||frames<24||frames>72||!Array.isArray(lights)||!lights.length)throw Error('需 24 至 72 帧和至少一处光点');
for(const light of lights){
  const [x,y,r,t]=light;
  if(!light.every(Number.isFinite)||!(r>1&&r<=140&&x>=r&&x<1053-r&&y>=r&&y<1746-r&&t>0&&t<1))
    throw Error('光点位置、半径或峰值时间超出范围');
}
const base=await sharp(b).toColourspace('srgb').ensureAlpha().raw().toBuffer();
const raw={width:1053,height:1746,channels:4};
await mkdir(dest);
const folder=join(dest,'frames');await mkdir(folder);
for(let i=0;i<frames;i++){
  const frame=Buffer.from(base);
  for(const [cx,cy,r,phase] of lights){
    const d=Math.abs(i/frames-phase),v=Math.max(0,1-Math.min(d,1-d)/0.19);
    if(v<=0)continue;
    const power=v*v*(3-2*v);
    for(let y=Math.floor(cy-r);y<cy+r;y++)for(let x=Math.floor(cx-r);x<cx+r;x++){
      const u=(x-cx)/r,w=(y-cy)/r,q=Math.hypot(u,w);
      if(q>=1)continue;
      const cross=Math.exp(-Math.min(u*u,w*w)*1900)*Math.pow(1-q,1.5);
      const g=Math.min(1,power*(1.75*cross+Math.exp(-q*q*140)*1.6+0.52*Math.exp(-q*q*8)));
      const j=(y*1053+x)*4,a=frame[j+3]/255,f=g+(1-g)*a;
      if(g<0.004)continue;
      for(let k=0;k<3;k++)frame[j+k]=Math.round((g*[255,251,211][k]+a*(1-g)*frame[j+k])/f);
      frame[j+3]=Math.round(f*255);
    }
  }
  const result=await sharp(frame,{raw}).png({compressionLevel:6,palette:true,colours:256,effort:2,dither:0.15}).toBuffer();
  await writeFile(join(folder,String(i+1).padStart(5,'0')+'.png'),result);
}
console.log(await run(['frames',folder,join(dest,'pendant-24fps.zip'),'pendant']));
