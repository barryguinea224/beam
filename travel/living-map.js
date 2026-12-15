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
 function init({get,openTrip,loadGeometry}){
  const by=id=>root?.document?.getElementById?.(id);
  const dlg=by("livingMap"),launch=by("lmOpen"),holder=by("lmDrawing");
  if(!dlg?.showModal||!launch||!book||!geo||!regions||!fr||!dates||!art)return null;
  const motion=root.matchMedia("(prefers-reduced-motion: reduce)");
  const year=by("lmYear"),range=by("lmSeek"),play=by("lmPlay"),world=by("lmWorld");
  const prev=by("lmPrev"),next=by("lmNext"),album=by("lmAlbum"),stamp=by("lmStamp");
  let session=null,painter=null,timer=0,resize=0,gesture=null,indexOpen=false;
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
  function renderIndex(){
   if(!fits(session)||!indexOpen)return;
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
   indexOpen=false;ledger.hidden=true;map.hidden=sheet.hidden=false;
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
   close();launch.hidden=true;by("lmPeriod").textContent="";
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
   launch.hidden=false;
   if(session){
    const saved=remember(session);
    stop();fill(events,saved);show(false);if(indexOpen)renderIndex();
   }
  }
  function open(saved){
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
   if(!saved&&!motion.matches)start();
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
 const api=Object.freeze({journey,frame,indexEntries,init});
 if(root)root.BEAM_LIVING_MAP=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
