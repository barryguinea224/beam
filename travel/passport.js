// J’y étais · a country stamp is derived from the dates already in this notebook.
(function(root){
 "use strict";
 const ISO=root?.BEAM_COUNTRIES||(typeof require==="function"?require("./countries.js"):null);
 const DAY=root?.BEAM_DAY_EXCURSIONS||(typeof require==="function"?require("./day-excursions.js"):null);
 const FR=root?.BEAM_FR_ACCORDS||(typeof require==="function"?require("./fr-accords.js"):null);
 const REGIONS=root?.BEAM_CONTINENTS||(typeof require==="function"?require("./continents.js"):null);
 const ART=root?.BEAM_STAMP_ART||(typeof require==="function"?require("./passport-art.js"):null);
 const SIZE=6;
 const alphabet=new Intl.Collator("fr",{sensitivity:"base"});
 function collection(rows,today,owner){
  if(!DAY.validDate(today)||!Array.isArray(rows))return [];
  const entries=new Map();
  const eligible=row=>row&&!row.deleting&&(!owner||!row.user_id||row.user_id===owner)&&
   DAY.validDate(row.entry_date)&&row.entry_date<=today;
  for(const trip of rows){
   if(!eligible(trip)||!trip.id)continue;
   for(const row of [trip,...(Array.isArray(trip.stops)?trip.stops:[])]){
    if(!eligible(row)||!ISO.valid(row.country_code))continue;
    const code=row.country_code,date=row.entry_date;
    let stamp=entries.get(code);
    if(!stamp){
     stamp={code,name:ISO.NAMES[code],region:REGIONS.BY_CODE[code]||"Autres",first:date,visits:new Map()};
     entries.set(code,stamp);
    }
    if(date<stamp.first)stamp.first=date;
    // Repeated stopovers in the same country lead to a single album.
    let visit=stamp.visits.get(trip.id);
    if(!visit){
     visit={id:trip.id,date,cities:[],stop:trip.country_code!==code};
     stamp.visits.set(trip.id,visit);
    }
    if(date<visit.date)visit.date=date;
    for(const city of Array.isArray(row.cities)?row.cities:[]){
     if(typeof city==="string"&&city.trim()&&!visit.cities.includes(city.trim()))visit.cities.push(city.trim());
    }
   }
  }
  return Array.from(entries.values(),s=>({...s,visits:[...s.visits.values()].sort((a,b)=>b.date.localeCompare(a.date))}));
 }
 function sorted(stamps,region="",sort="recent"){
  return stamps.filter(s=>!region||s.region===region).sort((a,b)=>{
   const byDate=sort==="name"?0:sort==="first"?a.first.localeCompare(b.first):b.first.localeCompare(a.first);
   return byDate||alphabet.compare(a.name,b.name);
  });
 }
 // A souvenir to keep outside the app. Draw from a fresh year-only illustration.
 // No screenshot of the account, locations, visit list or exact travel dates.
 async function postcard(code,year){
  const stamp=ART.design(code,year+"-01-01",true);
  if(!stamp)throw Error("Cachet indisponible");
  const img=new Image();
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(stamp.svg.replace('width="240" height="190"','width="1200" height="950"'));
  await img.decode();
  const paper=document.createElement("canvas");
  paper.width=1080;paper.height=1350;
  const ctx=paper.getContext("2d");
  ctx.fillStyle="#faf7ec";ctx.fillRect(0,0,1080,1350);
  const green="#113f35",gold="#997138";
  ctx.strokeStyle=gold;ctx.fillStyle=gold;ctx.lineWidth=3;ctx.strokeRect(43,43,994,1264);
  ctx.lineWidth=1.5;ctx.strokeRect(56,56,968,1238);
  function star(x,y,r){
   ctx.beginPath();ctx.moveTo(x,y-r);
   for(const [dx,dy] of [[.27,-.27],[1,0],[.27,.27],[0,1],[-.27,.27],[-1,0],[-.27,-.27]])ctx.lineTo(x+r*dx,y+r*dy);
   ctx.closePath();ctx.fill();
  }
  function label(text,y,font,color,max=880){
   ctx.textAlign="center";ctx.fillStyle=color;ctx.font=font;ctx.fillText(text,540,y,max);
  }
  star(276,171,13);star(804,171,13);
  label("M O N   P A S S E P O R T",181,"bold 30px Arial, sans-serif",gold);
  ctx.save();ctx.translate(540,546);ctx.rotate(stamp.tilt*Math.PI/180);
  ctx.drawImage(img,-392,-310,784,620);ctx.restore();
  const country=ISO.NAMES[code];
  ctx.font="102px Georgia, serif";
  if(ctx.measureText(country).width>920&&country.includes(" ")){
   const words=country.split(" ");
   let split=1;
   for(let i=2;i<words.length;i++){
    if(Math.abs(words.slice(0,i).join(" ").length-country.length/2)<Math.abs(words.slice(0,split).join(" ").length-country.length/2))split=i;
   }
   label(words.slice(0,split).join(" "),940,"76px Georgia, serif",green);
   label(words.slice(split).join(" "),1025,"76px Georgia, serif",green);
  }else label(country,989,"102px Georgia, serif",green);
  ctx.fillStyle=gold;star(540,1100,18);
  ctx.fillRect(365,1099,138,2);ctx.fillRect(577,1099,138,2);
  label("J’y étais",1214,"italic 62px Georgia, serif",green);
  return new Promise((resolve,reject)=>paper.toBlob(blob=>blob?resolve(blob):reject(Error("PNG")),"image/png"));
 }
 function init({get,openTrip}){
  const dlg=root?.document?.getElementById?.("stampBook");
  if(!dlg?.showModal||!ART||!ISO||!FR||!DAY||!REGIONS)return null;
  const el=id=>document.getElementById(id);
  const grid=el("stampGrid"),list=el("stampVisits"),body=el("stampBody"),select=el("stampRegion"),sort=el("stampOrder");
  const save=el("stampSave"),status=el("stampStatus"),back=el("stampBack");
  const node=(tag,txt)=>{const n=document.createElement(tag);n.textContent=txt;return n};
  const focus=target=>target?.focus({preventScroll:true});
  let state=null,stamps=[],touch=null,pages=1,exportToken=null;
  function reset(){
   state=null;stamps=[];touch=null;exportToken=null;
   if(dlg.open)dlg.close();
   grid.replaceChildren();list.replaceChildren();el("stampLarge").replaceChildren();
   select.replaceChildren();sort.value="recent";
   for(const id of ["stampTotals","stampCountry","stampFirst","stampStatus","stampCount","stampFolio"])el(id).textContent="";
  }
  function draw(target,stamp){
   const {svg,tilt}=ART.design(stamp.code,stamp.first);
   // SVG comes only from the fixed illustrations and validated ISO inputs.
   target.innerHTML=svg;
   target.style.setProperty("--tilt",tilt+"deg");
  }
  function gridView(){
   const rows=sorted(stamps,state.region,state.order);
   pages=Math.max(1,Math.ceil(rows.length/SIZE));
   state.page=Math.max(0,Math.min(state.page,pages-1));
   const n=state.page*SIZE;
   grid.replaceChildren();
   for(const stamp of rows.slice(n,n+SIZE)){
    const button=node("button",""),illustration=node("span","");
    button.type="button";button.dataset.stamp=stamp.code;
    button.setAttribute("aria-label",stamp.name+", première visite le "+DAY.short(stamp.first)+", "+FR.count(stamp.visits.length,"voyage"));
    draw(illustration,stamp);
    button.append(illustration,node("strong",stamp.name));
    button.onclick=()=>{
     state.scroll=body.scrollTop;state.code=stamp.code;
     view();focus(back);
    };
    grid.append(button);
   }
   el("stampFolio").textContent=pages>1?"Page "+(state.page+1)+" sur "+pages:FR.count(rows.length,"cachet");
   el("stampPrev").disabled=state.page===0;
   el("stampNext").disabled=state.page===pages-1;
   el("stampPrev").hidden=el("stampNext").hidden=pages===1;
  }
  function detailView(stamp){
   el("stampCountry").textContent=stamp.name;
   el("stampFirst").textContent="Première visite le "+DAY.short(stamp.first);
   draw(el("stampLarge"),stamp);
   el("stampCount").textContent=stamp.visits.length>1?"Mes voyages":"Mon voyage";
   list.replaceChildren();
   stamp.visits.forEach((visit,i)=>{
    const row=node("button",""),info=node("span","");
    row.type="button";row.dataset.visit=String(i);
    info.append(node("strong",visit.cities.join(", ")||stamp.name),node("small",(visit.stop?"Étape · ":"")+DAY.short(visit.date)));
    row.append(info);
    row.onclick=()=>{
     if(get()?.owner!==state.owner){reset();return}
     const saved={...state,y:body.scrollTop,index:i};
     reset();
     openTrip(visit.id,()=>open(saved));
    };
    list.append(row);
   });
  }
  function view(){
   exportToken=null;save.disabled=false;status.textContent="";
   const current=stamps.find(s=>s.code===state.code);
   if(!current)state.code="";
   dlg.classList.toggle("stampInside",!!current);
   back.hidden=el("stampDetail").hidden=!current;
   el("stampHead").hidden=!!current;
   el("stampTools").hidden=!!current||stamps.length<2;
   el("stampPager").hidden=grid.hidden=!!current||!stamps.length;
   el("stampEmpty").hidden=!!stamps.length;
   if(current)detailView(current);
   else{
    list.replaceChildren();el("stampLarge").replaceChildren();
    el("stampCountry").textContent=el("stampFirst").textContent=el("stampCount").textContent="";
    gridView();
   }
   body.scrollTop=0;
  }
  function sync(){
   if(!state)return;
   const data=get();
   if(!data||state.owner!==data.owner){reset();return}
   const before=body.scrollTop,active=document.activeElement?.dataset;
   stamps=collection(data.rows,data.today,data.owner);
   const regions=[...new Set(stamps.map(s=>s.region))].sort(alphabet.compare);
   if(!regions.includes(state.region)||regions.length<2)state.region="";
   select.replaceChildren(new Option("Tous les continents",""),...regions.map(r=>new Option(r,r)));
   select.value=state.region;select.hidden=regions.length<2;
   sort.value=state.order;
   const countries=stamps.map(s=>s.code),journeys=new Set(stamps.flatMap(s=>s.visits.map(v=>v.id))).size;
   el("stampTotals").textContent=stamps.length?[stamps.length+" pays",FR.count(REGIONS.fromCodes(countries),"continent"),FR.count(journeys,"voyage")].join(" · "):"J’y étais";
   view();body.scrollTop=before;
   if(active?.stamp)focus(grid.querySelector('[data-stamp="'+active.stamp+'"]'));
   else if(active?.visit)focus(list.children[+active.visit]);
  }
  function open(saved){
   const owner=get()?.owner;
   if(!owner||saved&&owner!==saved.owner||dlg.open)return;
   state=saved||{owner,page:0,order:"recent",region:"",code:"",scroll:0};
   sync();
   if(!state)return;
   dlg.showModal();
   body.scrollTop=saved?.y||0;
   focus(state.code?list.children[state.index]||back:el("stampClose"));
  }
  function turn(d){
   if(!state||state.code||state.page+d<0||state.page+d>=pages)return;
   state.page+=d;
   gridView();body.scrollTop=0;
   if(grid.contains(document.activeElement)||document.activeElement===document.body)focus(grid.firstElementChild);
   if(document.activeElement?.disabled)focus(el(d>0?"stampPrev":"stampNext"));
  }
  function goBack(){
   const code=state.code;
   state.code="";view();body.scrollTop=state.scroll;
   focus(grid.querySelector('[data-stamp="'+code+'"]'));
  }
  back.onclick=goBack;
  el("stampClose").onclick=reset;
  dlg.onclose=()=>{if(!dlg.open)reset()};
  dlg.oncancel=e=>{if(state?.code){e.preventDefault();goBack()}};
  dlg.onkeydown=e=>{
   if(e.target.tagName==="SELECT"||e.altKey||e.ctrlKey||e.metaKey||state?.code)return;
   if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();turn(e.key==="ArrowRight"?1:-1)}
  };
  select.onchange=sort.onchange=()=>{state.region=select.value;state.order=sort.value;state.page=0;view()};
  el("stampPrev").onclick=()=>turn(-1);
  el("stampNext").onclick=()=>turn(1);
  grid.addEventListener("touchstart",e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
  grid.addEventListener("touchcancel",()=>{touch=null},{passive:true});
  grid.addEventListener("touchend",e=>{
   if(!touch)return;
   const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
   touch=null;
   if(Math.abs(dx)>54&&Math.abs(dx)>2*Math.abs(dy))turn(dx<0?1:-1);
  },{passive:true});
  save.onclick=async()=>{
   const stamp=stamps.find(s=>s.code===state?.code);
   if(!stamp||get()?.owner!==state?.owner)return;
   const token=exportToken={},year=stamp.first.slice(0,4);
   save.disabled=true;status.textContent="";
   try{
    const blob=await postcard(stamp.code,year);
    if(token!==exportToken||get()?.owner!==state?.owner||!dlg.open)return;
    const link=node("a","");
    link.download="jyetais-"+stamp.code+"-"+year+".png";
    link.href=URL.createObjectURL(blob);
    dlg.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    status.textContent="Image prête au téléchargement.";
   }catch{if(token===exportToken)status.textContent="Impossible de créer l’image. Réessayez."}
   finally{if(token===exportToken)save.disabled=false}
  };
  for(const id of ["mapPassport","profilePassport"]){
   const trigger=el(id);
   trigger.hidden=false;trigger.onclick=()=>open();
  }
  return {reset,sync};
 }
 const api=Object.freeze({collection,sorted,init});
 if(root)root.BEAM_PASSPORT=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
