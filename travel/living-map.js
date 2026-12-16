// J’y étais · Ma carte vivante. Use the same visits as the passport.
// A pin identifies a country. No assumed departure city, GPS track or flight.
(function(root){
 "use strict";
 const book=root?.BEAM_PASSPORT||(typeof require==="function"?require("./passport.js"):null);
 const geo=root?.BEAM_FLIGHT_CONNECTIONS||(typeof require==="function"?require("./flight-connections.js"):null);
 const regions=root?.BEAM_CONTINENTS||(typeof require==="function"?require("./continents.js"):null);
 const art=root?.BEAM_STAMP_ART||(typeof require==="function"?require("./passport-art.js"):null);
 const dates=root?.BEAM_DAY_EXCURSIONS||(typeof require==="function"?require("./day-excursions.js"):null);
 const fr=root?.BEAM_FR_ACCORDS||(typeof require==="function"?require("./fr-accords.js"):null);
 const NS="http://www.w3.org/2000/svg";
 const WORLD=[0,0,1000,445],INTERVAL=4200;
 function journey({rows,today,owner}){
  const events=book.collection(rows,today,owner).flatMap(stamp=>stamp.visits.map(v=>({
   code:stamp.code,name:stamp.name,id:v.id,stop:v.stop,cities:v.cities,date:v.date,year:v.date.slice(0,4)
  })));
  events.sort((a,b)=>a.date.localeCompare(b.date)||Number(a.stop)-Number(b.stop)||a.code.localeCompare(b.code));
  const seen=new Map(),continents=new Set();
  for(const item of events){
   const continent=regions.BY_CODE[item.code];
   if(continent)continents.add(continent);
   item.visit=(seen.get(item.code)||0)+1;
   seen.set(item.code,item.visit);
   item.countries=seen.size;item.continents=continents.size;
  }
  return events;
 }
 // The index is a projection of the existing timeline, not another store.
 function indexEntries(events,query=""){
  const normal=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr");
  const tokens=normal(query).trim().split(/\s+/).filter(Boolean);
  const groups=new Map();
  for(const [index,item] of events.entries()){
   const haystack=normal([item.name,item.code,item.year,item.date,...item.cities].join(" "));
   if(!tokens.every(token=>haystack.includes(token)))continue;
   if(!groups.has(item.year))groups.set(item.year,[]);
   groups.get(item.year).push({index,item});
  }
  return [...groups].map(([year,entries])=>({year,entries}));
 }
 // The biography uses recorded visits, never guesses about a person's life.
 function lifeChapters(events){
  if(!events.length)return null;
  const places=new Map(),continents=new Map(),years=new Map(),trips=new Set();
  for(const [index,item] of events.entries()){
   const ref={index,item};
   trips.add(item.id);
   if(!places.has(item.code))places.set(item.code,[]);
   places.get(item.code).push(ref);
   const region=regions.BY_CODE[item.code];
   if(region&&!continents.has(region))continents.set(region,ref);
   if(!years.has(item.year))years.set(item.year,{year:item.year,entries:[],trips:new Set(),countries:new Set()});
   const y=years.get(item.year);y.entries.push(ref);y.trips.add(item.id);y.countries.add(item.code);
  }
  return {
   first:{index:0,item:events[0]},last:{index:events.length-1,item:events[events.length-1]},
   trips:trips.size,countries:places.size,visits:events.length,continents:[...continents].map(([name,ref])=>({name,...ref})),
   returns:[...places.values()].filter(p=>p.length>1).map(p=>({first:p[0],last:p[p.length-1],visits:p.length})),
   years:[...years.values()].map(y=>({year:y.year,trips:y.trips.size,countries:y.countries.size,visits:y.entries.length,first:y.entries[0],destinations:[...new Map(y.entries.map(ref=>[ref.item.code,ref.item.name])).values()],photoCandidates:[...new Set(y.entries.filter(ref=>!ref.item.stop).map(ref=>ref.item.id))].slice(0,3)}))
  };
 }
 const clamp=(x,min,max)=>Math.min(max,Math.max(x,min));
 function frame(point,ratio,box){
  if(!point||!Number.isFinite(ratio)||ratio<=0)return WORLD.slice();
  // Ignore remote overseas fragments when framing the main country.
  const wide=box&&box.width<380&&box.height<245?Math.max(box.width,box.height*ratio):0;
  const w=clamp(Math.max(157,ratio*106,wide*1.9),140,590),h=w/ratio;
  return [clamp(point[0]-w/2,-.16*w,1000-.84*w),clamp(point[1]-h/2,-.24*h,445-.76*h),w,h];
 }
 function svgNode(tag,attrs={}){
  const el=document.createElementNS(NS,tag);
  for(const [key,val] of Object.entries(attrs))el.setAttribute(key,val);
  return el;
 }
 // Rebuild just the geometry. The interactive map has its own IDs, filters,
 // tab stops and residence arcs, none of which belong in the playback.
 function atlas(source,points,holder){
  const svg=svgNode("svg",{viewBox:WORLD.join(" "),"aria-hidden":"true",preserveAspectRatio:"xMidYMid meet"});
  const countries=new Map();
  for(const p of source.querySelectorAll("path[data-country][d]")){
   const code=p.dataset.country;
   if(!/^[A-Z]{2}$/.test(code))continue;
   const path=svgNode("path",{d:p.getAttribute("d"),"data-land":code,"vector-effect":"non-scaling-stroke"});
   countries.set(code,path);svg.append(path);
  }
  if(countries.size<100)return null;
  const marks=svgNode("g");svg.append(marks);holder.replaceChildren(svg);
  let current=WORLD.slice(),motion=0;
  function stop(){cancelAnimationFrame(motion);motion=0}
  function draw(items,index,whole,animate){
   stop();
   const active=items[index],pin=geo.point(points,active.code);
   const past=new Map();
   for(let i=0;i<=index;i++)past.set(items[i].code,i);
   for(const [code,path] of countries){
    path.classList.toggle("lmPast",past.has(code));
    path.classList.toggle("lmHere",code===active.code);
   }
   const w=holder.clientWidth||360,h=holder.clientHeight||300;
   const dest=whole?WORLD:frame(pin,w/h,countries.get(active.code)?.getBBox());
   marks.replaceChildren();
   const dots=[];
   function dot(code,selected){
    const pt=geo.point(points,code);
    if(!pt)return;
    const group=svgNode("g",{"data-spot":code,class:selected?"lmSpot":"lmDot"});
    if(selected){
     group.append(svgNode("circle",{r:21,class:"lmGlow"}),svgNode("circle",{r:12,class:"lmRing"}));
    }
    group.append(svgNode("circle",{r:selected?7:4.4,class:"lmCore"}));
    marks.append(group);dots.push({group,pt});
   }
   for(const code of past.keys())if(code!==active.code)dot(code,false);
   dot(active.code,true);
   const apply=rect=>{
    current=rect;svg.setAttribute("viewBox",rect.join(" "));
    const factor=Math.max(rect[2]/w,rect[3]/h);
    for(const {group,pt} of dots)group.setAttribute("transform","translate("+pt.join(" ")+") scale("+factor+")");
   };
   if(!animate){apply(dest);return}
   const start=performance.now(),from=current;
   const distance=Math.hypot(from[0]-dest[0],from[1]-dest[1]);
   const rise=whole||from[2]===1000?0:Math.min(distance*.45,290);
   function step(now){
    const t=clamp((now-start)/890,0,1),s=t*t*(3-2*t);
    if(t>=1){apply(dest);motion=0;return}
    const rect=from.map((n,k)=>n+(dest[k]-n)*s);
    const extra=rise*4*s*(1-s);
    rect[0]-=extra/2;rect[1]-=extra*h/w/2;rect[2]+=extra;rect[3]+=extra*h/w;
    apply(rect);motion=requestAnimationFrame(step);
   }
   motion=requestAnimationFrame(step);
  }
  return {draw,stop,has:code=>!!geo.point(points,code)};
 }
 function init({get,openTrip,loadGeometry,loadFirstPhoto}){
  const by=id=>root?.document?.getElementById?.(id);
  const dlg=by("livingMap"),launch=by("lmOpen"),holder=by("lmDrawing");
  if(!dlg?.showModal||!launch||!book||!geo||!regions||!fr||!dates||!art)return null;
  // Keep story layout with the code that creates it, even during a mixed-version update.
  if(!by("lmLifeStyles")){
   const style=document.createElement("style");style.id="lmLifeStyles";
   style.textContent="/* V102 — an illustrated biography, using the same ink, paper and stamps. */\n#travelMapPanel #lmStoryOpen[hidden]{display:none!important}\n#travelMapPanel #lmStoryOpen{display:flex;align-items:center;width:100%;gap:12px;text-align:left;margin-top:10px;padding:14px 16px;min-height:72px;border:1px solid #bdc7b6;border-radius:14px;background:#fcf9f0;color:#113f35;cursor:pointer}\n#lmStoryOpen svg{width:34px;height:34px;flex:none;color:#966e32}\n#lmStoryOpen strong{display:block;font:400 22px/1.2 var(--jy-display)}\n#lmStoryOpen small{display:block;font:400 13px/1.4 var(--jy-font-text);color:#48645a;margin-top:4px}\n#lmStoryOpen .lmStoryChevron{margin-left:auto;font-size:25px}\n#lmStoryOpen:focus-visible{outline:3px solid #966e32;outline-offset:-3px}\n#livingMap .lmStoryLink{width:100%;min-height:48px;justify-content:flex-start;text-align:left;padding:10px 12px;border:1px solid #bdc7b6;background:#edf0e6;margin:0 0 20px;font-weight:600;font-size:14px}\n#livingMap .lmStory{padding:12px 5.2% calc(32px + env(safe-area-inset-bottom,0px));min-width:0}\n#livingMap .lmLifeCover{display:block;text-align:center;padding:30px 12px 24px;margin:10px 0 32px;background:#113f35;color:#fcf9f0;border:3px double #c9ac74;border-radius:6px;min-height:0}\n#livingMap .lmLifeKicker{font:600 11px/1.4 var(--jy-font-text);letter-spacing:.17em;color:#eac88b}\n#livingMap .lmLifeTitle{font:400 clamp(35px,10vw,49px)/1.08 var(--jy-display);margin:15px auto 10px;max-width:9em;text-wrap:balance}\n#livingMap .lmLifePeriod{font:400 19px/1.4 var(--jy-display);color:#eac88b}\n#livingMap .lmLifeStats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:26px 0 0;border-top:1px solid #a6b8a765;padding-top:16px}\n#livingMap .lmLifeStats>div{display:grid;gap:2px;padding:0 4px;min-width:0}\n#livingMap .lmLifeStats>div+div{border-left:1px solid #a6b8a765}\n#livingMap .lmLifeStats strong{font:400 29px/1.1 var(--jy-display);font-variant-numeric:tabular-nums}\n#livingMap .lmLifeStats span{font:500 12px/1.4 var(--jy-font-text);overflow-wrap:anywhere}\n#livingMap .lmLifeChapter{padding:0 0 26px;margin:0 0 26px;border-bottom:1px solid var(--lm-edge)}\n#livingMap .lmLifeChapterNo{font:600 11px/1.4 var(--jy-font-text);letter-spacing:.14em;color:#845b24}\n#livingMap .lmLifeChapter h4{font:400 30px/1.12 var(--jy-display);margin:8px 0;color:var(--lm-ink);text-wrap:balance}\n#livingMap .lmLifeSubtitle{color:#48645a;font:400 14px/1.5 var(--jy-font-text);margin:0 0 16px}\n#livingMap .lmLifeMemory{width:100%;display:grid;grid-template-columns:minmax(66px,33%) minmax(0,1fr);gap:15px;padding:15px 12px;min-height:108px;text-align:left;justify-items:start;background:#fffdf6;border:1px solid var(--lm-edge);border-radius:6px;margin:0 0 8px}\n#livingMap .lmLifeSeal{display:block;width:100%;min-width:0}\n#livingMap .lmLifeSeal svg{display:block;width:100%;height:auto;transform:rotate(var(--lm-life-tilt,0deg));overflow:visible}\n#livingMap .lmLifeInfo{display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}\n#livingMap .lmLifeInfo strong{font:400 23px/1.15 var(--jy-display)}\n#livingMap .lmLifeInfo small{font:400 13px/1.35 var(--jy-font-text);color:#48645a}\n#livingMap .lmLifeInfo .lmLifeMeta{color:#845b24;font-weight:600}\n#livingMap .lmLifeRead{font:600 12px/1.4 var(--jy-font-text);margin-top:5px;color:var(--lm-ink)}\n#livingMap .lmLifeYears{border-top:1px solid var(--lm-edge)}\n#livingMap .lmLifeYear{display:flex;width:100%;justify-content:space-between;min-height:64px;padding:10px 7px;text-align:left;border-bottom:1px solid var(--lm-edge);border-radius:0}\n#livingMap .lmLifeYear strong{display:block;font:400 26px/1.2 var(--jy-display);color:#845b24}\n#livingMap .lmLifeYear small{display:block;color:#48645a;font:400 13px/1.4 var(--jy-font-text)}\n#livingMap .lmLifeYearArrow{font-size:23px}\n#livingMap .lmLifeSignature{text-align:center;font:italic 31px/1.3 var(--jy-display);margin:24px 0 0;color:#845b24}\n@media(max-width:360px){#lmStoryOpen strong{font-size:20px}#livingMap .lmLifeChapter h4{font-size:27px}#livingMap .lmLifeMemory{gap:10px;padding:12px 8px}}\n";
   style.textContent+="\n/* V103 · one personal photograph, first chapter only. */\n#livingMap .lmLifeMemory.lmLifeWithPhoto{grid-template-columns:minmax(0,1fr);gap:0;padding:0;overflow:hidden}\n#livingMap .lmLifePhoto{display:block;width:100%;min-width:0;background:#e5e6db}\n#livingMap .lmLifePhoto img{display:block;width:100%;height:auto;max-height:340px;object-fit:contain}\n#livingMap .lmLifeWithPhoto .lmLifePhotoCaption{display:block;padding:8px 14px 0;color:#48645a;font:400 12px/1.4 var(--jy-font-text)}\n#livingMap .lmLifeWithPhoto .lmLifePhotoText{display:grid;grid-template-columns:minmax(0,31%) minmax(0,1fr);gap:14px;align-items:center;width:100%;box-sizing:border-box;padding:9px 14px 18px}\n#livingMap .lmLifeWithPhoto .lmLifePhotoText .lmLifeSeal{align-self:start;background:#fffdf6;padding:5px;margin-top:-5px;box-sizing:border-box}\n@media(max-width:360px){#livingMap .lmLifeWithPhoto .lmLifePhotoText{padding:9px 10px 14px;gap:10px}}\n";
   style.textContent+="\n/* V103.2 — alternating photographic plates. */\n#livingMap .lmHorizons .lmLifeMemory.lmHorizonWithPhoto{grid-template-columns:minmax(0,43%) minmax(0,1fr);grid-template-areas:\"plate info\";gap:14px;align-items:center;padding:12px;min-height:0}\n#livingMap .lmHorizons .lmLifeMemory.lmHorizonReverse.lmHorizonWithPhoto{grid-template-columns:minmax(0,1fr) minmax(0,43%);grid-template-areas:\"info plate\"}\n#livingMap .lmHorizonPlate{grid-area:plate;display:grid;gap:6px;min-width:0;width:100%;align-items:start}\n#livingMap .lmHorizonPhoto{display:block;width:100%;min-width:0;overflow:hidden;background:#e5e6db;border:3px solid #fffdf6;box-shadow:0 0 0 1px #dfd4bc;box-sizing:border-box}\n#livingMap .lmHorizonPhoto img{display:block;width:100%;height:auto;max-height:190px;object-fit:contain}\n#livingMap .lmHorizonPlate .lmLifeSeal{justify-self:center;width:76%;max-width:112px}\n#livingMap .lmHorizonWithPhoto .lmLifeInfo{grid-area:info;width:100%}\n#livingMap .lmHorizonWithPhoto .lmLifeInfo strong{font-size:clamp(19px,5.5vw,23px)}\n#livingMap .lmHorizonPhotoNote{font:400 10px/1.4 var(--jy-font-text);color:#48645a;text-align:center}\n@media(max-width:360px){#livingMap .lmHorizons .lmLifeMemory.lmHorizonWithPhoto{gap:10px;padding:10px}#livingMap .lmHorizonWithPhoto .lmLifeInfo strong{font-size:19px}}\n";
   style.textContent+="\n/* V103.3 — two dated prints from different recorded visits. */\n#livingMap .lmReturnPair{border:1px solid var(--lm-edge);background:#fffdf6;border-radius:6px;padding:16px 12px;margin:0 0 14px}\n#livingMap .lmReturnHeading{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:5px 12px;margin:0 0 16px}\n#livingMap .lmReturnHeading h5{font:400 27px/1.15 var(--jy-display);color:var(--lm-ink);margin:0;overflow-wrap:anywhere}\n#livingMap .lmReturnHeading small{font:600 12px/1.4 var(--jy-font-text);color:#845b24}\n#livingMap .lmReturnGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;position:relative}\n#livingMap .lmReturnGrid::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--lm-edge);pointer-events:none}\n#livingMap .lmReturnVisit{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:7px;width:100%;min-width:0;padding:0;text-align:left;min-height:44px;border-radius:4px}\n#livingMap .lmReturnLabel{font:600 11px/1.4 var(--jy-font-text);color:#845b24}\n#livingMap .lmReturnDate{font:400 17px/1.25 var(--jy-display);color:var(--lm-ink)}\n#livingMap .lmReturnPlate{display:grid;place-items:center;aspect-ratio:4/3;width:100%;min-width:0;background:#f2eee2;border:1px solid var(--lm-edge);box-sizing:border-box;overflow:hidden}\n#livingMap .lmReturnPlate .lmLifeSeal{width:78%;max-width:120px}\n#livingMap .lmReturnPlate img{display:block;width:100%;height:100%;min-height:0;object-fit:contain}\n#livingMap .lmReturnVisit.lmReturnHasPhoto .lmReturnPlate{background:#e5e6db}\n#livingMap .lmReturnVisit>.lmLifeSeal{width:65%;max-width:96px;align-self:center}\n#livingMap .lmReturnCities{font:400 12px/1.4 var(--jy-font-text);color:#48645a;overflow-wrap:anywhere}\n#livingMap .lmReturnRead{font:600 11px/1.4 var(--jy-font-text);color:var(--lm-ink);margin-top:auto}\n#livingMap .lmReturnVisit:focus-visible{outline:2px solid #966e32;outline-offset:3px}\n@media(min-width:650px){#livingMap .lmReturnPair{padding:20px}#livingMap .lmReturnGrid{gap:24px}#livingMap .lmReturnPlate{max-height:250px}#livingMap .lmReturnDate{font-size:20px}}\n";
   style.textContent+="\n/* V103.4 — a vertical chronology of illustrated annual pages. */\n#livingMap .lmAnnualTimeline{position:relative;display:grid;gap:16px;padding-left:17px;border-top:0}\n#livingMap .lmAnnualTimeline::before{content:\"\";position:absolute;left:4px;top:18px;bottom:18px;width:1px;background:#c5ad78}\n#livingMap .lmAnnualTimeline .lmLifeYear{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,35%);grid-template-areas:\"heading heading\" \"places plate\" \"action action\";gap:10px 13px;align-items:start;padding:15px 12px;width:100%;text-align:left;background:#fffdf6;border:1px solid var(--lm-edge);border-radius:6px;min-width:0}\n#livingMap .lmAnnualTimeline .lmLifeYear::before{content:\"\";position:absolute;left:-18px;top:24px;width:9px;height:9px;border:2px solid #f8f5eb;border-radius:50%;background:#966e32;box-sizing:content-box}\n#livingMap .lmAnnualHeading{grid-area:heading;display:flex;align-items:baseline;flex-wrap:wrap;justify-content:space-between;gap:4px 10px}\n#livingMap .lmAnnualHeading strong{font:400 34px/1.1 var(--jy-display);color:#845b24}\n#livingMap .lmAnnualHeading small{font:500 12px/1.4 var(--jy-font-text);color:#48645a}\n#livingMap .lmAnnualPlaces{grid-area:places;display:grid;gap:5px;min-width:0}\n#livingMap .lmAnnualPlaces>span{font:400 16px/1.3 var(--jy-display);overflow-wrap:anywhere}\n#livingMap .lmAnnualPlaces .lmAnnualMore{font:400 12px/1.4 var(--jy-font-text);color:#48645a}\n#livingMap .lmAnnualPlate{grid-area:plate;display:grid;place-items:center;min-width:0;aspect-ratio:4/3;background:#f2eee2;border:1px solid var(--lm-edge);overflow:hidden}\n#livingMap .lmAnnualPlate .lmLifeSeal{width:80%;max-width:100px}\n#livingMap .lmAnnualPlate img{display:block;width:100%;height:100%;min-height:0;object-fit:contain}\n#livingMap .lmAnnualPhotoLabel{grid-area:caption;font:400 11px/1.4 var(--jy-font-text);color:#48645a;overflow-wrap:anywhere}\n#livingMap .lmAnnualAction{grid-area:action;display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--lm-edge);padding-top:9px;font:600 12px/1.4 var(--jy-font-text)}\n#livingMap .lmAnnualAction .lmLifeYearArrow{font-size:19px;line-height:1}\n#livingMap .lmAnnualTimeline .lmAnnualIllustrated{grid-template-areas:\"heading heading\" \"places plate\" \"places caption\" \"action action\"}\n#livingMap .lmAnnualTimeline .lmAnnualWide{grid-template-columns:minmax(0,1fr);grid-template-areas:\"heading\" \"plate\" \"caption\" \"places\" \"action\"}\n#livingMap .lmAnnualWide .lmAnnualPlate{aspect-ratio:16/9;max-height:260px}\n#livingMap .lmAnnualWide .lmAnnualPlaces{grid-template-columns:repeat(2,minmax(0,1fr))}\n#livingMap .lmAnnualTimeline .lmLifeYear:focus-visible{outline:2px solid #966e32;outline-offset:2px}\n@media(min-width:650px){#livingMap .lmAnnualTimeline{padding-left:24px}#livingMap .lmAnnualTimeline .lmLifeYear{padding:18px;gap:12px 18px}#livingMap .lmAnnualTimeline .lmLifeYear::before{left:-25px}#livingMap .lmAnnualPlate{max-height:180px}}\n";
   style.textContent+="\n/* V103.5 — a final illustrated page, rather than another statistic. */\n#livingMap .lmLifeFinal{border-bottom:0;margin-bottom:0;padding-bottom:8px}\n#livingMap .lmLifeFinal .lmFinalMemory{background:#fffdf6;border-radius:6px;overflow:hidden}\n#livingMap .lmLifeFinal .lmFinalMemory.lmFinalIllustrated{grid-template-columns:minmax(0,1fr);gap:0;padding:0}\n#livingMap .lmFinalPicture{display:block;width:100%;min-width:0;background:#e5e6db;border-bottom:1px solid var(--lm-edge)}\n#livingMap .lmFinalPicture img{display:block;width:100%;height:auto;max-height:380px;object-fit:contain}\n#livingMap .lmFinalText{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,31%);align-items:center;gap:14px;width:100%;box-sizing:border-box;padding:17px 15px}\n#livingMap .lmFinalText .lmLifeInfo{grid-column:1;grid-row:1}\n#livingMap .lmFinalText .lmLifeSeal{grid-column:2;grid-row:1;align-self:center;width:100%;max-width:145px;justify-self:center}\n#livingMap .lmFinalCaption{display:block;padding:8px 15px 0;color:#48645a;font:400 12px/1.4 var(--jy-font-text)}\n#livingMap .lmFinalColophon{text-align:center;padding:34px 12px 24px}\n#livingMap .lmFinalRule{display:flex;align-items:center;justify-content:center;gap:12px;color:#966e32;margin:0 auto 24px;max-width:150px}\n#livingMap .lmFinalRule::before,#livingMap .lmFinalRule::after{content:\"\";height:1px;background:#c5ad78;flex:1}\n#livingMap .lmFinalQuote{font:400 italic clamp(25px,6.5vw,34px)/1.25 var(--jy-display);color:var(--lm-ink);margin:0 auto 15px;max-width:16em;text-wrap:balance}\n#livingMap .lmFinalInvitation{color:#48645a;font:400 14px/1.5 var(--jy-font-text);margin:0 auto;max-width:24em}\n#livingMap .lmFinalColophon .lmLifeSignature{margin:26px 0 0}\n@media(max-width:360px){#livingMap .lmFinalText{padding:14px 10px;gap:9px}}\n";
   document.head.append(style);
  }
  const motion=root.matchMedia("(prefers-reduced-motion: reduce)");
  const year=by("lmYear"),range=by("lmSeek"),play=by("lmPlay"),world=by("lmWorld");
  const prev=by("lmPrev"),next=by("lmNext"),album=by("lmAlbum"),stamp=by("lmStamp");
  let session=null,painter=null,timer=0,resize=0,gesture=null,indexOpen=false,storyOpen=false,horizonObserver=null,returnObserver=null,yearObserver=null,finalObserver=null;
  const scroll=dlg.querySelector(".lmScroll"),map=dlg.querySelector(".lmMap"),sheet=dlg.querySelector(".lmSheet"),timeline=by("lmTimeline");
  const node=(tag,cls,txt)=>{
   const el=document.createElement(tag);
   if(cls)el.className=cls;
   if(txt)el.textContent=txt;
   return el;
  };
  const actions=node("div","lmActions"),indexButton=node("button","lmIndexOpen");
  indexButton.type="button";indexButton.setAttribute("aria-label","Ouvrir l’index des souvenirs");
  indexButton.setAttribute("aria-controls","lmIndex");indexButton.setAttribute("aria-expanded","false");
  indexButton.title="Index des souvenirs";
  indexButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 3v18M11 8h6m-6 4h6m-6 4h4"/></svg>';
  album.before(actions);actions.append(album,indexButton);
  const ledger=node("section","lmIndex");ledger.id="lmIndex";ledger.hidden=true;
  ledger.setAttribute("aria-labelledby","lmIndexTitle");
  const back=node("button","lmIndexBack","← Retour à la carte");back.type="button";
  const heading=node("h3","lmIndexTitle","Index des souvenirs");heading.id="lmIndexTitle";
  const label=node("label","lmIndexLabel","Rechercher une visite");label.htmlFor="lmIndexSearch";
  const search=node("input","lmIndexSearch");search.id="lmIndexSearch";search.type="search";search.placeholder="Pays, ville ou année";search.autocomplete="off";
  const count=node("p","lmIndexCount");count.setAttribute("role","status");
  const list=node("div","lmIndexList");
  ledger.append(back,heading,label,search,count,list);scroll.append(ledger);
  const storyLaunch=node("button","lmStoryLaunch");storyLaunch.id="lmStoryOpen";storyLaunch.type="button";storyLaunch.hidden=true;
  storyLaunch.setAttribute("aria-haspopup","dialog");storyLaunch.setAttribute("aria-controls","livingMap");
  storyLaunch.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M16 7C12 4 6 4 3 6v21c4-2 9-2 13 1 4-3 9-3 13-1V6c-3-2-9-2-13 1ZM16 7v21M7 11l5 1m-5 4 5 1m8-5 5-1m-5 6 5-1"/></svg><span><strong>Ma vie en voyages</strong><small>Feuilleter mon histoire</small></span><span aria-hidden="true" class="lmStoryChevron">›</span>';
  launch.after(storyLaunch);
  const storyLink=node("button","lmStoryLink","Feuilleter ma vie en voyages ›");storyLink.type="button";ledger.insertBefore(storyLink,label);
  const story=node("section","lmStory");story.id="lmStory";story.hidden=true;
  story.setAttribute("aria-labelledby","lmStoryTitle");
  const storyBack=node("button","lmIndexBack","← Retour à la carte");storyBack.type="button";
  const storyContent=node("div","lmStoryContent");story.append(storyBack,storyContent);scroll.append(story);
  function renderStory(){
   if(!fits(session)||!storyOpen)return;
   const data=lifeChapters(session.events);
   if(!data)return;
   horizonObserver?.disconnect();horizonObserver=null;returnObserver?.disconnect();returnObserver=null;yearObserver?.disconnect();yearObserver=null;finalObserver?.disconnect();finalObserver=null;
   storyContent.replaceChildren();
   const cover=node("div","lmLifeCover");
   // A short-lived in-memory promise cache is scoped to this rendered story.
   // An annual page can reuse a photo already selected in an earlier chapter.
   const activeStory=session,storyPhotos=new Map();
   const storyCurrent=()=>fits(activeStory)&&storyOpen&&cover.isConnected;
   function photoFor(id){
    if(!storyCurrent()||typeof loadFirstPhoto!=="function")return Promise.resolve("");
    const prior=storyPhotos.get(id);
    if(prior&&Date.now()-prior.at<240000)return prior.promise;
    const promise=Promise.resolve().then(()=>storyCurrent()?loadFirstPhoto(id,storyCurrent):"").catch(()=> "");
    storyPhotos.set(id,{at:Date.now(),promise});return promise;
   }
   const title=node("h3","lmLifeTitle","Ma vie en voyages");title.id="lmStoryTitle";
   const span=data.first.item.year===data.last.item.year?data.first.item.year:data.first.item.year+" — "+data.last.item.year;
   cover.append(node("p","lmLifeKicker","J’Y ÉTAIS · MON HISTOIRE"),title,node("p","lmLifePeriod",span));
   const stats=node("div","lmLifeStats");
   for(const [value,name] of [[data.trips,fr.word(data.trips,"voyage")],[data.countries,"pays"],[data.continents.length,fr.word(data.continents.length,"continent")]]){
    const stat=node("div","");stat.append(node("strong","",String(value)),node("span","",name));stats.append(stat);
   }
   cover.append(stats);storyContent.append(cover);
   let chapterNumber=0;
   function chapter(title,subtitle){
    const section=node("section","lmLifeChapter");
    section.append(node("p","lmLifeChapterNo","CHAPITRE "+String(++chapterNumber).padStart(2,"0")),node("h4","",title),node("p","lmLifeSubtitle",subtitle));
    storyContent.append(section);return section;
   }
   function memory(ref,subtitle=""){
    const item=ref.item,button=node("button","lmLifeMemory");button.type="button";
    const seal=node("span","lmLifeSeal");seal.setAttribute("aria-hidden","true");
    const mark=art.design(item.code,item.date);if(mark){seal.innerHTML=mark.svg;seal.style.setProperty("--lm-life-tilt",mark.tilt+"deg")}
    const info=node("span","lmLifeInfo");
    if(subtitle)info.append(node("small","lmLifeMeta",subtitle));
    info.append(node("strong","",item.name),node("small","",dates.short(item.date)));
    if(item.cities.length)info.append(node("small","",item.cities.join(", ")));
    info.append(node("span","lmLifeRead","Ouvrir le souvenir ›"));
    button.append(seal,info);
    button.onclick=()=>{
     if(!fits(session)||!storyOpen)return;
     const saved={...remember(session),id:item.id,code:item.code,index:ref.index,storyY:scroll.scrollTop};
     close();openTrip(item.id,()=>open(saved,true));
    };
    return button;
   }
   const first=chapter("Mes premiers pas","Le premier voyage inscrit dans mon carnet.");
   const firstMemory=memory(data.first);
   first.append(firstMemory);
   // Only the first recorded trip requests a photograph. Keep the original
   // stamp card intact until a private image has actually decoded.
   if(typeof loadFirstPhoto==="function"){
    const active=session;
    const current=()=>fits(active)&&storyOpen&&firstMemory.isConnected;
    Promise.resolve().then(()=>current()?photoFor(data.first.item.id):"").then(async url=>{
     if(!url||!current())return;
     const image=node("img","");image.alt="Photo personnelle du voyage";image.decoding="async";image.referrerPolicy="no-referrer";
     image.src=url;
     try{await image.decode()}catch{return}
     if(!current())return;
     const photo=node("span","lmLifePhoto");photo.append(image);
     const label=node("span","lmLifePhotoCaption","Photo du voyage");
     const text=node("span","lmLifePhotoText");text.append(...firstMemory.children);
     firstMemory.classList.add("lmLifeWithPhoto");
     firstMemory.append(photo,label,text);
    }).catch(()=>{/* The original stamp remains readable. */});
   }
   if(data.continents.length>1){
    const horizons=chapter("De nouveaux horizons","Mes premières visites sur de nouveaux continents.");
    horizons.classList.add("lmHorizons");
    const active=session,targets=new Map();
    function illustrate(button,ref){
     const current=()=>fits(active)&&storyOpen&&button.isConnected;
     if(!current()||typeof loadFirstPhoto!=="function"||ref.item.stop)return;
     Promise.resolve().then(()=>current()?photoFor(ref.item.id):"").then(async url=>{
      if(!url||!current())return;
      const image=node("img","");image.alt="Photo personnelle du voyage";image.decoding="async";image.referrerPolicy="no-referrer";
      image.src=url;
      try{await image.decode()}catch{return}
      if(!current())return;
      const seal=button.querySelector(".lmLifeSeal");
      if(!seal)return;
      const plate=node("span","lmHorizonPlate"),photo=node("span","lmHorizonPhoto");
      photo.append(image);
      plate.append(photo,node("span","lmHorizonPhotoNote","Photo du voyage"),seal);
      button.prepend(plate);button.classList.add("lmHorizonWithPhoto");
     }).catch(()=>{/* Keep the original stamp card. */});
    }
    for(const [i,ref] of data.continents.slice(1).entries()){
     const button=memory(ref,ref.name);
     if(i%2)button.classList.add("lmHorizonReverse");
     horizons.append(button);
     // A trip-wide cover is not necessarily a photograph of a stop.
     if(!ref.item.stop)targets.set(button,ref);
    }
    if(typeof root.IntersectionObserver==="function"&&targets.size){
     const observer=new root.IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
       observer.unobserve(entry.target);
       const ref=targets.get(entry.target);targets.delete(entry.target);
       if(ref)illustrate(entry.target,ref);
      }
     },{root:scroll,rootMargin:"120px 0px"});
     horizonObserver=observer;
     for(const button of targets.keys())observer.observe(button);
    }else for(const [button,ref] of targets)illustrate(button,ref);
   }
   if(data.returns.length){
    const returns=chapter("Les lieux où je suis retourné","Deux moments de mon histoire, une même destination.");
    returns.classList.add("lmReturns");
    const active=session,targets=new Map();
    function visitPrint(ref,label){
     const item=ref.item,button=node("button","lmReturnVisit");button.type="button";
     button.setAttribute("aria-label",label+" · "+item.name+" · "+dates.short(item.date)+" · Ouvrir le souvenir");
     const plate=node("span","lmReturnPlate"),seal=node("span","lmLifeSeal");
     seal.setAttribute("aria-hidden","true");
     const mark=art.design(item.code,item.date);
     if(mark){seal.innerHTML=mark.svg;seal.style.setProperty("--lm-life-tilt",mark.tilt+"deg")}
     plate.append(seal);
     button.append(node("span","lmReturnLabel",label),node("span","lmReturnDate",dates.short(item.date)),plate);
     if(item.cities.length)button.append(node("span","lmReturnCities",item.cities.join(", ")));
     button.append(node("span","lmReturnRead","Ouvrir le souvenir ›"));
     button.onclick=()=>{
      if(!fits(active)||!storyOpen)return;
      const saved={...remember(active),id:item.id,code:item.code,index:ref.index,storyY:scroll.scrollTop};
      close();openTrip(item.id,()=>open(saved,true));
     };
     if(!item.stop)targets.set(button,{ref,plate,seal});
     return button;
    }
    function illustrateReturn(button,{ref,plate,seal}){
     const current=()=>fits(active)&&storyOpen&&button.isConnected;
     if(!current()||typeof loadFirstPhoto!=="function")return;
     Promise.resolve().then(()=>current()?photoFor(ref.item.id):"").then(async url=>{
      if(!url||!current())return;
      const image=node("img","");image.alt="Photo du voyage";image.decoding="async";image.referrerPolicy="no-referrer";image.src=url;
      try{await image.decode()}catch{return}
      if(!current())return;
      // Keep the dated stamp beneath the actual photograph.
      plate.replaceChildren(image);plate.after(seal);button.classList.add("lmReturnHasPhoto");
     }).catch(()=>{/* The dated stamp remains available. */});
    }
    for(const ref of data.returns){
     const pair=node("article","lmReturnPair"),heading=node("div","lmReturnHeading"),grid=node("div","lmReturnGrid");
     heading.append(node("h5","",ref.first.item.name),node("small","",fr.count(ref.visits,"visite")));
     grid.append(visitPrint(ref.first,"Première visite"),visitPrint(ref.last,"Dernière visite"));
     pair.append(heading,grid);returns.append(pair);
    }
    if(typeof root.IntersectionObserver==="function"&&targets.size){
     const observer=new root.IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
       observer.unobserve(entry.target);
       const ref=targets.get(entry.target);targets.delete(entry.target);
       if(ref)illustrateReturn(entry.target,ref);
      }
     },{root:scroll,rootMargin:"120px 0px"});
     returnObserver=observer;
     for(const button of targets.keys())observer.observe(button);
    }else for(const [button,ref] of targets)illustrateReturn(button,ref);
   }
   const years=chapter("Au fil des années","Les destinations et les souvenirs qui ont marqué chaque année de mon carnet.");
   const yearList=node("div","lmLifeYears lmAnnualTimeline"),annualTargets=new Map();
   function illustrateYear(button,entry,plate){
    const current=()=>storyCurrent()&&button.isConnected;
    if(!current())return;
    // At most three distinct main trips are considered; never use a stop's cover.
    void (async()=>{
     for(const id of entry.photoCandidates){
      if(!current())return;
      const url=await photoFor(id);
      if(!url||!current())continue;
      const image=node("img","");image.alt="Photo d’un voyage de "+entry.year;image.decoding="async";image.referrerPolicy="no-referrer";image.src=url;
      try{await image.decode()}catch{continue}
      if(!current())return;
      const visit=activeStory.events.find(v=>v.id===id&&!v.stop&&v.year===entry.year);
      if(!visit)return;
      plate.replaceChildren(image);
      const caption=node("span","lmAnnualPhotoLabel","Photo du voyage · "+visit.name);
      plate.after(caption);button.classList.add("lmAnnualIllustrated");
      if(entry.trips>1)button.classList.add("lmAnnualWide");
      return;
     }
    })().catch(()=>{/* Keep the dated stamp. */});
   }
   for(const entry of data.years){
    const button=node("button","lmLifeYear");button.type="button";button.dataset.year=entry.year;
    const info=node("span","lmAnnualHeading");info.append(node("strong","",entry.year),node("small","",fr.count(entry.trips,"voyage")+" · "+entry.countries+" pays"));
    const places=node("span","lmAnnualPlaces");
    for(const name of entry.destinations.slice(0,4))places.append(node("span","",name));
    if(entry.destinations.length>4)places.append(node("small","lmAnnualMore","+"+(entry.destinations.length-4)+" autres pays"));
    const plate=node("span","lmAnnualPlate"),seal=node("span","lmLifeSeal");seal.setAttribute("aria-hidden","true");
    const mark=art.design(entry.first.item.code,entry.first.item.date);
    if(mark){seal.innerHTML=mark.svg;seal.style.setProperty("--lm-life-tilt",mark.tilt+"deg")}
    plate.append(seal);
    const action=node("span","lmAnnualAction");action.append(node("span","","Explorer cette année"),node("span","lmLifeYearArrow","›"));
    button.append(info,places,plate,action);
    button.onclick=()=>{
     if(!fits(session)||!storyOpen)return;
     leaveIndex(false);enterIndex();search.value=entry.year;renderIndex();search.focus({preventScroll:true});
    };
    yearList.append(button);
    if(entry.photoCandidates.length)annualTargets.set(button,{entry,plate});
   }
   years.append(yearList);
   if(typeof root.IntersectionObserver==="function"&&annualTargets.size){
    const observer=new root.IntersectionObserver(entries=>{
     for(const e of entries)if(e.isIntersecting){
      observer.unobserve(e.target);
      const item=annualTargets.get(e.target);annualTargets.delete(e.target);
      if(item)illustrateYear(e.target,item.entry,item.plate);
     }
    },{root:scroll,rootMargin:"0px",threshold:0.25});
    yearObserver=observer;
    for(const button of annualTargets.keys())observer.observe(button);
   }else for(const [button,item] of annualTargets)illustrateYear(button,item.entry,item.plate);
   const end=chapter("L’histoire continue…","Chaque nouveau voyage ajoute une page à mon histoire.");
   end.classList.add("lmLifeFinal");
   // A one-visit story already features that memory in its opening chapter.
   if(data.last.index!==data.first.index){
    const finalMemory=memory(data.last,"Dernier souvenir du carnet");
    finalMemory.classList.add("lmFinalMemory");
    end.append(finalMemory);
    const current=()=>storyCurrent()&&finalMemory.isConnected;
    function illustrateFinal(){
     if(!current()||data.last.item.stop)return;
     void (async()=>{
      const url=await photoFor(data.last.item.id);
      if(!url||!current())return;
      const image=node("img","");image.alt="Photo du dernier voyage";image.decoding="async";image.referrerPolicy="no-referrer";image.src=url;
      try{await image.decode()}catch{return}
      if(!current())return;
      const photo=node("span","lmFinalPicture");photo.append(image);
      const caption=node("span","lmFinalCaption","Photo du voyage");
      const text=node("span","lmFinalText");
      const info=finalMemory.querySelector(".lmLifeInfo"),seal=finalMemory.querySelector(".lmLifeSeal");
      if(!info||!seal)return;
      text.append(info,seal);
      finalMemory.classList.add("lmFinalIllustrated");
      finalMemory.append(photo,caption,text);
     })().catch(()=>{/* The original dated stamp stays available. */});
    }
    // A photograph of the main trip must not be attributed to a later stop.
    if(!data.last.item.stop){
     if(typeof root.IntersectionObserver==="function"){
      const observer=new root.IntersectionObserver(entries=>{
       if(entries.some(entry=>entry.isIntersecting)){
        observer.disconnect();illustrateFinal();
       }
      },{root:scroll,rootMargin:"0px",threshold:0.15});
      finalObserver=observer;observer.observe(finalMemory);
     }else illustrateFinal();
    }
   }
   const colophon=node("div","lmFinalColophon"),rule=node("span","lmFinalRule","✦");
   rule.setAttribute("aria-hidden","true");
   colophon.append(rule,node("p","lmFinalQuote","Il reste tant de pages à écrire…"),
    node("p","lmFinalInvitation","À mon prochain voyage, un nouveau souvenir."),
    node("p","lmLifeSignature","J’y étais"));
   end.append(colophon);
  }
  function enterStory(){
   if(!fits(session)||storyOpen)return;
   stop();indexOpen=true;storyOpen=true;ledger.hidden=true;story.hidden=false;
   list.replaceChildren();search.value="";count.textContent="";
   map.hidden=sheet.hidden=timeline.hidden=true;
   scroll.classList.add("lmIndexMode");by("lmTitle").textContent="Ma vie en voyages";
   renderStory();scroll.scrollTop=0;storyBack.focus({preventScroll:true});
  }
  storyLaunch.onclick=()=>open(null,true);storyLink.onclick=enterStory;storyBack.onclick=()=>leaveIndex();
  function renderIndex(){
   if(!fits(session)||!indexOpen||storyOpen)return;
   const groups=indexEntries(session.events,search.value);
   const total=groups.reduce((n,g)=>n+g.entries.length,0);
   count.textContent=total?fr.count(total,"visite"):"Aucun souvenir ne correspond.";
   list.replaceChildren();
   for(const group of groups){
    const section=node("section","lmIndexYear");
    const title=node("h4","",group.year);
    const entries=node("ol","lmIndexEntries");
    for(const {index,item} of group.entries){
     const li=node("li",""),button=node("button","lmIndexEntry");
     button.type="button";button.dataset.visitIndex=String(index);
     if(index===session.index)button.setAttribute("aria-current","true");
     const date=node("span","lmIndexDate",dates.short(item.date));
     const description=node("span","lmIndexDescription");
     description.append(node("strong","",item.name));
     if(item.cities.length)description.append(node("small","",item.cities.join(", ")));
     const detail=node("span","lmIndexDetail",item.stop?"Étape":item.visit===1?"Première visite":item.visit+"ᵉ visite");
     description.append(detail);
     const arrow=node("span","lmIndexArrow","›");arrow.setAttribute("aria-hidden","true");
     button.append(date,description,arrow);li.append(button);entries.append(li);
     button.onclick=()=>{if(!fits(session))return;leaveIndex(false);jump(index,false);album.focus({preventScroll:true})};
    }
    section.append(title,entries);list.append(section);
   }
  }
  function enterIndex(){
   if(!fits(session)||indexOpen)return;
   stop();indexOpen=true;search.value="";
   map.hidden=sheet.hidden=timeline.hidden=true;ledger.hidden=false;
   scroll.classList.add("lmIndexMode");indexButton.setAttribute("aria-expanded","true");
   renderIndex();scroll.scrollTop=0;back.focus({preventScroll:true});
  }
  function leaveIndex(focus=true){
   horizonObserver?.disconnect();horizonObserver=null;returnObserver?.disconnect();returnObserver=null;yearObserver?.disconnect();yearObserver=null;finalObserver?.disconnect();finalObserver=null;
   indexOpen=false;storyOpen=false;ledger.hidden=story.hidden=true;storyContent.replaceChildren();
   by("lmTitle").textContent="Ma carte vivante";map.hidden=sheet.hidden=false;
   timeline.hidden=!session||session.events.length===1;
   scroll.classList.remove("lmIndexMode");indexButton.setAttribute("aria-expanded","false");
   list.replaceChildren();search.value="";count.textContent="";scroll.scrollTop=0;
   if(focus&&fits(session)){paint(false);indexButton.focus({preventScroll:true})}
  }
  indexButton.onclick=enterIndex;back.onclick=()=>leaveIndex();search.oninput=renderIndex;
  function fits(s){return !!s&&s===session&&get()?.owner===s.owner&&dlg.open}
  function stop(){
   clearTimeout(timer);timer=0;
   if(!session)return;
   session.running=false;
   play.dataset.mode=session.index===session.events.length-1?"again":"start";
   play.setAttribute("aria-label",play.dataset.mode==="again"?"Relire depuis le début":"Lire le parcours");
  }
  function close(){
   stop();leaveIndex(false);session=null;gesture=null;
   cancelAnimationFrame(resize);painter?.stop();painter=null;
   if(dlg.open)dlg.close();
   holder.replaceChildren();year.replaceChildren();stamp.replaceChildren();
   for(const id of ["lmDate","lmName","lmCities","lmStats","lmPlace","lmCount","lmMessage","lmStart","lmEnd"])by(id).textContent="";
   range.value="0";range.max="0";range.removeAttribute("aria-valuetext");
   range.style.removeProperty("--lm-progress");
   world.setAttribute("aria-pressed","false");
  }
  function reset(){
   close();launch.hidden=storyLaunch.hidden=true;by("lmPeriod").textContent="";
  }
  function paint(animate=false){
   const s=session;
   if(!fits(s)||!painter||indexOpen)return;
   const here=s.events[s.index],located=painter.has(here.code);
   painter.draw(s.events,s.index,s.whole||!located,animate&&!motion.matches);
   world.hidden=!located;
   world.setAttribute("aria-pressed",String(s.whole));
   by("lmWorldLabel").textContent=s.whole?"Pays":"Monde";
   by("lmMessage").textContent=located?"":"Pays non localisé sur ce fond de carte";
  }
  function show(animate){
   const s=session;
   if(!fits(s))return;
   const item=s.events[s.index],n=s.events.length;
   const caption=dates.short(item.date);
   const visit=item.visit===1?"Première visite":item.visit+"ᵉ visite";
   by("lmDate").textContent=caption;
   by("lmPlace").textContent=item.stop?"Étape":visit;
   by("lmName").textContent=item.name;
   by("lmName").classList.toggle("lmLong",item.name.length>14);
   by("lmCities").textContent=item.cities.join(", ");
   by("lmStats").textContent=item.countries+" pays"+(item.continents?" · "+fr.count(item.continents,"continent"):"");
   by("lmCount").textContent=(s.index+1)+" sur "+n;
   // This illustration is for this visit. The passport keeps the first date.
   const mark=art.design(item.code,item.date);
   stamp.innerHTML=mark.svg;
   stamp.style.setProperty("--lm-angle",mark.tilt+"deg");
   year.value=item.year;range.value=String(s.index);
   range.setAttribute("aria-valuetext",item.name+", "+caption+", "+by("lmCount").textContent);
   range.style.setProperty("--lm-progress",(s.index*100/Math.max(1,n-1))+"%");
   prev.disabled=s.index===0;next.disabled=s.index===n-1;
   if(s.index===n-1||!s.running)stop();
   paint(animate);
  }
  function jump(index,animate=true){
   const s=session;
   if(!fits(s))return;
   stop();s.index=clamp(index,0,s.events.length-1);show(animate);
  }
  function start(){
   const s=session;
   if(!fits(s)||s.events.length<2||document.hidden)return;
   if(s.index===s.events.length-1)jump(0);
   stop();s.running=true;
   play.dataset.mode="pause";play.setAttribute("aria-label","Mettre en pause");
   function advance(){
    if(!fits(s)||!s.running||document.hidden){if(session===s)stop();return}
    s.index++;show(true);
    if(s.running)timer=setTimeout(advance,INTERVAL);
   }
   timer=setTimeout(advance,INTERVAL);
  }
  function fill(events,saved){
   const s=session;
   s.events=events;
   const found=saved?events.findIndex(x=>x.id===saved.id&&x.code===saved.code):0;
   s.index=found>=0?found:clamp(saved.index,0,events.length-1);
   const years=[...new Set(events.map(x=>x.year))];
   year.replaceChildren(...years.map(y=>new Option(y,y)));
   year.disabled=years.length===1;
   year.parentElement.classList.toggle("lmFixed",year.disabled);
   const last=years[years.length-1];
   by("lmStart").textContent=years[0];by("lmEnd").textContent=last;
   timeline.hidden=indexOpen||events.length===1;
   range.max=String(events.length-1);
  }
  function remember(s){
   const {id,code}=s.events[s.index];
   return {owner:s.owner,id,code,index:s.index,whole:s.whole};
  }
  function sync(){
   const data=get();
   if(!data){reset();return}
   if(session&&session.owner!==data.owner)close();
   const events=journey(data);
   if(!events.length){reset();return}
   const from=events[0].year,last=events[events.length-1];
   by("lmPeriod").textContent=(from===last.year?from:from+" – "+last.year)+" · "+last.countries+" pays";
   launch.hidden=storyLaunch.hidden=false;
   if(session){
    const saved=remember(session);
    stop();fill(events,saved);show(false);if(storyOpen)renderStory();else if(indexOpen)renderIndex();
   }
  }
  function open(saved,asStory=false){
   const data=get();
   if(!data||saved&&data.owner!==saved.owner||dlg.open)return;
   const events=journey(data);
   if(!events.length)return;
   const s=session={owner:data.owner,whole:!!saved?.whole,running:false};
   fill(events,saved);world.hidden=true;
   by("lmMessage").textContent="Chargement de la carte…";
   dlg.showModal();show(false);
   (saved?album:by("lmClose")).focus({preventScroll:true});
   // The local outlines and centres are public. The user's timeline never
   // leaves this dialog. Playback and albums work even if the map is missing.
   loadGeometry().then(({source,points})=>{
    if(!fits(s))return;
    if(source)painter=atlas(source,points,holder);
    if(!painter)throw Error("Carte absente");
    paint(false);
   }).catch(()=>{
    if(fits(s))by("lmMessage").textContent="Fond de carte indisponible. Les souvenirs restent accessibles.";
   });
   if(asStory){enterStory();if(saved?.storyY)scroll.scrollTop=saved.storyY}
   else if(!saved&&!motion.matches)start();
  }
  launch.onclick=()=>open();
  by("lmClose").onclick=close;
  dlg.onclose=()=>{if(!dlg.open)close()};
  dlg.oncancel=e=>{if(indexOpen){e.preventDefault();leaveIndex()}else stop()};
  prev.onclick=()=>jump(session.index-1);
  next.onclick=()=>jump(session.index+1);
  play.onclick=()=>session.running?stop():start();
  year.onpointerdown=year.onfocus=stop;
  year.onchange=()=>jump(session.events.findIndex(x=>x.year===year.value));
  world.onclick=()=>{
   if(!fits(session))return;
   stop();session.whole=!session.whole;paint(true);
  };
  range.oninput=()=>jump(+range.value,false);
  range.onpointerdown=stop;
  album.onclick=()=>{
   if(!fits(session))return;
   const saved=remember(session);close();
   openTrip(saved.id,()=>open(saved));
  };
  dlg.onkeydown=e=>{
   if(indexOpen||e.target===range||e.target===year||e.metaKey||e.ctrlKey||e.altKey||!session)return;
   if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    e.preventDefault();jump(session.index+(e.key==="ArrowRight"?1:-1));
   }
  };
  holder.onclick=e=>{
   const code=e.target.closest?.("[data-spot],[data-land]")?.dataset;
   if(!code||!fits(session))return;
   const target=code.spot||code.land;
   for(let i=session.index;i>=0;i--){
    if(session.events[i].code===target){jump(i);break}
   }
  };
  holder.addEventListener("touchstart",e=>{gesture=e.touches.length===1?e.touches[0]:null},{passive:true});
  holder.addEventListener("touchcancel",()=>{gesture=null},{passive:true});
  holder.addEventListener("touchend",e=>{
   if(!gesture||!session)return;
   const dx=e.changedTouches[0].clientX-gesture.clientX,dy=e.changedTouches[0].clientY-gesture.clientY;
   gesture=null;
   if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*2)jump(session.index+(dx<0?1:-1));
  },{passive:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
  motion.addEventListener?.("change",()=>{if(session&&motion.matches){stop();paint(false)}});
  const redraw=()=>{
   if(!session)return;
   cancelAnimationFrame(resize);
   resize=requestAnimationFrame(()=>paint(false));
  };
  if(root.ResizeObserver)new ResizeObserver(redraw).observe(holder);
  else root.addEventListener("resize",redraw);
  return {sync,reset};
 }
 const api=Object.freeze({journey,frame,indexEntries,lifeChapters,init});
 if(root)root.BEAM_LIVING_MAP=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
