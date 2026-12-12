// Фильтры считаются по пикселям: ctx.filter в Safari на iPhone не работает.
const FX0 = {br:0,ct:0,sat:0,warm:0,fade:0,vig:0,sharp:0};
// sh/hi — оттенок теней и светов [r,g,b]
const PRESETS = [
 ['Оригинал',{}],
 ['Сочный',{sat:38,ct:14,br:3}],
 ['Ринг',{ct:34,sat:-18,vig:38,sh:[-4,0,10],hi:[14,4,-8]}],
 ['Драма',{ct:46,sat:-38,br:-4,vig:30}],
 ['Золото',{warm:34,sat:12,ct:8,hi:[18,10,-14]}],
 ['Тёплый',{warm:26,br:5,sat:6}],
 ['Холодный',{warm:-28,ct:8}],
 ['Закат',{warm:20,sat:16,sh:[18,-4,20],hi:[20,4,-12]}],
 ['Кино',{ct:18,sat:-6,sh:[-14,6,20],hi:[20,8,-14],vig:18}],
 ['Винтаж',{fade:34,sat:-22,warm:18,vig:22}],
 ['Плёнка',{fade:22,ct:10,sh:[0,10,8],hi:[10,4,-6]}],
 ['Сепия',{sat:-100,hi:[26,8,-26],sh:[16,4,-12],fade:8}],
 ['Ч/Б',{sat:-100,ct:10}],
 ['Нуар',{sat:-100,ct:55,br:-5,vig:42}],
];
function fxParams(fx){
 const p = PRESETS[fx.preset||0][1], k=(fx.amount??100)/100, o={sh:[0,0,0],hi:[0,0,0]};
 for(const n in FX0) o[n]=(p[n]||0)*k+(fx[n]||0);
 for(const n of ['sh','hi']) if(p[n]) o[n]=p[n].map(v=>v*k);
 return o;
}
const fxActive = fx => !!fx && ((fx.preset||0)>0 || Object.keys(FX0).some(n=>fx[n]));
function applyFx(img, fx){
 const p=fxParams(fx), d=img.data, w=img.width, h=img.height;
 const c=Math.max(-95,Math.min(95,p.ct)), cf=c>=0?1+c/50:1+c/110, lut=[0,1,2].map(ch=>{
  const t=new Float32Array(256);
  for(let i=0;i<256;i++){
   let v=i/255;
   v=p.br>=0? Math.pow(v,1/(1+p.br/60)) : Math.pow(v,1-p.br/60);
   v=(v-.5)*cf+.5;
   v=Math.max(0,Math.min(1,v));
   const l=i/255;
   v+=(p.sh[ch]*(1-l)*(1-l)*1.4+p.hi[ch]*l)/255;
   v+=[1,.12,-1][ch]*p.warm/100*.2*(0.35+l*.65);
   const f=Math.max(0,p.fade)/100; v=v*(1-f*.3)+f*.17;
   t[i]=v*255;
  } return t;});
 const s=Math.max(0,1+p.sat/100), [R,G,B]=lut, vg=Math.max(0,p.vig)/100;
 for(let y=0,i=0;y<h;y++){
  const ny=(y/h-.5)*2;
  for(let x=0;x<w;x++,i+=4){
   if(!d[i+3]) continue;
   // насыщенность до кривых, чтобы тонировка осталась в ч/б
   const a=d[i],b=d[i+1],e=d[i+2],l=a*.299+b*.587+e*.114;
   const q=v=>v<0?0:v>255?255:v|0;
   let r=R[q(l+(a-l)*s)],g=G[q(l+(b-l)*s)],u=B[q(l+(e-l)*s)];
   if(vg){const nx=(x/w-.5)*2, t=nx*nx+ny*ny; if(t>.35){const m=1-vg*Math.min(1,(t-.35)/1.65)*.95; r*=m;g*=m;u*=m;}}
   d[i]=r;d[i+1]=g;d[i+2]=u;
  }
 }
 if(p.sharp>0){
  const k=p.sharp/100*.9, s0=new Uint8ClampedArray(d), W=w*4;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;for(let j=i;j<i+3;j++)d[j]=s0[j]*(1+4*k)-k*(s0[j-4]+s0[j+4]+s0[j-W]+s0[j+W]);}
 }
 return img;
}
