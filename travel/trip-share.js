// J'y étais: on-device share IMAGE, never a public URL or server upload.
// Strict allowlist of rendered fields: country, cities, dates, duration, photos.
(function(root){
 "use strict";
 const WIDTH=1080,HEIGHT=1350,STATUS_HEIGHT=1920;
 const FONT="Poppins, system-ui, sans-serif";
 function safeText(value,max=120){return typeof value==="string"?value.trim().replace(/\s+/gu," ").slice(0,max):""}
 function safeTrip(trip,countryName,dates){
  return Object.freeze({
   country:safeText(countryName,80),
   cities:safeText((Array.isArray(trip?.cities)?trip.cities:[]).filter(x=>typeof x==="string").join(", "),140),
   dates:safeText(dates,90),
   days:Number.isInteger(Number(trip?.duration_days))&&Number(trip.duration_days)>=1?
     Number(trip.duration_days):1
  });
 }
 function crop(ctx,img,x,y,w,h){
  const iw=img?.naturalWidth||img?.width||0,ih=img?.naturalHeight||img?.height||0;
  if(!iw||!ih)return false;
  const sw=Math.min(iw,ih*w/h),sh=Math.min(ih,iw*h/w);
  ctx.drawImage(img,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h);return true;
 }
 // Draw the outline inside the 68 x 48 flag area, at 1.5px export scale.
 function drawOutlinedFlag(ctx,flag,x,y,w,h){
  const strokeWidth=1.5,radius=4.5,inset=strokeWidth/2;
  const rect=[x+inset,y+inset,w-strokeWidth,h-strokeWidth];
  ctx.save();ctx.beginPath();ctx.roundRect(...rect,radius);ctx.clip();
  ctx.drawImage(flag,x,y,w,h);
  ctx.restore();
  ctx.beginPath();ctx.roundRect(...rect,radius);
  ctx.lineWidth=strokeWidth;ctx.strokeStyle="#9caaa1";ctx.stroke();
 }
 // Canvas text must fit even with long place names or a single unbroken word.
 function lines(ctx,text,maxWidth,maxLines){
  const chars=Array.from(text),result=[];
  while(chars.length&&result.length<maxLines){
   let n=0;
   while(n<chars.length&&ctx.measureText(chars.slice(0,n+1).join("")).width<=maxWidth)n++;
   if(n===chars.length){result.push(chars.join(""));break}
   if(result.length===maxLines-1){
    while(n>0&&ctx.measureText(chars.slice(0,n).join("")+"…").width>maxWidth)n--;
    result.push(chars.slice(0,n).join("").trimEnd()+"…");break;
   }
   const space=chars.lastIndexOf(" ",n);
   result.push(chars.splice(0,space>0?space:Math.max(1,n)).join(""));
   while(chars[0]===" ")chars.shift();
  }
  return result;
 }
 function landscape(ctx,h){
  // An abstract paper landscape when this country has no bundled illustration.
  ctx.fillStyle="#bbd6d0";ctx.fillRect(0,0,WIDTH,h);
  if(!ctx.arc)return;
  ctx.fillStyle="#ffe1a4";ctx.beginPath();ctx.arc(786,h*.34,98,0,2*Math.PI);ctx.fill();
  for(const [y,left,right,color] of [[.52,.09,.73,"#6b9a85"],[.62,.94,.36,"#376d5d"],[.87,.54,1,"#194d40"]]){
   ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,h*y);
   ctx.bezierCurveTo(424,h*left,617,h*right,WIDTH,h*(y-.05));
   ctx.lineTo(WIDTH,h);ctx.lineTo(0,h);ctx.fill();
  }
 }
 // Preserve the entire selected photo for a status. A small, unfocused copy
 // fills the edges on landscape shots without requesting another image.
 function frame(ctx,img,h){
  const w=img.naturalWidth||img.width,height=img.naturalHeight||img.height;
  if(!w||!height)return;
  ctx.fillStyle="#173a30";ctx.fillRect(0,0,WIDTH,h);
  const matte=root?.document?.createElement("canvas");
  if(matte){
   matte.width=20;matte.height=24;
   const small=matte.getContext("2d");
   if(small){
    crop(small,img,0,0,20,24);
    ctx.save();ctx.globalAlpha=.44;ctx.imageSmoothingEnabled=true;
    ctx.drawImage(matte,-60,-60,WIDTH+120,h+120);ctx.restore();
   }
  }
  const scale=Math.min(WIDTH/w,(h-120)/height),dw=w*scale,dh=height*scale;
  ctx.drawImage(img,(WIDTH-dw)/2,120+(h-120-dh)/2,dw,dh);
 }
 function mosaic(ctx,photos,h){
  const gap=10;
  if(photos.length===1){crop(ctx,photos[0],0,0,WIDTH,h);return}
  const lead=photos.length===2?535:681,side=WIDTH-lead-gap;
  crop(ctx,photos[0],0,0,lead,h);
  const tile=photos.length===2?h:(h-gap)/2;
  photos.slice(1,3).forEach((img,i)=>crop(ctx,img,lead+gap,i*(gap+tile),side,tile));
 }
 // Only allowlisted strings and selected images enter the export.
 function draw(canvas,{country,cities,dates,days,cover=null,photos=[],flag=null,logo=null,format="card",showDates=true,illustration=false}){
  const vertical=format==="status",height=vertical?STATUS_HEIGHT:HEIGHT;
  canvas.width=WIDTH;canvas.height=height;
  const ctx=canvas.getContext("2d");
  if(!ctx)throw new Error("Canvas indisponible.");
  const pictures=[...new Set([cover,...photos].filter(Boolean))].slice(0,3);
  const top=vertical?1210:!pictures.length||illustration?570:776;
  ctx.fillStyle="#faf8f2";ctx.fillRect(0,0,WIDTH,height);
  if(!pictures.length)landscape(ctx,top);
  else if(vertical)frame(ctx,pictures[0],top);
  else mosaic(ctx,pictures,top);
  ctx.fillStyle="#faf8f2";ctx.fillRect(0,top,WIDTH,height-top);
  const city=cities&&cities.localeCompare(country,"fr",{sensitivity:"base"})!==0?cities:"";
  // Flags are drawn in full, including the white edge of a tricolour.
  if(flag)drawOutlinedFlag(ctx,flag,72,top+61,68,48);
  const left=flag?164:72;
  ctx.fillStyle="#365c51";ctx.font="500 37px "+FONT;
  const label=city?country:"Carnet de voyage";
  ctx.fillText(lines(ctx,label,WIDTH-left-72,1)[0]||"",left,top+99);
  ctx.fillStyle="#113e32";
  const destination=city||country;
  let size=90;
  ctx.font="600 "+size+"px "+FONT;
  while(size>62&&ctx.measureText(destination).width>936){
   size-=4;ctx.font="600 "+size+"px "+FONT;
  }
  const titles=lines(ctx,destination,936,2);
  let y=top+225;
  titles.forEach((line,i)=>ctx.fillText(line,72,y+i*78));
  if(titles.length>1)y+=78;
  const duration=days===1?"1 jour":days+" jours";
  ctx.fillStyle="#486057";ctx.font="500 34px system-ui, sans-serif";
  const meta=[showDates&&dates,duration].filter(Boolean).join(" · ");
  ctx.fillText(lines(ctx,meta,936,1)[0]||"",72,y+74);
  const footer=vertical?height-275:height-151;
  ctx.strokeStyle="#b9cbc2";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(72,footer);ctx.lineTo(1008,footer);ctx.stroke();
  if(logo)ctx.drawImage(logo,58,footer+13,260,109);
  else{ctx.fillStyle="#174d3a";ctx.font="600 44px "+FONT;ctx.fillText("J'y étais",72,footer+82)}
  ctx.fillStyle="#527164";ctx.textAlign="right";ctx.font="500 28px "+FONT;
  ctx.fillText("by BEAM",1008,footer+78);ctx.textAlign="start";
  return canvas;
 }
 function toBlob(canvas){
  return new Promise((resolve,reject)=>{
   try{canvas.toBlob(blob=>blob&&blob.type==="image/png"?resolve(blob):reject(new Error("PNG indisponible")),"image/png");}
   catch(error){reject(error)}
  });
 }
 function loadImage(url,ImageCtor=root?.Image){
  return new Promise(resolve=>{
   if(!url||typeof url!=="string"||!ImageCtor){resolve(null);return}
   let completed=false;
   const img=new ImageCtor();
   const finish=value=>{if(completed)return;completed=true;clearTimeout(timeout);img.onload=img.onerror=null;resolve(value)};
   const timeout=setTimeout(()=>finish(null),15000);
   img.referrerPolicy="no-referrer";
   img.crossOrigin="anonymous"; // Private signed Storage must permit CORS for canvas.
   img.onload=()=>finish(img);img.onerror=()=>finish(null);
   img.src=url;
  });
 }
 // Decode once per dialog, and retain at most three distinct user images in memory.
 async function prepare({fields,photoUrls=[],coverUrl,artUrl,flagUrl,logoUrl,loader=loadImage}){
  const urls=[...new Set([coverUrl,...photoUrls].filter(Boolean))].slice(0,3);
  const [flag,logo,...loaded]=await Promise.all([loader(flagUrl),loader(logoUrl),...urls.map(url=>loader(url))]);
  const photos=loaded.filter(Boolean);
  if(urls.length&&!photos.length)throw new Error("Photo indisponible.");
  const cover=photos[0]||(artUrl?await loader(artUrl):null);
  return {...fields,cover,flag,logo,photos,illustration:!photos.length};
 }
 async function render(assets,{format="card",showDates=true,canvas=null}={}){
  const surface=canvas||root?.document?.createElement("canvas");
  if(!surface)throw new Error("Canvas indisponible.");
  const height=format==="status"?STATUS_HEIGHT:HEIGHT;
  try{
   draw(surface,{...assets,format,showDates});
   return {blob:await toBlob(surface),width:WIDTH,height};
  }finally{if(!canvas){surface.width=0;surface.height=0}}
 }
 async function create(options){return render(await prepare(options),options)}
 function makeFile(blob,format="card"){
  return new File([blob],format==="status"?"jyetais-statut.png":"jyetais-voyage.png",{type:"image/png",lastModified:Date.now()});
 }
 const api=Object.freeze({WIDTH,HEIGHT,STATUS_HEIGHT,safeTrip,crop,draw,prepare,render,create,makeFile});
 if(root)root.BEAM_TRIP_SHARE=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
