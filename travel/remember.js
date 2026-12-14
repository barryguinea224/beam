// A memory belongs to the existing notebook. No second list of images, no
// retained account state and no additional data source.
(function(root){
 "use strict";
 const DAY=root?.BEAM_DAY_EXCURSIONS||(typeof require==="function"?require("./day-excursions.js"):null);
 const dayNumber=iso=>Date.parse(iso+"T00:00:00Z")/86400000;
 // Match a calendar day in a stay, including a trip spanning two years.
 // Invalid anniversaries (29 February in an ordinary year) are never rounded.
 function anniversary(start,end,today){
  const now=Number(today.slice(0,4)),suffix=today.slice(4);
  // The first occurrence fits in the next eight years even at a non-leap century.
  const first=Number(start.slice(0,4)),last=Math.min(Number(end.slice(0,4)),now-1,first+8);
  for(let y=first;y<=last;y++){
   const date=String(y).padStart(4,"0")+suffix;
   if(start<=date&&date<=end&&DAY.validDate(date))return now-y;
  }
  return 0;
 }
 function choices(trips,today){
  if(!Array.isArray(trips)||!DAY?.validDate(today))return [];
  const current=dayNumber(today),seen=new Set(),exact=[],others=[];
  for(const trip of trips){
   if(!trip?.id||trip.deleting||seen.has(trip.id))continue;
   const {id,entry_date:start,exit_date:end}=trip;
   if(!DAY.validDate(start)||!DAY.validDate(end)||end<start||start>today)continue;
   if(end>=today)return []; // Keep the current journey at the top.
   seen.add(id);
   if(current-dayNumber(end)<30)continue;
   const years=anniversary(start,end,today);
   const label=years?"Il y a "+(years===1?"un an":years+" ans")+", jour pour jour":"Souvenir du jour";
   (years?exact:others).push({id,label});
  }
  if(!exact.length&&seen.size<2)return [];
  // Stable within a local day, no shuffle on reopening or changing screens.
  const rotate=items=>{
   if(!items.length)return [];
   const offset=((current%items.length)+items.length)%items.length;
   return items.slice(offset).concat(items.slice(0,offset));
  };
  return [...rotate(exact),...rotate(others)];
 }

 // A backgrounded PWA may resume on another local day. Rearrange only the
 // tiles in this view. Do not rerender the whole dashboard or reload photos.
 const feeds=new WeakMap();
 function renew(list,today){
  const current=feeds.get(list);
  if(!current||current.day===today)return;
  current.restore?.();
  show(list,current.dates,today);
 }
 // Promote an actual card and move the previous one back into its original
 // chronological position. Keep loaded covers, intersection observers and links.
 function show(list,rows,today){
  if(!list)return;
  const state={day:today,dates:rows.map(({id,entry_date,exit_date,deleting})=>({id,entry_date,exit_date,deleting}))};
  feeds.set(list,state);
  const choicesToday=choices(state.dates,today);
  const cells=new Map([...list.children].map(node=>[node.dataset.id,node]));
  const deck=choicesToday.filter(item=>cells.has(item.id));
  if(!deck.length)return;
  const slot=list.ownerDocument.createComment("");
  let position=-1;
  function restore(){
   const card=cells.get(deck[position].id);
   card.classList.remove("memoryLead");
   card.querySelector(".memoryWhen").remove();
   card.querySelector(".memoryTools").remove();
   card.querySelector(".tripOpen").removeAttribute("aria-description");
   slot.replaceWith(card);
  }
  function advance(){
   const returning=position!==-1;
   if(returning)restore();
   position=(position+1)%deck.length;
   const {id,label}=deck[position],card=cells.get(id);
   card.before(slot);list.prepend(card);card.classList.add("memoryLead");
   const when=list.ownerDocument.createElement("span");
   when.className="memoryWhen";
   when.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4v6h6M3.4 10A9 9 0 1 1 5 18M12 7v5l3 2"/></svg>';
   when.append(label);
   when.insertAdjacentHTML("beforeend",'<svg class="memoryFlight" aria-hidden="true" viewBox="0 0 86 22">'+
    '<path d="M2 16C22 17 27 3 41 4S46 21 39 16 51 5 65 11" stroke-width="1.25" stroke-dasharray="2 3"/>'+
    '<path fill="currentColor" stroke="none" d="m67 11 4 1 11-5q4-1 2 2l-6 4-2 7-2 1 .1-6-4 1-4-4ZM72 11l-5-5 2-1 8 4Z"/></svg>');
   card.querySelector(".journeyMedia").prepend(when);
   const tools=list.ownerDocument.createElement("div");
   tools.className="memoryTools";
   tools.innerHTML='<button type="button" class="memoryStart">'+
    '<svg class="memoryRead" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/></svg>'+
    '<svg class="memoryWatch" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.8a1 1 0 0 1 1.5-.85l13 8.2a1 1 0 0 1 0 1.7l-13 8.2A1 1 0 0 1 6 20.2Z"/></svg>'+
    '<span>Ouvrir le récit</span></button>';
   card.append(tools);
   const heading=card.querySelector(".journeyCountry").textContent;
   const open=card.querySelector(".tripOpen");
   open.setAttribute("aria-description",label);
   sync(card);
   if(deck.length>1){
    const next=list.ownerDocument.createElement("button");
    next.type="button";next.className="memoryNext";
    next.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h2q4 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 4-3M15 8q2-2 4-2h2m-3-3 3 3-3 3"/></svg>Autre souvenir';
    next.onclick=advance;
    tools.append(next);
    if(returning){
     next.focus({preventScroll:true});
     status.textContent=label+" · "+heading+" · "+card.querySelector(".journeyFooter").textContent;
    }
   }
  }
  const status=list.ownerDocument.createElement("span");
  status.className="memoryAnnouncement";status.setAttribute("role","status");
  status.setAttribute("aria-atomic","true");list.before(status);
  state.restore=()=>{restore();status.remove()};
  advance();
 }
 // The cover loader already establishes the number of owned photos.
 function sync(card){
  const start=card.querySelector(".memoryStart");
  if(!start)return;
  const photos=!!card.querySelector(".journeyPhotoCount");
  start.classList.toggle("hasPictures",photos);
  const text=photos?"Revivre":"Ouvrir le récit";
  start.querySelector("span").textContent=text;
  start.setAttribute("aria-label",text+" · "+card.querySelector(".journeyCountry").textContent);
 }
 const api=Object.freeze({choices,show,sync,renew});
 if(root)root.BEAM_REMEMBER=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
