// J’y étais · A photographic short. Layout, motion and sound cues all share
// the same timeline. Each frame can be painted directly, including after a seek.
(function(root){
 "use strict";
 const W=720,H=1280,LIGHT="#fff9eb",AMBER="#ffcf83";
 const clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>(x=clamp(x),x*x*(3-2*x));
 const out=x=>1-Math.pow(1-clamp(x),3);
 const clean=(s,n=76)=>Array.from(String(s||"").replace(/\s+/gu," ").trim()).slice(0,n).join("");
 const ratio=pic=>(pic.naturalWidth||pic.width)/(pic.naturalHeight||pic.height);
 function plan(film,duration){
  const n=film.photos.length;
  const scenes=film.photos.map((image,i)=>{
   const first=i===0,last=i===n-1,line=clean(film.lines?.[i]);
   const text=line||(first?clean(film.place)||clean(film.country):"");
   const shape=ratio(image);
   const print=!first&&i===n-2;
   const wide=shape>1.065||shape<.43;
   // A single contact sheet between immersive shots for longer albums.
   const strip=!wide&&n>=5&&i===2&&!print&&shape>=.65;
   const weight=2.4+Math.min(1.9,Array.from(text).length*.025)+(first ? .55 : last ? .75 : print ? .55 : 0);
   return {image,first,last,shape,wide,print,strip,text,weight};
  });
  const total=scenes.reduce((sum,s)=>sum+s.weight,0);
  let start=0;
  scenes.forEach((s,i)=>{
   s.start=start;
   s.end=i===n-1?duration:Math.round(start+s.weight*duration/total);
   s.length=s.end-start;
   if(s.print)s.snap=start+Math.round(Math.min(680,s.length*.2));
   start=s.end;
  });
  return scenes;
 }
 function cinema(canvas,film,makeCanvas,{duration,fit,font}){
  const scenes=plan(film,duration);
  const place=clean(film.place,65),country=clean(film.country,55);
  const date=film.showDates?clean(film.dates,55):"";
  const still=!!film.still,whole=!!film.whole;
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw Error("Aperçu indisponible");
  let blend=null;
  const gradient=(g,start,end,color,stops)=>{
   const shade=g.createLinearGradient(0,start,0,end);
   stops.forEach(([u,a])=>shade.addColorStop(u,"rgba("+color+","+a+")"));
   g.fillStyle=shade;g.fillRect(0,Math.min(start,end),W,Math.abs(end-start));
  };
  function fill(g,color){g.fillStyle=color;g.fillRect(0,0,W,H)}
  const labels=new Map();
  function label(g,txt,y,size=23,color=LIGHT,tracking=4,width=580){
   if(!txt)return;
   g.save();font(g,size);g.fillStyle=color;
   // Keep shaping intact for joined scripts. Measure long place names once.
   if("letterSpacing" in g)g.letterSpacing=tracking+"px";
   g.textAlign="center";
   if(!labels.has(txt)){
    let text=txt.toLocaleUpperCase("fr");
    if(g.measureText(text).width>width*1.22){
     const parts=Array.from(text);
     while(parts.length&&g.measureText(parts.join("")+"…").width>width)parts.pop();
     text=parts.join("")+"…";
    }
    labels.set(txt,text);
   }
   g.fillText(labels.get(txt),360,y,width);
   g.restore();
  }
  function typeset(g,s,base,max,width,italic,progress,align="center"){
   if(!s.text)return;
   const m=s.type??(s.type=fit(g,s.text,width,max,36,3,italic,145));
   const step=m.size*1.08;
   const x=align==="center"?360:56;
   g.save();font(g,m.size,true,italic);
   g.textAlign=align;g.fillStyle=LIGHT;
   g.shadowColor="rgba(0,15,10,.42)";g.shadowBlur=6;g.shadowOffsetY=2;
   m.lines.forEach((line,j)=>{
    const k=still?1:out((progress-55*j)/560);
    g.globalAlpha=s.first ? .88+.12*k : k;
    g.fillText(line,x,base-step*(m.lines.length-1-j)+(s.first?12:26)*(1-k),width);
   });
   g.restore();
  }
  // A small sun and horizon finish the title and the end frame.
  function horizon(g,y,u){
   const r=21;
   g.save();g.translate(W/2,y);
   g.strokeStyle=AMBER;g.lineWidth=2.5;
   g.beginPath();g.arc(0,0,r,Math.PI,2*Math.PI);g.stroke();
   for(let j=0;j<3;j++){
    const w=j===0?50+38*ease(u):24-j*6;
    g.beginPath();g.moveTo(-w,3+j*7);g.lineTo(w,3+j*7);g.stroke();
   }
   g.restore();
  }
  function cover(g,img,w,h,z=1,pan=.5){
   const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
   const scale=Math.max(w/iw,h/ih)*z;
   const sw=w/scale,sh=h/scale;
   g.drawImage(img,(iw-sw)*pan,(ih-sh)*.38,sw,sh,0,0,w,h);
  }
  function backdrop(g,s){
   // A tiny colour study of this same image extends a landscape into the margins.
   if(!s.palette){
    const c=makeCanvas();c.width=6;c.height=10;
    c.getContext("2d").drawImage(s.image,0,0,6,10);
    s.palette=c;
   }
   g.drawImage(s.palette,0,0,W,H);
   fill(g,"rgba(5,25,21,.56)");
   gradient(g,595,H,"4,16,14",[[0,0],[.68,.64],[1,.9]]);
  }
  function inset(g,s,center,maxWidth,maxHeight){
   const w=Math.min(maxWidth,maxHeight*s.shape),h=w/s.shape;
   g.drawImage(s.image,(W-w)/2,center-h/2,w,h);
  }
  function strip(g,s,i,p){
   fill(g,"#091b17");
   const height=Math.min(760,622/s.shape),width=height*s.shape;
   const y=(s.text?470:640)-height/2;
   const x=(W-width)/2+(still?0:14*(.5-p));
   for(let j=-1;j<=1;j++){
    const dx=x+j*(width+16);
    if(j){
     if(whole)continue;
     g.save();g.translate(dx,y);g.globalAlpha=.66;
     cover(g,scenes[i+j].image,width,height);
     g.restore();
    }else g.drawImage(s.image,dx,y,width,height);
   }
   const edge=y+height;
   g.fillStyle=AMBER;g.font="600 19px Poppins, system-ui, sans-serif";
   g.textAlign="left";g.fillText(String(i+1).padStart(2,"0")+" A",46,edge+41);
   g.fillRect(108,edge+30,22,2);
   g.beginPath();g.moveTo(130,edge+26);g.lineTo(140,edge+31);g.lineTo(130,edge+36);g.fill();
   g.textAlign="right";g.fillText("JY   "+String(scenes.length).padStart(2,"0"),667,edge+41);
   for(let k=-1;k<14;k++){
    const left=x+8+k*55;
    g.fillStyle="#b4af99";
    g.fillRect(left,y-38,21,20);
   }
  }
  function snapshot(g,s,i,elapsed,p){
   const snap=s.snap-s.start;
   const move=still?1:out((elapsed-snap)/660);
   const width=Math.min(614,736*s.shape),height=width/s.shape;
   const center=s.text?485:610;
   if(!move){
    if(whole||s.wide||s.shape>.8){backdrop(g,s);inset(g,s,center,720,800)}
    else cover(g,s.image,W,H,1.04-.04*p);
    return;
   }
   backdrop(g,s);
   const print=(image,w,h,x,y,angle,front)=>{
    g.save();g.translate(x,y);g.rotate(angle);
    g.fillStyle=front?"#fffbee":"#dbd7c8";
    g.shadowColor="rgba(0,0,0,.36)";g.shadowBlur=24;g.shadowOffsetY=16;
    g.fillRect(-w/2-16,-h/2-16,w+32,h+46);
    g.shadowColor="transparent";g.translate(-w/2,-h/2);
    if(front)g.drawImage(image,0,0,w,h);
    else if(!whole)cover(g,image,w,h);
    g.restore();
   };
   const z=1+(1-move)*(whole||s.wide ? .03 : .37);
   print(scenes[i-1].image,width*.95,height*.98,360-2*move,center-5,.13*move,false);
   print(s.image,width*z,height*z,360,center+46*(1-move),-.051*move,true);
   if(!still&&elapsed-snap<220)fill(g,"rgba(254,234,201,"+.39*(1-ease((elapsed-snap)/220))+")");
  }
  // Reserve the measured title and date area before fitting the entire image.
  // Even a three-line title must stay off a face near the bottom edge.
  const base=date?977:1020;
  function titleInfo(g,s){
   const origin=place&&s.text!==place&&country!==place?[place,country].filter(Boolean).join("  ·  "):country;
   const cap=Array.from(s.text).length<=13?154:82;
   const layout=s.type=fit(g,s.text,614,cap,36,3,false,178);
   const eyebrow=base-((layout.lines.length-1)*1.08+.76)*layout.size-48;
   return {cap,eyebrow,origin:origin!==s.text?origin:""};
  }
  function framed(g,s,u){
   const bottom=s.first?s.title.eyebrow-(s.title.origin?58:0):
    s.last?(s.text?748:942):s.text?894:1220;
   const top=60;
   const sourceWidth=s.image.naturalWidth||s.image.width;
   const landscape=s.shape>1.065;
   const width=landscape?W:704;
   const free=Math.max(0,bottom-top-width/s.shape);
   const center=(top+bottom)/2+(s.first||s.last||s.text?Math.min(104,free*.26):0);
   backdrop(g,s);
   // Reveal a landscape from a closer view only if those pixels exist.
   // Hold the complete horizon before the cut. Small photos stay steady.
   if(landscape){
    const extra=whole||still||s.first||s.last||s.text?0:clamp(sourceWidth/W-1);
    const zoom=1+Math.min(.34,extra)*(1-ease(u/.78));
    inset(g,s,center,W*zoom,bottom-top);
   }else{
    const zoom=sourceWidth<width||still?1:1-.026*(1-u);
    inset(g,s,center,width*zoom,(bottom-top)*zoom);
   }
  }
  function paintScene(g,i,delta){
   const s=scenes[i],edge=s.first||s.last;
   const p=still ? .5 : clamp(delta/s.length);
   const u=still ? .5 : .58*p+.42*ease(p);
   g.save();g.globalAlpha=1;g.textBaseline="alphabetic";g.textAlign="left";
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
   if(s.first&&!s.title)s.title=titleInfo(g,s);
   if(s.print)snapshot(g,s,i,delta,u);
   else if(s.strip)strip(g,s,i,u);
   else if(whole||s.wide||(s.image.naturalWidth||s.image.width)<W||(!edge&&!s.text&&s.shape>.72))framed(g,s,u);
   else if(s.shape>.72){
    // A square print needs its edges. Let the lower part of the photo
    // dissolve into the background instead of cropping it to a narrow 9:16.
    const h=Math.round((s.last?850:s.first?942:890)/s.shape);
    const end=Math.min(h,H);
    fill(g,"#0a1e1b");
    cover(g,s.image,W,end,1+.035*(i%2?1-u:u),.49+.02*u);
    gradient(g,Math.min(end-174,594),end,"10,30,27",[[0,0],[.4,.3],[.72,.81],[1,1]]);
    gradient(g,818,H,"3,15,14",[[0,0],[1,.46]]);
   }else{
    const reverse=i%2===1;
    cover(g,s.image,W,H,1+.07*(reverse?1-u:u),.47+.06*u);
    if(edge||s.text)gradient(g,520,H,"4,20,18",[[0,0],[.26,.18],[.55,.68],[.84,.84],[1,.9]]);
   }
   if(s.first){
    const {origin,eyebrow,cap}=s.title;
    if(origin)label(g,origin,eyebrow,24,AMBER,5);
    typeset(g,s,base,cap,614,false,delta);
    if(date)label(g,date,1056,22,LIGHT,1);
    else horizon(g,1108,still?1:delta/1250);
   }else if(s.last){
    typeset(g,s,937,64,590,true,delta);
    horizon(g,1025,still?1:delta/1250);
    g.fillStyle=LIGHT;g.textAlign="center";
    font(g,54,true);g.fillText("J’y étais",360,1116);
   }else{
    const time=s.print?delta-(s.snap-s.start)+90:delta;
    typeset(g,s,1092,s.print?55:56,602,s.print||s.strip,time,s.print?"center":"left");
   }
   g.restore();
  }
  function paint(ms){
   const t=clamp(ms/duration)*duration;
   const found=scenes.findIndex(s=>s.end>t);
   const i=found<0?scenes.length-1:found;
   const s=scenes[i],next=scenes[i+1],left=s.end-t;
   paintScene(ctx,i,t-s.start);
   if(still||!next)return;
   // Cut straight to the camera, then hold on the last photo a little longer.
   const cross=next.last?540:next.print||next.strip?0:320;
   if(left<cross){
    if(!blend){blend=makeCanvas();blend.width=W;blend.height=H}
    paintScene(blend.getContext("2d",{alpha:false}),i+1,0);
    ctx.globalAlpha=ease(1-left/cross);ctx.drawImage(blend,0,0);ctx.globalAlpha=1;
   }
  }
  const cues=scenes.slice(1).map(s=>s.snap??s.start);
  return {paint,cues,snap:scenes.find(s=>s.snap)?.snap,dispose(){
   for(const c of [blend,...scenes.map(s=>s.palette)])if(c)c.width=c.height=0;
   blend=null;
  }};
 }
 const api=Object.freeze({cinema,plan});
 if(root)root.BEAM_TRIP_CINEMA=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
