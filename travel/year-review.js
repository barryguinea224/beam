// A calendar year of completed journeys. No account or photo state at module scope.
(function(root){
 "use strict";
 const DAY=root?.BEAM_DAY_EXCURSIONS||(typeof require==="function"?require("./day-excursions.js"):null);
 const ISO=root?.BEAM_COUNTRIES||(typeof require==="function"?require("./countries.js"):null);
 const FR=root?.BEAM_FR_ACCORDS||(typeof require==="function"?require("./fr-accords.js"):null);
 const num=iso=>Date.parse(iso+"T00:00:00Z")/86400000;
 const valid=(t,today)=>t?.id&&!t.deleting&&ISO.valid(t.country_code)&&DAY.validDate(t.entry_date)&&
  DAY.validDate(t.exit_date)&&t.entry_date<=t.exit_date&&t.exit_date<today;
 function years(rows,today){
  const found=new Set();
  if(DAY.validDate(today))for(const t of rows){
   if(!valid(t,today))continue;
   for(let y=+t.entry_date.slice(0,4);y<=+t.exit_date.slice(0,4);y++)found.add(String(y).padStart(4,"0"));
  }
  return [...found].sort().reverse();
 }
 // A New Year stay belongs to both years, but only days in this year count.
 // Merging intervals also avoids counting two border crossings on the same day twice.
 function summary(rows,year,today){
  if(!DAY.validDate(today)||!/^\d{4}$/.test(year))return null;
  const jan=year+"-01-01",dec=year+"-12-31";
  const trips=rows.filter(t=>valid(t,today)&&t.entry_date<=dec&&t.exit_date>=jan)
   .sort((a,b)=>a.entry_date.localeCompare(b.entry_date)||a.exit_date.localeCompare(b.exit_date));
  const cities=new Set(),countries=new Set(),ids=new Set(),entries=[],visits=[];
  let days=0,through=-Infinity;
  const names=t=>(Array.isArray(t.cities)?t.cities:[]).filter(s=>typeof s==="string")
   .map(s=>s.trim().replace(/\s+/gu," ")).filter(Boolean);
  function visit(t,when){
   if(!ISO.valid(t.country_code))return;
   for(const city of names(t))cities.add(t.country_code+"/"+ISO.normalize(city));
   visits.push({code:t.country_code,when});
  }
  for(const t of trips){
   if(ids.has(t.id))continue;
   ids.add(t.id);
   const from=t.entry_date<jan?jan:t.entry_date,to=t.exit_date>dec?dec:t.exit_date;
   days+=Math.max(0,num(to)-Math.max(through+1,num(from))+1);
   through=Math.max(through,num(to));
   visit(t,from);
   for(const s of Array.isArray(t.stops)?t.stops:[]){
    if(!DAY.validDate(s?.entry_date)||!DAY.validDate(s.exit_date)||s.entry_date>s.exit_date||
     s.entry_date>to||s.exit_date<from)continue;
    visit(s,s.entry_date<from?from:s.entry_date);
   }
   entries.push({id:t.id,cover:t.cover_media_id,code:t.country_code,city:(names(t)[0]||"").slice(0,70),
    month:Number(from.slice(5,7))});
  }
  if(!entries.length)return null;
  visits.sort((a,b)=>a.when.localeCompare(b.when)).forEach(v=>countries.add(v.code));
  const stats={trips:entries.length,countries:countries.size,cities:cities.size,days};
  const line=[FR.count(stats.trips,"voyage"),stats.countries+" pays",cities.size?FR.count(cities.size,"ville"):"",
   FR.count(days,"jour")].filter(Boolean).join(" · ");
  return {year,stats,line,codes:[...countries],entries};
 }
 const spread=(list,n)=>list.length<=n?list:Array.from({length:n},(_,i)=>list[Math.round(i*(list.length-1)/Math.max(1,n-1))]);
 // Prioritise chosen covers and favourites. First give each trip a chance, then
 // fill the remaining slots. Sort the result by trip date, never by upload time across trips.
 function select(entries,media,owner){
  const byTrip=new Map(entries.map(e=>[e.id,[]])),seen=new Set();
  for(const p of media){
   if(!owner||p?.user_id!==owner||!byTrip.has(p.trip_id)||!p.id||seen.has(p.id)||
     typeof p.storage_path!=="string"||!p.storage_path.trim())continue;
   seen.add(p.id);byTrip.get(p.trip_id).push(p);
  }
  const groups=entries.map((e,index)=>{
   const rank=p=>p.id===e.cover?0:p.is_favorite===true?1:2;
   return byTrip.get(e.id).map((p,order)=>({index,order,rank:rank(p),path:p.storage_path,
    place:{code:e.code,city:e.city,month:e.month}})).sort((a,b)=>a.rank-b.rank||a.order-b.order);
  }).filter(g=>g.length);
  const pool=[];
  for(let depth=0;pool.length<12;depth++){
   const level=groups.map(g=>g[depth]).filter(Boolean);
   if(!level.length)break;
   pool.push(...spread(level,12-pool.length));
  }
  const selected=new Set(spread(pool.slice(0,groups.length),6));
  // For a small number of trips keep the first pass in full, including favourites.
  if(groups.length<=6){selected.clear();pool.slice(0,6).forEach(p=>selected.add(p))}
  pool.sort((a,b)=>a.index-b.index||a.order-b.order);
  return {paths:pool.map(p=>p.path),places:pool.map(p=>p.place),
   order:pool.flatMap((p,i)=>selected.has(p)?[i]:[])};
 }
 function invite(list,rows,today,open){
  if(!list)return;
  const options=years(rows,today);
  if(!options.length)return;
  const {year,stats}=summary(rows,options[0],today);
  const button=document.createElement("button");
  button.type="button";button.className="yearInvitation";
  button.setAttribute("aria-haspopup","dialog");button.setAttribute("aria-controls","detailShareDialog");
  button.innerHTML='<span class="yearNumber"></span><span class="yearName">Mon année en voyages<small></small></span>'+
   '<svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="none" stroke="currentColor"/>'+
   '<path d="M13 10.5 22 16l-9 5.5Z" fill="currentColor"/></svg>';
  button.querySelector(".yearNumber").textContent=year;
  button.querySelector("small").textContent=FR.count(stats.trips,"voyage")+" · "+stats.countries+" pays · "+FR.count(stats.days,"jour");
  button.onclick=()=>open(year);
  const lead=list.querySelector(".memoryLead");
  if(lead)lead.after(button);
  else if(list.querySelectorAll(".journeyTrip").length===1)list.after(button);
  else list.prepend(button);
 }
 const api=Object.freeze({years,summary,select,invite,spread});
 if(root)root.BEAM_YEAR_REVIEW=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
