// J'y étais — presentation-only ordering; never changes server rows or PDF.
(function(root){
 "use strict";
 const KEY="jyetais.trip.sort.v1";
 const DEFAULT="recent";
 const MODES=Object.freeze(["recent","oldest","country"]);
 function normalize(value){return MODES.includes(value)?value:DEFAULT}
 function read(storage){
  try{return normalize(storage?.getItem(KEY))}catch{return DEFAULT}
 }
 function write(storage,mode){
  const value=normalize(mode);
  try{storage?.setItem(KEY,value)}catch{}
  return value;
 }
 function order(rows,mode,countryName=code=>code){
  const sort=normalize(mode);
  return (Array.isArray(rows)?rows:[]).slice().sort((a,b)=>{
   if(sort==="country"){
    const n=String(countryName(a.country_code)||"").localeCompare(String(countryName(b.country_code)||""),"fr",{sensitivity:"base"});
    if(n)return n;
   }
   const direction=sort==="oldest"?1:-1;
   const byEntry=String(a.entry_date||"").localeCompare(String(b.entry_date||""));
   if(byEntry)return byEntry*direction;
   const byExit=String(a.exit_date||"").localeCompare(String(b.exit_date||""));
   if(byExit)return byExit*direction;
   return String(a.id||"").localeCompare(String(b.id||""));
  });
 }
 // Build a short-lived index from the same fields available in the offline notebook.
 // No journal text, contact information, signed images or original records are kept.
 function fold(text){
  return String(text||"").toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")
   .replace(/œ/g,"oe").replace(/æ/g,"ae").replace(/[^\p{L}\p{N}]+/gu," ").trim();
 }
 const months="janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre".split(" ");
 function place(row,countryName){
  const country=countryName(row.country_code)||"";
  const cities=Array.isArray(row.cities)?row.cities.filter(s=>typeof s==="string"&&s.trim()):[];
  return {country,cities,key:fold([country,...cities].join(" "))};
 }
 function monthNumber(iso){
  return Number(iso.slice(0,4))*12+Number(iso.slice(5,7))-1;
 }
 function searchIndex(rows,countryName,day){
  const valid=(Array.isArray(rows)?rows:[]).filter(t=>t?.id&&!t.deleting&&typeof t.entry_date==="string");
  // Most recent memories first, then planned trips in departure order.
  const memories=order(valid.filter(t=>t.entry_date<=day),"recent");
  const planned=order(valid.filter(t=>t.entry_date>day),"oldest");
  return [...memories,...planned].map(t=>{
   const main=place(t,countryName),title=typeof t.title==="string"?t.title.trim():"";
   return {id:t.id,country_code:t.country_code,title,cities:main.cities,country:main.country,
    entry_date:t.entry_date,exit_date:t.exit_date||t.entry_date,key:fold(title+" "+main.key),
    first:monthNumber(t.entry_date),last:monthNumber(t.exit_date||t.entry_date),
    stops:(Array.isArray(t.stops)?t.stops:[]).filter(Boolean).map(s=>place(s,countryName))};
  });
 }
 function search(index,query){
  const terms=fold(query).split(" ").filter(Boolean),matches=[];
  const year=terms.find(word=>/^\d{4}$/.test(word));
  const words=terms.filter(word=>word!==year).map(text=>({text,month:months.indexOf(text)}));
  for(const trip of index){
   // A January search must also find a trip that started in December.
   const first=year?Math.max(trip.first,Number(year)*12):trip.first;
   const last=year?Math.min(trip.last,Number(year)*12+11):trip.last;
   if(first>last)continue;
   let stop=null;
   const ok=words.every(({text,month})=>{
    if(trip.key.includes(text))return true;
    if(month>=0&&first+(month-first%12+12)%12<=last)return true;
    const found=trip.stops.find(s=>s.key.includes(text));
    if(found&&!stop)stop=found;
    return !!found;
   });
   if(ok)matches.push({trip,stop});
  }
  return matches;
 }
 const api=Object.freeze({KEY,DEFAULT,MODES,normalize,read,write,order,searchIndex,search});
 if(root)root.BEAM_TRIP_LIST=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
