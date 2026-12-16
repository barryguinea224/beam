"use strict";
// Extends the isolated editorial-album scenario. Only the synthetic in-memory
// notebook and the already intercepted fixture.invalid image routes are used.
const assert=require("node:assert/strict");
async function checkPictures(page,shot){
 // Vary only this synthetic cover. Run the real encoder entirely in memory.
 const sample=process.env.CINEMA_FIXTURES
  ?"data:image/jpeg;base64,"+await require("node:fs/promises").readFile(require("node:path").join(process.env.CINEMA_FIXTURES,"kassa-cine-1.jpg"),"base64")
  :null;
 for(const [name,w,h] of [["paysage",512,288],["portrait",288,512],["petit",180,100]]){
  const result=await page.locator(".memoryLead").evaluate(async(card,{w,h,sample})=>{
   const img=card.querySelector(".journeyBackdrop"),canvas=document.createElement("canvas");
   canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext("2d");
   if(sample){
    const src=new Image();src.src=sample;await src.decode();
    const scale=Math.max(w/src.width,h/src.height);
    ctx.drawImage(src,(w-src.width*scale)/2,(h-src.height*scale)/2,src.width*scale,src.height*scale);
   }else{
    ctx.fillStyle="#84b3cc";ctx.fillRect(0,0,w,h);ctx.fillStyle="#bc6a41";ctx.fillRect(0,h-12,w,12);
   }
   const file=new File([await new Promise(ok=>canvas.toBlob(ok))],"test.png",{type:"image/png"});
   const {blob}=await window.BEAM_PHOTO.convert(file);
   img.src=URL.createObjectURL(blob);
   try{await img.decode()}finally{URL.revokeObjectURL(img.src)}
   if(w>h)card.querySelector(".journeyCountry").textContent="Un dimanche en famille au large de Conakry";
   else card.querySelector(".journeyCountry").textContent="Un dimanche à Kassa";
   window.scrollTo(0,0);
   const rect=s=>card.querySelector(s).getBoundingClientRect(),r=img.getBoundingClientRect();
   return [img.naturalWidth,img.naturalHeight,getComputedStyle(img).objectFit,
    getComputedStyle(img.parentElement,"::after").display,
    rect(".memoryWhen").bottom<=r.top&&rect(".journeyFlagLine").top>=r.bottom,
    rect(".journeyFooter").bottom<rect(".memoryStart").top&&card.scrollWidth<=card.clientWidth+1];
  },{w,h,sample});
  assert.deepEqual(result,[w,h,"scale-down","none",true,true],name);
  await shot(name);
 }
}
// Assemble a separate fictional album. Always run the layout checks, with or
// without the optional local photos used to review the page visually.
async function checkAlbum(page,shot){
 const route=/fixture\.invalid\/.*journal-([1-4])\.webp/;
 if(process.env.CINEMA_FIXTURES){
  const pictures=await Promise.all([1,3,6,2].map(n=>require("node:fs/promises").readFile(
   require("node:path").join(process.env.CINEMA_FIXTURES,"kassa-cine-"+n+".jpg"),"base64")));
  const files=await page.evaluate(inputs=>Promise.all(inputs.map(async(base64,i)=>{
   const src=new Image();src.src="data:image/jpeg;base64,"+base64;await src.decode();
   const c=document.createElement("canvas");c.width=i===3?320:512;c.height=i===0?316:512;
   c.getContext("2d").drawImage(src,(c.width-512)/2,(c.height-512)/2);
   return c.toDataURL("image/webp",.92).split(",")[1];
  })),pictures);
  await page.route(route,r=>r.fulfill({contentType:"image/webp",body:Buffer.from(files[Number(r.request().url().match(route)[1])-1],"base64"),
   headers:{"Access-Control-Allow-Origin":"*"}}));
 }
 await page.evaluate(()=>{
  const sample=trips[0],mock=window.__premiumFixture;
  const day=(n,title,cities,start,end=start)=>({...sample,id:"22222222-3333-4444-8888-"+String(n).padStart(12,"0"),
   title,cities,entry_date:start,exit_date:end,duration_days:n===1?4:1,is_domestic:true,country_code:"GN",
   cover_media_id:null,airline:null,hotel:null,companions:null,stops:[],
   note:"Au retour, on a coupé le moteur. Pendant une minute, on n’a entendu que les vagues contre la pirogue."});
  trips=[day(1,"",["Conakry","Kassa"],"2025-12-12","2025-12-15"),
   day(2,"Déjeuner sur le sable",["Île de Room"],"2026-08-08"),
   day(3,"La dernière pirogue",["Boulbinet"],"2026-03-02")];
  mock.activities.length=0;
  mock.photos.splice(0,mock.photos.length,...[1,2,3,4].map((n,i)=>({
   id:"55555555-6666-4777-8888-"+String(n).padStart(12,"0"),user_id:user.id,
   trip_id:trips[i%3].id,width:n===4?320:512,height:n===1?316:512,storage_path:"fictional/journal-"+n+".webp"
  })));
  render();window.scrollTo(0,0);
 });
 await page.waitForFunction(()=>[...document.querySelectorAll('#trips img[data-is-private="true"]')].filter(im=>im.complete&&im.naturalWidth).length===3,null,{timeout:6000});
 await shot("carnet");
 await checkYears(page,shot);
 for(const long of [false,true]){
  if(long)await page.evaluate(()=>{
   trips[0].title="Le jour où nous avons fait le tour de l’île en pirogue";
   trips[0].cover_media_id=window.__premiumFixture.photos[3].id;
  });
  await page.locator(".memoryLead .tripOpen").click({timeout:5000});
  await page.waitForFunction(()=>document.querySelector("#detailPhotos .detailPhoto:first-child img")?.naturalWidth>0,null,{timeout:5000});
  const geometry=await page.locator("#detailSheet").evaluate(sheet=>{
   const q=s=>sheet.querySelector(s),rect=s=>q(s).getBoundingClientRect();
   const photo="#detailPhotos .detailPhoto:first-child img",r=rect(photo);
   return [getComputedStyle(q(photo)).objectFit,rect("#detailIntro").bottom<=r.top,
    r.bottom<=rect("#detailCountryTitle").top,rect(".albumStamp").bottom<rect("#detailShare").top,
    rect("#detailShare").bottom<=innerHeight+1,sheet.scrollWidth<=sheet.clientWidth+1,
    q("#detailDestinationStamp").dataset.stampDate.slice(0,4),q("#detailCountryTitle").classList.contains("longTitle")];
  });
  assert.equal(await page.locator("#tripDetailModal #detailDestinationStamp img").count(),1);
  assert.equal(await page.locator(".memoryStamp #detailStampArtwork").count(),0);
  assert.equal(await page.locator(".memoryStamp text").last().textContent(),"2025");
  await shot(long?"recit-long":"recit");
  assert.deepEqual(geometry,["scale-down",true,true,true,true,true,"2025",long]);
  await page.locator("#detailClose").click({timeout:5000});
 }
 if(process.env.CINEMA_FIXTURES)await page.unroute(route);
}
async function checkPaging(page){
 const session=await page.context().newCDPSession(page);
 const lead=page.locator(".memoryLead .tripOpen");
 const id=()=>lead.getAttribute("data-id");
 const first=await id();
 async function swipe(direction){
  const {x,y,width,height}=await lead.boundingBox();
  const touch=(type,progress)=>session.send("Input.dispatchTouchEvent",{
   type,touchPoints:type==="touchEnd"?[]:[{x:x+width*(.5+direction*progress),y:y+height*.3}]
  });
  await touch("touchStart",-.25);
  for(const p of [-.15,0,.15,.25])await touch("touchMove",p);
  await touch("touchEnd");
 }
 try{
  await swipe(-1);
  assert.notEqual(await id(),first);
  assert.equal(await page.locator("#tripDetailModal").isVisible(),false);
  assert.equal(await page.locator(".memoryWhen").getAttribute("data-position"),"2 / 2");
  await swipe(1);
  assert.equal(await id(),first);
 }finally{await session.detach()}
 await lead.press("ArrowLeft");
 assert.notEqual(await id(),first);
 assert.ok(await lead.evaluate(el=>document.activeElement===el));
 await lead.press("ArrowRight");
 assert.equal(await id(),first);
 await lead.evaluate(open=>{
  const fire=(type,x,y,n=1)=>{
   const touches=[new Touch({identifier:4,target:open,clientX:x,clientY:y})];
   if(n===2)touches.push(new Touch({identifier:5,target:open,clientX:x+30,clientY:y}));
   open.dispatchEvent(new TouchEvent(type,{touches:type==="touchend"?[]:touches,changedTouches:touches}));
  };
  for(const [x,y,n] of [[140,205,1],[40,190,2],[40,320,1]]){
   fire("touchstart",150,200);
   fire("touchmove",x,y,n);
   fire("touchend",x,y);
  }
 });
 assert.equal(await id(),first);
 assert.equal(await page.locator("#memoryStampArc").count(),1);
 assert.equal(await page.locator("#detailDestinationStamp").count(),1);
 assert.equal(await page.locator(".memoryStamp [id]").count(),1);
 assert.equal(await page.locator(".memoryStamp [id]").getAttribute("id"),"memoryStampArc");
 assert.equal(await page.locator(".memoryStamp[id],.memoryStamp #detailDestinationStamp,.memoryStamp #detailFallbackStamp").count(),0);
 assert.equal(await page.locator(".memoryStamp text").last().textContent(),"2025");
 assert.ok(await lead.evaluate(open=>{
  const r=s=>open.querySelector(s).getBoundingClientRect(),stamp=r(".memoryStamp");
  return stamp.width>0&&stamp.left>r(".journeyCountry").right&&
    stamp.top>=r(".journeyBackdrop").bottom&&stamp.bottom<=open.parentElement.querySelector(".memoryTools").getBoundingClientRect().top;
 }));
}
async function checkYears(page,shot){
 await page.evaluate(()=>{
  const mock=window.__premiumFixture;
  const extra=["2024-12-28","2023-05-11","2023-04-01","2021-11-07"].map((date,i)=>({
   ...trips[0],id:"33333333-3333-4333-8333-"+String(i+1).padStart(12,"0"),
   title:["Le retour à la maison","Escapade à Paris","Un soir à Dakar","Rabat"][i],
   country_code:["GN","FR","SN","MA"][i],cities:[],entry_date:date,exit_date:date
  }));
  trips.push(...extra);
  mock.photos.push(...extra.map((trip,i)=>({...mock.photos[0],trip_id:trip.id,id:"77777777-3333-4333-8333-"+String(i+1).padStart(12,"0"),
   storage_path:"fictional/journal-"+[3,2,4,1][i]+".webp"})));
  render();window.scrollTo(0,0);
 });
 const years=page.locator(".memoryYear select");
 assert.deepEqual(await years.evaluateAll(nodes=>nodes.map(n=>n.value)),["2026","2024","2023","2021"]);
 assert.equal(await page.locator(".completedTripsList .journeyTrip").count(),7);
 assert.equal(await page.locator(".memoryWide").count(),2);
 await years.first().selectOption("2023");
 // Require several consecutive visible, focused frames after layout changes.
 await page.evaluate(async()=>{
  const deadline=performance.now()+2500;
  let stable=0;
  while(performance.now()<deadline){
   await new Promise(requestAnimationFrame);
   const el=document.querySelectorAll(".memoryYear select")[2],brand=document.querySelector("#mobileHomeBrand");
   stable=el&&el===document.activeElement&&el.getBoundingClientRect().top>=brand.getBoundingClientRect().bottom?stable+1:0;
   if(stable>=8)return;
  }
  throw new Error("Year navigation did not settle below the header with focus");
 });
 assert.ok(await years.nth(2).evaluate(el=>el===document.activeElement&&
  el.getBoundingClientRect().top>=document.querySelector("#mobileHomeBrand").getBoundingClientRect().bottom));
 assert.equal(await years.first().inputValue(),"2026");
 await years.nth(2).selectOption("2025");
 await page.waitForFunction(()=>document.querySelector(".memoryLead .tripOpen")===document.activeElement,null,{timeout:2500});
 assert.ok(await page.locator(".memoryLead .tripOpen").evaluate(el=>el===document.activeElement));
 await years.first().selectOption("2024");
 await page.waitForFunction(()=>[...document.querySelectorAll(".memoryWide .journeyBackdrop")].some(im=>im.dataset.isPrivate==="true"&&im.naturalWidth),null,{timeout:5000});
 await page.evaluate(()=>document.activeElement.blur());
 await shot("annees");
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.locator(".memoryLead .memoryNext").click();
 const remaining=await page.locator(".journeyTrip:not(.memoryLead) .journeyFooter").allTextContents();
 assert.deepEqual(await years.evaluateAll(nodes=>nodes.map(n=>n.value)),[...new Set(remaining.map(s=>s.slice(-4)))]);
 assert.equal(await page.locator(".journeyTrip").count(),7);
 assert.equal(await page.locator(".memoryLead").count(),1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.evaluate(()=>{
  trips.splice(3);window.__premiumFixture.photos.splice(4);render();window.scrollTo(0,0);
 });
}
async function exerciseRemember(page,dir,width){
 const at=s=>page.locator(s),click=s=>at(s).click({timeout:5500});
 const shot=label=>page.screenshot({path:dir+"/souvenir-"+label+"-"+width+".png",animations:"disabled"});
 const ready=()=>page.waitForFunction(()=>document.querySelector('#detailSlideshow[data-memory="playing"][data-ready="true"] img')?.naturalWidth>0,null,{timeout:6000});
 const start=".memoryLead .memoryStart",next=".memoryLead .memoryNext";
 const lead=()=>at(".memoryLead").getAttribute("data-id");
 const snap=()=>page.evaluate(()=>[location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
 await page.setViewportSize({width,height:width===320?568:800});
 await checkAlbum(page,shot);
 await page.evaluate(()=>{
  const day=(n,title,city,date)=>({
   ...trips[0],id:"aaaaaaaa-bbbb-4ccc-8ddd-"+String(n).padStart(12,"0"),
   country_code:"GN",title,cities:[city],entry_date:date,exit_date:date,duration_days:1,
   cover_media_id:null,is_domestic:true,stops:[],note:"NOTE_RESERVEE_AU_RECIT",companions:"PRIVATE_FRIENDS"
  });
  const kassa=day(1,"Un dimanche à Kassa","Kassa","2025-12-14");
  const recent=day(2,"Île de Room","Île de Room","2026-11-29");
  const more=day(3,"Bel Air","Bel Air","2026-09-20");
  const mock=window.__premiumFixture;
  mock.activities.length=0;
  const photo=(trip,n,caption)=>({id:"99999999-aaaa-4bbb-8ccc-"+String(n).padStart(12,"0"),trip_id:trip.id,
   user_id:user.id,width:900,height:900,caption,storage_path:"fictional/trip/photo-"+n+".webp"});
  mock.photos.splice(0,mock.photos.length,photo(kassa,2,"On riait encore de la traversée."),
   photo(kassa,1,"Sur le chemin du retour."),photo(kassa,6,"La dernière pirogue."),
   photo(recent,4,"Un dimanche entre amis."),photo(more,5,"Sur la plage."));
  mock.signs.length=mock.requests.length=0;
  trips=[recent,kassa,more];render();window.scrollTo(0,0);
 });
 await page.waitForFunction(()=>[...document.querySelectorAll("#trips .journeyBackdrop")].filter(im=>im.dataset.isPrivate==="true"&&im.complete&&im.naturalWidth).length===3,null,{timeout:5000});
 const first=await lead();
 assert.ok(first.endsWith("01"));assert.equal(await at(".journeyTrip").count(),3);
 assert.match(await at(".memoryWhen").innerText(),/Il y a un an, jour pour jour/);
 assert.equal(await at(start).innerText(),"Revivre");
 assert.doesNotMatch(await at("#trips").innerHTML(),/NOTE_RESERVEE|PRIVATE_FRIENDS/);
 assert.equal(await at("#detailSlideshow").isVisible(),false);
 const before=await snap(),requests=()=>page.evaluate(()=>[window.__premiumFixture.signs.length,window.__premiumFixture.requests.length]);
 const visible=await requests();assert.equal(visible[0],3);
 const layout=await at(".memoryLead").evaluate(el=>{
  const a=el.querySelector(".memoryStart").getBoundingClientRect(),b=el.querySelector(".memoryNext").getBoundingClientRect();
  const info=el.querySelector(".journeyFooter").getBoundingClientRect(),nav=document.querySelector("#mobileTravelNav").getBoundingClientRect();
  return a.height>=44&&b.height>=44&&a.right<=b.left&&a.top>info.bottom&&b.bottom<nav.top&&document.documentElement.scrollWidth<=innerWidth;
 });
 assert.ok(layout,"The memory's buttons must be on screen, separated from the dates and bottom bar");
 await shot("accueil");
 await checkPaging(page);
 assert.deepEqual(await requests(),visible);
 await page.clock.setFixedTime(new Date("2026-12-15T07:00:00Z"));
 await page.evaluate(()=>renewHomeMemory());
 assert.equal(await at(".memoryWhen").innerText(),"Souvenir du jour");
 await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
 await page.evaluate(()=>renewHomeMemory());
 assert.equal(await lead(),first);assert.equal(await at(".memoryAnnouncement").count(),1);
 await click(next);assert.notEqual(await lead(),first);
 assert.equal(await at(next).evaluate(el=>document.activeElement===el),true);
 assert.equal(await at(".memoryWhen").innerText(),"Souvenir du jour");
 await click(next);assert.equal(await lead(),first);
 assert.deepEqual(await requests(),visible,"Switch existing tiles without reloading their photos");
 assert.deepEqual(await snap(),before);
 await click(start);await ready();
 assert.equal(await at("#slideCounter").innerText(),"1/3");
 assert.equal(await at("#slideCaption").innerText(),"On riait encore de la traversée.");
 await click("#slideToggle");
 await shot("lecture");
 for(let i=2;i<=3;i++){
  await click("#slideNext");await ready();
  assert.equal(await at("#slideCounter").innerText(),i+"/3");
 }
 await click("#slideNext");await at("#memoryEnd").waitFor({state:"visible",timeout:3500});
 assert.equal(await at("#memoryEndTitle").innerText(),"Un dimanche à Kassa");
 assert.doesNotMatch(await at("#detailSlideshow").innerText(),/NOTE_RESERVEE|PRIVATE_FRIENDS/);
 assert.equal(await page.evaluate(()=>document.activeElement.id),"memoryReplay");
 await shot("fin");
 await click("#memoryReplay");await ready();assert.equal(await at("#slideCounter").innerText(),"1/3");
 await page.keyboard.press("Escape");
 assert.equal(await at("#tripDetailModal").isVisible(),false);
 assert.equal(await at(start).evaluate(el=>document.activeElement===el),true);
 assert.equal(await at("#memoryEndTitle").innerText(),"");
 assert.equal(await at("#slideImageBox img").count(),0);
 await click(next);
 await click(start);await ready();
 assert.equal(await at("#slideCounter").innerText(),"1/1");
 assert.equal(await at("#slidePrevious").isVisible(),false);
 if(width===320)await click("#slideNext");
 else await at("#memoryEnd").waitFor({state:"visible",timeout:7500});
 await click("#memoryRead");
 assert.equal(await at("#detailCountryTitle").innerText(),"Bel Air");
 assert.equal(await at("#detailNote").innerText(),"NOTE_RESERVEE_AU_RECIT");
 await click("#detailClose");
 await click(next);
 await page.evaluate(()=>{
  const mock=window.__premiumFixture;mock.holdMedia=new Promise(resolve=>{mock.releaseMedia=resolve});
 });
 await click(start);assert.equal(await at("#detailSlideshow").getAttribute("data-memory"),"waiting");
 await click("#detailSlideshowClose");
 await page.evaluate(async()=>{window.__premiumFixture.releaseMedia();await new Promise(requestAnimationFrame)});
 assert.equal(await at("#tripDetailModal").isVisible(),false);
 assert.equal(await at("#detailSlideshow").isVisible(),false);
 await checkPictures(page,shot);
 await page.evaluate(()=>{window.__premiumFixture.photos.length=0});
 await click(start);await at("#memoryRead").waitFor({state:"visible",timeout:5000});
 assert.equal(await at("#memoryReplay").isVisible(),false);
 await click("#detailSlideshowClose");
 await click("#mobileAllTrips");assert.equal(await at(".memoryLead").count(),0);
 assert.equal(await at(".memoryYear,.memoryStamp").count(),0);
 assert.match(await at(".journeyTrip").first().innerText(),/Room/);
 await click("#mobileMemories");
 await page.evaluate(()=>{
  trips[1].title="Une randonnée en famille et une soirée au bord du fleuve";
  trips[1].cities=["Kankan","Kouroussa","Siguiri","Dabola","Mamou","Dalaba","Pita","Labé"];
  render();
 });
 assert.equal(await at(start).innerText(),"Ouvrir le récit");
 assert.ok(await at(".memoryLead").evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.querySelector(".journeyFooter").getBoundingClientRect().bottom<el.querySelector(".memoryStart").getBoundingClientRect().top));
 await shot("texte");
 await page.evaluate(()=>showOfflineCopy({ownerId:user.id,updatedAt:Date.now(),profile:{display_name:"Voyageuse Fictive",country_of_residence:"GN"},trips:trips.map(x=>({...x,note:null})),activities:[]}));
 const offline=await requests();
 await click(next);await click(start);
 assert.equal(await at("#detailSlideshow").isVisible(),false);
 assert.equal(await at("#tripDetailModal").isVisible(),true);
 assert.equal(await at("#detailNoteSection").isVisible(),false);
 await click("#detailClose");
 assert.deepEqual(await requests(),offline);
 assert.equal(await at('#trips [data-is-private="true"]').count(),0);
 console.log("PASS day memory, reuse, playback, replay, end, slow close, missing media, dates and offline",width);
}
module.exports={exerciseRemember};
