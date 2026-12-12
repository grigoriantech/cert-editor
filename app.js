'use strict';
const $=s=>document.querySelector(s), MAXPX=16e6, DPR=Math.min(2,window.devicePixelRatio||1);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const P={menu:'M4 7h16M4 12h16M4 17h16',undo:'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',redo:'m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
 move:'M5 3l6 17 2.5-7L20 10.500z',text:'M5 6V4h14v2M12 4v16M9 20h6',photo:'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.500 9h.01',brush:'M14 4l6 6-9 9-6 1 1-6zM12 6l6 6',
 erase:'M8 20l-5-5L14 4l7 7-9 9zM8 20h12M8.500 9.500l7 7',bg:'M4 4h16v16H4zM4 14 14 4M4 20 20 4M10 20 20 10',fx:'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4h4V5zM6 15v4h4v-4z',layers:'m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',lock:'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',unlock:'M6 11h12v9H6zM8 11V8a4 4 0 0 1 7-2.500',up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
 drop:'M13 6l5 5M14.500 4.500a2.800 2.800 0 0 1 4 0l1 1a2.800 2.800 0 0 1 0 4L17 12l-5-5zM13 8l-8 8-1 4 4-1 8-8',left:'M4 6h16M4 12h10M4 18h13',center:'M4 6h16M7 12h10M5 18h14',right:'M4 6h16M10 12h10M7 18h13',close:'M6 6l12 12M18 6 6 18',copy:'M8 8h12v12H8zM16 8V4H4v12h4'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
let tt; function toast(m,ms=2600){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),ms)}
function mk(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
const free=c=>{if(c){c.width=c.height=0}};

// ---------- документ ----------
let doc=null, sel=null, tool='move', tab='text', op=null, guides=[];
const V={s:1,x:0,y:0,fit:true};
const set={color:'#d9302f',size:24,alpha:100,shape:'free',fill:false,esize:60,emode:'erase',tol:24};
const cur=()=>doc&&doc.layers.find(l=>l.id===sel);
const bgNew=()=>({kind:'color',c1:'#ffffff',c2:'#d9c48a',ang:90});
function newDoc(w,h,dpi,name){return{id:uid(),name:name||'Сертификат',w,h,dpi:dpi||300,bg:bgNew(),layers:[]}}
const raster=(src,name,o)=>({id:uid(),type:'img',name,src,x:doc.w/2,y:doc.h/2,sx:1,sy:1,rot:0,op:100,vis:true,lock:false,fx:{preset:0,amount:100},...o});
function textLayer(){const s=Math.round(Math.min(doc.w,doc.h)/12);return{id:uid(),type:'text',name:'',text:'Ваш текст',font:set.font||'Georgia',size:s,lh:1.2,ls:0,kase:'none',align:'center',bold:false,ital:false,under:false,color:'#1b1b1d',grad:false,color2:'#c79a3b',stroke:0,scolor:'#ffffff',shadow:0,box:0,x:doc.w/2,y:doc.h/2,sx:1,sy:1,rot:0,op:100,vis:true,lock:false}}

// ---------- история ----------
let hist=[],hi=0,last=null;
const copyL=l=>l.type==='img'?{...l,fx:{...l.fx}}:{...l};
const snap=()=>({w:doc.w,h:doc.h,dpi:doc.dpi,bg:{...doc.bg},layers:doc.layers.map(copyL)});
function restore(s){endDrop();Object.assign(doc,{w:s.w,h:s.h,dpi:s.dpi,bg:{...s.bg},layers:s.layers.map(copyL)});last=snap();if(!cur())sel=null}
const same=(a,b)=>a.layers.length===b.layers.length&&a.layers.every((l,i)=>l.src===b.layers[i].src)&&JSON.stringify(a,(k,v)=>k==='src'?0:v)===JSON.stringify(b,(k,v)=>k==='src'?0:v);
function commit(patch){
 const a=last,b=snap(),ch=!same(a,b); if(!ch&&!patch)return;
 hist.length=hi; hist.push({a,b,patch}); hi++; last=b;
 let sum=0; for(let i=hist.length-1;i>=0;i--){const p=hist[i].patch;sum+=p?p.d.data.length:0;if(sum>14e7||hist.length-i>60){hist.splice(0,i+1);hi=hist.length;break}}
 changed();
}
function swap(p){const g=p.c.getContext('2d'),n=g.getImageData(p.x,p.y,p.d.width,p.d.height);g.putImageData(p.d,p.x,p.y);p.d=n;touch(p.c)}
function undo(){if(hi<1)return;const e=hist[--hi];if(e.patch)swap(e.patch);restore(e.a);changed();panel()}
function redo(){if(hi>=hist.length)return;const e=hist[hi++];if(e.patch)swap(e.patch);restore(e.b);changed();panel()}
function resetHist(){hist=[];hi=0;last=snap()}
function changed(){$('#bUndo').disabled=hi<1;$('#bRedo').disabled=hi>=hist.length;$('#bSize').textContent=`${doc.w} × ${doc.h}`;queueSave();draw()}

// ---------- растр: версии, кеш фильтров ----------
const ver=new WeakMap(), blobs=new WeakMap(), fxc=new Map();
function touch(c){ver.set(c,(ver.get(c)||0)+1);blobs.delete(c)}
function filtered(src,fx,max){
 const k=Math.min(1,max/Math.max(src.width,src.height)),c=mk(src.width*k,src.height*k),g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(src,0,0,c.width,c.height);const d=g.getImageData(0,0,c.width,c.height);g.putImageData(applyFx(d,fx),0,0);return c}
function shown(l,full,scale=1){
 const fx=fxActive(l.fx);if(full)return fx?filtered(l.src,l.fx,1e9):l.src;
 if(!fx){const m=Math.max(l.src.width,l.src.height);if(m<=1600||m*scale*Math.abs(l.sx)>1600)return l.src;
  const key='p'+(ver.get(l.src)||0),e=fxc.get(l.id);if(e&&e.key===key&&e.src===l.src)return e.c;if(e)free(e.c);
  const k=1600/m,c=mk(l.src.width*k,l.src.height*k),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(l.src,0,0,c.width,c.height);fxc.set(l.id,{key,c,src:l.src});return c}
 const key=JSON.stringify(l.fx)+(ver.get(l.src)||0),e=fxc.get(l.id);
 if(e&&e.key===key&&e.src===l.src)return e.c;
 if(e)free(e.c);const c=filtered(l.src,l.fx,1100);fxc.set(l.id,{key,c,src:l.src});return c}

// ---------- текст ----------
const mctx=mk(1,1).getContext('2d');
const hasLS='letterSpacing' in mctx;
const fam=f=>`"${f}", serif`;
const tfont=l=>`${l.ital?'italic ':''}${l.bold?'bold ':''}${l.size}px ${fam(l.font)}`;
function kase(t,k){if(k==='up')return t.toLocaleUpperCase('ru');if(k==='low')return t.toLocaleLowerCase('ru');
 if(k==='cap')return t.toLocaleLowerCase('ru').replace(/(^|[\s«"(\-–—])(\p{L})/gu,(m,a,b)=>a+b.toLocaleUpperCase('ru'));return t}
function setLS(g,l){if(hasLS)g.letterSpacing=(l.ls*l.size/100)+'px'}
function tw(g,s,l){const ls=l.ls*l.size/100;if(!s)return 0;return hasLS?g.measureText(s).width-ls:g.measureText(s).width+ls*([...s].length-1)}
function layout(l){
 const g=mctx;g.font=tfont(l);setLS(g,l);
 let lines=[];for(const raw of kase(l.text,l.kase).split('\n')){
  if(!l.box){lines.push(raw);continue}
  let a='';for(const w of raw.split(' ')){const t=a===''?w:a+' '+w;if(a!==''&&tw(g,t,l)>l.box){lines.push(a);a=w}else a=t}lines.push(a)}
 const m=g.measureText('ЁЙgр'),as=Math.max(m.fontBoundingBoxAscent||0,m.actualBoundingBoxAscent),ds=Math.max(m.fontBoundingBoxDescent||0,m.actualBoundingBoxDescent);
 const ws=lines.map(s=>tw(g,s,l)),step=l.size*l.lh,w=l.box||Math.max(l.size*.3,...ws),h=as+ds+step*(lines.length-1);
 return{lines,ws,w,h,as,step}}
function drawText(g,l,scale){
 const L=layout(l);g.font=tfont(l);g.textBaseline='alphabetic';g.textAlign='left';g.lineJoin='round';setLS(g,l);
 let f=l.color;if(l.grad){f=g.createLinearGradient(0,-L.h/2,0,L.h/2);f.addColorStop(0,l.color);f.addColorStop(.5,l.color2);f.addColorStop(1,l.color)}
 const put=(m,s,x,y)=>{if(hasLS||!l.ls)g[m](s,x,y);else for(const ch of s){g[m](ch,x,y);x+=g.measureText(ch).width+l.ls*l.size/100}};
 const pass=(m)=>L.lines.forEach((s,i)=>{const x=l.align==='left'?-L.w/2:l.align==='right'?L.w/2-L.ws[i]:-L.ws[i]/2,y=-L.h/2+L.as+i*L.step;
  put(m,s,x,y);if(l.under&&L.ws[i]){const t=l.size*.06,u=y+l.size*.12;m==='fillText'?g.fillRect(x,u,L.ws[i],t):g.strokeRect(x,u,L.ws[i],t)}});
 const sh=on=>{g.shadowColor=on&&l.shadow?'rgba(0,0,0,.6)':'transparent';g.shadowBlur=on?l.shadow/100*l.size*.4*scale:0;g.shadowOffsetX=g.shadowOffsetY=on?l.shadow/100*l.size*.12*scale:0};
 sh(true);if(l.stroke){g.strokeStyle=l.scolor;g.lineWidth=l.stroke/100*l.size*.4;pass('strokeText');sh(false)}
 g.fillStyle=f;pass('fillText');sh(false);if(hasLS)g.letterSpacing='0px'}
const dims=l=>{if(l.type==='text'){const L=layout(l);return[L.w,L.h]}return[l.src.width,l.src.height]};

// ---------- рисование ----------
function matrix(l){return new DOMMatrix().translate(l.x,l.y).rotate(l.rot).scale(l.sx,l.sy)}
function toLocal(l,p){const q=matrix(l).inverse().transformPoint(new DOMPoint(p.x,p.y));return{x:q.x,y:q.y}}
function bgFill(g){
 const b=doc.bg;if(b.kind==='none')return;let f=b.c1;
 if(b.kind==='grad'){const a=b.ang*Math.PI/180,c=Math.cos(a),s=Math.sin(a),r=(Math.abs(c)*doc.w+Math.abs(s)*doc.h)/2;f=g.createLinearGradient(doc.w/2-c*r,doc.h/2-s*r,doc.w/2+c*r,doc.h/2+s*r);f.addColorStop(0,b.c1);f.addColorStop(1,b.c2)}
 g.fillStyle=f;g.fillRect(0,0,doc.w,doc.h)}
function drawOp(g,o){
 g.globalAlpha=o.alpha;g.strokeStyle=g.fillStyle=o.color;g.lineWidth=o.size;g.lineCap=g.lineJoin='round';
 const p=o.pts,a=p[0],b=p[p.length-1];g.beginPath();
 if(o.shape==='free'){
  if(p.length<2||p.every(q=>q.x===a.x&&q.y===a.y)){g.arc(a.x,a.y,o.size/2,0,7);g.fill();return}
  g.moveTo(a.x,a.y);for(let i=1;i<p.length-1;i++)g.quadraticCurveTo(p[i].x,p[i].y,(p[i].x+p[i+1].x)/2,(p[i].y+p[i+1].y)/2);g.lineTo(b.x,b.y);g.stroke();return}
 if(o.shape==='line'){g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();return}
 const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(a.x-b.x),h=Math.abs(a.y-b.y);
 if(o.shape==='rect'){g.lineJoin='miter';g.rect(x,y,w,h)}else g.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,7);
 o.fill?g.fill():g.stroke()}
let scratch=null;
function drawLayer(g,l,scale,full){
 if(!l.vis)return;g.save();g.globalAlpha=l.op/100;
 const er=op&&op.kind==='erase'&&op.id===l.id,pt=op&&op.kind==='paint'&&op.id===l.id;
 if(er||(pt&&l.op<100)){ // предпросмотр стёрки на отдельном холсте размером с экран
  const c=g.canvas;if(!scratch||scratch.width!==c.width||scratch.height!==c.height)scratch=mk(c.width,c.height);
  const s=scratch.getContext('2d');s.setTransform(1,0,0,1,0,0);s.clearRect(0,0,c.width,c.height);const T=g.getTransform();s.setTransform(T);
  s.save();body(s,l,scale,full);s.restore();s.save();if(er)s.globalCompositeOperation='destination-out';drawOp(s,op);s.restore();
  g.setTransform(1,0,0,1,0,0);g.drawImage(scratch,0,0);g.restore();return}
 body(g,l,scale,full);g.restore();
 if(pt){g.save();drawOp(g,op);g.restore()}}
function body(g,l,scale,full){
 g.translate(l.x,l.y);g.rotate(l.rot*Math.PI/180);g.scale(l.sx,l.sy);
 if(l.type==='text')drawText(g,l,scale*Math.abs(l.sx));
 else{const c=shown(l,full,scale),w=l.src.width,h=l.src.height;g.imageSmoothingQuality='high';g.drawImage(c,-w/2,-h/2,w,h);if(full&&c!==l.src)free(c)}}
function flatten(k=1,white){const c=mk(doc.w*k,doc.h*k),g=c.getContext('2d',{willReadFrequently:k===1});if(white){g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)}g.setTransform(c.width/doc.w,0,0,c.height/doc.h,0,0);bgFill(g);for(const l of doc.layers)drawLayer(g,l,k,k===1);return c}

const AK=['x','y','sx','sy','size','box'],calm=matchMedia('(prefers-reduced-motion:reduce)');
const disp=new Map();let lastT=0,moving=false;
const stateOf=l=>({x:l.x,y:l.y,sx:l.sx,sy:l.sy,rot:l.rot,size:l.size||0,box:l.box||0});
function popIn(l){const d=stateOf(l);d.sx*=.75;d.sy*=.75;disp.set(l.id,d)}
function glide(l,dt){
 let d=disp.get(l.id);if(!d||calm.matches||drawTool()){disp.set(l.id,d=stateOf(l));return l}
 const k=1-Math.exp(-dt/(moving?18:65));let far=false;
 for(const p of AK){const t=l[p]||0,e=t-d[p],eps=p==='sx'||p==='sy'?Math.abs(t)*.002+1e-5:.4;if(Math.abs(e)<eps||(p==='box'&&(!t||!d[p])))d[p]=t;else{d[p]+=e*k;far=true}}
 let a=((l.rot-d.rot)%360+540)%360-180;if(Math.abs(a)<.1)d.rot=l.rot;else{d.rot+=a*k;far=true}
 if(!far)return l;draw();const o={...l,x:d.x,y:d.y,sx:d.sx,sy:d.sy,rot:d.rot};if(l.type==='text'){o.size=d.size;o.box=d.box}return o}
const view=$('#view'),vg=view.getContext('2d');let raf=0,checker=null;
function draw(){if(!raf)raf=requestAnimationFrame(paint)}
function fit(soft){const w=view.clientWidth,h=view.clientHeight,p=18,k=Math.min((w-p*2)/doc.w,(h-p*2)/doc.h),to={s:k,x:(w-doc.w*k)/2,y:(h-doc.h*k)/2};V.fit=true;
 if(soft&&!calm.matches&&!document.hidden&&!document.body.classList.contains('kb'))V.to=to;else{V.to=null;Object.assign(V,to)}draw()}
function settle(){if(V.to){Object.assign(V,V.to);V.to=null}}
function easeView(dt){const t=V.to;if(!t)return;const k=1-Math.exp(-dt/60);for(const n of ['s','x','y'])V[n]+=(t[n]-V[n])*k;if(Math.abs(t.s/V.s-1)<.002&&Math.abs(t.x-V.x)<.5&&Math.abs(t.y-V.y)<.5)settle();draw()}
function paint(){
 raf=0;if(!doc)return;const now=performance.now(),dt=Math.min(50,Math.max(8,now-lastT));lastT=now;const W=Math.round(view.clientWidth*DPR),H=Math.round(view.clientHeight*DPR);if(!W||!H)return;
 if(view.width!==W||view.height!==H){view.width=W;view.height=H}easeView(dt);
 const g=vg,s=V.s*DPR;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
 g.save();g.beginPath();g.rect(V.x*DPR,V.y*DPR,doc.w*s,doc.h*s);g.clip();
 if(!checker){const c=mk(20,20),q=c.getContext('2d');q.fillStyle='#8a8a8a';q.fillRect(0,0,20,20);q.fillStyle='#a8a8a8';q.fillRect(0,0,10,10);q.fillRect(10,10,10,10);checker=g.createPattern(c,'repeat')}
 g.fillStyle=checker;g.fillRect(0,0,W,H);g.setTransform(s,0,0,s,V.x*DPR,V.y*DPR);bgFill(g);let curD=null;for(const l of doc.layers){const q=glide(l,dt);if(l.id===sel)curD=q;drawLayer(g,q,s,false)}g.restore();
 g.setTransform(DPR,0,0,DPR,0,0);
 if(guides.length){g.strokeStyle='#ff3b8d';g.lineWidth=1;g.beginPath();for(const d of guides){if(d==='x'){const x=V.x+doc.w*V.s/2;g.moveTo(x,V.y);g.lineTo(x,V.y+doc.h*V.s)}else{const y=V.y+doc.h*V.s/2;g.moveTo(V.x,y);g.lineTo(V.x+doc.w*V.s,y)}}g.stroke()}
 if(drop)drawLoupe(g);const l=curD;if(!drop&&l&&l.vis&&!drawTool()&&tool!=='bg'){const H=handles(l);g.lineWidth=1.5;
  g.strokeStyle='#000';g.setLineDash([]);const path=()=>{g.beginPath();H.box.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.stroke()};path();g.strokeStyle='#fff';g.setLineDash([5,4]);path();g.setLineDash([]);
  if(!l.lock)for(const k of ['scale','rot','side'])if(H[k]){const p=H[k];g.fillStyle=k==='scale'?'#d9302f':k==='rot'?'#2b7de0':'#e0a52b';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(p.x,p.y,9,0,7);g.fill();g.stroke()}}
 $('#bZoom').textContent=Math.round(V.s*100)+'%'}
const toScr=p=>({x:p.x*V.s+V.x,y:p.y*V.s+V.y}),toDoc=p=>({x:(p.x-V.x)/V.s,y:(p.y-V.y)/V.s});
function handles(l){const[w,h]=dims(l),M=matrix(l),f=(x,y)=>{const q=M.transformPoint(new DOMPoint(x,y));return toScr(q)};
 const box=[f(-w/2,-h/2),f(w/2,-h/2),f(w/2,h/2),f(-w/2,h/2)],c=toScr(l),W=view.clientWidth,H=view.clientHeight;
 const inn=p=>({x:clamp(p.x,14,W-14),y:clamp(p.y,14,H-14)});
 const mid={x:(box[0].x+box[1].x)/2,y:(box[0].y+box[1].y)/2},d=Math.hypot(mid.x-c.x,mid.y-c.y)||1;
 const out=(p,q,m)=>{const x=p.x-q.x,y=p.y-q.y,n=Math.hypot(x,y)||1;return inn({x:p.x+x/n*m,y:p.y+y/n*m})};
 const r={box,scale:out(box[2],c,14),rot:inn({x:mid.x+(mid.x-c.x)/d*30,y:mid.y+(mid.y-c.y)/d*30})};
 const sw=Math.hypot(box[1].x-box[0].x,box[1].y-box[0].y),sh=Math.hypot(box[2].x-box[1].x,box[2].y-box[1].y);r.small=Math.min(sw,sh)<90;
 if(l.type==='text'&&sh>=56)r.side=out({x:(box[1].x+box[2].x)/2,y:(box[1].y+box[2].y)/2},c,14);return r}

// ---------- пипетка ----------
let drop=null;
function startDrop(k){const c=flatten(Math.min(.9999,1600/Math.max(doc.w,doc.h))),g=c.getContext('2d');drop={k,tool,sel,w:c.width,h:c.height,c,d:g.getImageData(0,0,c.width,c.height).data,p:null,color:null};toast('Нажми на нужный цвет или веди пальцем по картинке',3500)}
function endDrop(){if(drop){free(drop.c);drop=null;draw()}}
function dropAt(p){const q=toDoc(p),x=Math.floor(q.x/doc.w*drop.w),y=Math.floor(q.y/doc.h*drop.h);drop.p=p;drop.px=[x,y];drop.color=null;
 if(x>=0&&y>=0&&x<drop.w&&y<drop.h){const i=(y*drop.w+x)*4,d=drop.d;if(d[i+3]>127)drop.color='#'+[d[i],d[i+1],d[i+2]].map(v=>v.toString(16).padStart(2,'0')).join('')}draw()}
function takeDrop(){const{k,color:c}=drop;if(!c){drop.p=null;toast('Здесь нет цвета, попробуй в другом месте');draw();return}endDrop();setC(k,c);remember(c);commit();panel();toast('Цвет '+c.toUpperCase()+' взят')}
function drawLoupe(g){const{p,c,px,color}=drop;if(!p)return;const R=46,W=view.clientWidth,x=clamp(p.x,R+6,W-R-6);let y=p.y-R-44;if(y<R+6)y=p.y+R+44;
 g.save();g.beginPath();g.arc(x,y,R,0,7);g.fillStyle='#777';g.fill();g.save();g.clip();g.imageSmoothingEnabled=false;const n=11,z=2*R/n;g.drawImage(c,x-R-(px[0]-5)*z,y-R-(px[1]-5)*z,c.width*z,c.height*z);g.restore();
 g.lineWidth=9;g.strokeStyle=color||'#777';g.stroke();g.beginPath();g.arc(x,y,R+5,0,7);g.lineWidth=2;g.strokeStyle='#fff';g.stroke();g.strokeRect(x-z/2,y-z/2,z,z);g.strokeStyle='#000';g.lineWidth=1;g.strokeRect(x-z/2-1.5,y-z/2-1.5,z+3,z+3);
 g.beginPath();g.arc(p.x,p.y,4,0,7);g.fillStyle=color||'#777';g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();g.restore()}

// ---------- касания ----------
const drawTool=()=>tool==='brush'||tool==='erase';
const ptrs=new Map();let drag=null,pinch=null,prevSel=null,stale=false,refit=false;
const pos=e=>{const r=view.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
const near=(a,b,r=24)=>b&&Math.hypot(a.x-b.x,a.y-b.y)<r;
const inBox=(l,p,px)=>{const[w,h]=dims(l),q=toLocal(l,p),m=px/V.s/Math.abs(l.sx);return Math.abs(q.x)<=w/2+m&&Math.abs(q.y)<=h/2+m};
const under=p=>[...doc.layers].reverse().find(l=>l.vis&&l.lock&&inBox(l,p,0));
const free1=l=>l&&l.vis&&!l.lock;
// какой слой крутить двумя пальцами: выбранный, если пальцы рядом с ним, иначе тот, что под пальцами
// картинка на весь холст ведёт себя как пустое место
const wide=l=>l.type==='img'&&!l.paint&&[[0,0],[1,0],[1,1],[0,1]].every(([x,y])=>inBox(l,{x:doc.w*(.03+x*.94),y:doc.h*(.03+y*.94)},0));
const offDoc=d=>d.x<0||d.y<0||d.x>doc.w||d.y>doc.h;
function pinchTarget(a,b,m){if(drawTool()||drop)return null;
 if(drag&&drag.k==='move'&&drag.moved)return drag.l;
 const prev=doc.layers.find(l=>l.id===prevSel),A=toDoc(a),B=toDoc(b),M=toDoc(m);
 if(free1(prev)&&[A,B,M].some(p=>inBox(prev,p,50)))return prev;
 return hit(M)||hit(A)||hit(B)||null}
function snapMid(l){guides=[];const t=7/V.s;if(Math.abs(l.x-doc.w/2)<t){l.x=doc.w/2;guides.push('x')}if(Math.abs(l.y-doc.h/2)<t){l.y=doc.h/2;guides.push('y')}}
const norm=a=>((a%360)+540)%360-180;
function hit(p){for(let i=doc.layers.length-1;i>=0;i--){const l=doc.layers[i];if(!l.vis||l.lock)continue;const[w,h]=dims(l),q=toLocal(l,p),pad=l.type==='text'?20/V.s/Math.abs(l.sx):0;
 if(Math.abs(q.x)>w/2+pad||Math.abs(q.y)>h/2+pad)continue;
 if(l.type==='img'){const r=Math.max(1,Math.round(8/V.s/Math.abs(l.sx))),x=clamp(Math.round(q.x+w/2)-r,0,w-1),y=clamp(Math.round(q.y+h/2)-r,0,h-1),d=l.src.getContext('2d').getImageData(x,y,Math.min(2*r,w-x)||1,Math.min(2*r,h-y)||1).data;let ok=false;for(let j=3;j<d.length;j+=4)if(d[j]>10){ok=true;break}if(!ok)continue}
 return l}return null}
function paintLayer(){const l=cur(),ok=q=>q&&q.paint&&q.vis&&!q.lock&&q.x===doc.w/2&&q.y===doc.h/2&&q.sx===1&&q.sy===1&&!q.rot&&q.src.width===doc.w&&q.src.height===doc.h;
 if(ok(l))return l;const t=doc.layers[doc.layers.length-1];if(ok(t)){sel=t.id;return t}
 const n=raster(mk(doc.w,doc.h),'Рисунок',{paint:true});doc.layers.push(n);sel=n.id;return n}
function eraseTarget(){const l=cur();if(l&&l.type==='img'&&l.vis)return l;const r=doc.layers.filter(x=>x.type==='img'&&x.vis);if(l&&l.type==='text'){toast('Текст стёркой не стирается. Выбери в «Слоях» картинку или рисунок');return null}
 if(!r.length){toast('Пока нечего стирать');return null}sel=r[r.length-1].id;panel();return cur()}
view.addEventListener('pointerdown',e=>{
 if(!doc)return;e.preventDefault();if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
 try{view.setPointerCapture(e.pointerId)}catch(x){}settle();const p=pos(e);ptrs.set(e.pointerId,p);
 if(ptrs.size===2){const[a,b]=[...ptrs.values()],m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},l=pinchTarget(a,b,m);
  if(l&&drag&&drag.l===l&&drag.moved)drag=null;else cancelDrag();
  pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,m,s:V.s,x:V.x,y:V.y,a:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,turn:0};
  if(l){pinch.l=l;pinch.o=copyL(l);moving=true;if(sel!==l.id){sel=l.id;if(tool==='text'&&l.type!=='text'||tool==='fx'&&l.type==='text')tool='move';stale=true}}
  return}
 if(ptrs.size>2||pinch)return;if(drop){$('#toast').classList.remove('show');drag={k:'drop'};dropAt(p);return}prevSel=sel;const d=toDoc(p);
 if(tool==='brush'){if(set.shape==='fill'){drag={k:'tap',d,f:()=>bucket(d)};return}const l=paintLayer();op={kind:'paint',id:l.id,shape:set.shape,fill:set.fill,color:set.color,size:set.size,alpha:set.alpha/100,pts:[d]};drag={k:'op'};draw();return}
 if(tool==='erase'){if(offDoc(d)&&!hid&&!doc.layers.some(x=>x.type==='img'&&x.vis)){closePanel();return}const l=eraseTarget();if(!l)return;if(set.emode==='wand'){drag={k:'tap',d,f:()=>wand(l,d)};return}op={kind:'erase',id:l.id,shape:'free',color:'#000',size:set.esize,alpha:1,pts:[d]};drag={k:'op'};draw();return}
 const l=cur();
 if(l&&l.vis&&!l.lock){const H=handles(l),c=toScr(l),o=copyL(l);
  const k=(H.small&&inBox(l,d,0)?[]:['scale','rot','side']).filter(k=>near(p,H[k])).sort((a,b)=>Math.hypot(p.x-H[a].x,p.y-H[a].y)-Math.hypot(p.x-H[b].x,p.y-H[b].y))[0];
  if(k)return void(drag={k:k==='side'?'box':k,l,o,w:dims(l)[0],x0:Math.abs(toLocal(l,d).x),d:Math.hypot(p.x-c.x,p.y-c.y)||1})}
 const q=free1(l)&&l.type==='text'&&inBox(l,d,10)?l:hit(d),t=q||under(d),tap=!hid&&(!t||wide(t));
 // касание пустого места закрывает меню (решаем, когда палец отпущен), касание слоя открывает
 if(!tap){const was=sel+hid;sel=t?t.id:null;if(t)hid=false;if(sel+hid!==was){if(t&&tool==='fx'&&t.type==='text')tool='text';else if(t&&tool==='text'&&t.type!=='text')tool='move';stale=true}}
 moving=!!q;drag=q?{k:'move',l:q,o:copyL(q),p:d,at:p,tap}:{k:'pan',p,x:V.x,y:V.y,tap};draw()});
view.addEventListener('pointermove',e=>{
 if(!ptrs.has(e.pointerId))return;const p=pos(e);ptrs.set(e.pointerId,p);
 if(pinch){if(ptrs.size<2)return;const[a,b]=[...ptrs.values()],m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  if(pinch.l){const l=pinch.l,o=pinch.o,k=clamp(Math.hypot(a.x-b.x,a.y-b.y)/pinch.d,.02,50);let t=norm(Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI-pinch.a);
   // поворот включается после 8°, чтобы не крутить случайно
   if(!pinch.turn&&Math.abs(t)>8)pinch.turn=Math.sign(t)*8;t=pinch.turn?t-pinch.turn:0;
   let rot=norm(o.rot+t);for(const q of [-180,-90,0,90,180])if(pinch.turn&&Math.abs(rot-q)<4)rot=q;t=norm(rot-o.rot);
   scaleTo(l,o,k);const kk=l.type==='text'?l.size/o.size:l.sx/o.sx,c=Math.cos(t*Math.PI/180),n=Math.sin(t*Math.PI/180),p0=toDoc(pinch.m),p1=toDoc(m),dx=(o.x-p0.x)*kk,dy=(o.y-p0.y)*kk;
   l.rot=rot;l.x=p1.x+dx*c-dy*n;l.y=p1.y+dx*n+dy*c;snapMid(l);draw();return}
  const s=clamp(pinch.s*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d,.02,20);V.x=m.x-(pinch.m.x-pinch.x)*s/pinch.s;V.y=m.y-(pinch.m.y-pinch.y)*s/pinch.s;V.s=s;V.fit=false;draw();return}
 if(!drag)return;const d=toDoc(p),l=drag.l,o=drag.o;
 if(drag.k==='drop'){if(drop)dropAt(p);return}
 if(drag.k==='op'){if(op.shape==='free')for(const q of (e.getCoalescedEvents&&e.getCoalescedEvents().length?e.getCoalescedEvents():[e]))op.pts.push(toDoc(pos(q)));else op.pts[1]=d}
 else if(drag.k==='move'){if(!drag.moved){if(near(p,drag.at,4))return;drag.moved=true;sel=l.id}l.x=o.x+d.x-drag.p.x;l.y=o.y+d.y-drag.p.y;snapMid(l)}
 else if(drag.k==='scale'){const c=toScr(o),k=Math.max(.02,Math.hypot(p.x-c.x,p.y-c.y)/drag.d);scaleTo(l,o,k)}
 else if(drag.k==='rot'){const c=toScr(o);let a=Math.atan2(p.y-c.y,p.x-c.x)*180/Math.PI+90;for(const t of [-90,0,90,180,270])if(Math.abs(a-t)<4)a=t;l.rot=Math.round(a>180?a-360:a)}
 else if(drag.k==='box'){const q=toLocal(o,d);l.box=Math.max(l.size,drag.w+(Math.abs(q.x)-drag.x0)*2)}
 else if(drag.k==='pan'){if(!drag.moved){if(near(p,drag.p,4))return;drag.moved=true}V.x=drag.x+p.x-drag.p.x;V.y=drag.y+p.y-drag.p.y;V.fit=false}
 draw()});
function scaleTo(l,o,k){if(l.type==='text'){const s=clamp(o.size*k,4,4000);l.size=s;if(o.box)l.box=o.box*l.size/o.size}else{l.sx=o.sx*k;l.sy=o.sy*k}}
function cancelDrag(){if(drop)drop.p=null;if(op){op=null;restore(last);panel()}else if(drag&&drag.l)Object.assign(drag.l,drag.o);drag=null;moving=false;guides=[];draw()}
function up(e){if(!ptrs.delete(e.pointerId))return;if(pinch){const l=pinch.l;
  if(ptrs.size===1){const p=[...ptrs.values()][0];pinch=null;guides=[];if(l){prevSel=l.id;drag={k:'move',l,o:copyL(l),p:toDoc(p),at:p,tail:true}}else drag=null;draw()}return}
 if(!ptrs.size){moving=false;if(stale){stale=false;panel()}if(refit){refit=false;if(doc&&V.fit)fit(true)}}if(!drag)return;const d=drag;drag=null;guides=[];
 if(e.type==='pointercancel'&&!d.tail){drag=d;cancelDrag();return}
 if(d.l&&d.l.type==='text')d.l.size=Math.round(d.l.size*10)/10;
 if(d.k==='drop'){if(drop)takeDrop();return}
 if(d.tap&&!d.moved){closePanel();return}
 if((d.k==='op'||d.k==='tap')&&!hid&&offDoc(d.k==='op'?op.pts[0]:d.d)&&(d.k==='tap'||op.pts.every(q=>near(toScr(q),toScr(op.pts[0]),5)))){if(op){op=null;restore(last)}closePanel();return}
 if(d.k==='op')commitOp();else if(d.k==='tap')busy(d.f);else if(d.k!=='pan'){const n=last;commit();if(last!==n||d.k!=='move')panel()}draw()}
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
view.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e),s=clamp(V.s*Math.exp(-e.deltaY*.002),.02,20);V.x=p.x-(p.x-V.x)*s/V.s;V.y=p.y-(p.y-V.y)*s/V.s;V.s=s;V.fit=false;V.to=null;draw()},{passive:false});
for(const n of ['gesturestart','gesturechange'])document.addEventListener(n,e=>e.preventDefault());
function busy(f){toast('Считаю…',9000);setTimeout(()=>{try{const m=f();$('#toast').classList.remove('show');if(m)toast(m)}catch(x){console.error(x);toast('Не получилось: не хватило памяти')}},30)}
function commitOp(){
 const o=op;op=null;const l=doc.layers.find(x=>x.id===o.id),c=l.src,M=matrix(l).translate(-c.width/2,-c.height/2).inverse(),k=Math.hypot(M.a,M.b);
 const q=o.pts.map(p=>M.transformPoint(new DOMPoint(p.x,p.y)));if(o.shape!=='free'){const a=o.pts[0],b=o.pts[o.pts.length-1];q.push(M.transformPoint(new DOMPoint(a.x,b.y)),M.transformPoint(new DOMPoint(b.x,a.y)))}
 const pad=o.size*k+3;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of q){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y)}
 x0=clamp(Math.floor(x0-pad),0,c.width);y0=clamp(Math.floor(y0-pad),0,c.height);x1=clamp(Math.ceil(x1+pad),0,c.width);y1=clamp(Math.ceil(y1+pad),0,c.height);
 if(x1<=x0||y1<=y0){restore(last);panel();return}
 const g=c.getContext('2d'),d=g.getImageData(x0,y0,x1-x0,y1-y0);g.save();g.setTransform(M);if(o.kind==='erase')g.globalCompositeOperation='destination-out';drawOp(g,o);g.restore();touch(c);commit({c,x:x0,y:y0,d})}
