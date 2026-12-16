// J'y étais travel stops: pure public formatting and safe private-list DOM helpers.
// No user data embedded in assets or service worker.
(function(root){
"use strict";
const FR=root?.BEAM_FR_ACCORDS||(typeof require==="function"?require("./fr-accords.js"):null);
const COUNTRIES=root?.BEAM_COUNTRIES||(typeof require==="function"?require("./countries.js"):null);
const valid=code=>typeof code==="string"&&/^[A-Z]{2}$/.test(code)&&!!COUNTRIES?.NAMES?.[code];
const formatISO=iso=>typeof iso==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(iso)&&
 !Number.isNaN(Date.parse(iso+"T12:00:00Z"));
function date(iso){
 if(!formatISO(iso))return "—";
 return iso.slice(8,10)+"/"+iso.slice(5,7)+"/"+iso.slice(0,4);
}
function days(from,to){
 if(!formatISO(from)||!formatISO(to))return 0;
 return Math.round((Date.parse(to+"T12:00:00Z")-Date.parse(from+"T12:00:00Z"))/86400000)+1;
}
function short(iso,year=false){
 if(!formatISO(iso))return "—";
 return new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",timeZone:"UTC",...(year?{year:"numeric"}:{})})
  .format(new Date(iso+"T12:00:00Z")).replace(/\u202f/g," ").trim();
}
function interval(from,to){
 const sameMonth=from?.slice(0,7)===to?.slice(0,7);
 const yearChange=from?.slice(0,4)!==to?.slice(0,4);
 if(from===to)return short(from,true);
 return (sameMonth?String(Number(from.slice(8,10))):short(from,yearChange))+" → "+short(to,yearChange);
}
function byOrder(rows){
 return (Array.isArray(rows)?rows:[]).filter(s=>valid(s?.country_code))
  .slice().sort((a,b)=>(a.position||0)-(b.position||0)||
   String(a.entry_date).localeCompare(String(b.entry_date))||String(a.id).localeCompare(String(b.id)));
}
function country(code){return COUNTRIES?.NAMES?.[code]||code||"—";}
function cities(row){return (Array.isArray(row?.cities)?row.cities:[]).filter(c=>typeof c==="string"&&c.trim()).join(", ");}
function compact(row){return country(row.country_code)+" ("+interval(row.entry_date,row.exit_date)+")";}
function factual(row){
 const length=days(row.entry_date,row.exit_date);
 return "↳ "+country(row.country_code)+" · "+(cities(row)||"—")+" · "+date(row.entry_date)+
  " → "+date(row.exit_date)+" · "+FR.count(length,"jour")+" · étape";
}
function codes(trip){
 return [...new Set([trip?.country_code,...(trip?.stops||[]).map(s=>s.country_code)].filter(valid))];
}
function validate(input,trip,otherStops=[]){
 const code=input?.country_code,cityList=Array.isArray(input?.cities)?input.cities:[],
   from=input?.entry_date,to=input?.exit_date;
 if(!valid(code))return "Choisissez un pays dans la liste.";
 if(code===trip?.country_code)return "Le pays de l’étape doit être différent du pays du voyage.";
 if(cityList.length>10)return "Une étape peut comporter 10 villes maximum.";
 if(!formatISO(from)||!formatISO(to)||from>to)return "Vérifiez les dates de l’étape.";
 if(from<trip.entry_date||to>trip.exit_date)return "Les dates de l’étape doivent rester dans celles du voyage.";
 // Same rule as the database: a stage may begin the day another ends.
 const day=d=>Date.parse(d+"T00:00:00Z")/864e5,endEx=(a,b)=>a===b?day(b)+1:day(b);
 if(otherStops.some(s=>s.id!==input.id&&day(from)<endEx(s.entry_date,s.exit_date)&&day(s.entry_date)<endEx(from,to)))
  return "Les dates de cette étape chevauchent une autre étape.";
 if(otherStops.filter(s=>s.id!==input.id).length>=10)
  return "Ce voyage comporte déjà 10 étapes (maximum autorisé).";
 return "";
}
function renderList(target,trip,editable,onEdit,onRemove){
 if(!target)return;
 target.replaceChildren();
 // Sort a copy for the diary only. Keep the saved position for same-day stops.
 const doc=target.ownerDocument,list=byOrder(trip?.stops)
  .sort((a,b)=>String(a.entry_date).localeCompare(String(b.entry_date)));
 if(!list.length){const p=doc.createElement("p");p.className="detailEmpty";p.textContent="Aucune étape ajoutée.";target.append(p);return;}
 for(const stop of list){
  const length=days(stop.entry_date,stop.exit_date);
  const item=doc.createElement("div");item.className="tripStopRow";
  item.setAttribute("role","listitem");
  const marker=doc.createElement("div");marker.className="tripStopMarker";
  marker.setAttribute("aria-hidden","true");
  const dot=doc.createElement("span");dot.className="tripStopDot";marker.append(dot);
  const card=doc.createElement("div");card.className="tripStopCard";
  const summary=doc.createElement("div");summary.className="tripStopSummary";
  const flag=doc.createElement("img");flag.className="tripStopFlag";flag.setAttribute("alt","");
  flag.setAttribute("aria-hidden","true");flag.src="./assets/flags/"+stop.country_code.toLowerCase()+".svg";
  const info=doc.createElement("div");info.className="tripStopInfo";
  const location=cities(stop),name=doc.createElement(location?"span":"strong");
  name.className="tripStopCountry";name.append(flag,country(stop.country_code));info.append(name);
  if(location){
   const city=doc.createElement("strong");city.textContent=location;info.append(city);
  }
  const from=stop.entry_date,to=stop.exit_date,day=from===to;
  const dates=doc.createElement("span");dates.className="tripStopDates";
  dates.textContent=interval(from,to)+(!day&&from?.slice(0,4)===to?.slice(0,4)?" "+to.slice(0,4):"");
  const duration=doc.createElement("span");duration.className="tripStopDuration";
  duration.textContent=day?"Excursion · 1 jour":FR.count(length,"jour");
  dates.append(" · ",duration);
  const stamp=doc.createElement("span");stamp.className="tripStopStamp";
  stamp.setAttribute("aria-hidden","true");
  // Use the same dated, country-specific artwork as the album cover.
  // Standalone SVG image avoids shared IDs and inherited SVG rules.
  const art=root?.BEAM_VISUAL_CARDS?.countryArt(stop.country_code);
  const design=root?.BEAM_STAMP_ART?.design?.(stop.country_code,stop.entry_date);
  if(design||art){
   const image=doc.createElement("img");image.alt="";
   if(design){
    stamp.classList.add("tripStopDatedStamp");
    stamp.style.setProperty("--stop-stamp-tilt",design.tilt+"deg");
    image.addEventListener("error",()=>{
     stamp.classList.remove("tripStopDatedStamp");
     stamp.style.removeProperty("--stop-stamp-tilt");
     if(art)image.src=art;else image.remove();
    },{once:true});
    image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(design.svg);
   }else image.src=art;
   stamp.append(image);
  }
  summary.append(info,stamp,dates);card.append(summary);
  if(editable){
   const buttons=doc.createElement("div");buttons.className="tripStopActions";
   for(const [label,action] of [["Modifier",()=>onEdit(stop)],["Supprimer",()=>onRemove(stop)]]){
    const b=doc.createElement("button");b.type="button";b.className="btn ghost";
    b.textContent=label;b.addEventListener("click",action);buttons.append(b);
   }
   card.append(buttons);
  }
  item.append(marker,card);
  target.append(item);
 }
}
const api=Object.freeze({valid,country,cities,date,days,short,interval,byOrder,compact,factual,codes,validate,renderList});
if(root)root.BEAM_TRIP_STOPS=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
