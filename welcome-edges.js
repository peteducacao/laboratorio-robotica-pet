/* Continuação das bordas da arte aprovada, sem alterar os pixels centrais. */
'use strict';
(()=>{
 const canvas=document.querySelector('.welcome-extension');
 const art=document.querySelector('.welcome-approved-art');
 if(!canvas||!art)return;
 const media=matchMedia('(orientation:landscape) and (pointer:coarse), (orientation:landscape) and (max-width:1100px) and (max-height:700px)');
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 let frame=0,profile=null,source='';
 function edgeProfiles(){
  const strip=document.createElement('canvas');
  strip.width=2;strip.height=art.naturalHeight;
  const ctx=strip.getContext('2d',{willReadFrequently:true});
  if(!ctx)return null;
  const h=strip.height,w=art.naturalWidth;
  ctx.drawImage(art,0,0,1,h,0,0,1,h);
  ctx.drawImage(art,w-1,0,1,h,1,0,1,h);
  return {data:ctx.getImageData(0,0,2,h).data,h};
 }
 function draw(){
  frame=0;
  if(!media.matches||!art.complete||!art.naturalWidth)return;
  const box=canvas.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const scale=Math.min(window.devicePixelRatio||1,2,1600/box.width);
  const w=Math.max(1,Math.round(box.width*scale)),h=Math.max(1,Math.round(box.height*scale));
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  try{
   if(!profile||source!==art.currentSrc){profile=edgeProfiles();source=art.currentSrc}
   if(!profile)return;
   const left=(w-h*art.naturalWidth/art.naturalHeight)/2,right=w-left;
   const pixels=ctx.createImageData(w,h),out=pixels.data;
   const {data,h:sh}=profile;
   for(let y=0;y<h;y++){
    const v=(y+.5)/h;
    for(let x=0;x<w;x++){
     const px=x+.5;
     if(px>=left&&px<=right)continue; // A imagem real, acima deste canvas, permanece intacta.
     const side=px<left?0:1;
     const distance=side?px-right:left-px;
     const d=distance/h;
     // Prolonga circuitos diagonais e arcos luminosos conforme a direção das bordas.
     const top=1-smooth((v-.22)/.15),bottom=smooth((v-.66)/.16);
     const slope=side?(-.35*top+.90*bottom):(-.90*top+.40*bottom);
     const sy=clamp(v+d*slope)*(sh-1);
     const lo=Math.floor(sy),hi=Math.min(sh-1,lo+1),f=sy-lo;
     const a=(lo*2+side)*4,b=(hi*2+side)*4;
     const fade=smooth(d/(.30+.06*bottom));
     const light=Math.pow(v,2.3);
     // Azul-marinho para azul profundo, sem repetir o robô, logotipo ou texto.
     const target=[3+3*light,19+38*light,50+55*light];
     const i=(y*w+x)*4;
     for(let c=0;c<3;c++){
      const edge=data[a+c]*(1-f)+data[b+c]*f;
      out[i+c]=Math.round(edge*(1-fade)+target[c]*fade);
     }
     out[i+3]=255;
    }
   }
   ctx.putImageData(pixels,0,0);
   canvas.dataset.ready='true';
  }catch{delete canvas.dataset.ready}
 }
 function schedule(){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
 art.addEventListener('load',schedule);
 window.addEventListener('resize',schedule,{passive:true});
 if(media.addEventListener)media.addEventListener('change',schedule);
 else media.addListener(schedule);
 if(window.ResizeObserver)new ResizeObserver(schedule).observe(canvas.parentElement);
 schedule();
})();