// заливка области близкого цвета; возвращает маску и её границы
function flood(d,w,h,x,y,tol){
 const a=d.data,i0=(y*w+x)*4,R=a[i0],G=a[i0+1],B=a[i0+2],A=a[i0+3],t=tol*tol*3+1,m=new Uint8Array(w*h),st=[x,y];let x0=x,x1=x,y0=y,y1=y;
 const ok=p=>{if(m[p])return false;const i=p*4;if(A<8)return a[i+3]<40;if(a[i+3]<8)return false;const r=a[i]-R,g=a[i+1]-G,b=a[i+2]-B,e=a[i+3]-A;return r*r+g*g+b*b+e*e<=t};
 while(st.length){const yy=st.pop();let xx=st.pop(),r=yy*w;if(!ok(r+xx))continue;while(xx>0&&ok(r+xx-1))xx--;let up=false,dn=false;if(xx<x0)x0=xx;if(yy<y0)y0=yy;if(yy>y1)y1=yy;
  while(xx<w&&ok(r+xx)){m[r+xx]=1;if(yy>0){const q=ok(r-w+xx);if(q&&!up)st.push(xx,yy-1);up=q}if(yy<h-1){const q=ok(r+w+xx);if(q&&!dn)st.push(xx,yy+1);dn=q}xx++}if(xx-1>x1)x1=xx-1}
 return{m,x0:Math.max(0,x0-1),y0:Math.max(0,y0-1),x1:Math.min(w-1,x1+1),y1:Math.min(h-1,y1+1)}}
