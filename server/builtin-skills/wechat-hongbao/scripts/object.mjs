// Separate one transparent master into exact, registered views.
// Coordinates are sampled from the official November 2026 PSD smart objects.
import sharp from 'sharp';
const W=1053,H=1746,raw={width:W,height:H,channels:4};
const png=(buf,shape=raw)=>sharp(buf,{raw:shape}).png().toBuffer();
const crop=async (b,r)=>sharp(b).extract(r).png().toBuffer();
const fail=(c,s)=>{if(!c)throw Error(s)};
// Optional colour transition for a plain red base only. Keep outlines, paws,
// non-red tassels and the upper scene untouched.
async function blendWaist(master,start){
  fail(Number.isInteger(start)&&start>=1040&&start<=1300,'waistStart 应为 1040 至 1300 的像素坐标');
  const data=await sharp(master).ensureAlpha().raw().toBuffer();
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  for(let y=start;y<H;y++)for(let x=0;x<W;x++){
    const i=4*(W*y+x),r=data[i],g=data[i+1],b=data[i+2];
    if(!data[i+3])continue;
    const red=ease((r-115)/65)*ease((r-Math.max(g,b)-35)/60)*ease((115-g)/40);
    const side=Math.min(x,W-1-x);
    const w=red*ease((y-start)/(1326-start))*ease((side-18)/108)*ease((1745-y)/82);
    data[i]=Math.round(r+(244-r)*w);
    data[i+1]=Math.round(g+(86-g)*w);
    data[i+2]=Math.round(b+(68-b)*w);
  }
  return png(data);
}
// Only the sky and the base absorb changes in aspect ratio. The whole subject
// is resized in one pass at the horizontal scale, rounded to the nearest row.
export function subjectGuides(bw,bh,width,height,band){
  fail(Array.isArray(band)&&band.length===3&&band.every(Number.isFinite),
    'subjectBand 应为主体起点、终点和目标中心三个百分比');
  const [lo,hi,center]=band;
  fail(lo>0&&lo<hi&&hi<100&&center>0&&center<100,'主体范围越界');
  const start=Math.round(bh*lo/100),stop=Math.round(bh*hi/100);
  const size=Math.round((stop-start)*width/bw);
  const top=Math.round(height*center/100-size/2),bottom=top+size;
  fail(size>0&&top>0&&bottom<height&&start>0&&stop<bh,'等比主体超出画布，请重构原画');
  for(const k of [top*bw/(start*width),(height-bottom)*bw/((bh-stop)*width)])
    fail(k>=.59&&k<=1.65,'等比主体上下空间不足，请留出更多背景');
  return [[lo,100*top/height],[hi,100*bottom/height]];
}
// Scale sky, subject and base separately. Map the same rows for both views.
async function fitBands(orig,b,bw,bh,width,height,guides){
  fail(Array.isArray(guides)&&guides.length>=1&&guides.length<=8,'guides 应有 1 至 8 对高度百分比');
  const slices=[];
  let y=0,dest=0;
  for(const pair of [...guides,[100,100]]){
    fail(Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isFinite(n)&&n>0&&n<=100),'guides 必须是两列数值百分比');
    const next=Math.round(bh*pair[0]/100),end=Math.round(height*pair[1]/100);
    fail(next>y&&end>dest,'guides 的两列各自要递增，且不能有空段');
    const ratio=bw*(end-dest)/(width*(next-y));
    fail(ratio>=.5&&ratio<=3.5,'分段缩放过大，请留出更宽的纯色区或重新构图');
    const input=await orig.clone().extract({left:b[0],top:b[1]+y,width:bw,height:next-y})
      .resize(width,end-dest,{fit:'fill'}).toColourspace('srgb').png().toBuffer();
    slices.push({input,left:0,top:dest});
    y=next;dest=end;
  }
  return sharp({create:{width,height,channels:4,background:'#00000000'}}).composite(slices).png().toBuffer();
}
export async function splitObject(src,plan,cover,encode){
  const orig=sharp(src,{limitInputPixels:60000000});
  const m=await orig.metadata();
  fail(m.hasAlpha&&m.format==='png'&&(m.pages||1)===1,'物件母图需为带透明通道的单帧 PNG');
  const a=await orig.clone().extractChannel('alpha').raw().toBuffer();
  const b=[m.width,m.height,-1,-1];let clear=0;
  for(let i=0;i<a.length;i++){
    if(a[i]===0)clear++;
    if(a[i]<40)continue;
    const x=i%m.width,y=Math.floor(i/m.width);
    b[0]=Math.min(b[0],x);b[2]=Math.max(b[2],x);b[1]=Math.min(b[1],y);b[3]=Math.max(b[3],y);
  }
  fail(clear>0&&b[2]>=0,'需透明底完整物件，不能是全空图或扁平背景');
  const [left,top,width,height]=plan.box||[16,6,1021,1734];
  fail([left,top,width,height].every(Number.isInteger)&&left>=0&&top>=0&&width>0&&height>0&&left+width<=W&&top+height<=H,'母图定位框越界');
  const bw=b[2]-b[0]+1,bh=b[3]-b[1]+1;
  let guides=plan.guides;
  if(plan.subjectBand!==undefined){
    const core=subjectGuides(bw,bh,width,height,plan.subjectBand);
    const extra=guides===undefined?[]:guides;
    fail(Array.isArray(extra)&&extra.every(g=>Array.isArray(g)&&(g[0]<core[0][0]||g[0]>core[1][0])),
      'guides 不能穿过等比主体区域');
    guides=[...extra,...core].sort((a,b)=>a[0]-b[0]);
  }
  const stretch=width*bh/(height*bw);
  fail(guides!==undefined||(stretch>.78&&stretch<1.23),'轮廓比例离目标太远，容易挤变形。请调整原画或定位框');
  const obj=guides!==undefined ? await fitBands(orig,b,bw,bh,width,height,guides)
    : await orig.extract({left:b[0],top:b[1],width:bw,height:bh}).resize(width,height,{fit:'fill'}).toColourspace('srgb').png().toBuffer();
  let master=await sharp({create:{...raw,background:'#00000000'}}).composite([{input:obj,left,top}]).png().toBuffer();
  if(plan.waistStart!==undefined)master=await blendWaist(master,plan.waistStart);
  const under=plan.matte||'#b31b12';
  const base=await sharp(master).extract({left:48,top:114,width:957,height:1278}).flatten({background:under}).png().toBuffer();
  // Optional text backing, without adding any UI or labels to the file.
  const shade=Number(plan.textShade??0);
  fail(shade>=0&&shade<=0.75,'textShade 应在 0 至 0.75 之间');
  let backing=base;
  if(shade>0){
    const support=Buffer.alloc(957*1278*4);
    for(let y=100;y<653;y++)for(let x=32;x<925;x++){
      const q=Math.pow((x-478)/446,4)+Math.pow((y-375)/263,4);
      const i=(957*y+x)*4;
      support[i]=45;support[i+1]=8;support[i+2]=2;
      support[i+3]=Math.round(255*shade*Math.max(0,1-q)**2);
    }
    backing=await sharp(base).composite([{input:support,raw:{width:957,height:1278,channels:4}}]).png().toBuffer();
  }
  const main=await cover(backing);
  const layer=await sharp(master).ensureAlpha().raw().toBuffer();
  // Leave the centre open. Retain a thin overlap inside the body at both seams,
  // and stay just outside the bounding box of the coin and the waist overlay.
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const side=Math.min(x,W-1-x);
    const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
    // Feather the two edge strips into the fixed app waist colour.
    const edge=smooth((144-side)/46);
    const feather=Math.max(edge,smooth((y-1626)/60));
    const opacity=y<158?1:y<1220?(side<80?1:0):feather;
    const i=(y*W+x)*4;
    if(!opacity)layer.fill(0,i,i+4);
    else layer[i+3]=Math.round(layer[i+3]*opacity);
  }
  const pendant=await encode(await png(layer));
  if(plan.bubble||plan.coverOnly)return {cover:main,pendant};
  // Chat PSD background at (15,60), hanger at (243,0). Their local x offset is 228.
  const mini=await sharp(master).resize(230,382,{fit:'fill'}).png().toBuffer();
  const bx=236,by=1;
  const bb=await sharp({create:{width:480,height:384,channels:4,background:'#00000000'}}).composite([{input:mini,left:bx,top:by}]).png().toBuffer();
  const bubbleData=await sharp(bb).ensureAlpha().raw().toBuffer();
  bubbleData.fill(0,96*480*4,312*480*4);
  const bubble=await encode(await png(bubbleData,{width:480,height:384,channels:4}));
  const band=await crop(bb,{left:0,top:60,width:480,height:264});
  const strip=await sharp({create:{width:720,height:264,channels:3,background:under}}).composite([{input:band,left:228,top:0}]).jpeg({quality:95,mozjpeg:true}).toBuffer();
  return {cover:main,pendant,bubble,strip};
}
