// J’y étais · Six vues. A device-only film. Receives decoded pixels,
// public place names and newly typed lines, never an album record or private URL.
(function(root){
 "use strict";
 const Cinema=root?.BEAM_TRIP_CINEMA||(typeof require==="function"?require("./trip-cinema.js"):null);
 const W=720,H=1280,FPS=24,DURATION=20000,MAX=6;
 const INK="#123f35",PAPER="#fcf8ed",GOLD="#f8c875",RUST="#934726";
 const SERIF='Georgia, "Times New Roman", serif', SANS='Poppins, system-ui, sans-serif';
 const clamp=v=>Math.min(1,Math.max(0,v));
 const clean=(s,n=84)=>Array.from(String(s||"").replace(/\s+/gu," ").trim()).slice(0,n).join("");
 function selection(count){
  const n=Math.min(MAX,count);
  return Array.from({length:n},(_,i)=>Math.round(i*(count-1)/Math.max(1,n-1)));
 }
 function font(ctx,size,serif=false,italic=false){
  ctx.font=(italic?"italic ":"")+(serif?"400 ":"600 ")+size+"px "+(serif?SERIF:SANS);
 }
 // Fit whole words first, then break a single very long word safely.
 function fit(ctx,value,width,maxSize,minSize,maxLines,italic,height=Infinity){
  const text=clean(value);
  for(let size=maxSize;size>=minSize;size-=2){
   font(ctx,size,true,italic);
   const lines=[];let line="";
   for(const word of text.split(" ")){
    const test=line?line+" "+word:word;
    if(ctx.measureText(test).width<=width){line=test;continue}
    if(line)lines.push(line);
    line="";
    for(const c of word){
     if(line&&ctx.measureText(line+c).width>width){lines.push(line);line=""}
     line+=c;
    }
   }
   if(line)lines.push(line);
   if((lines.length<=maxLines&&size*((lines.length-1)*1.08+.82)<=height)||size-2<minSize){
    if(lines.length>maxLines){
     const chars=Array.from(lines[maxLines-1]);
     while(chars.length&&ctx.measureText(chars.join("")+"…").width>width)chars.pop();
     lines[maxLines-1]=chars.join("")+"…";lines.length=maxLines;
    }
    return {lines,size};
   }
  }
 }
 function small(ctx,text,x,y,width,color,size=21,spacing=3){
  font(ctx,size);ctx.fillStyle=color;
  const letters=Array.from(clean(text).toLocaleUpperCase("fr"));
  let used=0;
  for(let i=0;i<letters.length;i++){
   const step=ctx.measureText(letters[i]).width+spacing;
   if(used+step>width-(i===letters.length-1?0:size+spacing)){ctx.fillText("…",x+used,y);break}
   ctx.fillText(letters[i],x+used,y);used+=step;
  }
 }
 function sun(ctx,x,y,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,32,Math.PI,2*Math.PI);ctx.fill();
  for(let i=0;i<3;i++){const half=31-i*7;ctx.fillRect(x-half,y+7+i*8,half*2,3)}
 }
 function title(ctx,value,x,base,width,max,min,count,color,italic=false,room=169){
  let {lines,size}=fit(ctx,value,width,max,min,count,italic);
  // Keep each line within the space between the picture and the footer.
  const cap=Math.floor(room/(.8+(lines.length-1)*1.06));
  if(size>cap)({lines,size}=fit(ctx,value,width,cap,min,count,italic));
  font(ctx,size,true,italic);ctx.fillStyle=color;
  lines.forEach((line,i)=>ctx.fillText(line,x,base-(lines.length-1-i)*size*1.06));
 }
 function photo(ctx,img,x,y,w,h,p,reverse,whole){
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  if(whole||iw<w||ih<h){
   const fit=Math.min(w/iw,h/ih),dw=iw*fit,dh=ih*fit;
   ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
   return;
  }
  const motion=reverse?1-p:p;
  const scale=Math.max(w/iw,h/ih)*(1+.045*motion);
  const dw=w/scale,dh=h/scale;
  const sx=(iw-dw)*(.47+.06*motion),sy=(ih-dh)*(.39+.09*motion);
  ctx.drawImage(img,sx,sy,dw,dh,x,y,w,h);
 }
 function signature(ctx,index,n,ink,accent,p){
  const w=195/n;
  for(let j=0;j<n;j++){
   ctx.globalAlpha=j<index?1:.3;
   ctx.fillStyle=ink;ctx.fillRect(48+j*w,1174,w-6,3);
   if(j===index){ctx.fillStyle=accent;ctx.globalAlpha=1;ctx.fillRect(48+j*w,1173,(w-6)*p,5)}
  }
  ctx.globalAlpha=1;ctx.textAlign="right";ctx.fillStyle=ink;
  font(ctx,29);ctx.fillText("J’y étais",672,1186);ctx.textAlign="start";
 }
 function scene(ctx,film,i,p){
  const n=film.photos.length,pic=film.photos[i],line=clean(film.lines?.[i]);
  const place=clean(film.place,60),country=clean(film.country,55);
  const ratio=(pic.naturalWidth||pic.width)/(pic.naturalHeight||pic.height);
  const first=i===0,last=i===n-1,dark=first||last||i===3;
  const paper=dark?INK:PAPER,ink=dark?PAPER:INK,accent=dark?GOLD:RUST;
  const motion=film.still ? .5 : (1-Math.cos(p*Math.PI))/2;
  ctx.save();ctx.globalAlpha=1;ctx.textBaseline="alphabetic";ctx.textAlign="start";
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
  const pos=String(i+1).padStart(2,"0")+"   /   "+String(n).padStart(2,"0");
  if(first||last){
   // A wide photograph keeps its horizon. A vertical one fills the opening page.
   const h=Math.round(Math.min(825,W/ratio*1.14));
   const y=Math.round((825-h)*.62);
   if(y>118){
    small(ctx,pos,48,Math.min(y-34,122),166,accent,22,1.4);
    if(first&&line&&place!==country)small(ctx,place,218,Math.min(y-34,122),454,ink,20,2.8);
    if(last&&place!==country)small(ctx,country,218,Math.min(y-34,122),454,ink,20,2.8);
   }
   photo(ctx,pic,0,y,W,h,motion,last,film.whole);
   const label=first?(country||place):place;
   const date=first&&film.showDates?clean(film.dates,55):"";
   if(!first||line||place!==country)small(ctx,label,48,890,518,accent);
   sun(ctx,632,883,accent);
   const text=line||(first?place||country:"J’y étais.");
   const big=Array.from(text).length<16;
   title(ctx,text,46,date?1050:1096,626,big?104:68,date?34:38,3,ink,last,date?128:169);
   if(date){font(ctx,26);ctx.fillStyle=PAPER;ctx.fillText(date,49,1110,620)}
  }else{
   small(ctx,pos,48,119,166,accent,22,1.4);
   small(ctx,place,218,119,454,ink,20,2.8);
   // Alternate a framed print and an edge-to-edge spread. A short user line
   // reserves its own paper margin and never covers a face.
   const inset=i%2===1?44:0,w=W-inset*2;
   const space=line?738:945,h=Math.round(Math.min(space,w/ratio*1.19));
   const y=Math.round(166+(space-h)*(line ? .62 : .5));
   photo(ctx,pic,inset,y,w,h,motion,i%2===1,film.whole);
   if(line){
    const base=Math.min(1092,y+h+214);
    title(ctx,line,46,base,628,60,40,3,ink,i%2===0||dark);
   }else if(h<780){
    sun(ctx,360,Math.min(1060,y+h+94),accent);
   }
  }
  signature(ctx,i,n,ink,accent,p);ctx.restore();
 }
 // Each page has its own clock. Blend adjacent pages very briefly at the cut.
 function painter(canvas,film,makeCanvas){
  const n=film.photos.length;
  if(n<2||n>MAX)throw Error("Sélectionnez de 2 à 6 photos.");
  canvas.width=W;canvas.height=H;
  if(film.style==="cinema"&&Cinema){
   return Cinema.cinema(canvas,film,makeCanvas,{duration:DURATION,fit,font});
  }
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw Error("Aperçu indisponible");
  let buffer=null;
  const length=DURATION/n,blend=Math.min(420,length*.12);
  function paint(ms){
   const t=clamp(ms/DURATION)*DURATION;
   const i=Math.min(n-1,Math.floor(t/length)),elapsed=t-i*length;
   scene(ctx,film,i,elapsed/length);
   if(!film.still&&i<n-1&&length-elapsed<blend){
    if(!buffer){buffer=makeCanvas();buffer.width=W;buffer.height=H}
    scene(buffer.getContext("2d",{alpha:false}),film,i+1,0);
    ctx.globalAlpha=.5+.5*Math.cos(Math.PI*(length-elapsed)/blend);
    ctx.drawImage(buffer,0,0);ctx.globalAlpha=1;
   }
  }
  const cues=film.photos.slice(1).map((_,i)=>(i+1)*length);
  return {paint,cues,dispose(){if(buffer){buffer.width=buffer.height=0;buffer=null}}};
 }
 const codecs=["video/mp4;codecs=avc1.42E01F","video/mp4;codecs=avc1.42001f","video/mp4",
  "video/webm;codecs=vp8","video/webm"];
 const soundCodecs=["video/mp4;codecs=avc1.42E01F,mp4a.40.2","video/mp4;codecs=avc1,mp4a.40.2",
  "video/webm;codecs=vp8,opus","video/webm;codecs=vp9,opus","video/mp4;codecs=avc1.42E01F,opus"];
 function formats(canvas,audio=false){
  if(!root?.MediaRecorder?.isTypeSupported||!canvas.captureStream)return [];
  return (audio?soundCodecs:codecs).filter(m=>{try{return root.MediaRecorder.isTypeSupported(m)}catch{return false}});
 }
 // Only the chosen synthesized soundtrack can be added. Stop the stream on
 // every exit path, including cancellation, backgrounding and codec errors.
 function record(canvas,renderer,{signal,onTick,sound=null}){
  return new Promise((resolve,reject)=>{
   let stream,recorder,raf=0,timer=0,ended=false,started=0,previous=-100;
   const parts=[];
   function finish(error){
    if(ended)return;
    ended=true;root.cancelAnimationFrame(raf);root.clearTimeout(timer);
    signal.removeEventListener("abort",cancel);
    if(recorder){
     recorder.onstop=recorder.onerror=recorder.ondataavailable=null;
     try{if(recorder.state!=="inactive")recorder.stop()}catch{}
    }
    sound?.stop();
    stream?.getTracks().forEach(track=>track.stop());
    if(error){reject(error);return}
    const type=(parts[0]?.type||recorder.mimeType).split(";")[0];
    if(!parts.length||!["video/mp4","video/webm"].includes(type))return reject(Error("Vidéo indisponible"));
    const blob=new Blob(parts,{type});
    if(blob.size<1024)return reject(Error("Vidéo incomplète"));
    resolve(new File([blob],"jyetais-film."+(type==="video/mp4"?"mp4":"webm"),{type}));
   }
   function cancel(){finish(new DOMException("Annulé","AbortError"))}
   function frame(now){
    if(ended)return;
    try{
     const t=Math.max(0,now-started);
     if(Math.floor(t*FPS/1000)>Math.floor(previous*FPS/1000)||t>=DURATION){
      renderer.paint(t);onTick(clamp(t/DURATION));previous=t;
     }
     if(t<DURATION)raf=root.requestAnimationFrame(frame);
     else recorder.stop();
    }catch(error){finish(error)}
   }
   if(signal.aborted){cancel();return}
   signal.addEventListener("abort",cancel,{once:true});
   try{
    renderer.paint(0);
    stream=canvas.captureStream(FPS);
    if(sound)stream.addTrack(sound.capture());
    for(const mimeType of formats(canvas,!!sound)){
     try{
      recorder=new root.MediaRecorder(stream,{mimeType,videoBitsPerSecond:2800000});
      recorder.ondataavailable=e=>{if(e.data?.size)parts.push(e.data)};
      recorder.onerror=()=>finish(Error("Encodage indisponible"));
      recorder.onstop=()=>finish(previous<DURATION?Error("Film interrompu"):null);
      recorder.start();break;
     }catch{recorder=null}
    }
    if(!recorder)throw Error("Format indisponible");
    sound?.start(0,true);
    started=root.performance.now();
    timer=root.setTimeout(()=>finish(Error("Délai dépassé")),DURATION+7000);
    frame(started);
   }catch(error){finish(error)}
  });
 }
 const api=Object.freeze({W,H,MAX,FPS,DURATION,selection,formats,painter,record});
 if(root)root.BEAM_TRIP_FILM=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