const edge=(m,w,h,x,y)=>{const p=y*w+x;return(x>0&&m[p-1])||(x<w-1&&m[p+1])||(y>0&&m[p-w])||(y<h-1&&m[p+w])};
function bucket(p){
 const x=Math.floor(p.x),y=Math.floor(p.y),w=doc.w,h=doc.h;if(x<0||y<0||x>=w||y>=h)return;
 const f=flatten(1),r=flood(f.getContext('2d').getImageData(0,0,w,h),w,h,x,y,set.tol);free(f);
 const l=paintLayer(),g=l.src.getContext('2d'),W=r.x1-r.x0+1,H=r.y1-r.y0+1,d=g.getImageData(r.x0,r.y0,W,H),n=new ImageData(new Uint8ClampedArray(d.data),W,H),c=parseInt(set.color.slice(1),16),al=set.alpha/100,C=[c>>16,c>>8&255,c&255];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const X=i+r.x0,Y=j+r.y0;if(!r.m[Y*w+X]&&!edge(r.m,w,h,X,Y))continue;const k=(j*W+i)*4,b=n.data[k+3]/255,o=al+b*(1-al);for(let q=0;q<3;q++)n.data[k+q]=(C[q]*al+n.data[k+q]*b*(1-al))/o;n.data[k+3]=o*255}
 g.putImageData(n,r.x0,r.y0);touch(l.src);commit({c:l.src,x:r.x0,y:r.y0,d});panel()}
