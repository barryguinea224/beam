// Experimental local A5 book engine. No CDN, upload, persistent cache, or browser print.
// Raster pages preserve Unicode and photo framing; text is not selectable in this edition.
(function(root){
"use strict";
const W=1000,H=1419, M=74, CW=W-2*M, B=H-104;
const PT=[148*72/25.4,210*72/25.4], bg="#faf9f5", ink="#202c26", green="#245443", muted="#58665e";
const enc=new TextEncoder();
function pdf(pages){
 if(!pages.length)throw Error("Aucune page.");
 const parts=[],offsets=[0];let size=0;
 const put=v=>{const bytes=typeof v==="string"?enc.encode(v):v;parts.push(bytes);size+=bytes.length};
 const obj=(id,body)=>{offsets[id]=size;put(id+" 0 obj\n");for(const v of body)put(v);put("\nendobj\n")};
 put("%PDF-1.4\n");
 obj(1,["<< /Type /Catalog /Pages 2 0 R >>"]);
 obj(2,["<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+3*i)+" 0 R").join(" ")+"] >>"]);
 for(let i=0;i<pages.length;i++){
  const id=3+i*3,bytes=pages[i];
  if(!(bytes instanceof Uint8Array)||bytes[0]!==255||bytes[1]!==216)throw Error("Page JPEG invalide.");
  const commands="q "+PT[0]+" 0 0 "+PT[1]+" 0 0 cm /Im0 Do Q\n";
  obj(id,["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+PT.join(" ")+"] /Resources << /XObject << /Im0 "+(id+1)+" 0 R >> >> /Contents "+(id+2)+" 0 R >>"]);
  obj(id+1,["<< /Type /XObject /Subtype /Image /Width "+W+" /Height "+H+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>\nstream\n",bytes,"\nendstream"]);
  obj(id+2,["<< /Length "+enc.encode(commands).length+" >>\nstream\n",commands,"endstream"]);
 }
 const start=size,n=3+pages.length*3;
 put("xref\n0 "+n+"\n0000000000 65535 f \n");
 for(let i=1;i<n;i++)put(String(offsets[i]).padStart(10,"0")+" 00000 n \n");
 put("trailer\n<< /Size "+n+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n");
 return new Blob(parts,{type:"application/pdf"});
}
function wrap(ctx,value,max){
 const lines=[];
 for(const para of String(value??"").split(/\r?\n/)){
  let line="";
  for(const word of para.split(/\s+/).filter(Boolean)){
   const next=line?line+" "+word:word;
   if(ctx.measureText(next).width<=max){line=next;continue}
   if(line)lines.push(line);line="";
   for(const char of Array.from(word)){
    if(line&&ctx.measureText(line+char).width>max){lines.push(line);line=""}
    line+=char;
   }
  }
  lines.push(line);
 }
 return lines;
}
async function generate(model,env=root,progress=()=>{}){
 const doc=env.document,life=root.BEAM_TRIP_LIFECYCLE,J=root.BEAM_PERSONAL_JOURNAL,C=root.BEAM_COUNTRIES;
 const asOf=life.today(model.generatedAt||new Date());
 const list=model.trips.filter(x=>life.state(x.trip,asOf)!=="upcoming").slice().sort((a,b)=>a.trip.entry_date.localeCompare(b.trip.entry_date));
 const future=model.trips.filter(x=>life.state(x.trip,asOf)==="upcoming");
 if(!list.length&&!future.length)throw Error("Aucun voyage à exporter.");
 const ensure=()=>{if(model.canExport&&!model.canExport())throw Error("Session expirée.")};
 const pages=[],toc=[];
 const canvas=doc.createElement("canvas");canvas.width=W;canvas.height=H;
 const c=canvas.getContext("2d",{alpha:false});if(!c)throw Error("Canvas indisponible.");
 let y=0,number=0;
 function font(size,family="system-ui",bold=false){c.font=(bold?"600 ":"400 ")+size+"px "+family}
 function write(value,x,top,size=26,color=ink,family="system-ui",bold=false){font(size,family,bold);c.fillStyle=color;c.textBaseline="top";c.fillText(String(value),x,top)}
 function lines(value,size=26,family="system-ui",bold=false,width=CW){font(size,family,bold);return wrap(c,value,width)}
 function start(label=""){ensure();c.fillStyle=bg;c.fillRect(0,0,W,H);y=M;number++;if(label){write(label.toUpperCase(),M,y,19,green,"system-ui",true);y+=54}}
 async function finish(footer=true){
  if(footer){write("J’Y ÉTAIS",M,H-57,15,muted);write(number,W-M-38,H-57,17,muted)}
  const blob=await new Promise(ok=>canvas.toBlob(ok,"image/jpeg",.88));if(!blob)throw Error("Page non générée.");
  if(pages.length>=250)throw Error("Livre trop volumineux : choisissez une période plus courte.");
  pages.push(new Uint8Array(await blob.arrayBuffer()));progress(pages.length);ensure();
 }
 async function paragraph(value,size=28,family="Georgia",color=ink,bold=false,label="Suite du récit"){
  if(!String(value??"").trim())return;
  const step=Math.ceil(size*1.43);
  for(const line of lines(value,size,family,bold)){
   if(y+step>B){await finish();start(label)}
   write(line,M,y,size,color,family,bold);y+=step;
  }
  y+=19;
 }
 async function image(url,x,top,w,h,cover=false){
  if(!url)return;
  ensure();let bitmap;
  try{
   if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url)&&!/^https:\/\//.test(url))throw Error("Photo invalide.");
   const response=await env.fetch(url,{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"});
   if(!response.ok)throw Error("Photo indisponible.");
   const blob=await response.blob();if(!blob.type.startsWith("image/")||blob.size>25000000)throw Error("Photo invalide.");
   bitmap=await env.createImageBitmap(blob);ensure();
   const scale=cover?Math.max(w/bitmap.width,h/bitmap.height):Math.min(w/bitmap.width,h/bitmap.height);
   const iw=bitmap.width*scale,ih=bitmap.height*scale;
   c.save();c.beginPath();c.rect(x,top,w,h);c.clip();c.drawImage(bitmap,x+(w-iw)/2,top+(h-ih)/2,iw,ih);c.restore();
  }finally{bitmap?.close()}
 }
 const title=t=>String(t.title||"").trim()||C.NAMES[t.country_code]||t.country_code;
 const cover=list.find(x=>x.favoritePhoto&&x.photos?.includes(x.favoritePhoto))?.favoritePhoto||list.find(x=>x.photos?.length)?.photos[0];
 try{
  start("J’y étais · Mes voyages, mon histoire");
  await paragraph(J.titleForName(model.name),60,"Georgia",ink,true);
  const years=list.map(x=>x.trip.entry_date.slice(0,4));
  await paragraph(years.length?years[0]+(years[0]===years.at(-1)?"":" — "+years.at(-1)):"Mes prochains voyages",24,"system-ui",muted);
  if(cover)await image(cover,0,y+25,W,H-y-25,false);
  else {c.strokeStyle="#a8b6a7";c.lineWidth=2;c.strokeRect(M,y+65,CW,H-y-180);write("MES VOYAGES",M+24,H-155,20,green,"system-ui",true)}
  await finish(false);
  start("Mon monde");
  await paragraph("Un monde de souvenirs",48,"Georgia",ink,true);
  const codes=new Set(list.flatMap(x=>life.visitedCodes(x.trip,asOf)));
  if(model.mapSvgText&&typeof env.Path2D==="function"){
   const svg=new env.DOMParser().parseFromString(model.mapSvgText,"image/svg+xml");
   const scale=CW/1000;
   c.save();c.translate(M,y+15);c.scale(scale,scale);
   for(const p of svg.querySelectorAll("path[data-country]")){
    const code=p.getAttribute("data-country"),d=p.getAttribute("d");
    if(!/^[A-Z]{2}$/.test(code)||!d||d.length>25000||!/^[a-zA-Z0-9,.\s+\-]+$/.test(d))continue;
    try{const shape=new env.Path2D(d);c.fillStyle=codes.has(code)?"#729882":"#d5ddd5";c.fill(shape);c.strokeStyle=bg;c.lineWidth=.8;c.stroke(shape)}catch{}
   }
   c.strokeStyle="#b17a52";c.lineWidth=2;
   for(const r of root.BEAM_FLIGHT_CONNECTIONS?.routes(model.countryOfResidence,[...codes],model.worldCentroids)||[]){
    c.beginPath();c.moveTo(...r.from);c.quadraticCurveTo(...r.control,...r.to);c.stroke();
   }
   c.restore();y+=445*scale+55;
  }
  const days=list.reduce((n,x)=>n+life.elapsedDays(x.trip,asOf),0);
  await paragraph(codes.size+" pays · "+list.length+" voyages · "+days+" jours",34,"system-ui",green,true);
  await paragraph([...codes].map(code=>C.NAMES[code]||code).sort((a,b)=>a.localeCompare(b,"fr")).join(" · "),25,"system-ui",muted);
  await finish();
  // Reserve the table of contents before chapter output. Its page references
  // are actual logical page numbers, including continuation pages.
  const tocPages=Math.max(1,Math.ceil(list.length/8)),tocIndex=pages.length;
  for(let i=0;i<tocPages;i++){start("Sommaire");await finish()}
  for(const item of list){
   const t=item.trip,v=J.viewTrip(t,item.activities,[],{},[]),heading=title(t);
   toc.push({heading,year:t.entry_date.slice(0,4),page:number+1});
   start(v.country);
   await paragraph(heading,48,"Georgia",ink,true);
   await paragraph([v.entry+" — "+v.exit,v.duration,v.cities,v.purpose].filter(Boolean).join(" · "),24,"system-ui",muted);
   if(v.stops.length)await paragraph("Étapes : "+v.stops.map(s=>s.label).join(" · "),24,"system-ui",muted);
   if(v.companions)await paragraph("Avec "+v.companions,24,"system-ui",muted);
   const photos=(item.photos||[]).map((url,i)=>({url,caption:item.photoCaptions?.[i]||""}));
   const first=photos.findIndex(p=>p.url===item.favoritePhoto);if(first>0)photos.unshift(...photos.splice(first,1));
   if(photos.length){
    const p=photos.shift(),h=Math.min(450,B-y-45);
    if(h<180){await finish();start(v.country+" · Photos")}
    const height=Math.min(450,B-y-45);await image(p.url,M,y,CW,height);y+=height+14;
    await paragraph(p.caption,20,"system-ui",muted);
   }
   for(const [label,value] of [["Compagnie",v.airline],["Hébergement",v.hotel]])if(value)await paragraph(label+" : "+value,23,"system-ui",muted);
   await paragraph(v.memory,28,"Georgia");
   for(const a of v.activities)await paragraph([a.title,a.place,a.date].filter(Boolean).join(" · "),23,"system-ui");
   // Keep another photograph on the chapter page whenever the complete image
   // and its caption fit. Never create a nearly empty gallery for that photo.
   while(photos.length){
    const p=photos[0],caption=lines(p.caption,20,"system-ui"),captionHeight=p.caption?caption.length*29+19:0;
    const available=B-y-captionHeight-14;
    if(available<260)break;
    photos.shift();const h=Math.min(420,available);
    await image(p.url,M,y,CW,h);y+=h+14;
    await paragraph(p.caption,20,"system-ui",muted);
   }
   await finish();
   while(photos.length){
    start(v.country+" · Mes photos");
    const batch=photos.splice(0,Math.min(4,photos.length)),cols=batch.length===1?1:2,rows=Math.ceil(batch.length/cols);
    const gap=20,width=(CW-gap*(cols-1))/cols,height=Math.min(610,(B-y-gap*(rows-1))/rows-95),top=y;
    for(let i=0;i<batch.length;i++){
     const p=batch[i],x=M+(i%cols)*(width+gap),rowTop=top+Math.floor(i/cols)*(height+95+gap);
     await image(p.url,x,rowTop,width,height);
     const caption=lines(p.caption,18,"system-ui",false,width);
     // Long captions are retained in a separate continuation, never clipped.
     if(caption.length<=3)caption.forEach((l,j)=>write(l,x,rowTop+height+8+j*23,18,muted));
    }
    await finish();
    const long=batch.filter(p=>lines(p.caption,18,"system-ui",false,width).length>3);
    if(long.length){start(v.country+" · Légendes");for(const p of long)await paragraph(p.caption,24,"system-ui");await finish()}
   }
  }
  start("À écrire");await paragraph("Mes prochains voyages…",48,"Georgia",ink,true);
  for(const item of future)await paragraph(title(item.trip)+" · "+item.trip.entry_date,25,"system-ui");
  // This is explicitly a page for writing, rather than an unexplained blank.
  c.strokeStyle="#cdd6cb";c.lineWidth=1.5;
  for(let top=Math.max(y+25,250);top<B-125;top+=76){c.beginPath();c.moveTo(M,top);c.lineTo(W-M,top);c.stroke()}
  write("J’y étais by BEAM",M,H-110,24,green,"system-ui",true);await finish(false);
  const last=number;
  for(let i=0;i<tocPages;i++){
   number=tocIndex+i;start("Sommaire");
   await paragraph("Les étapes de mon histoire",44,"Georgia",ink,true);
   for(const t of toc.slice(i*8,i*8+8)){
    const text=t.year+"   "+t.heading;
    const ls=lines(text,24,"system-ui",false,CW-70);
    for(const l of ls){write(l,M,y,24);y+=32}
    write(t.page,W-M-55,y-32,24,green);y+=22;
    if(y>B)throw Error("Sommaire trop long : utilisez le livret imprimable.");
   }
   await finish();pages[tocIndex+i]=pages.pop();
  }
  number=last;ensure();
  return {blob:pdf(pages),pages:pages.length};
 }finally{canvas.width=canvas.height=1}
}
const api=Object.freeze({generate,pdf,wrap});
if(root)root.BEAM_DIRECT_BOOK=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
