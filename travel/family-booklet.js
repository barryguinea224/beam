// Personal family booklet: A5 portrait leaves imposed on an A4 portrait print sheet.
// The A4 landscape spread is rotated clockwise inside each physically portrait page.
(function(root){
"use strict";
const FR=root?.BEAM_FR_ACCORDS||(typeof require==="function"?require("./fr-accords.js"):null);
const COUNTRIES=root?.BEAM_COUNTRIES||(typeof require==="function"?require("./countries.js"):null);
const JOURNAL=root?.BEAM_PERSONAL_JOURNAL||(typeof require==="function"?require("./printable-journal.js"):null);
const LIFE=root?.BEAM_TRIP_LIFECYCLE||(typeof require==="function"?require("./trip-lifecycle.js"):null);
const FLIGHTS=root?.BEAM_FLIGHT_CONNECTIONS||(typeof require==="function"?require("./flight-connections.js"):null);
// The family booklet alone supports all ten stored media items per trip.
const MAX_PHOTOS_PER_TRIP=15,MAX_TOTAL_PHOTOS=60,PRINT_EDGE=1500,PRINT_JPEG_QUALITY=.72;
if(!COUNTRIES||!JOURNAL){if(root)root.BEAM_FAMILY_BOOKLET=null;return;} // Optional print module must never crash the account page.
const node=(parent,tag,cls,value)=>{const e=parent.ownerDocument.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=String(value??"");parent.appendChild(e);return e;};
const svgEl=(doc,tag)=>doc.createElementNS("http://www.w3.org/2000/svg",tag);
function imposedOrder(n){
 if(!Number.isInteger(n)||n<4||n%4)throw Error("Nombre de pages non imposable.");
 const rows=[];
 for(let i=0;i<n/4;i++){
  rows.push(Object.freeze({sheet:i+1,side:"recto",left:n-2*i,right:1+2*i}));
  rows.push(Object.freeze({sheet:i+1,side:"verso",left:2+2*i,right:n-1-2*i}));
 }
 return rows;
}
function splitMemory(value,limit=550){
 const parts=[];let rest=typeof value==="string"?value:"";
 while(rest.length>limit){
  const index=rest.lastIndexOf(" ",limit),n=index>limit/2?index:limit;
  parts.push(rest.slice(0,n));rest=rest.slice(n).trimStart();
 }
 parts.push(rest);return parts;
}
function natural(trip){
 const iso=String(trip.entryISO||"");let month="";
 if(/^\d{4}-\d{2}-\d{2}$/.test(iso)){
  const d=new Date(iso+"T12:00:00Z");
  if(!Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===iso)
   month=d.toLocaleDateString("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"});
 }
 const city=trip.cities?.split(",")[0]||trip.country;
 const oneDay=trip.entryISO===trip.exitISO;
 const when=oneDay?new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(iso+"T12:00:00Z")):month;
 return [when,(oneDay?"Excursion · 1 jour":FR.count(trip.days,"jour"))+" à "+city,trip.purpose].filter(Boolean).join(" · ");
}
function flag(parent,code,big=false){
 if(!COUNTRIES.valid(code))return node(parent,"span",null,"✧");
 const img=node(parent,"img",big?"flag-big":"flag-small");
 img.src="/travel/assets/flags/"+code.toLowerCase()+".svg";img.alt="";
 img.setAttribute("referrerpolicy","no-referrer");return img;
}
function isPrintPhoto(url){
 return typeof url==="string"&&(url.startsWith("https://")||
  /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url)&&url.length<3200000);
}
function privatePhoto(parent,url,alt,cls){
 if(!isPrintPhoto(url))return null;
 const img=node(parent,"img",cls);img.src=url;img.alt=alt;img.loading="eager";img.decoding="async";
 img.setAttribute("referrerpolicy","no-referrer");return img;
}