function wand(l,p){
 const c=l.src,w=c.width,h=c.height,q=toLocal(l,p),x=Math.floor(q.x+w/2),y=Math.floor(q.y+h/2);if(x<0||y<0||x>=w||y>=h)return 'Нажми на саму картинку';
 const g=c.getContext('2d'),all=g.getImageData(0,0,w,h);if(all.data[(y*w+x)*4+3]<8)return 'Здесь уже прозрачно';
 const r=flood(all,w,h,x,y,set.tol),W=r.x1-r.x0+1,H=r.y1-r.y0+1,d=g.getImageData(r.x0,r.y0,W,H),n=new ImageData(new Uint8ClampedArray(d.data),W,H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const X=i+r.x0,Y=j+r.y0,k=(j*W+i)*4+3;if(r.m[Y*w+X])n.data[k]=0;else if(edge(r.m,w,h,X,Y))n.data[k]*=.45}
 g.putImageData(n,r.x0,r.y0);touch(c);commit({c,x:r.x0,y:r.y0,d});panel()}

// ---------- файлы ----------
function pick(accept,multi){return new Promise(r=>{const f=$('#filePick');f.accept=accept;f.multiple=!!multi;f.value='';f.onchange=()=>r([...f.files]);f.click()})}
async function loadImg(blob,max=12e6){const u=URL.createObjectURL(blob);try{const i=new Image();i.src=u;await i.decode();let w=i.naturalWidth||1000,h=i.naturalHeight||1000;const k=Math.min(1,Math.sqrt(max/(w*h)));const c=mk(w*k,h*k),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(i,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(u)}}
async function addPhotos(fs){for(const f of fs){try{const c=await loadImg(f),k=Math.min(1,doc.w*.7/c.width,doc.h*.7/c.height),l=raster(c,f.name.replace(/\.\w+$/,''),{sx:k,sy:k});doc.layers.push(l);popIn(l);sel=l.id}catch(x){toast('Не удалось открыть '+f.name)}}tool='move';hid=false;commit();panel()}
async function openAsDoc(f){try{const c=await loadImg(f);await saveNow();doc=newDoc(c.width,c.height,300,f.name.replace(/\.\w+$/,''));const l=raster(c,'Фото');doc.layers.push(l);sel=l.id;tool='move';started()}catch(x){console.error(x);toast('Не удалось открыть картинку')}}
async function bgPhoto(f){try{const c=await loadImg(f),k=Math.max(doc.w/c.width,doc.h/c.height),i=doc.layers.findIndex(l=>l.isBg),l=raster(c,'Фон-картинка',{sx:k,sy:k,lock:true,isBg:true});if(i>=0)doc.layers.splice(i,1);doc.layers.unshift(l);commit();panel()}catch(x){toast('Не удалось открыть картинку')}}

// ---------- шрифты ----------
let fonts=[];const SYS=['Georgia','Times New Roman','Palatino','Baskerville','Didot','Helvetica Neue','Arial','Verdana','Trebuchet MS','Avenir Next','Futura','Impact','Copperplate','American Typewriter','Courier New','Snell Roundhand','Zapfino','Marker Felt'];
function covers(f,s){const w=b=>{mctx.font=`100px "${f}", ${b}`;if(hasLS)mctx.letterSpacing='0px';return mctx.measureText(s).width};return Math.abs(w('monospace')-w('serif'))<.5}
const fcache={};function fontInfo(f){return fcache[f]||(fcache[f]={lat:covers(f,'RWil'),cyr:covers(f,'ЖЮлщ')})}
async function regFont(r){const f=new FontFace(r.fam,r.data);await f.load();document.fonts.add(f);fonts.push(r)}
async function addFonts(fs){let ok=0,bad=[];for(const f of fs){try{const r={id:uid(),name:f.name.replace(/\.\w+$/,''),data:await f.arrayBuffer()};r.fam='u_'+r.id;await regFont(r);await db.put('fonts',r);ok++;const l=cur();if(l&&l.type==='text')l.font=r.fam;set.font=r.fam}catch(x){bad.push(f.name)}}
 if(bad.length)toast('Это не шрифт или файл повреждён: '+bad.join(', '),5000);else if(ok)toast(ok>1?`Добавлено шрифтов: ${ok}`:'Шрифт добавлен');commit();draw();panel()}

// ---------- база ----------
const db={open(){return this.p||(this.p=new Promise((r,j)=>{const q=indexedDB.open('cert-editor',1);q.onupgradeneeded=()=>{q.result.createObjectStore('docs',{keyPath:'id'});q.result.createObjectStore('fonts',{keyPath:'id'})};q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)}))},
 async run(s,m,f){const d=await this.open();return new Promise((r,j)=>{const t=d.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>r(q.result);t.onerror=t.onabort=()=>j(t.error)})},
 put(s,v){return this.run(s,'readwrite',o=>o.put(v))},get(s,k){return this.run(s,'readonly',o=>o.get(k))},all(s){return this.run(s,'readonly',o=>o.getAll())},del(s,k){return this.run(s,'readwrite',o=>o.delete(k))}};
