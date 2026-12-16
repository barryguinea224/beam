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
 // Keep a single copy of each trip. The cover still belongs to its year
 // in the index, even when it is the only journey from that year.
 function chapters(rows,lead){
  const years=new Map();
  for(const {id,entry_date} of rows){
   const year=typeof entry_date==="string"&&/^\d{4}-/.test(entry_date)?entry_date.slice(0,4):"";
   if(!years.has(year))years.set(year,[]);
   if(id!==lead)years.get(year).push(id);
  }
  return years;
 }
 function layOutYears(list,cells,rows,lead){
  const years=chapters(rows,lead),targets=new Map(),doc=list.ownerDocument;
  let cancelYearNavigation=()=>{};
  const indexed=years.size>1&&!years.has("")&&cells.size>=3;
  if(!indexed){
   const prints=[...cells].filter(([id])=>id!==lead);
   if(prints.length%2)prints.at(lead?-1:0)[1].classList.add("memoryWide");
   return;
  }
  for(const [year,ids] of years){
   if(!ids.length){targets.set(year,cells.get(lead).querySelector(".tripOpen"));continue}
   // An odd print uses the full row. Never pair entries across a year break.
   if(ids.length%2)cells.get(lead?ids.at(-1):ids[0]).classList.add("memoryWide");
   const heading=doc.createElement("h2"),picker=doc.createElement("select");
   heading.className="memoryYear";
   heading.setAttribute("aria-label",year);
   picker.setAttribute("aria-label","Aller à une année");
   for(const y of years.keys()){
    const option=doc.createElement("option");
    option.value=option.textContent=y;
    option.defaultSelected=y===year;
    picker.append(option);
   }
   picker.onchange=()=>{
    const target=targets.get(picker.value);
    picker.value=year;
    if(!target)return;
    cancelYearNavigation();
    const brand=doc.getElementById("mobileHomeBrand"),win=doc.defaultView;
    const controller=new win.AbortController(),signal=controller.signal;
    let frame=0;
    cancelYearNavigation=()=>{controller.abort();win.cancelAnimationFrame(frame)};
    const headerBottom=()=>{
     if(!brand||!brand.getClientRects().length)return 0;
     const style=win.getComputedStyle(brand);
     return style.position==="sticky"||style.position==="fixed"?
      Math.max(brand.getBoundingClientRect().height+(parseFloat(style.top)||0),brand.getBoundingClientRect().bottom):0;
    };
    const navigate=()=>{
     if(!target.isConnected)return;
     const style=brand&&win.getComputedStyle(brand);
     const header=brand&&brand.getClientRects().length&&["sticky","fixed"].includes(style.position)?
      brand.getBoundingClientRect().height+(parseFloat(style.top)||0):0;
     const margin=parseFloat(win.getComputedStyle(target).scrollMarginTop)||0;
     // Leave breathing room for fractional pixels and late layout changes.
     target.style.scrollMarginTop=Math.ceil(Math.max(margin,header+24))+"px";
     target.scrollIntoView({block:"start",inline:"nearest",behavior:"instant"});
     if(doc.activeElement!==target)target.focus({preventScroll:true});
    };
    navigate();
    // A private lead or wide photograph can change its natural height after
    // the first scroll. Correct only while this navigation is still active.
    // Real input cancels the short correction window immediately.
    for(const type of ["pointerdown","touchstart","wheel","keydown"])
     doc.addEventListener(type,cancelYearNavigation,{capture:true,passive:true,signal});
    const deadline=win.performance.now()+900;
    const settle=now=>{
     if(signal.aborted||!target.isConnected||![target,picker,doc.body].includes(doc.activeElement)){
      cancelYearNavigation();return;
     }
     const rect=target.getBoundingClientRect(),top=headerBottom();
     if(doc.activeElement!==target||rect.top<top+2||rect.top>=win.innerHeight)navigate();
     if(now<deadline)frame=win.requestAnimationFrame(settle);
     else cancelYearNavigation();
    };
    frame=win.requestAnimationFrame(settle);
   };
   targets.set(year,picker);
   heading.append(picker);
   cells.get(ids[0]).before(heading);
  }
 }
 // Share the album artwork, without reusing its live IDs or its selected trip.
 function stampCover(media,date){
  // Never clone the live album: it has its own mutable artwork and IDs.
  const template=media.ownerDocument.getElementById("detailFallbackTemplate");
  const seal=template?.content.firstElementChild?.cloneNode(true);
  if(!seal)return;
  seal.removeAttribute("id");
  seal.setAttribute("class","memoryStamp");
  seal.querySelector("#albumStampArc").id="memoryStampArc";
  seal.querySelector("textPath").setAttribute("href","#memoryStampArc");
  seal.querySelector("[data-stamp-year]").textContent=date.slice(0,4);
  media.append(seal);
 }
 // A vertical scroll or a two-finger zoom must never turn the page.
 function enablePaging(open,turn){
  let start;
  const controller=new AbortController(),{signal}=controller;
  open.addEventListener("touchstart",e=>{
   start=e.touches.length===1?e.touches[0]:null;
  },{signal,passive:true});
  open.addEventListener("touchmove",e=>{
   if(!start||e.touches.length!==1){start=null;return}
   const t=e.touches[0],dy=Math.abs(t.clientY-start.clientY);
   if(dy>10&&dy>=Math.abs(t.clientX-start.clientX))start=null;
  },{signal,passive:true});
  open.addEventListener("touchcancel",()=>{start=null},{signal,passive:true});
  open.addEventListener("touchend",e=>{
   const from=start,to=e.changedTouches[0];
   start=null;
   if(!from||e.touches.length||from.identifier!==to.identifier)return;
   const dx=to.clientX-from.clientX,dy=to.clientY-from.clientY;
   if(Math.abs(dx)<Math.max(44,Math.min(80,open.clientWidth*.15))||Math.abs(dx)<1.6*Math.abs(dy))return;
   if(e.cancelable)e.preventDefault();
   turn(dx<0?1:-1,"touch");
  },{signal,passive:false});
  open.addEventListener("keydown",e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!["ArrowLeft","ArrowRight"].includes(e.key))return;
   e.preventDefault();
   turn(e.key==="ArrowRight"?1:-1,"keys");
  },{signal});
  return ()=>controller.abort();
 }
 // Promote an actual card and move the previous one back into its original
 // chronological position. Keep loaded covers, intersection observers and links.
 function show(list,rows,today){
  if(!list)return;
  const cells=new Map([...list.children].filter(node=>node.dataset.id).map(node=>[node.dataset.id,node]));
  const state={day:today,dates:rows.filter(r=>cells.has(r.id)).map(({id,entry_date,exit_date,deleting})=>({id,entry_date,exit_date,deleting}))};
  feeds.set(list,state);
  const choicesToday=choices(state.dates,today);
  const deck=choicesToday.filter(item=>cells.has(item.id));
  function clearYears(){
   for(const h of list.querySelectorAll(".memoryYear"))h.remove();
   for(const c of list.querySelectorAll(".memoryWide"))c.classList.remove("memoryWide");
  }
  if(!deck.length){
   layOutYears(list,cells,state.dates);
   state.restore=clearYears;
   return;
  }
  const slot=list.ownerDocument.createComment("");
  let position=-1,stopPaging;
  function restore(){
   const card=cells.get(deck[position].id);
   stopPaging?.();
   clearYears();
   card.classList.remove("memoryLead");
   card.querySelector(".memoryWhen").remove();
   card.querySelector(".memoryStamp")?.remove();
   card.querySelector(".memoryTools").remove();
   card.querySelector(".tripOpen").removeAttribute("aria-description");
   slot.replaceWith(card);
  }
  function advance(step=1,source="button"){
   const returning=position!==-1;
   if(returning)restore();
   position=(position+step+deck.length)%deck.length;
   const {id,label}=deck[position],card=cells.get(id);
   card.before(slot);list.prepend(card);card.classList.add("memoryLead");
   layOutYears(list,cells,state.dates,id);
   const when=list.ownerDocument.createElement("span");
   when.className="memoryWhen";
   when.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4v6h6M3.4 10A9 9 0 1 1 5 18M12 7v5l3 2"/></svg>';
   when.append(label);
   when.insertAdjacentHTML("beforeend",'<svg class="memoryFlight" aria-hidden="true" viewBox="0 0 86 22">'+
    '<path d="M2 16C22 17 27 3 41 4S46 21 39 16 51 5 65 11" stroke-width="1.25" stroke-dasharray="2 3"/>'+
    '<path fill="currentColor" stroke="none" d="m67 11 4 1 11-5q4-1 2 2l-6 4-2 7-2 1 .1-6-4 1-4-4ZM72 11l-5-5 2-1 8 4Z"/></svg>');
   const media=card.querySelector(".journeyMedia");
   media.prepend(when);
   const heading=card.querySelector(".journeyCountry").textContent;
   if(heading.length<=32)stampCover(media,state.dates.find(r=>r.id===id).entry_date);
   const tools=list.ownerDocument.createElement("div");
   tools.className="memoryTools";
   tools.innerHTML='<button type="button" class="memoryStart">'+
    '<svg class="memoryRead" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/></svg>'+
    '<svg class="memoryWatch" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.8a1 1 0 0 1 1.5-.85l13 8.2a1 1 0 0 1 0 1.7l-13 8.2A1 1 0 0 1 6 20.2Z"/></svg>'+
    '<span>Ouvrir le récit</span></button>';
   card.append(tools);
   const open=card.querySelector(".tripOpen");
   open.setAttribute("aria-description",label);
   sync(card);
   if(deck.length>1){
    const next=list.ownerDocument.createElement("button");
    next.type="button";next.className="memoryNext";
    next.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h2q4 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 4-3M15 8q2-2 4-2h2m-3-3 3 3-3 3"/></svg>Autre souvenir';
    next.onclick=()=>advance();
    tools.append(next);
    when.dataset.position=(position+1)+" / "+deck.length;
    const progress="Souvenir "+(position+1)+" sur "+deck.length;
    open.setAttribute("aria-description",label+". "+progress);
    stopPaging=enablePaging(open,advance);
    if(returning){
     if(source!=="touch")(source==="keys"?open:next).focus({preventScroll:true});
     status.textContent=progress+" · "+heading+" · "+card.querySelector(".journeyFooter").textContent;
     if(root.matchMedia("(prefers-reduced-motion:no-preference)").matches)
      media.animate([{translate:step*12+"px 0",opacity:.72},{translate:"0 0",opacity:1}],{duration:200,easing:"ease-out"});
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
 const api=Object.freeze({choices,chapters,show,sync,renew});
 if(root)root.BEAM_REMEMBER=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
