// Visual approximation of the 2026 PSD. No platform interface is baked into exports.
const uri=(b,type)=>'data:image/'+type+';base64,'+b.toString('base64');
export const css=`
.rp,.chat{position:relative;isolation:isolate;container-type:inline-size;line-height:1.36;text-align:center;margin:auto;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#ffedc9}
.rp{width:100%;aspect-ratio:1053/1746}
.rp img,.chat img{position:absolute;display:block;margin:0;max-width:none}
.rp .pocket{z-index:0;position:absolute;left:4.5584%;top:6.5292%;width:90.8832%;height:90.72165%;overflow:hidden;border-radius:3cqw;background:#f45644;box-shadow:0 2cqw 4cqw #521d0f22}
.rp .picture{width:100%;height:80.68182%;left:0;top:0;clip-path:ellipse(117% 100% at 50% 0)}
.rp .addon{z-index:1;inset:0;width:100%;height:100%;pointer-events:none}
.rp .sender,.rp .wishes{position:absolute;z-index:3;width:90%;left:5%;text-shadow:0 .35cqw 1cqw #34130090;font-weight:500}
.rp .sender{font-size:4.7cqw;top:21.2%;display:flex;justify-content:center;align-items:center;gap:1.5cqw}
.rp .sender i{display:grid;place-items:center;background:#fbd291;color:#9f3721;border-radius:1.2cqw;font-size:4.6cqw;width:7.2cqw;height:7.2cqw;text-shadow:none;font-style:normal}
.rp .wishes{top:28.1%;font-size:6.6cqw}
.rp .coin{position:absolute;z-index:3;width:29.63%;left:35.185%;top:69.59%;aspect-ratio:1;display:grid;place-items:center;color:#5c4228;background:linear-gradient(160deg,#ffe1ab,#edc58d);font-size:12cqw;border-radius:100%;box-shadow:inset 0 -.85cqw .5cqw #a86b3690,0 1.1cqw 1.8cqw #48200030}
.rp .taken{display:none;position:absolute;z-index:3;top:90.2%;width:100%;font-size:4.2cqw}
.long .taken{display:block}.long .coin,.long .wishes{display:none}.long .expired{display:block}
.expired{display:none;position:absolute;z-index:3;left:12%;width:76%;top:28%;font-size:6.3cqw;text-shadow:0 .3cqw 1cqw #331000b0}
.off .addon,.off .extra,.clean .sys{display:none!important}
.chat{width:100%;aspect-ratio:735/384;color:#fff}
.chat .msg{position:absolute;left:2.040816%;width:97.959184%;top:15.625%;height:68.75%;background:#f79e41;overflow:hidden;border-radius:2cqw}
.chat .strip{object-fit:cover;width:100%;height:100%;left:0;opacity:.72}
.chat .msg:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#f69b35 3%,#f69b35f0 35%,#f69b352a 78%,#f69b3507)}
.chat .extra{position:absolute;left:33.06122%;width:65.30612%;top:0;height:100%}
.chat .ct{position:absolute;font-size:5.6cqw;left:24%;top:34%;text-shadow:0 1px .8cqw #7331;font-weight:500}
.chat .cx{position:absolute;left:8%;top:30%;width:12%;height:29%;border-radius:1cqw;background:radial-gradient(circle at 50% 45%,#ffd280 0 18%,transparent 19%),radial-gradient(ellipse 90% 60% at 50% 0%,#ffdeac 0 77%,#fa6449 79%)}
.chat .foot{display:flex;justify-content:space-between;position:absolute;left:6%;right:4.5%;bottom:19%;font-size:4.3cqw;color:#fff8eb}
`;
export function scenes(img,vertical=50) {
  const main=uri(img.cover,'jpeg'),x=Number.isFinite(vertical)?Math.max(0,Math.min(100,vertical)):50;
  const packet='<div class="rp"><div class="pocket"><img class="picture" alt="主图" src="'+main+'"></div>'+
    (img.pendant?'<img class="addon" alt="封面挂件" src="'+uri(img.pendant,'png')+'">':'')+
    '<div class="sender sys"><i>福</i>小满的红包</div><div class="wishes sys">恭喜发财，大吉大利</div><div class="coin sys">开</div><div class="expired sys">该红包已超过24小时。如已领取，可在红包记录中查看</div><div class="taken sys">查看领取详情 〉</div></div>';
  const chat='<div class="chat"><div class="msg"><img class="strip" alt="气泡取景" src="'+(img.strip?uri(img.strip,'jpeg'):main)+'" style="object-position:50% '+x+'%"></div>'+
    (img.bubble?'<img class="extra" alt="气泡挂件" src="'+uri(img.bubble,'png')+'">':'')+
    '<div class="ct sys">新年快乐</div><div class="cx sys"></div><div class="foot sys"><span>微信红包</span><span>小满</span></div></div>';
  return {packet,chat};
}
export function preview(img,vertical){
  const {packet,chat}=scenes(img,vertical);
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>异形红包 · 本地预览</title><style>
${css}
  body{background:#f5f0e8;color:#2e2721;font:16px/1.75 -apple-system,"PingFang SC",sans-serif;padding:24px 3vw;margin:auto;max-width:900px}h1{font-size:25px;margin:0}p{color:#746b62;font-size:14px}main{display:flex;justify-content:space-evenly;align-items:center;gap:40px;flex-wrap:wrap;margin-top:32px}section{width:min(340px,95vw);text-align:center}section+section{width:min(340px,95vw)}button{font:inherit;border:none;background:#9a2d20;color:white;padding:6px 14px;border-radius:8px;cursor:pointer;margin:3px}button[aria-pressed=true]{background:#3f392f}details{margin-top:24px}summary{cursor:pointer}details img{width:30%;background:repeating-conic-gradient(#dcd8d0 0 25%,#fff 0 50%) 0/14px 14px}h2{font-size:14px;font-weight:500;color:#766654}
  </style><body><h1>红包试装</h1><p>按模板模拟。文字和「开」只用于试装。气泡位置、文字换行与遮挡以微信手机预览为准。</p>
  <nav><button data-switch="off">隐藏挂件</button><button data-switch="long">长提示</button><button data-switch="clean">隐藏界面</button></nav>
  <main><section>${packet}<h2>拆红包</h2></section><section>${chat}<h2>聊天气泡</h2><p>${img.strip?'使用 optional 目录下的气泡背景试排。仅适用于开放更换气泡图的入口。':'使用封面模拟裁切。请在后台拖动气泡取景对齐。'}</p><details><summary>查看独立图层</summary>${Object.entries(img).map(([k,v])=>'<img alt="'+k+'" src="'+uri(v,['cover','strip'].includes(k)?'jpeg':'png')+'">').join(' ')}</details></section></main>
  <script>document.querySelectorAll('button').forEach(b=>b.onclick=()=>b.setAttribute('aria-pressed',document.body.classList.toggle(b.dataset.switch)))</script></body></html>`;
}