// Resample ONLY in browser RAM, after checking each signed URL through the existing
// owner/host allowlist. No EXIF survives the new canvas JPEG, no URL is persisted.
// When conversion is unsupported, retain the short-lived signed URL and warn.
async function preparePhotos(pack,env=root){
 if(!env?.document||!env?.fetch||!env?.createImageBitmap) return {
  trips:pack,unoptimized:(pack||[]).reduce((n,p)=>n+(p.photos?.length||0),0)
 };
 const unique=[...new Set(pack.flatMap(p=>(p.photos||[])
   .concat([p.airlinePhoto,p.hotelPhoto]).filter(u=>typeof u==="string"&&u.startsWith("https://"))))];
 const rewritten=new Map();let next=0,unoptimized=0;
 async function worker(){
  while(next<unique.length){
   const url=unique[next++];
   try{
    const response=await env.fetch(url,{mode:"cors",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});
    if(!response.ok)throw Error("Image indisponible");
    const blob=await response.blob();
    if(!blob.type.startsWith("image/")||blob.size>25000000)throw Error("Image non prise en charge");
    const picture=await env.createImageBitmap(blob);
    try{
     const factor=Math.min(1,PRINT_EDGE/Math.max(picture.width,picture.height));
     const canvas=env.document.createElement("canvas");
     canvas.width=Math.max(1,Math.round(picture.width*factor));
     canvas.height=Math.max(1,Math.round(picture.height*factor));
     const ctx=canvas.getContext("2d",{alpha:false});
     if(!ctx)throw Error("Canvas non disponible");
     ctx.fillStyle="#e1e9df";ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.drawImage(picture,0,0,canvas.width,canvas.height);
     let data=canvas.toDataURL("image/jpeg",PRINT_JPEG_QUALITY);
     if(data.length>2000000)data=canvas.toDataURL("image/jpeg",.52);
     if(data.length>3100000)throw Error("Compression insuffisante");
     rewritten.set(url,data);
     canvas.width=canvas.height=1;
    }finally{picture.close?.()}
   }catch{
    // Do not silently omit a private memory when browser CORS/canvas fails.
    // Original token is still temporary and never enters any persistent cache.
    rewritten.set(url,url);unoptimized++;
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(2,unique.length)},()=>worker()));
 return {trips:pack.map(p=>({...p,photos:(p.photos||[]).map(u=>rewritten.get(u)||u),
  favoritePhoto:rewritten.get(p.favoritePhoto)||p.favoritePhoto,
  airlinePhoto:rewritten.get(p.airlinePhoto)||p.airlinePhoto,
  hotelPhoto:rewritten.get(p.hotelPhoto)||p.hotelPhoto})),unoptimized};
}
function preferredMediaQuery(query){
 return query.order("is_favorite",{ascending:false})
  .order("position",{ascending:true})
  .order("created_at",{ascending:true}).limit(MAX_PHOTOS_PER_TRIP);
}
// Whitelist geometry only: copied from the existing local SVG, never injected as HTML.
// Page 1 shows the whole world; page 2 zooms around the residence. The world is
// never cut at a fold: a split at x=500 crossed West Africa and Europe exactly,
// where most journeys from Conakry go, duplicating dots and cutting arcs.
const ZOOM_ASPECT=.86;// map area of an A5 leaf, width / height
function zoomBox(flightModel={}){
 const C=flightModel.centroids||{},pt=code=>FLIGHTS?.point?.(C,code)||null;
 const home=pt(flightModel.residence);
 const dests=[...new Set(flightModel.destinations||[])].map(pt).filter(Boolean);
 let pts=home?[home,...dests.filter(p=>Math.abs(p[0]-home[0])<=220&&Math.abs(p[1]-home[1])<=150)]:dests;
 if(pts.length<2)pts=home?[home,...dests]:dests;
 if(!pts.length)return null;
 let x0=Math.min(...pts.map(p=>p[0]))-30,x1=Math.max(...pts.map(p=>p[0]))+30;
 let y0=Math.min(...pts.map(p=>p[1]))-30,y1=Math.max(...pts.map(p=>p[1]))+30;
 let w=Math.max(200,x1-x0),h=Math.max(170,y1-y0);
 if(w/h>ZOOM_ASPECT)h=w/ZOOM_ASPECT;else w=h*ZOOM_ASPECT;
 if(h>445){h=445;w=Math.min(1000,h*ZOOM_ASPECT)}
 if(w>1000)w=1000;
 const cx=(x0+x1)/2,cy=(y0+y1)/2;
 const x=Math.min(Math.max(0,cx-w/2),1000-w),y=Math.min(Math.max(0,cy-h/2),445-h);
 return [x,y,w,h].map(v=>Number(v.toFixed(1))).join(" ");
}
function world(parent,raw,visited,side,flightModel={}){
 const doc=parent.ownerDocument,box=node(parent,"div","world");
 if(typeof raw!=="string"||raw.length>250000||!doc.defaultView?.DOMParser){
  node(box,"p","fallback","Mon monde");return;
 }
 const parsed=new doc.defaultView.DOMParser().parseFromString(raw,"image/svg+xml");
 if(parsed.documentElement?.localName!=="svg"){node(box,"p","fallback","Mon monde");return}
 const svg=svgEl(doc,"svg");
 const viewBox=side==="west"?"0 0 1000 445":(zoomBox(flightModel)||"0 0 1000 445");
 svg.setAttribute("viewBox",viewBox);
 svg.setAttribute("role","img");svg.setAttribute("aria-label","Carte du monde");
 let count=0;
 for(const p of parsed.documentElement.querySelectorAll("path[data-country]")){
  const code=p.getAttribute("data-country")||"",d=p.getAttribute("d")||"";
  if(!/^[A-Z]{2}$/.test(code)||!COUNTRIES.valid(code)||d.length>25000||!/^[a-zA-Z0-9,.\s+\-]+$/.test(d))continue;
  const copy=svgEl(doc,"path");copy.setAttribute("d",d);copy.setAttribute("data-country",code);
  copy.setAttribute("class",visited.has(code)?"visited":"land");svg.appendChild(copy);count++;
 }
 if(count){
  FLIGHTS?.draw(svg,flightModel.residence,flightModel.destinations,flightModel.centroids,
   {animate:false,scale:Math.max(.25,Number(viewBox.split(" ")[2])/1000)});
  box.appendChild(svg);
 }else node(box,"p","fallback","Mon monde");
}
const CSS="\n*{box-sizing:border-box}\nhtml,body{margin:0;background:#e9ece6;color:#19372b;font:13px/1.45 Georgia,'Times New Roman',serif}\n.toolbar{position:sticky;top:0;z-index:3;background:white;padding:10px;display:flex;align-items:center;gap:11px;flex-wrap:wrap;font:13px/1.4 system-ui,sans-serif}\n.toolbar button,.toolbar select{min-height:43px;padding:8px 12px;border-radius:7px;border:1px solid #2b583f;font:inherit}\n.toolbar button{background:#275039;color:white;font-weight:700}\n.toolbar button:disabled{opacity:.55}\n.toolbar .help{flex:1;min-width:175px;color:#536e5d}\n.stage{display:flex;flex-direction:column;align-items:center;gap:15px;padding:20px 6px}\n.sheet{width:210mm;height:297mm;position:relative;flex:none;background:white;box-shadow:0 4px 18px #283c302b;overflow:hidden}\n.spread{position:absolute;top:0;left:0;width:210mm;height:297mm;display:block}\n.half{width:210mm;height:297mm;position:absolute;top:0;left:0;overflow:visible;break-inside:avoid;page-break-inside:avoid}\n.leaf{width:148.5mm;height:210mm;overflow:hidden;position:absolute;top:0;left:0;transform-origin:0 0;transform:rotate(90deg) translateY(-100%);background:white;display:flex;flex-direction:column}\n.half.right .leaf{transform:translateY(148.5mm) rotate(90deg) translateY(-100%)}\n.inner{position:relative;width:100%;height:100%;padding:11mm 10mm;display:flex;flex-direction:column}\nh1{font-size:25pt;line-height:1.05;margin:7mm 0 3mm;overflow-wrap:anywhere}\nh2{font-size:19pt;line-height:1.1;margin:2mm 0 4mm;overflow-wrap:anywhere}\np{margin:1mm 0 3mm}\nh1,h2,h3,p,blockquote,.natural{text-align:left;text-align-last:left;word-spacing:normal}\n.ey{font:700 9pt system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}\n.subtle{color:#5c7b66}\n.page-number{position:absolute;bottom:4mm;right:7mm;color:#769184;font:9pt system-ui,sans-serif}\n.cover{background:linear-gradient(130deg,#3d674b,#b3c9a2);color:white}\n.feature-frame{position:relative;width:100%;flex:none;min-height:0;overflow:hidden;background:#2a4c3c}\n.cover .feature-frame{height:141mm}\n.photo-leaf .feature-frame{height:150mm}\n.feature-backdrop{position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;filter:blur(16px) brightness(.66);transform:scale(1.03)}\n.feature-frame .cover-photo,.feature-frame .photo-hero{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center;background:transparent}\n.cover .feature-caption,.photo-leaf .feature-caption{position:relative;z-index:1;height:auto;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:1mm;padding:6mm 10mm;background:#234938}\n.cover .feature-caption h1,.photo-leaf .feature-caption h2{margin:2mm 0}\n.cover .subtle{color:#eaf6ea}\n/* No-photo cover: full-page typography instead of an empty 141mm photo area. */\n.cover.no-photo{background:radial-gradient(circle at 70% 22%,#638f72 0%,#315e45 48%,#183d2e 100%)}\n.cover.no-photo .feature-caption{flex:1;justify-content:center;align-items:center;text-align:center;background:transparent;padding:16mm 13mm;gap:4mm}\n.cover.no-photo .feature-caption:before{content:'';display:block;width:34mm;height:34mm;border:1px solid #e3f0e0a0;border-radius:50%;margin:0 auto 8mm}\n.cover.no-photo .feature-caption h1,.cover.no-photo .feature-caption p,.cover.no-photo .feature-caption .ey{text-align:center;text-align-last:center}\n.world-leaf{background:#e9eee5}\n.world-leaf .inner{padding:9mm 5mm}\n.world{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}\n.world svg{width:100%;height:100%}\n.world path.land{fill:#c1d0c5;stroke:white;stroke-width:.5}\n.world path.visited{fill:#7fb196;stroke:white;stroke-width:.6}\n.world-leaf h2{font-size:14pt}\n.photo-leaf{background:linear-gradient(140deg,#2c5a44,#a5b69e);color:white}\n.photo-backdrop{position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;filter:blur(16px) brightness(.66);transform:scale(1.03)}\n.photo-leaf h2{font-size:23pt}\n.photo-leaf .flag-big{width:27mm;height:19mm;object-fit:contain;align-self:flex-end;flex:none}\n.photo-leaf .feature-caption .caption-top{display:flex;align-items:center;justify-content:space-between;gap:3mm}\n.flag-small{width:34px;height:24px;max-width:34px;max-height:24px;object-fit:contain;flex:none}\n.photo-leaf .feature-caption .caption-top .flag-small{width:9mm;height:6.5mm;max-width:9mm;max-height:6.5mm;align-self:flex-end;margin-left:-1.5mm}\n .photo-leaf .feature-caption .caption-top .ey{min-width:0}\n/* Zero-image trip: show a prominent LOCAL flag inside the photo area. */\n.photo-leaf .feature-frame.flag-fallback{display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#e3eee4,#b7d0c1)}\n.photo-leaf .feature-frame.flag-fallback .flag-big{display:block;width:86mm;height:68mm;max-width:86%;max-height:80%;position:static;flex:none;align-self:center;object-fit:contain;background:#fff;border-radius:5mm;padding:4mm;box-shadow:0 4mm 10mm #29493629}\n.story-leaf{background:radial-gradient(ellipse at 42% 45%,#fffdf6 0%,#f6f2e5 100%)}\n.story-leaf .inner{display:flex;flex-direction:column;gap:4mm;padding:10mm 11mm}\n.story-main{min-width:0;display:flex;flex-direction:column;justify-content:flex-start;overflow-wrap:anywhere}\n.story-leaf h2{font-size:18pt}\n.natural{font:10.5pt/1.3 system-ui,sans-serif;color:#4d7059}\n.stay-logistics{display:flex;flex-wrap:wrap;gap:2mm;margin:1mm 0 2mm;min-width:0}\n.stay-logistics-line{display:flex;align-items:center;gap:2mm;flex:1 1 44mm;min-width:0;break-inside:avoid}\n.stay-logistics-line img{width:11mm;height:10mm;object-fit:contain;border-radius:2mm;flex:none;background:#e4eee6}\n.stay-logistics-line span{font:8pt/1.25 system-ui,sans-serif;color:#4d7059;overflow-wrap:anywhere;min-width:0}\nblockquote{font:italic 15pt/1.24 Georgia,serif;white-space:pre-wrap;overflow-wrap:anywhere;margin:3mm 0;padding:2mm 0 2mm 4mm;border-left:2mm solid #a3b79a}\n.story-leaf.dense blockquote{font-size:11pt}\n.moments{font:9pt/1.28 system-ui,sans-serif;margin-top:4mm}\n.moments p{border-top:1px solid #d3ddce;padding-top:1mm}\n.media{display:flex;gap:2mm;min-height:40mm;height:45mm;width:100%;flex:none}\n.media>div{min-width:0;min-height:0;flex:1;overflow:hidden}\n.media>div.has-caption{display:flex;flex-direction:column}\n.media>div.has-caption img{flex:1;min-height:0;height:auto}\n.media .story-note{max-height:9mm;flex:none}\n.media img{width:100%;height:100%;object-fit:contain;object-position:center;background:#dce7de;border-radius:3mm}\n.story-leaf .story-main .flag-small{width:34px;height:24px;max-width:34px;max-height:24px;object-fit:contain;align-self:flex-start;flex:none}\n.media .placeholder .flag-small{width:40px;height:28px;max-width:40px;max-height:28px;object-fit:contain}\n.media .placeholder{gap:3mm}\n.media .placeholder{display:grid;place-items:center;background:#e0e8d7;color:#39583e;border-radius:3mm;text-align:center;padding:3mm}\n.continuation{background:#f8f4eb}\n.continuation blockquote{font-size:12pt}\n.decorative{background:#e9eee1}\n.notes-leaf{background:#f5f0e6}\n.mosaic-leaf{background:#e5eee6}\n.mosaic-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:49mm;gap:3mm;min-height:0}\n.mosaic-grid img{width:100%;height:100%;object-fit:contain;object-position:center;background:#dce7de;border-radius:3mm}\n.photo-leaf.has-caption .feature-frame{height:112mm}\n.photo-note{font:8pt/1.25 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;min-width:0;margin:1mm 0 0}\n.mosaic-frame.has-caption{display:flex;flex-direction:column;min-height:0;overflow:hidden}\n.mosaic-frame.has-caption img{height:31mm;min-height:31mm;flex:none}\n.mosaic-note{font:6.5pt/1.2 system-ui,sans-serif;color:#30533d;overflow-wrap:anywhere;word-break:break-word;min-width:0;max-height:17mm;overflow:hidden;margin:1mm 0 0}\n.story-note{font:6.5pt/1.2 system-ui,sans-serif;color:#30533d;overflow-wrap:anywhere;word-break:break-word;min-width:0;max-height:17mm;overflow:hidden;margin:1mm 0 0}\n.caption-leaf{background:#f7f4e9}\n.caption-entry{font:10pt/1.38 system-ui,sans-serif;overflow-wrap:anywhere;word-break:break-word;white-space:pre-wrap;border-top:1px solid #d1d9cc;padding:3mm 0 4mm;margin:3mm 0}\n.caption-entry strong{display:block;font-size:10pt;margin-bottom:2mm}\n.closing{background:#e7f0e6}\n.closing .inner{padding:13mm 18mm;justify-content:center}\n.write-line{height:12mm;border-bottom:1px solid #9bb09d}\n.simple-a4 .half,.simple-a4 .leaf{width:210mm;height:297mm}\n.simple-a4 .half{position:relative;left:auto;top:auto}\n.simple-a4 .leaf{position:relative;transform:none}\n.simple-a4 .inner{padding:16mm 21mm}\n.simple-a4 .story-leaf .inner{display:flex;flex-direction:column;gap:8mm;padding:16mm 20mm}\n.simple-a4 .media{display:flex;flex-direction:row;height:60mm;min-height:0;max-height:none;gap:2mm}\n.simple-a4 .media>div{flex:1;min-height:0}\n@media screen and (max-width:850px){.stage{zoom:.46}.simple-a4 .stage{zoom:.31}}\n@media screen and (max-width:440px){.stage{zoom:.37}.simple-a4 .stage{zoom:.26}}\n@media print{html,body{width:210mm!important;max-width:210mm!important;overflow:hidden!important;background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.toolbar{display:none!important}.stage{width:210mm!important;min-width:210mm!important;max-width:210mm!important;display:block!important;overflow:hidden!important;padding:0!important;gap:0!important;zoom:1!important}.sheet{margin:0!important;box-shadow:none!important;break-after:page;page-break-after:always}.sheet:last-child{break-after:auto;page-break-after:auto}}\n";