const toBlob=(c,t='image/png',q)=>new Promise((r,j)=>c.toBlob(b=>b?r(b):j(new Error('blob')),t,q));
let st=0,dirty=false,saving=null;
function queueSave(){dirty=true;clearTimeout(st);st=setTimeout(()=>saveNow().catch(()=>{}),1800)}
async function saveNow(){
 if(saving)await saving.catch(()=>{});if(!dirty||!doc||op)return;dirty=false;
 saving=(async()=>{const d=doc,s=snap(),layers=[];
  for(const l of s.layers){const o={...l};if(l.src){let b=blobs.get(l.src);if(!b){const v=ver.get(l.src);b=await(await toBlob(l.src)).arrayBuffer();if(ver.get(l.src)===v)blobs.set(l.src,b)}o.src=b}layers.push(o)}
  const t=flatten(Math.min(1,200/Math.max(d.w,d.h))*.999);const thumb=t.toDataURL('image/png');free(t);
  await db.put('docs',{...s,v:2,layers,id:d.id,name:d.name,thumb,at:Date.now()});try{localStorage.lastDoc=d.id}catch(x){}})();
 try{await saving}catch(x){dirty=true;console.error(x);toast('Не удалось сохранить в память телефона: возможно, нет места',5000);throw x}finally{saving=null}}
async function openDoc(id){const r=await db.get('docs',id);if(!r)return false;await saveNow();const layers=[];for(const l of r.layers){if(l.src){const b=l.src;l.src=await loadImg(new Blob([b],{type:'image/png'}),1e9);blobs.set(l.src,b)}if(!r.v&&l.name==='Фото'&&!l.isBg)l.lock=false;layers.push(l)}
 doc={id:r.id,name:r.name,w:r.w,h:r.h,dpi:r.dpi,bg:r.bg,layers};sel=null;tool='move';started(true);return true}
function started(clean){hid=false;V.to=null;endDrop();for(const e of fxc.values())free(e.c);fxc.clear();disp.clear();resetHist();closeModal();V.fit=true;changed();if(clean){clearTimeout(st);dirty=false;try{localStorage.lastDoc=doc.id}catch(x){}}panel();fit()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNow().catch(()=>{})});

