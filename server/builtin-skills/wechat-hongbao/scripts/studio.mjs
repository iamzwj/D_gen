#!/usr/bin/env node
// Build the offline photo tool. All embedded images are original framing assets.
import fs from 'node:fs/promises';
import {css,scenes} from './preview.mjs';
import {inspect,uploadNames} from './pack.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const get=path=>fs.readFile(new URL('../'+path,import.meta.url));
async function image(path){
  const b=await get('assets/frames/'+path);
  return 'data:image/'+path.split('.').pop()+';base64,'+b.toString('base64');
}
export async function buildStudio(file){
  const frames=JSON.parse(await get('assets/frames/frames.json'));
  for(const f of frames){
    f.frame=await image(f.key+'-frame.webp');
    for(const name of ['pendant','bubble']){
      const fn=f.key+'-'+name+'.png';
      await inspect(await get('assets/frames/'+fn),name);
      f[name]=await image(fn);
    }
  }
  const source=await image('sample.webp');
  const {packet,chat}=scenes({cover:Buffer.alloc(0),pendant:Buffer.alloc(0),bubble:Buffer.alloc(0)},63);
  const markup=s=>s.replace(/src="data:image\/(?:png|jpeg);base64,"/g,'').replace(/<img class="(picture|strip)" [^>]*>/g,'<canvas class="$1" width="957" height="1278"></canvas>');
  const template=(await get('assets/studio.template')).toString();
  const lib='/*\n'+await get('node_modules/fflate/LICENSE')+'\n*/\n'+await get('node_modules/fflate/umd/index.js');
  const fields={uploadNames:JSON.stringify(uploadNames),packet:markup(packet),chat:markup(chat),css,source,lib,frames:JSON.stringify(frames)};
  const page=template.replace(/\{\{(\w+)\}\}/g,(_,k)=>fields[k]);
  await fs.writeFile(file,page,{flag:'wx'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  buildStudio(process.argv[2]||'一图成红包.html').catch(e=>{console.error(e.message);process.exitCode=1});
}