const EDITORIAL_CSS=`
.leaf{background:#faf9f5;color:#202c26}
.cover,.photo-leaf{background:#faf9f5;color:#202c26}
.cover .feature-caption,.photo-leaf .feature-caption{background:#faf9f5;color:#202c26}
.cover .subtle{color:#65736b}
.cover .feature-frame{height:151mm}
.photo-leaf .feature-frame{height:140mm}
.cover .ey,.photo-leaf .ey{color:#245443}
.photo-leaf h2{font-size:21pt;line-height:1.12}
.photo-leaf .flag-big{width:14mm;height:10mm}
.photo-leaf .feature-caption{padding:5mm 10mm}
.photo-leaf.has-caption .feature-frame{height:104mm}
.cover.no-photo{background:linear-gradient(145deg,#f9f8f3,#e5ebe2);color:#202c26}
.cover.no-photo .feature-caption:before{border-color:#a6b7a8}
.photo-leaf .feature-frame.flag-fallback{height:60mm;background:#e8ede6}
.photo-leaf:has(.flag-fallback) .feature-caption{justify-content:center;padding:12mm 14mm}
.photo-leaf:has(.flag-fallback) .feature-caption h2{font-size:27pt}
.photo-leaf .feature-frame.flag-fallback .flag-big{width:28mm;height:20mm;padding:1.5mm;border-radius:2mm;box-shadow:none}
.story-leaf,.continuation,.caption-leaf,.mosaic-leaf,.notes-leaf,.decorative,.closing,.world-leaf{background:#faf9f5}
.story-leaf .inner{gap:5mm}
blockquote{border-left:1mm solid #a8b6a7;font-style:normal;color:#26352d}
.media img,.mosaic-grid img{background:#f0f1ed;border-radius:2mm}
.media .placeholder{background:none;border:1px solid #e2e5de;color:#65736b}
.mosaic-grid[data-count="1"]{grid-template-columns:1fr;grid-auto-rows:135mm}
.mosaic-grid[data-count="2"]{grid-template-columns:1fr;grid-auto-rows:70mm}
.mosaic-grid[data-count="3"]{grid-auto-rows:70mm}
.mosaic-grid[data-count="3"]>.mosaic-frame:first-child{grid-column:1/-1}
.mosaic-grid[data-count="4"]{grid-auto-rows:70mm}
.mosaic-grid[data-count="5"]{grid-auto-rows:49mm}
.mosaic-grid[data-count="5"]>.mosaic-frame:first-child{grid-column:1/-1}
.mosaic-grid[data-count="1"] .mosaic-frame.has-caption img{height:116mm}
.mosaic-grid[data-count="2"] .mosaic-frame.has-caption img,.mosaic-grid[data-count="3"] .mosaic-frame.has-caption img,.mosaic-grid[data-count="4"] .mosaic-frame.has-caption img{height:53mm}
.digital-a5 .sheet,.digital-a5 .spread,.digital-a5 .half,.digital-a5 .leaf{width:148.5mm;height:210mm}
.digital-a5 .half,.digital-a5 .leaf{position:relative;transform:none}
@media screen and (max-width:850px){.digital-a5 .stage{zoom:.95}}
@media screen and (max-width:600px){.digital-a5 .stage{zoom:.68}}
@media screen and (max-width:390px){.digital-a5 .stage{zoom:.59}}
@media screen and (max-width:330px){.digital-a5 .stage{zoom:.51}}
@media print{html:has(body.digital-a5),body.digital-a5,body.digital-a5 .stage{width:148.5mm!important;min-width:148.5mm!important;max-width:148.5mm!important}}
`;
const photoCaption=value=>typeof value==="string"?value.trim().slice(0,500):"";
const previewCaption=value=>value.length>105?value.slice(0,104)+"…":value;
function render(doc,model){
 if(!doc?.createElement||!Array.isArray(model?.trips)||!model.trips.length)throw Error("Aucun voyage à imprimer.");
 const asOf=LIFE?.today(model.generatedAt instanceof Date?model.generatedAt:new Date());
  const upcoming=model.trips.filter(x=>LIFE?.state(x.trip,asOf)==="upcoming");
  const list=model.trips.filter(x=>LIFE?.state(x.trip,asOf)!=="upcoming").map((data,i)=>{
  const trip=JOURNAL.viewTrip(data.trip,data.activities,data.photos,{
   airlinePhoto:data.airlinePhoto,hotelPhoto:data.hotelPhoto
  },data.photoCaptions);
  const entries=(Array.isArray(data.photos)?data.photos:[]).slice(0,MAX_PHOTOS_PER_TRIP)
    .map((url,j)=>({url,caption:photoCaption(data.photoCaptions?.[j])}))
    .filter(p=>isPrintPhoto(p.url));
  return {data,trip:{...trip,photos:entries.map(p=>p.url),
   photoCaptions:entries.map(p=>p.caption)},i};
 }).sort((a,b)=>a.trip.entryISO.localeCompare(b.trip.entryISO)||a.i-b.i);
 const name=String(model.name||"").trim().replace(/\s+/g," ").slice(0,80);
 const stamp=(model.generatedAt instanceof Date?model.generatedAt:new Date()).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"});
 const period=JOURNAL.period(list.map(x=>x.trip));
 const bookTitle=JOURNAL.titleForName(name);
 doc.documentElement.lang="fr";
 const meta=doc.createElement("meta");meta.setAttribute("charset","utf-8");
 const ref=doc.createElement("meta");ref.setAttribute("name","referrer");ref.setAttribute("content","no-referrer");
 const viewport=doc.createElement("meta");viewport.setAttribute("name","viewport");viewport.setAttribute("content","width=device-width,initial-scale=1");
 const title=doc.createElement("title");title.textContent="J'y étais — "+bookTitle;
 const css=doc.createElement("style");css.textContent=CSS+EDITORIAL_CSS;
 const pageRule=doc.createElement("style");pageRule.textContent="@page{size:A4 portrait;margin:0}";
 doc.head.replaceChildren(meta,viewport,ref,title,css,pageRule);
 doc.body.replaceChildren();
 const toolbar=node(doc.body,"div","toolbar");
 const button=node(toolbar,"button",null,"Enregistrer / imprimer");button.type="button";button.disabled=true;
 const direct=node(toolbar,"button",null,"Créer le PDF A5");direct.type="button";direct.hidden=true;
 const download=node(toolbar,"a",null,"Télécharger le PDF A5");download.hidden=true;download.download="J-y-etais-livre-A5.pdf";
 let directUrl="",directBusy=false;
 const release=()=>{if(directUrl){doc.defaultView?.URL.revokeObjectURL(directUrl);directUrl=""}download.removeAttribute("href");download.hidden=true};
 doc.defaultView?.addEventListener("pagehide",release);
 download.addEventListener("click",event=>{if(model.canExport&&!model.canExport()){event.preventDefault();release();status.textContent="Session expirée. Rouvrez votre livre."}});
 direct.addEventListener("click",async()=>{
  if(directBusy||!root?.BEAM_DIRECT_BOOK?.generate)return;
  if(model.canExport&&!model.canExport()){status.textContent="Session expirée. Rouvrez votre livre.";return}
  directBusy=true;direct.disabled=true;release();
  try{
   const result=await root.BEAM_DIRECT_BOOK.generate(model,root,n=>{status.textContent="Composition du PDF A5 · "+n+" pages"});
   if(model.canExport&&!model.canExport())throw Error("Session expirée.");
   if(select.value!=="digital"){status.textContent="Revenez au format numérique pour créer le PDF A5.";return}
   directUrl=doc.defaultView.URL.createObjectURL(result.blob);download.href=directUrl;download.hidden=false;
   status.textContent="PDF A5 prêt · "+result.pages+" pages. Mise en page numérique distincte du livret.";
  }catch{status.textContent="Le PDF A5 n’a pas pu être créé. Réessayez ou utilisez le livret à imprimer."}
  finally{directBusy=false;direct.disabled=false}
 });
 const label=node(toolbar,"label",null,"Format : ");
 const select=node(label,"select");select.id="bookletFormat";
 for(const [value,text] of [["digital","Livre numérique A5"],["booklet","Livret A5 à plier (A4)"],["simple","Pages simples A4"]]){
  const option=node(select,"option",null,text);option.value=value;
 }
 const help=node(toolbar,"span","help","Portrait, recto verso bord court · A4 · taille réelle · plier horizontalement puis tourner le livret vers la gauche.");
 const status=node(toolbar,"span",null,"Préparation des photos…");
 status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const stage=node(doc.body,"main","stage");
 const leaves=[];
 const leaf=(klass)=>{const page=doc.createElement("section");page.className="leaf "+klass;const inside=node(page,"div","inner");leaves.push(page);return {page,inside};};
 const cover=leaf("cover");
 const fav=model.trips.find(t=>isPrintPhoto(t.favoritePhoto)&&t.photos?.includes(t.favoritePhoto))?.favoritePhoto;
 const coverUrl=fav||list.find(x=>x.trip.photos.length)?.trip.photos[0]||"";
 if(isPrintPhoto(coverUrl)){
  const coverFrame=node(cover.page,"div","feature-frame");
  privatePhoto(coverFrame,coverUrl,"Fond flouté de la couverture","feature-backdrop cover-backdrop");
  privatePhoto(coverFrame,coverUrl,"Photo entière de couverture","cover-photo");
 }else cover.page.classList.add("no-photo");
 cover.inside.classList.add("feature-caption");
 node(cover.inside,"div","ey","J'y étais · Mes voyages, mon histoire");
 node(cover.inside,"h1",null,bookTitle);
 node(cover.inside,"p","subtle",period);
 const countries=new Set(list.flatMap(x=>[x.trip.code,...x.trip.stops.map(stop=>stop.code)]));
 for(const side of ["west","east"]){
  const map=leaf("world-leaf");node(map.inside,"p","ey",side==="west"?"Mon monde":"Autour de chez moi");
  world(map.inside,model.mapSvgText,countries,side,{
   residence:model.countryOfResidence,
   destinations:list.filter(x=>!x.trip.domestic).flatMap(x=>[x.trip.code,...x.trip.stops.map(stop=>stop.code)]),
   centroids:model.worldCentroids
  });
  if(side==="east")node(map.inside,"h2",null,"À chaque voyage, une histoire.");
 }
 for(const {trip,data} of list){
  const mainPhoto=trip.photos.includes(data.favoritePhoto)?data.favoritePhoto:trip.photos[0];
  const personalTitle=String(data.trip?.title||"").trim().slice(0,60)||trip.country;
  const others=trip.photos.filter(url=>url!==mainPhoto);
  const noteFor=url=>trip.photoCaptions[trip.photos.indexOf(url)]||"";
  const mainCaption=noteFor(mainPhoto);
  const photo=leaf("photo-leaf");
  if(mainCaption)photo.page.classList.add("has-caption");
  const frame=node(photo.page,"div","feature-frame");
  if(isPrintPhoto(mainPhoto)){
   privatePhoto(frame,mainPhoto,"Fond flouté de "+trip.country,"photo-backdrop");
   privatePhoto(frame,mainPhoto,"Photo entière de "+trip.country,"photo-hero");
  }else{
   frame.classList.add("flag-fallback");
   flag(frame,trip.code,true);
  }
  photo.inside.classList.add("feature-caption");
  const captionTop=node(photo.inside,"div","caption-top");
  node(captionTop,"p","ey",trip.country);
  flag(captionTop,trip.code,true);
  for(const stop of trip.stops)flag(captionTop,stop.code);
  node(photo.inside,"h2",null,personalTitle);
  if(trip.stops.length)node(photo.inside,"p","journalStops","Étapes : "+trip.stops.map(stop=>stop.label).join(" · "));
  if(trip.companions)node(photo.inside,"p","trip-companions","avec "+trip.companions);
  node(photo.inside,"p",null,natural(trip));
  if(mainCaption)node(photo.inside,"p","photo-note",mainCaption);
  const parts=splitMemory(trip.memory);
  const story=leaf("story-leaf"+(parts[0].length>300||trip.activities.length>3?" dense":""));
  const text=node(story.inside,"div","story-main");
  const media=node(story.inside,"div","media");
  flag(text,trip.code);
  for(const stop of trip.stops)flag(text,stop.code);
  node(text,"h2",null,personalTitle);
  if(trip.stops.length)node(text,"p","journalStops","Étapes : "+trip.stops.map(stop=>stop.label).join(" · "));
  if(trip.companions)node(text,"p","trip-companions","avec "+trip.companions);
  node(text,"p","natural",natural(trip));
  if(trip.airline||trip.hotel){
   const logistics=node(text,"div","stay-logistics");
   for(const [role,label,name,url] of [
    ["airline","Compagnie",trip.airline,trip.airlinePhoto],
    ["hotel","Hébergement",trip.hotel,trip.hotelPhoto]
   ]){
    if(!name)continue;
    const line=node(logistics,"div","stay-logistics-line");
    const img=node(line,"img");
    img.src=isPrintPhoto(url)?url:(model.stayArt?.[role]||"/travel/assets/stay-"+role+".svg");
    img.alt="";img.setAttribute("referrerpolicy","no-referrer");
    node(line,"span",null,label+" : "+name);
   }
  }
  if(parts[0])node(text,"blockquote",null,parts[0]);
  else node(text,"p","subtle","Un souvenir à raconter.");
  const activities=node(text,"div","moments");
  for(const a of trip.activities.slice(0,5))node(activities,"p",null,[a.title,a.place,a.date==="—"?"":a.date].filter(Boolean).join(" · "));
  // Each photo appears once: up to two on the story page, the rest on mosaic pages.
  const storyPhotos=others.slice(0,2),galleryPhotos=others.slice(2);
  const longCaptions=[];
  for(const [j,url] of storyPhotos.entries()){
   const frame=node(media,"div");privatePhoto(frame,url,"Souvenir privé de "+trip.country,"mini");
   const full=noteFor(url);
   if(full){
    frame.classList.add("has-caption");
    node(frame,"p","story-note",previewCaption(full));
    if(full.length>105)longCaptions.push({number:j+2,caption:full});
   }
  }
  if(trip.photos.length<=1){const box=node(media,"div","placeholder");flag(box,trip.code);node(box,"p",null,"Mes souvenirs");}
  // Journey-local continuation: mosaic pages are ALWAYS immediately after
  // the journey spread (hero + story), never opportunistic global filler.
  for(let offset=0;offset<galleryPhotos.length;offset+=6){
   const mosaic=leaf("mosaic-leaf");
   mosaic.page.dataset.trip=String(data.trip?.id||"");
   node(mosaic.inside,"p","ey","Souvenirs · "+trip.country);
   node(mosaic.inside,"h2",null,"Mes photos · "+(Math.floor(offset/6)+1)+"/"+Math.ceil(galleryPhotos.length/6));
   const grid=node(mosaic.inside,"div","mosaic-grid");grid.dataset.count=String(galleryPhotos.slice(offset,offset+6).length);
   for(const [j,url] of galleryPhotos.slice(offset,offset+6).entries()){
    const frame=node(grid,"div","mosaic-frame");
    const index=offset+j+4; // 1 = hero, 2-3 = story page
    const img=privatePhoto(frame,url,"Souvenir "+index+" de "+trip.country,"mosaic-photo");
    if(img)img.dataset.photoIndex=String(index);
    const full=noteFor(url);
    if(full){
     frame.classList.add("has-caption");
     node(frame,"p","mosaic-note",previewCaption(full));
     if(full.length>105)longCaptions.push({number:index,caption:full});
    }
   }
  }
  for(let i=0;i<longCaptions.length;i+=3){
   const page=leaf("caption-leaf");
   node(page.inside,"p","ey","Souvenirs · "+trip.country);
   node(page.inside,"h2",null,"Notes des photos");
   for(const item of longCaptions.slice(i,i+3)){
    const entry=node(page.inside,"div","caption-entry");
    node(entry,"strong",null,"Photo "+item.number);
    node(entry,"p",null,item.caption);
   }
  }
  const extraNotes=parts.slice(1),extraActs=trip.activities.slice(5);
  const extras=Math.max(extraNotes.length,Math.ceil(extraActs.length/5));
  for(let k=0;k<extras;k++){
   const more=leaf("continuation");
   node(more.inside,"p","ey","Encore des souvenirs · "+trip.country);
   if(extraNotes[k])node(more.inside,"blockquote",null,extraNotes[k]);
   for(const a of extraActs.slice(k*5,(k+1)*5))
    node(more.inside,"p",null,[a.title,a.place,a.date==="—"?"":a.date].filter(Boolean).join(" · "));
  }
 }
 // Filler pages are deliberately different and always precede the last page.
 const fillerCount=(4-(leaves.length+1)%4)%4;
 for(let index=0;index<fillerCount;index++){
  if(index===0){
   const notes=leaf("notes-leaf");notes.page.dataset.impositionFiller="true";
   node(notes.inside,"p","ey","À écrire");
   node(notes.inside,"h2",null,"Notes");
   for(let i=0;i<10;i++)node(notes.inside,"div","write-line");
  }else{
   const extra=leaf("decorative");extra.page.dataset.impositionFiller="true";
   node(extra.inside,"p","ey","À partager");
   node(extra.inside,"h2",null,index===1?"Mes lieux préférés":"Les souvenirs à raconter");
   for(let i=0;i<8;i++)node(extra.inside,"div","write-line");
  }
 }
 const closing=leaf("closing");
 node(closing.inside,"p","ey","À écrire");
 node(closing.inside,"h2",null,"Mes prochains voyages…");
 for(const item of upcoming.slice(0,5)){
    const t=item.trip,place=COUNTRIES.NAMES?.[t.country_code]||t.country_code||"Destination";
    node(closing.inside,"p","futureTripLine",place+" · "+String(t.entry_date||""));
  }
  for(let i=upcoming.length;i<5;i++)node(closing.inside,"div","write-line");
 node(closing.inside,"p","subtle","Créé le "+stamp);
  node(closing.inside,"p","subtle","J'y étais by BEAM");
 leaves.forEach((p,i)=>{if(i&&i!==leaves.length-1)node(p,"span","page-number",String(i+1));});
 const display=(mode)=>{
  const simple=mode==="simple",digital=mode==="digital";doc.body.classList.toggle("simple-a4",simple);doc.body.classList.toggle("digital-a5",digital);
  pageRule.textContent=digital?"@page{size:148.5mm 210mm;margin:0}":"@page{size:A4 portrait;margin:0}";
  stage.replaceChildren();
  direct.hidden=!digital||typeof root?.BEAM_DIRECT_BOOK?.generate!=="function";
  if(!digital&&!directBusy)release();
  if(digital){
   for(const p of leaves.filter(p=>p.dataset.impositionFiller!=="true")){const paper=node(stage,"section","sheet"),spread=node(paper,"div","spread"),slot=node(spread,"div","half");slot.appendChild(p)}
   help.textContent="Aperçu imprimable · A5 portrait. « Créer le PDF A5 » génère une édition numérique distincte, aux dimensions exactes. Le bouton imprimer reste disponible.";
  }else if(simple){
   for(const p of leaves){const paper=node(stage,"section","sheet"),spread=node(paper,"div","spread"),slot=node(spread,"div","half");slot.appendChild(p)}
   help.textContent="Pages simples : A4 portrait, taille réelle, lecture directe. Pas de pliage.";
  }else{
   for(const order of imposedOrder(leaves.length)){
    const paper=node(stage,"section","sheet");paper.dataset.sheet=String(order.sheet);paper.dataset.side=order.side;
    const spread=node(paper,"div","spread");
    const left=node(spread,"div","half left");left.appendChild(leaves[order.left-1]);
    const right=node(spread,"div","half right");right.appendChild(leaves[order.right-1]);
   }
   help.textContent="Portrait, recto verso bord court (jamais bord long) · A4 · taille réelle · plier au milieu horizontalement, puis tourner le livret de 90° vers la gauche · reliure à gauche.";
  }
 };
 select.addEventListener("change",()=>display(select.value));
 button.addEventListener("click",()=>doc.defaultView?.print());
 select.value=model.initialFormat==="digital"?"digital":"booklet";display(select.value);
 const photos=leaves.flatMap(p=>[...p.querySelectorAll("img")]).filter(x=>isPrintPhoto(x.src));
 const quotaText=model.limitReached?" · Limite de "+MAX_TOTAL_PHOTOS+" photos atteinte : les suivantes ne sont pas incluses.":"";
 const qualityText=model.unoptimized?" · "+FR.count(model.unoptimized,"photo")+" sans compression, PDF potentiellement volumineux.":"";
 if(!photos.length){button.disabled=false;status.textContent="Livret prêt à imprimer."+quotaText+qualityText;return leaves.length}
 let done=0,failed=list.reduce((n,x)=>n+Number(x.data.missingPhotos||0),0);
 for(const img of photos){
  let settled=false;
  const doneImage=ok=>{
   if(settled)return;settled=true;if(!ok){failed++;img.remove()}
   done++;status.textContent="Photos vérifiées : "+done+" / "+photos.length;
   if(done===photos.length){button.disabled=false;status.textContent=(failed?"Prêt · "+FR.count(failed,"photo")+" "+FR.word(failed,"indisponible","indisponibles")+".":"Livret prêt à imprimer.")+quotaText+qualityText}
  };
  img.addEventListener("load",()=>doneImage(img.naturalWidth>0),{once:true});
  img.addEventListener("error",()=>doneImage(false),{once:true});
  if(img.complete)doneImage(img.naturalWidth>0);
  else (doc.defaultView?.setTimeout||setTimeout)(()=>doneImage(img.complete&&img.naturalWidth>0),30000);
 }
 return leaves.length;
}
const api=Object.freeze({MAX_PHOTOS_PER_TRIP,MAX_TOTAL_PHOTOS,PRINT_EDGE,PRINT_JPEG_QUALITY,imposedOrder,splitMemory,natural,preferredMediaQuery,preparePhotos,render});
if(root)root.BEAM_FAMILY_BOOKLET=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