// ---------- панели ----------
const SW=['#000000','#ffffff','#d9302f','#8d1717','#c79a3b','#f0d58a','#1f4fa3','#1d7a46','#6b6b70'];
const acts={};
const btn=(a,t,c='',arg='')=>`<button data-a="${a}" data-v="${esc(arg)}" class="${c}">${t}</button>`;
const seg=(a,v,o)=>`<div class="seg">${o.map(([k,t,al])=>`<button data-a="${a}" data-v="${k}" class="${v===k?'on':''}" ${al?`aria-label="${al}"`:''}>${t}</button>`).join('')}</div>`;
const sl=(k,t,v,a,b,s=1)=>`<label class="sl"><span>${t}</span><input type="range" data-s="${k}" min="${a}" max="${b}" step="${s}" value="${v}"><input type="number" inputmode="decimal" data-s="${k}" step="${s}" value="${+(+v).toFixed(2)}" aria-label="${t}"></label>`;
let recent=[];try{recent=JSON.parse(localStorage.recent||'[]').filter(c=>/^#[0-9a-f]{6}$/.test(c))}catch(x){}
function remember(c){c=c.toLowerCase();if(SW.includes(c))return;recent=[c,...recent.filter(x=>x!==c)].slice(0,24);try{localStorage.recent=JSON.stringify(recent)}catch(x){}}
const colors=(k,t,v)=>`<div class="scroll">${t?`<span class="lbl">${t}</span>`:''}<label class="pick"><input type="color" data-c="${k}" value="${v}" aria-label="${t||'Цвет'}"></label><button class="pip ${drop&&drop.k===k?'on':''}" data-a="drop" data-v="${k}" aria-label="Пипетка">${ic('drop')}</button><button class="pip code" data-a="code" data-v="${k}" aria-label="Цвет по коду RGB или CMYK">Код</button>${[...recent,...SW].map(c=>`<button class="sw ${c===v?'on':''}" style="background:${c}" data-a="sw" data-k="${k}" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>`;
const fitSize=l=>Math.round(Math.abs(l.sx)*100);
const common=l=>`<div class="scroll">${btn('dup','Копия')}${btn('center','По центру')}${l.type==='img'?btn('fitin','Вписать')+btn('cover','На весь холст')+btn('flip','Отразить'):''}${btn('lup','Выше')}${btn('ldn','Ниже')}${btn('lock',l.lock?'Открепить':'Закрепить')}${btn('del','Удалить')}</div>`;
const nameOf=l=>l.type==='text'?(l.text.replace(/\s+/g,' ').trim()||'Пустой текст'):l.name;
let hid=false;
function closePanel(){hid=true;if(!drawTool()){tool='move';sel=null}panel()}
function panel(){
 $('#panel').hidden=hid;
 if(drop&&(drop.tool!==tool||drop.sel!==sel))endDrop();
 const l=cur(),p=$('#panel');let h='';
 document.querySelectorAll('#tools button').forEach(b=>b.classList.toggle('on',b.dataset.t===tool));
 if(tool==='move'||tool==='text'){
  if(!l)h=tool==='text'?btn('addtext','+ Добавить текст','primary wide'):`<p class="hint">Одним пальцем двигай текст или картинку. Двумя пальцами увеличивай, уменьшай и поворачивай. Касание пустого места закрывает меню.</p>`;
  else if(l.type==='img')h=(l.lock?'<p class="hint">Слой закреплён. Чтобы двигать его пальцами, нажми «Открепить».</p>':'')+common(l)+sl('scale','Размер, %',fitSize(l),1,300)+sl('rot','Поворот',l.rot,-180,180)+sl('op','Прозрачность',l.op,0,100);
  else{
   const fi=fontInfo(l.font),cy=/[А-яЁё]/.test(l.text)&&!fi.cyr;
   h=seg('tab',tab,[['text','Текст'],['font','Шрифт'],['fmt','Формат'],['col','Цвет'],['pos','Слой']])+(cy?'<p class="warn">В этом шрифте нет русских букв, вместо них показан запасной шрифт.</p>':'');
   if(tab==='text')h+=`<textarea id="ttext" aria-label="Текст">${esc(l.text)}</textarea><div class="row">${btn('addtext','+ Ещё текст')}${btn('dup','Копия')}${btn('del','Удалить')}</div>`;
   if(tab==='font')h+=`${btn('upfont','+ Загрузить свой шрифт','primary wide')}<div class="row">${fonts.map(f=>btn('font',esc(f.name),'font'+(l.font===f.fam?' on':''),f.fam).replace('<button',`<button style='font-family:"${f.fam}",serif'`)).join('')}</div>${fonts.some(f=>f.fam===l.font)?btn('delfont','Удалить этот шрифт'):''}<div class="row">${SYS.filter(f=>fontInfo(f).lat).map(f=>btn('font',f+(fontInfo(f).cyr?'':' (лат.)'),'font'+(l.font===f?' on':''),f).replace('<button',`<button style='font-family:"${f}",serif'`)).join('')}</div>`;
   if(tab==='fmt')h+=sl('size','Кегль',l.size,8,Math.max(400,Math.round(doc.h/3)))+sl('lh','Межстрочный',l.lh,.5,3,.05)+sl('ls','Межбуквенный',l.ls,-15,100)+seg('kase',l.kase,[['none','Как есть'],['up','АБВ'],['low','абв'],['cap','Абв Где']])+`<div class="row"><div class="grow">${seg('align',l.align,['left','center','right'].map((a,i)=>[a,ic(a),['Влево','По центру','Вправо'][i]]))}</div>${btn('tog','<b>Ж</b>',l.bold?'on':'','bold')}${btn('tog','<i>К</i>',l.ital?'on':'','ital')}${btn('tog','<u>Ч</u>',l.under?'on':'','under')}</div>`+sl('box','Ширина блока',Math.round(l.box),0,doc.w)+'<p class="hint">Ширина 0 — без переноса. На крупном тексте это же делает жёлтая точка сбоку.</p>';
   if(tab==='col')h+=colors('color','Цвет',l.color)+`<div class="row">${btn('tog','Градиент',l.grad?'on':'','grad')}</div>`+(l.grad?colors('color2','Второй',l.color2):'')+sl('stroke','Обводка',l.stroke,0,100)+(l.stroke?colors('scolor','Обводка',l.scolor):'')+sl('shadow','Тень',l.shadow,0,100)+sl('op','Прозрачность',l.op,0,100);
   if(tab==='pos')h+=common(l)+sl('rot','Поворот',l.rot,-180,180)+sl('op','Прозрачность',l.op,0,100)}}
 if(tool==='brush')h=seg('shape',set.shape,[['free','Кисть'],['line','Линия'],['rect','Рамка'],['ellipse','Овал'],['fill','Заливка']])+colors('#color','',set.color)+(set.shape==='fill'?sl('#tol','Допуск',set.tol,0,120):sl('#size','Толщина',set.size,1,Math.max(200,Math.round(doc.w/8))))+sl('#alpha','Плотность',set.alpha,5,100)+(set.shape==='rect'||set.shape==='ellipse'?btn('fillshape','Закрасить внутри',set.fill?'on':''):'');
 if(tool==='erase')h=seg('emode',set.emode,[['erase','Стёрка'],['wand','Убрать фон']])+(set.emode==='erase'?sl('#esize','Размер',set.esize,2,Math.max(300,Math.round(doc.w/5))):'<p class="hint">Нажми на фон картинки: одинаковый цвет станет прозрачным. Если убралось лишнее, отмени и уменьши допуск.</p>'+sl('#tol','Допуск',set.tol,0,120))+`<p class="hint">Слой: ${l&&l.type==='img'?esc(nameOf(l)):'верхняя картинка или рисунок'}</p>`;
 if(tool==='bg'){const b=doc.bg,has=doc.layers.some(x=>x.isBg);h=seg('bgkind',b.kind,[['color','Цвет'],['grad','Градиент'],['none','Прозрачный']])+(b.kind!=='none'?colors('@c1','',b.c1):'')+(b.kind==='grad'?colors('@c2','',b.c2)+sl('@ang','Угол',b.ang,0,360):'')+`<div class="row">${btn('bgphoto',has?'Заменить картинку фона':'Поставить картинку на фон','primary')}${has?btn('bgdel','Убрать картинку'):''}</div>`;
  if(doc.layers.some(x=>x.type==='img'&&!x.isBg&&!x.paint&&Math.abs(x.sx)*x.src.width>=doc.w*.95&&x.sy*x.src.height>=doc.h*.95))h+='<p class="hint">Фон лежит под фотографией. Чтобы он был виден, убери фон самой фотографии: «Стёрка» → «Убрать фон».</p>'}
 if(tool==='fx'){const f=fxTarget();h=f?`<div class="scroll" id="fxs">${PRESETS.map((q,i)=>`<button class="fx ${f.fx.preset===i?'on':''}" data-a="preset" data-v="${i}"><canvas width="124" height="124"></canvas>${q[0]}</button>`).join('')}</div>`+(f.fx.preset?sl('!amount','Сила фильтра',f.fx.amount,0,100):'')+[['br','Яркость',-100],['ct','Контраст',-100],['sat','Насыщенность',-100],['warm','Теплота',-100],['fade','Выцветание',0],['vig','Виньетка',0],['sharp','Резкость',0]].map(([k,t,a])=>sl('!'+k,t,f.fx[k]||0,a,100)).join('')+btn('fxreset','Сбросить всё'):`<p class="hint">Фильтры работают на картинках. Сначала добавь фото.</p>${btn('addphoto','+ Добавить фото','primary')}`}
 if(tool==='layers')h=doc.layers.length?[...doc.layers].reverse().map(x=>`<div class="layer ${x.id===sel?'on':''}" data-id="${x.id}"><button class="nm ${x.vis?'':'off'}" data-a="lsel"><canvas width="72" height="72"></canvas><span>${esc(nameOf(x))}</span></button><button data-a="lup" aria-label="Выше">${ic('up')}</button><button data-a="ldn" aria-label="Ниже">${ic('down')}</button><button data-a="lvis" class="${x.vis?'':'off'}" aria-label="Показать или скрыть">${ic('eye')}</button><button data-a="lock" aria-label="Закрепить">${ic(x.lock?'lock':'unlock')}</button><button data-a="del" aria-label="Удалить">${ic('trash')}</button></div>`).join(''):'<p class="hint">Слоёв пока нет. Добавь текст, фото или рисунок.</p>';
 if(hid){p.innerHTML='';draw();return}
 const keep=p.dataset.k===tool+tab?p.scrollTop:0,fs=$('#fxs'),sx=fs?fs.scrollLeft:0;p.dataset.k=tool+tab;p.innerHTML=h;p.scrollTop=keep;
 if(tool==='fx'&&$('#fxs')){$('#fxs').scrollLeft=sx;thumbs()}
 if(tool==='layers')p.querySelectorAll('.layer').forEach(d=>{const x=doc.layers.find(q=>q.id===d.dataset.id),c=d.querySelector('canvas'),g=c.getContext('2d'),[w,h]=dims(x),k=Math.min(68/w,68/h);g.translate(36,36);g.scale(k,k);x.type==='text'?drawText(g,x,k):g.drawImage(x.src,-w/2,-h/2)});
 draw()}
function fxTarget(){const l=cur();if(l&&l.type==='img'&&!l.paint)return l;const r=doc.layers.filter(x=>x.type==='img'&&!x.paint&&x.vis);if(r.length){sel=r[r.length-1].id;return cur()}return null}
function thumbs(){const l=cur(),b=mk(124,124),g=b.getContext('2d',{willReadFrequently:true}),w=l.src.width,h=l.src.height,s=Math.min(w,h);g.drawImage(l.src,(w-s)/2,(h-s)/2,s,s,0,0,124,124);const d=g.getImageData(0,0,124,124);
 document.querySelectorAll('#fxs canvas').forEach((c,i)=>c.getContext('2d').putImageData(applyFx(new ImageData(new Uint8ClampedArray(d.data),124,124),{preset:i,amount:100}),0,0))}
const lay=e=>{const d=e.closest('.layer');return d?doc.layers.find(x=>x.id===d.dataset.id):cur()};
const done=()=>{commit();panel()};
Object.assign(acts,{
 tab(v){tab=v;panel()},shape(v){set.shape=v;panel()},emode(v){set.emode=v;panel()},fillshape(){set.fill=!set.fill;panel()},
 addtext(){const l=textLayer();const n=doc.layers.filter(x=>x.type==='text').length;l.y+=n%4*l.size*1.4*(n%2?1:-1);doc.layers.push(l);popIn(l);sel=l.id;tool='text';tab='text';done()},
 dup(v,e){const l=lay(e),c=copyL(l);c.id=uid();if(c.src){const s=mk(l.src.width,l.src.height);s.getContext('2d').drawImage(l.src,0,0);c.src=s}c.x+=doc.w*.03;c.y+=doc.h*.03;c.lock=c.isBg=false;doc.layers.splice(doc.layers.indexOf(l)+1,0,c);disp.set(c.id,stateOf(l));sel=c.id;done()},
 del(v,e){const l=lay(e);doc.layers=doc.layers.filter(x=>x!==l);if(sel===l.id)sel=null;done();toast('Удалено. Вернуть можно стрелкой «Отменить»')},
 lup(v,e){mv(lay(e),1)},ldn(v,e){mv(lay(e),-1)},lsel(v,e){sel=lay(e).id;panel()},lvis(v,e){const l=lay(e);l.vis=!l.vis;done()},lock(v,e){const l=lay(e);l.lock=!l.lock;done()},
 center(){const l=cur();l.x=doc.w/2;l.y=doc.h/2;done()},flip(){cur().sx*=-1;done()},
 fitin(){sz(Math.min)},cover(){sz(Math.max)},
 font(v){cur().font=set.font=v;done()},async upfont(){addFonts(await pick('',true))},
 async delfont(){const f=fonts.find(x=>x.fam===cur().font);if(!f||!confirm(`Удалить шрифт «${f.name}»? Тексты с ним переключатся на Georgia.`))return;fonts=fonts.filter(x=>x!==f);await db.del('fonts',f.id);for(const l of doc.layers)if(l.font===f.fam)l.font='Georgia';set.font='Georgia';done()},
 kase(v){cur().kase=v;done()},align(v){cur().align=v;done()},tog(v){const l=cur();l[v]=!l[v];done()},
 code(v){endDrop();codeSheet(v)},
 drop(v){if(drop&&drop.k===v)endDrop();else{endDrop();startDrop(v)}panel()},
 sw(v,e){if(drop)endDrop();setC(e.dataset.k,v);done()},bgkind(v){doc.bg.kind=v;done()},async bgphoto(){const f=await pick('image/*');if(f[0])bgPhoto(f[0])},bgdel(){doc.layers=doc.layers.filter(l=>!l.isBg);done()},
 preset(v){const f=fxTarget().fx;f.preset=+v;f.amount=100;done()},fxreset(){fxTarget().fx={preset:0,amount:100};done()},async addphoto(){addPhotos(await pick('image/*',true))}});
function mv(l,d){const a=doc.layers,i=a.indexOf(l),j=i+d;if(j<0||j>=a.length)return;a.splice(i,1);a.splice(j,0,l);done()}
function sz(f){const l=cur(),k=f(doc.w/l.src.width,doc.h/l.src.height);l.sx=k*Math.sign(l.sx);l.sy=k;l.rot=0;l.x=doc.w/2;l.y=doc.h/2;done()}
function setC(k,v){if(k[0]==='#')set[k.slice(1)]=v;else if(k[0]==='@')doc.bg[k.slice(1)]=v;else cur()[k]=v}
function setS(k,v){if(k[0]==='#')set[k.slice(1)]=v;else if(k[0]==='@')doc.bg[k.slice(1)]=v;else if(k[0]==='!')cur().fx[k.slice(1)]=v;else{const l=cur();if(k==='scale'){v=Math.max(1,v)/100;l.sx=v*Math.sign(l.sx);l.sy=v}else if(k==='box')l.box=v<l.size?0:v;else if(k==='size')scaleTo(l,copyL(l),Math.max(4,v)/l.size);else if(k==='op')l.op=clamp(v,0,100);else if(k==='lh')l.lh=clamp(v,.1,10);else l[k]=v}}
$('#panel').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)acts[b.dataset.a](b.dataset.v,b)});
$('#panel').addEventListener('input',e=>{const t=e.target;if(t.id==='ttext'){cur().text=t.value;draw();return}
 if(t.dataset.c){setC(t.dataset.c,t.value);draw()}
 if(t.dataset.s){const v=parseFloat(String(t.value).replace(',','.'));if(isNaN(v))return;setS(t.dataset.s,v);t.parentNode.querySelectorAll('input').forEach(i=>{if(i!==t)i.value=v});draw()}});
$('#panel').addEventListener('change',e=>{const t=e.target;if(t.id==='ttext'){commit();return}if(t.dataset.c||t.dataset.s){if(t.dataset.c)remember(t.value);commit();if(t.dataset.c||t.type==='number'||['stroke','box'].includes(t.dataset.s))panel()}});

const TOOLS=[['move','Выбор'],['text','Текст'],['photo','Фото'],['brush','Рисовать'],['erase','Стёрка'],['bg','Фон'],['fx','Фильтры'],['layers','Слои']];
$('#tools').innerHTML=TOOLS.map(([k,t])=>`<button data-t="${k}">${ic(k)}${t}</button>`).join('');
$('#tools').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!doc)return;const t=b.dataset.t;if(t===tool&&!hid){closePanel();return}if(t==='photo'){const f=await pick('image/*',true);if(f.length)addPhotos(f);return}
 hid=false;const l=cur();if(t==='text'&&!(l&&l.type==='text')){sel=null;if(!doc.layers.some(x=>x.type==='text')){acts.addtext();return}}tool=t;panel()});
$('#bMenu').innerHTML=ic('menu');$('#bUndo').innerHTML=ic('undo');$('#bRedo').innerHTML=ic('redo');
$('#bUndo').onclick=undo;$('#bRedo').onclick=redo;$('#bZoom').onclick=()=>doc&&fit(true);

// ---------- окна ----------
const modal=$('#modal');
function sheet(t,h,closable=true){modal.hidden=false;modal.innerHTML=`<div class="sheet" role="dialog" aria-label="${esc(t)}"><div class="head"><h2>${t}</h2>${closable?`<button data-close aria-label="Закрыть">${ic('close')}</button>`:''}</div>${h}</div>`;modal.dataset.c=closable?1:''}
function closeModal(){modal.hidden=true;modal.innerHTML=''}
modal.addEventListener('click',e=>{if((e.target===modal&&modal.dataset.c)||e.target.closest('[data-close]'))closeModal()});
const SIZES=[['A4 альбомный','297 × 210 мм',3508,2480],['A4 книжный','210 × 297 мм',2480,3508],['A5 альбомный','210 × 148 мм',2480,1748],['Евро (99 × 210)','210 × 99 мм',2480,1169],['Квадрат','1080 × 1080',1080,1080],['Сторис','1080 × 1920',1080,1920]];
const sizeRow=(w,h)=>`<div class="size"><input id="sw" type="number" inputmode="decimal" value="${w}" aria-label="Ширина"><span>×</span><input id="sh" type="number" inputmode="decimal" value="${h}" aria-label="Высота"><select id="su" aria-label="Единицы"><option value="px">px</option><option value="mm">мм</option></select></div>`;
function wireUnits(){const u=$('#su');u.onchange=()=>{for(const i of [$('#sw'),$('#sh')])i.value=u.value==='mm'?+(i.value/300*25.4).toFixed(1):Math.round(i.value/25.4*300)}}
function readSize(){const k=$('#su').value==='mm'?300/25.4:1,w=Math.round($('#sw').value*k),h=Math.round($('#sh').value*k);if(!(w>=16&&h>=16)){toast('Укажи ширину и высоту');return null}if(w*h>MAXPX||w>8000||h>8000){toast('Слишком большой холст для iPhone. Максимум примерно 4600 × 3400',4500);return null}return[w,h]}
async function menu(){
 if(doc)await saveNow().catch(()=>{});const all=(await db.all('docs').catch(()=>[])).sort((a,b)=>b.at-a.at);
 sheet('Редактор сертификатов',`<button id="mOpen" class="primary wide">Открыть картинку и редактировать</button><h3>Новый холст</h3><div class="grid">${SIZES.map((s,i)=>`<button data-size="${i}">${s[0]}<small>${s[1]}</small></button>`).join('')}</div>${sizeRow(2000,1414)}<button id="mNew" class="wide">Создать в этом размере</button>${all.length?'<h3>Мои работы</h3>':''}${all.map(d=>`<div class="work"><button class="open" data-open="${d.id}"><img src="${d.thumb}" alt=""><span>${esc(d.name)}<br><small class="hint">${d.w} × ${d.h}</small></span></button><button data-copy="${d.id}" aria-label="Сделать копию">${ic('copy')}</button><button data-del="${d.id}" aria-label="Удалить">${ic('trash')}</button></div>`).join('')}`,!!doc);
 wireUnits();const create=async(w,h,n)=>{await saveNow().catch(()=>{});doc=newDoc(w,h,w>=2400||h>=2400||$('#su').value==='mm'?300:150,n);sel=null;tool='move';started()};
 $('#mOpen').onclick=async()=>{const f=await pick('image/*');if(f[0])openAsDoc(f[0])};$('#mNew').onclick=()=>{const s=readSize();if(s)create(...s)};
 modal.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{const s=SIZES[b.dataset.size];create(s[2],s[3],s[0])});
 modal.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>doc&&doc.id===b.dataset.open?closeModal():openDoc(b.dataset.open));
 modal.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{const d=await db.get('docs',b.dataset.copy);d.id=uid();d.name+=' — копия';d.at=Date.now();await db.put('docs',d);menu()});
 modal.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(!confirm('Удалить эту работу навсегда?'))return;const id=b.dataset.del;await db.del('docs',id);if(doc&&doc.id===id){clearTimeout(st);dirty=false;doc=null}menu()})}
$('#bMenu').onclick=menu;
$('#bSize').onclick=()=>{if(!doc)return;sheet('Размер холста',sizeRow(doc.w,doc.h)+`<button id="rScale" class="primary wide">Растянуть вместе с содержимым</button><button id="rCrop" class="wide">Только холст: обрезать или добавить поля</button>`);wireUnits();
 const go=sc=>{const s=readSize();if(!s)return;const[w,h]=s,k=sc?Math.min(w/doc.w,h/doc.h):1,W=doc.w,H=doc.h;for(const l of doc.layers){l.x=(l.x-W/2)*k+w/2;l.y=(l.y-H/2)*k+h/2;if(l.type==='text'){l.size*=k;l.box*=k}else{l.sx*=k;l.sy*=k;if(sc&&l.isBg){const c=Math.max(w/l.src.width,h/l.src.height);l.sx=l.sy=c}}}doc.w=w;doc.h=h;closeModal();disp.clear();done();fit()};
 $('#rScale').onclick=()=>go(true);$('#rCrop').onclick=()=>go(false)};

// ---------- цвет по коду ----------
const getC=k=>k[0]==='#'?set[k.slice(1)]:k[0]==='@'?doc.bg[k.slice(1)]:cur()[k];
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rgbHex=a=>'#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
function rgbCmyk(a){const[r,g,b]=a.map(v=>v/255),k=1-Math.max(r,g,b);return(k===1?[0,0,0,1]:[(1-r-k)/(1-k),(1-g-k)/(1-k),(1-b-k)/(1-k),k]).map(v=>Math.round(v*100))}
const cmykRgb=([c,m,y,k])=>[c,m,y].map(v=>255*(1-v/100)*(1-k/100));
function parseHex(t){t=t.trim().replace(/^#/,'');if(/^[0-9a-f]{3}$/i.test(t))t=[...t].map(c=>c+c).join('');return/^[0-9a-f]{6}$/i.test(t)?'#'+t.toLowerCase():null}
function codeSheet(k){
 let c=getC(k).toLowerCase();const fld=(g,i,t,max)=>`<label>${t}<input class="txt" type="number" inputmode="numeric" min="0" max="${max}" data-g="${g}" data-i="${i}"></label>`;
 sheet('Цвет по коду',`<div class="cprev"></div><h3>RGB, от 0 до 255</h3><div class="codes">${['R','G','B'].map((t,i)=>fld('rgb',i,t,255)).join('')}</div><h3>CMYK, в процентах</h3><div class="codes">${['C','M','Y','K'].map((t,i)=>fld('cmyk',i,t,100)).join('')}</div><h3>HEX</h3><input class="txt" id="cHex" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="7" aria-label="HEX"><button class="primary wide" id="cOk">Применить и добавить в образцы</button><button class="wide" id="cDel">Убрать из образцов</button><p class="hint">CMYK пересчитывается в экранный цвет. На печати оттенок может немного отличаться.</p>`);
 const q=g=>[...modal.querySelectorAll(`[data-g="${g}"]`)],fill=skip=>{if(skip!=='rgb')q('rgb').forEach((e,i)=>e.value=hexRgb(c)[i]);if(skip!=='cmyk')q('cmyk').forEach((e,i)=>e.value=rgbCmyk(hexRgb(c))[i]);if(skip!=='hex')$('#cHex').value=c.toUpperCase();modal.querySelector('.cprev').style.background=c;$('#cDel').hidden=!recent.includes(c)};
 const num=e=>clamp(parseFloat(String(e.value).replace(',','.'))||0,0,+e.max);
 for(const g of ['rgb','cmyk'])q(g).forEach(e=>{e.onfocus=()=>e.select();e.oninput=()=>{const v=q(g).map(num);c=rgbHex(g==='rgb'?v:cmykRgb(v));fill(g)};e.onchange=()=>{e.value=Math.round(num(e))}});
 $('#cHex').oninput=e=>{const h=parseHex(e.target.value);if(h){c=h;fill('hex')}};
 $('#cOk').onclick=()=>{if(!parseHex($('#cHex').value)){toast('HEX — это 6 знаков, например D9302F');return}setC(k,c);remember(c);commit();closeModal();panel()};
 $('#cDel').onclick=()=>{recent=recent.filter(x=>x!==c);try{localStorage.recent=JSON.stringify(recent)}catch(x){}$('#cDel').hidden=true;panel();toast('Образец убран')};
 fill()}

// ---------- экспорт ----------
async function pdf(c){const j=new Uint8Array(await(await toBlob(c,'image/jpeg',.95)).arrayBuffer()),e=new TextEncoder(),W=(doc.w*72/doc.dpi).toFixed(2),H=(doc.h*72/doc.dpi).toFixed(2),s=`q ${W} 0 0 ${H} 0 0 cm /I Do Q`,parts=[],off=[];let n=0;const add=x=>{const b=typeof x==='string'?e.encode(x):x;parts.push(b);n+=b.length},ob=(i,x)=>{off[i]=n;add(`${i} 0 obj\n${x}\nendobj\n`)};
 add('%PDF-1.4\n');ob(1,'<</Type/Catalog/Pages 2 0 R>>');ob(2,'<</Type/Pages/Kids[3 0 R]/Count 1>>');ob(3,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`);ob(4,`<</Length ${s.length}>>stream\n${s}\nendstream`);
 off[5]=n;add(`5 0 obj\n<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`);add(j);add('\nendstream\nendobj\n');const x=n;add(`xref\n0 6\n0000000000 65535 f \n${off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}
async function makeFile(t){const c=flatten(1,t!=='png');try{const b=t==='pdf'?await pdf(c):await toBlob(c,t==='png'?'image/png':'image/jpeg',.95),n=(doc.name||'Сертификат').replace(/[\/\\:*?"<>|]/g,' ').trim()||'Сертификат';return new File([b],`${n}.${t}`,{type:b.type})}finally{free(c)}}
let fmt='png',outUrl=null;
async function save(){if(!doc)return;if(document.activeElement)document.activeElement.blur();
 sheet('Сохранить',`<label><span class="hint">Название</span><input class="txt" id="sName" value="${esc(doc.name)}"></label><div class="seg">${[['png','PNG'],['jpg','JPG'],['pdf','PDF для печати']].map(f=>`<button data-f="${f[0]}" class="${fmt===f[0]?'on':''}">${f[1]}</button>`).join('')}</div><img class="prev" alt="Готовый сертификат"><p class="hint" id="sInfo">Готовлю файл…</p><button class="primary wide" id="sShare" disabled>Поделиться или сохранить в Фото</button><button class="wide" id="sDown" disabled>Скачать файл</button>`);
 let file=null,turn=0;const t=flatten(Math.min(.999,700/Math.max(doc.w,doc.h)));modal.querySelector('.prev').src=t.toDataURL();free(t);
 const build=async()=>{const my=++turn;file=null;$('#sShare').disabled=$('#sDown').disabled=true;$('#sInfo').textContent='Готовлю файл…';await new Promise(r=>setTimeout(r,60));try{const f=await makeFile(fmt);if(my!==turn||!$('#sInfo'))return;file=f;const can=!!(navigator.canShare&&navigator.canShare({files:[f]}));$('#sShare').hidden=!can;$('#sShare').disabled=$('#sDown').disabled=false;$('#sDown').classList.toggle('primary',!can);$('#sInfo').textContent=`${doc.w} × ${doc.h}, ${(f.size/1048576).toFixed(1)} МБ`+(fmt==='png'?'. Прозрачность сохраняется.':fmt==='pdf'?`. Лист ${Math.round(doc.w/doc.dpi*25.4)} × ${Math.round(doc.h/doc.dpi*25.4)} мм.`:'')}catch(x){console.error(x);if($('#sInfo'))$('#sInfo').textContent='Не получилось подготовить файл: не хватило памяти. Уменьши размер холста.'}};
 modal.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{fmt=b.dataset.f;modal.querySelectorAll('[data-f]').forEach(x=>x.classList.toggle('on',x===b));build()});
 $('#sName').onchange=e=>{doc.name=e.target.value.trim()||'Сертификат';queueSave();build()};
 $('#sShare').onclick=()=>navigator.share({files:[file]}).catch(x=>{if(x.name!=='AbortError')toast('Не получилось поделиться, попробуй «Скачать файл»')});
 $('#sDown').onclick=()=>{if(outUrl)URL.revokeObjectURL(outUrl);outUrl=URL.createObjectURL(file);const a=document.createElement('a');a.href=outUrl;a.download=file.name;a.click()};build()}
$('#bSave').onclick=()=>{if(!doc)return;endDrop();panel();save()};

// ---------- запуск ----------
function vh(){const v=window.visualViewport,kb=v&&window.innerHeight-v.height>140;document.body.classList.toggle('kb',!!kb);document.documentElement.style.setProperty('--vh',kb?v.height+'px':'100dvh');if(kb){window.scrollTo(0,0);const f=document.activeElement;if(f&&f.closest('.sheet'))f.scrollIntoView({block:'center'})}draw()}
if(window.visualViewport)visualViewport.addEventListener('resize',vh);
new ResizeObserver(()=>{if(ptrs.size)refit=true;else if(doc&&V.fit)fit(true);draw()}).observe($('#stage'));
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||!doc||!modal.hidden)return;if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){e.preventDefault();e.shiftKey?redo():undo()}else if((e.key==='Delete'||e.key==='Backspace')&&cur()){e.preventDefault();acts.del('',document.body)}});
(async()=>{changedButtons();try{for(const f of await db.all('fonts'))await regFont(f).catch(()=>{});let id=null;try{id=localStorage.lastDoc}catch(x){}if(id&&await openDoc(id))return}catch(x){console.error(x)}menu()})();
function changedButtons(){$('#bUndo').disabled=$('#bRedo').disabled=true}
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
