"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("playwright");
const {serve,fictionalSupabase}=require("./travel-day-excursions-mobile.cjs");
function seeded(){
 const uid="22222222-2222-4222-8222-222222222222";
 const rows=window.__excursionFixture.rows,stops=window.__excursionFixture.stops;
 const ids=["77777777-7777-4777-8777-777777777771","77777777-7777-4777-8777-777777777772",
 "77777777-7777-4777-8777-777777777773","77777777-7777-4777-8777-777777777774"];
 rows[0].cover_media_id=ids[0];rows[0].airline="Compagnie fictive";rows[0].hotel="Hôtel fictif";
 rows[0].companions="NEVER_DRAW_COMPANION";rows[0].note="Le premier matin, on a traversé la Seine à pied. Il faisait encore frais.";
 rows[0].phone="NEVER_DRAW_PHONE";rows[0].email="NEVER_DRAW_EMAIL";
 rows[0].miles="NEVER_DRAW_MILES";rows[0].nationality="NEVER_DRAW_NATIONALITY";
 const tripId=rows[0].id;
 stops.push({id:"88888888-8888-4888-8888-888888888881",trip_id:tripId,user_id:uid,
  country_code:"DE",cities:["Berlin"],entry_date:"2026-11-12",exit_date:"2026-11-13",position:1});
 const photos=ids.map((id,i)=>({id,storage_path:"fictional/trip/photo-"+i+".webp",
  caption:"Légende fictive "+i,trip_id:tripId,user_id:uid,
  activity_id:i===1?"99999999-9999-4999-8999-999999999992":
   "99999999-9999-4999-8999-999999999991",
  width:i===1?1700:800,height:i===1?900:1200}));
 const activities=[
 {id:"99999999-9999-4999-8999-999999999991",trip_id:tripId,user_id:uid,
  title:"Promenade fictive",place:"Centre-ville",happened_on:"2026-11-12",duration_days:1},
 {id:"99999999-9999-4999-8999-999999999992",trip_id:tripId,user_id:uid,
  title:"Visite fictive",place:"Musée imaginaire",happened_on:"2026-11-13",duration_days:1}
 ];
 window.__premiumFixture={rows,photos,activities,signs:[],requests:[]};
 const create=window.supabase.createClient;
 window.supabase.createClient=(...args)=>{
  const client=create(...args),original=client.from.bind(client);
  client.from=table=>{
   if(table==="profiles"){
    const q={select(){return q},eq(){return q},single(){return Promise.resolve({
     data:{display_name:"Voyageuse Fictive",country_of_residence:"GN",home_city:"Conakry",
      access_until:location.search.includes("readonly")?"2020-01-01":"2099-12-31",deleting:false,avatar_id:null},
     error:null})}};
    return q;
   }
   if(table!=="media"&&table!=="activities")return original(table);
   const filters=[];
   const q={select(){return q},eq(key,value){filters.push([key,value]);return q},
    in(key,values){filters.push([key,values]);return q},
    async order(){
     if(table==="media")await window.__premiumFixture.holdMedia;
     return {data:fetchRows(),error:null};
    },
    then(ok,fail){return Promise.resolve({data:fetchRows(),error:null}).then(ok,fail)}
   };
   function fetchRows(){
    window.__premiumFixture.requests.push({table,filters});
    if(filters.some(([k,v])=>k==="user_id"&&v!==uid))return [];
    const collection=table==="media"?photos:activities;
    const match=filters.find(([k])=>k==="trip_id")?.[1];
    return collection.filter(p=>!match||(Array.isArray(match)?match.includes(p.trip_id):p.trip_id===match)).map(row=>({...row}));
   }
   return q;
  };
  client.storage.from=()=>({createSignedUrl:async url=>{
   window.__premiumFixture.signs.push(url);
   return {data:{signedUrl:"https://fixture.invalid/storage/v1/object/sign/media/"+
    encodeURIComponent(url.split("/").at(-1))+"?token=SYNTHETIC_TEST"},error:null};
  }});
  return client;
 };
}
const colorSvg=(i)=>{
 const fills=["#b0c8b5","#a0aeba","#b8c6a5","#c2bca8"];
 return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">'+
 '<rect width="800" height="500" fill="'+fills[i%fills.length]+'"/>'+
 '<path d="M0 360 Q200 110 450 290 T800 230 L800 500 H0" fill="#49785a"/>'+
 '<circle cx="630" cy="115" r="58" fill="#f8e9c6"/></svg>';
};

async function checkPreview(page,dir,width,fromSlide){
 const el=selector=>page.locator(selector);
 const preview=el("#detailSharePreview");
 const waitPNG=async height=>{
  await page.waitForFunction(h=>{
   const img=document.querySelector("#detailSharePreview");
   return !img.hidden&&img.complete&&img.naturalWidth===1080&&img.naturalHeight===h&&
    !document.querySelector("#detailShareSave").disabled;
  },height,{timeout:7000});
  const dimensions=await el("#detailShareDialog").evaluate(d=>{
   const r=d.querySelector(".shareActions").getBoundingClientRect();
   return [d.scrollWidth-d.clientWidth,r.bottom-innerHeight,d.scrollHeight-d.clientHeight];
  });
  assert.ok(dimensions.every(x=>x<=1),JSON.stringify({width,height,dimensions}));
 };
 // Fake the native sheet. Files never leave this browser.
 await page.evaluate(()=>{
  window.sharedFixture=[];
  Object.defineProperty(navigator,"canShare",{configurable:true,value:x=>x.files?.length===1});
  Object.defineProperty(navigator,"share",{configurable:true,value:x=>{
   const file=x.files[0];
   window.sharedFixture.push([file.type,file.name,file.size,navigator.userActivation.isActive]);
   return Promise.resolve();
  }});
 });
 const starter=fromSlide?"#slideShare":"#detailShare",initial=fromSlide?1920:1350;
 await el(starter).click();
 await waitPNG(initial);
 if(fromSlide)assert.equal(await el("#shareFilm").isVisible(),false);
 if(fromSlide)assert.equal(await el("#slideStatus").innerText(),"En pause");
 assert.equal(await el("#shareDates").isChecked(),false);
 assert.equal(await el(fromSlide?"#shareStory":"#shareCard").getAttribute("aria-pressed"),"true");
 assert.equal(await page.evaluate(()=>window.sharedFixture.length),0);
 assert.match(await el("#detailShareStatus").innerText(),fromSlide?/^1 photo /:/^3 photos /);
 const label=fromSlide?"statut":"carte";
 await page.screenshot({path:dir+"/"+label+"-"+width+".png",animations:"disabled"});
 await el("#detailShareSend").click();
 const sent=await page.evaluate(()=>window.sharedFixture);
 assert.equal(sent.length,1);assert.equal(sent[0][0],"image/png");assert.ok(sent[0][2]>1000&&sent[0][3]);
 if(width===390){
  const event=page.waitForEvent("download");
  await el("#detailShareSave").click();
  const file=await event;
  assert.equal(file.suggestedFilename(),fromSlide?"jyetais-statut.png":"jyetais-voyage.png");
  await file.saveAs(dir+"/export-"+label+".png");
  const png=await fs.readFile(dir+"/export-"+label+".png");
  assert.equal(png.toString("hex",0,8),"89504e470d0a1a0a");
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1080,initial]);
 }
 const before=await preview.getAttribute("src");
 const signatures=await page.evaluate(()=>window.__premiumFixture.signs.length);
 await el("#shareDates").check();
 await waitPNG(initial);
 assert.notEqual(await preview.getAttribute("src"),before);
 await el(fromSlide?"#shareCard":"#shareStory").click();
 await waitPNG(fromSlide?1350:1920);
 assert.equal(await el("#shareDates").isChecked(),true);
 await page.evaluate(()=>{
  for(const id of ["shareCard","shareStory","shareCard"])document.getElementById(id).click();
 });
 await waitPNG(1350);
 assert.equal(await el("#shareCard").getAttribute("aria-pressed"),"true");
 assert.equal(await page.evaluate(()=>window.__premiumFixture.signs.length),signatures);
 if(fromSlide)await page.keyboard.press("Escape");else await el("#detailShareClose").click();
 await el("#detailShareDialog").waitFor({state:"hidden"});
 await page.waitForFunction(()=>!document.querySelector("#detailSharePreview").hasAttribute("src"));
 assert.equal(await el("#tripDetailModal").isVisible(),true);
 assert.equal(await el("#detailSlideshow").isVisible(),fromSlide);
 if(fromSlide)assert.equal(await el("#slideStatus").innerText(),"En pause");
 assert.equal(await page.evaluate(()=>window.sharedFixture.length),1);
 console.log("PASS private share preview, native gesture, date switch, cleanup",label,width);
}
async function checkFilm(page,dir,width){
 const el=s=>page.locator("#"+s),click=id=>el(id).click();
 const ready=()=>page.locator("#filmPlay:enabled").waitFor({timeout:8000});
 if(width===320)await page.setViewportSize({width,height:568});
 await page.evaluate(()=>{
  window.filmText=[];
  const draw=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(...args){
   if(this.canvas.id==="filmCanvas"&&window.filmText.length<800)window.filmText.push(args[0]);
   return draw.apply(this,args);
  };
 });
 await click("detailShare");await click("shareFilm");await ready();
 assert.equal(await el("detailShareSave").isVisible(),false);
 assert.equal(await el("filmDates").isChecked(),false);
 assert.match(await el("filmStatus").innerText(),/^4 photos/);
 const fit=()=>el("detailShareDialog").evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
 const diff=await fit();assert.ok(diff.every(n=>n<=1),"Film overflow "+JSON.stringify(diff));
 await page.screenshot({path:dir+"/film-"+width+".png",animations:"disabled"});
 const count=await page.evaluate(()=>window.__premiumFixture.signs.length);
 await click("filmPlay");await page.waitForFunction(()=>Number(document.querySelector("#filmTime").value)>180);
 await click("filmPlay");
 await click("filmEdit");
 const picks=page.locator("#filmGrid button"),inputs=page.locator("#filmWords input");
 assert.equal(await picks.count(),4);
 assert.deepEqual(await inputs.evaluateAll(nodes=>nodes.map(n=>n.value)),["","","",""]);
 await click("filmClear");assert.equal(await el("filmDone").isEnabled(),false);
 for(const i of [1,0,2])await picks.nth(i).click();
 assert.deepEqual(await picks.locator("span").allTextContents(),["2","1","3",""]);
 await inputs.first().fill("Notre dimanche");
 await inputs.nth(1).fill("Au bord de l’eau");
 await inputs.last().fill("Encore un matin.");
 await page.screenshot({path:dir+"/montage-"+width+".png",animations:"disabled"});
 await click("filmDone");await ready();
 await el("filmTime").evaluate(e=>{e.value="9400";e.dispatchEvent(new Event("input"))});
 await page.screenshot({path:dir+"/phrase-"+width+".png",animations:"disabled"});
 const painted=await page.evaluate(()=>window.filmText.join(" "));
 assert.match(painted,/Notre dimanche/);assert.match(painted,/bord de l’eau/);
 assert.doesNotMatch(painted,/NEVER_DRAW|Légende fictive|premier matin|Musée imaginaire|2026|token=/);
 await el("filmDates").check();await ready();
 assert.equal(await page.evaluate(()=>window.__premiumFixture.signs.length),count);
 await click("filmMake");
 await page.waitForFunction(()=>document.querySelector("#filmStatus").textContent.includes("écran ouvert"),null,{timeout:3500});
 if(width===320){
  await click("filmMake");await page.locator("#filmEdit:enabled").waitFor();
  assert.match(await el("filmStatus").innerText(),/interrompue/);
  await click("filmMake");await click("shareCard");await el("detailSharePreview").waitFor({state:"visible"});
  assert.equal(await el("filmCanvas").evaluate(c=>c.width),0);
  await click("shareFilm");await ready();await click("filmMake");
 }else{
  await el("filmSave").waitFor({state:"visible",timeout:32500});
  const event=page.waitForEvent("download");
  await click("filmSave");
  const download=await event;
  const name=download.suggestedFilename();
  assert.match(name,/^jyetais-film\.(mp4|webm)$/);
  const path=dir+"/export-film."+name.split(".").pop();
  await download.saveAs(path);
  const bytes=await fs.readFile(path);
  assert.ok(bytes.length>5000);
  if(name.endsWith(".webm"))assert.equal(bytes.toString("hex",0,4),"1a45dfa3");
  else assert.equal(bytes.toString("ascii",4,8),"ftyp");
  assert.equal(await page.evaluate(()=>window.sharedFixture.length),1);
  await page.evaluate(()=>{
   const share=navigator.share;
   let resolve;
   window.filmDimensions=new Promise(ok=>resolve=ok);
   Object.defineProperty(navigator,"share",{configurable:true,value:x=>{
    const v=document.createElement("video"),url=URL.createObjectURL(x.files[0]);
    v.onloadeddata=()=>{URL.revokeObjectURL(url);resolve([v.videoWidth,v.videoHeight])};
    v.onerror=()=>{URL.revokeObjectURL(url);resolve(["decode failed"])};
    v.playsInline=true;v.muted=true;v.src=url;
    return share(x);
   }});
  });
  await click("filmSend");
  const dimensions=await page.evaluate(()=>Promise.race([
   window.filmDimensions,new Promise(ok=>setTimeout(()=>ok([]),5000))
  ]));
  assert.equal(await page.evaluate(()=>window.sharedFixture.at(-1)[3]),true);
  assert.deepEqual(dimensions,[720,1280]);
  assert.equal(await page.evaluate(()=>window.sharedFixture.pop()[1]),name);
  console.log("PASS decoded silent film",name,bytes.length,dimensions);
 }
 await click("detailShareClose");
 assert.equal(await el("filmCanvas").evaluate(c=>c.width),0);
 assert.equal(await inputs.count(),0);
 assert.equal(await el("filmExport").isVisible(),false);
 assert.equal(await el("filmDates").isChecked(),false);
 if(width===320)await page.setViewportSize({width,height:800});
 console.log("PASS film editing, photo order, privacy and cleanup",width);
}
async function checkRoute(page,dir,width){
 const at=selector=>page.locator(selector);
 const scroll=async id=>{
  await at("#detailSheet").evaluate((sheet,id)=>{
   sheet.scrollTop+=document.getElementById(id).getBoundingClientRect().top-58;
  },id);
 };
 await scroll("detailItinerarySection");
 await at("#detailAlbumMap .albumMapNames text").first().waitFor();
 const frame=await at("#detailAlbumMap").evaluate(holder=>{
  const svg=holder.querySelector("svg"),box=holder.getBoundingClientRect();
  const nodes=[...svg.querySelectorAll(".flightResidence,.flightDestination,.albumMapNames text")];
  const names=[...svg.querySelectorAll("text")].map(n=>n.getBoundingClientRect());
  const overlap=names.some((a,i)=>names.slice(i+1).some(b=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom));
  return {width:svg.viewBox.baseVal.width,overlap,inside:nodes.every(n=>{
   const b=n.getBoundingClientRect();
   return b.left>=box.left&&b.top>=box.top&&b.right<=box.right&&b.bottom<=box.bottom;
  })};
 });
 assert.ok(frame.width<300&&frame.inside&&!frame.overlap,JSON.stringify(frame));
 assert.equal(await at("#detailAlbumMap .flightDestination").count(),2);
 assert.match(await at("#detailMapCaption").innerText(),/liaisons indicatives/);
 assert.equal(await at("#detailMomentCount").innerText(),"2 moments");
 const stopStamp=at("#detailStops .tripStopDatedStamp img").first();
 await stopStamp.evaluate(img=>img.decode());
 const stampSource=decodeURIComponent(await stopStamp.getAttribute("src"));
 assert.match(stampSource,/>DE<\/text>/);assert.match(stampSource,/12 NOV 2026/);
 assert.match(await at("#detailStops").innerText(),/12 → 13 nov\. 2026 · 2 jours/);
 assert.equal(await at("#detailFacts").isVisible(),false);
 await page.screenshot({path:dir+"/route-"+width+".png"});
 await at("#detailPractical summary").click();
 assert.equal(await at("#detailFacts").isVisible(),true);
 assert.match(await at("#detailFacts").innerText(),/Compagnie fictive/);
 assert.equal(await at("#detailTimelineDisclosure").evaluate(t=>t.open),false);
 await scroll("detailItinerarySection");
 await page.screenshot({path:dir+"/details-"+width+".png"});
 await at("#detailPractical summary").click();
 // A stop edited during the trip can have an earlier date than its position.
 await page.evaluate(()=>{
  const t=trips.find(trip=>trip.id===detailTripId);
  const more=[...t.stops,{country_code:"MA",cities:["Marrakech"],position:2,entry_date:"2026-11-09",exit_date:"2026-11-09"},
   {country_code:"SN",cities:["Saint-Louis","La Langue de Barbarie"],position:3,entry_date:"2026-11-15",exit_date:"2026-11-18"}];
  renderTripStops({...t,stops:more});
 });
 assert.deepEqual(await at("#detailStops .tripStopCountry").allTextContents(),["Maroc","Allemagne","Sénégal"]);
 assert.match(await at("#detailStops").innerText(),/Excursion · 1 jour/);
 await scroll("detailStopsSection");
 for(const img of await at(".tripStopStamp img").all())await img.evaluate(el=>el.decode());
 assert.ok(await at("#detailSheet").evaluate(s=>s.scrollWidth<=s.clientWidth+1));
 await page.screenshot({path:dir+"/etapes-"+width+".png"});
 await page.evaluate(()=>renderTripStops(trips.find(trip=>trip.id===detailTripId)));
 console.log("PASS route frame, dates, timeline and practical details",width);
}
async function main(){
 require("./travel-remember.cjs").check();
 require("./travel-cinema.cjs").check();
 const dir="test-artifacts/editorial-album";await fs.mkdir(dir,{recursive:true});
 const server=serve();await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  for(const width of [320,390]){
   const context=await browser.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true,serviceWorkers:"block"});
   const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.hostname==="127.0.0.1"&&url.pathname==="/travel/vendor/supabase.umd.js")return route.fulfill({status:200,contentType:"application/javascript",body:"("+fictionalSupabase.toString()+")();("+seeded.toString()+")();"});
    if(url.hostname==="fixture.invalid")return route.fulfill({
     status:200,headers:{"Access-Control-Allow-Origin":"*"},contentType:"image/svg+xml",
     body:colorSvg(Number(url.pathname.match(/photo-(\d+)/)?.[1]||0))
    });
    if(url.hostname==="127.0.0.1")return route.continue();
    return route.abort();
   });
   try{
    await page.goto("http://127.0.0.1:"+server.address().port+"/travel/");
    await page.waitForFunction(()=>document.querySelector("#dashboardTitle")?.textContent==="Voyageuse Fictive");
    const journey=page.locator("#trips .journeyTrip").filter({hasText:"France"});
    await journey.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>window.__premiumFixture.signs.length>=1);
    const before=await page.evaluate(()=>window.__premiumFixture.signs.length);
    await journey.locator(".tripOpen").click();
    await page.waitForFunction(()=>document.querySelectorAll("#detailPhotos .detailPhoto").length===4);
    assert.ok(await page.evaluate(n=>window.__premiumFixture.signs.length-n<=2,before));
    assert.equal(await page.locator("#detailCountryTitle").innerText(),"Paris");
    assert.equal(await page.locator("#detailCountryBadge").innerText(),"France");
    assert.equal(await page.locator("#detailDestinationStamp").count(),1);
    const stamp=page.locator("#tripDetailModal #detailDestinationStamp");
    assert.ok(await stamp.isVisible());
    await stamp.locator("img").evaluate(img=>img.decode());
    assert.match(decodeURIComponent(await stamp.locator("img").getAttribute("src")),/>FR<\/text>/);
    assert.equal(await stamp.locator("img").count(),1);
    assert.equal(await page.locator("#detailFallbackStamp").count(),0);
    assert.ok(await page.locator(".detailHeading").evaluate(h=>{
     const left=h.querySelector(".detailIdentityText").getBoundingClientRect(),right=h.querySelector(".albumStamp").getBoundingClientRect();
     return left.right<=right.left&&right.width>=76&&h.scrollWidth<=h.clientWidth+1;
    }));
    assert.ok(await page.locator("#detailQuickEdit").isVisible());
    assert.ok(await page.locator("#detailQuickEdit").evaluate(b=>b.getBoundingClientRect().width>=44));
    assert.equal(await page.locator("#detailTitle").isVisible(),false);
    assert.equal(await page.locator("#detailNote").innerText(),await page.evaluate(()=>window.__premiumFixture.rows[0].note));
    assert.equal(await page.locator("#detailStats + #detailNoteSection + #detailPelliculeSection + #detailFeaturedSection").count(),1);
    assert.equal(await page.locator("#detailNoteToggle").isVisible(),false);
    assert.ok(await page.locator("#detailSheet").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const coverImage=page.locator("#detailPhotos .detailPhoto:first-child img");
    await coverImage.evaluate(img=>img.decode());
    assert.ok(await coverImage.evaluate(img=>{
     const gallery=img.closest("#detailPhotos").getBoundingClientRect(),r=img.getBoundingClientRect();
     return Math.abs(gallery.bottom-r.bottom)<=1&&Math.abs(gallery.top-r.top)<=1&&getComputedStyle(img).objectFit==="scale-down";
    }),"Cover must have no residual vertical band");
    await page.screenshot({path:dir+"/detail-"+width+".png"});
    await page.locator("#detailNoteSection").evaluate(n=>{
     const note=n.querySelector("#detailNote");note.textContent="Souvenir de voyage ".repeat(70);
     detailMeasureSouvenir();
    });
    await page.locator("#detailNoteToggle").click();
    assert.equal(await page.locator("#detailNoteToggle").getAttribute("aria-expanded"),"true");
    await page.locator("#detailNoteToggle").click();
    assert.equal(await page.locator("#detailNoteToggle").getAttribute("aria-expanded"),"false");
    await page.locator("#detailSheet").evaluate(sheet=>sheet.scrollTop=0);
    await page.locator("#detailSlideshowOpen").click();
    await page.waitForFunction(()=>document.querySelector("#slideImageBox img")?.naturalWidth>0);
    assert.equal(await page.locator("#slideProgress span").count(),4);
    await page.locator("#slideToggle").click();
    assert.equal(await page.locator("#slideStatus").innerText(),"En pause");
    await page.locator("#slideNext").click();
    await page.waitForFunction(()=>document.querySelector("#slideCounter").textContent==="2/4");
    await page.locator("#slideShare:enabled").waitFor();
    assert.match(await page.locator("#slideContext").innerText(),/Musée imaginaire/);
    assert.match(await page.locator("#slideCaption").innerText(),/Légende fictive 1/);
    await page.locator("#slideToggle").click();
    assert.equal(await page.locator("#slideStatus").innerText(),"Lecture");
    await checkPreview(page,dir,width,true);
    await page.locator("#slidePrevious").click();
    await page.waitForFunction(()=>document.querySelector("#slideCounter").textContent==="1/4");
    await page.locator("#slideShare:enabled").waitFor();
    assert.match(await page.locator("#slideContext").innerText(),/Centre-ville/);
    assert.equal(await page.locator("#slideImageBox img").evaluate(i=>getComputedStyle(i).objectFit),"contain");
    await page.screenshot({path:dir+"/revivre-"+width+".png",animations:"disabled"});
    await page.locator("#detailSlideshowClose").click();
    assert.equal(await page.locator("#slideImageBox > *").count(),0);
    await checkPreview(page,dir,width,false);
    await checkFilm(page,dir,width);
    await page.locator("#detailPellicule").scrollIntoViewIfNeeded();
    for(const tile of await page.locator("#detailPellicule .albumTile").all()){
     await tile.scrollIntoViewIfNeeded();
     await tile.locator("img").waitFor({state:"attached"});
     await tile.locator("img").evaluate(img=>img.decode());
     assert.equal(await tile.locator("img").evaluate(img=>getComputedStyle(img).objectFit),"contain");
    }
    const pair=await page.locator("#detailPellicule .albumTile").evaluateAll(nodes=>nodes.map(t=>t.getBoundingClientRect().bottom));
    assert.equal(pair[0],pair[1]);
    assert.equal(pair[2],pair[3]);
    assert.equal(await page.locator("#detailPhotoTotal").innerText(),"4 photos");
    assert.equal(await page.locator("#detailPellicule .albumPhotoRetry").count(),0);
    await page.locator("#detailPellicule").scrollIntoViewIfNeeded();
    await page.locator("#detailPelliculeSection").scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+"/gallery-"+width+".png"});
    await checkRoute(page,dir,width);
    assert.equal(await page.locator("#detailScrollBack").isVisible(),true);
    // Without an encoder the direct player must work, without a new share or file.
    await page.evaluate(()=>{Object.defineProperty(window,"MediaRecorder",{value:undefined,configurable:true})});
    await page.locator("#detailAlbumFilm").click();
    await page.waitForFunction(()=>Number(document.querySelector("#filmTime").value)>120);
    assert.equal(await page.locator("#filmMake").isEnabled(),false);
    assert.match(await page.locator("#filmStatus").innerText(),/Aperçu uniquement/);
    assert.equal(await page.locator("#filmWords input").count(),0);
    assert.equal(await page.evaluate(()=>window.sharedFixture.length),1);
    await page.locator("#shareCard").click();
    await page.locator("#detailSharePreview").waitFor({state:"visible"});
    await page.locator("#detailShareClose").click();
    await page.locator("#detailScrollBack").click();
    assert.equal(await page.locator("#tripDetailModal").isVisible(),false);
    // Small screen without native file sharing and a slow, empty photo list.
    await page.setViewportSize({width,height:568});
    await page.evaluate(()=>{
     const mock=window.__premiumFixture;
     mock.photos.length=0;
     const trip=trips.find(t=>t.id===mock.rows[0].id);
     Object.assign(trip,{airline:"",hotel:null,companions:" ",purpose:"tourisme"});
     mock.holdMedia=new Promise(resolve=>{mock.releaseMedia=resolve});
     Object.defineProperty(navigator,"canShare",{configurable:true,value:()=>false});
    });
    await journey.locator(".tripOpen").click();
    assert.equal(await page.locator("#detailPractical").evaluate(el=>!el.open&&!el.hidden),true);
    await page.locator("#detailPractical summary").click();
    const purposeRow=page.locator(".detailPurpose");
    assert.ok(await purposeRow.isVisible(),"Recorded purpose must be visible, even with no other practical details");
    assert.equal(await purposeRow.locator("dt").innerText(),"Motif");
    assert.equal(await purposeRow.locator("dd").innerText(),"Tourisme");
    assert.equal(await purposeRow.evaluate(el=>getComputedStyle(el).display),"grid");
    await page.locator("#detailPractical summary").click();
    assert.equal(await page.locator("#detailShare").isDisabled(),true);
    await page.evaluate(()=>window.__premiumFixture.releaseMedia());
    await page.locator("#detailShare").click();
    await page.locator("#detailSharePreview").waitFor({state:"visible"});
    assert.equal(await page.locator("#shareDates").isChecked(),false);
    assert.equal(await page.locator("#detailAlbumFilm").isVisible(),false);
    assert.equal(await page.locator("#shareFilm").isVisible(),false);
    assert.match(await page.locator("#detailShareStatus").innerText(),/^Illustration/);
    assert.equal(await page.locator("#detailShareSend").isVisible(),false);
    assert.equal(await page.locator("#detailShareSave").isEnabled(),true);
    assert.ok(await page.locator("#detailShareDialog").evaluate(d=>
     d.scrollHeight<=d.clientHeight+1&&d.scrollWidth<=d.clientWidth+1&&
     d.querySelector("#detailShareSave").getBoundingClientRect().bottom<=innerHeight));
    await page.screenshot({path:dir+"/illustration-"+width+".png"});
    const save=page.waitForEvent("download");
    await page.locator("#detailShareSave").click();
    assert.equal((await save).suggestedFilename(),"jyetais-voyage.png");
    assert.equal(await page.evaluate(()=>window.sharedFixture.length),1);
    await page.locator("#detailShareClose").click();
    console.log("PASS slow album, illustrated fallback, download only",width,"x 568");
    await page.locator("#detailQuickEdit").click();
    assert.ok(await page.locator("#tripForm").isVisible());
    assert.equal(await page.locator("#tripTitle").innerText(),"Modifier le voyage");
    assert.equal(await page.locator("#tripCountrySelect").inputValue(),"FR");
    await page.locator("#close").click();
    await page.locator("#tripDetailModal").waitFor({state:"hidden"});
    // Reproduce the reported German album with conflicting older SVG styles.
    // The production database is not involved: these are synthetic rows.
    assert.equal(await page.locator("#detailStampDiagnostic").count(),0);
    const oldStyle=await page.addStyleTag({content:"#tripDetailModal #detailFallbackStamp{display:block!important} #tripDetailModal #detailDestinationStamp{display:none!important}"});
    await page.evaluate(()=>{
     const trip=trips.find(t=>t.id===window.__premiumFixture.rows[0].id);
     window.__stampTestOriginal={...trip};
     Object.assign(trip,{country_code:"DE",entry_date:"2018-10-05",exit_date:"2018-10-10",title:"",cities:["Berlin","Düsseldorf"]});
     openTripDetail(trip.id);
    });
    assert.equal(await page.locator("#detailCountryTitle").innerText(),"Allemagne");
    assert.ok(await page.locator("#detailDestinationStamp").isVisible());
    assert.equal(await page.locator("#detailStampArtwork").count(),1);
    const artwork=page.locator("#tripDetailModal #detailStampArtwork");
    await artwork.evaluate(img=>img.decode());
    const source=decodeURIComponent(await artwork.getAttribute("src"));
    assert.match(source,/>DE<\/text>/);assert.match(source,/05 OCT 2018/);
    assert.equal(await page.locator("#detailFallbackStamp").count(),0);
    assert.equal(await page.locator(".albumStamp img:visible").count(),1);
    assert.equal(await page.locator(".albumStamp svg").count(),0);
    // Decode and inspect real pixels, not just DOM visibility.
    assert.ok(await artwork.evaluate(img=>{
     const c=document.createElement("canvas");c.width=240;c.height=190;
     const ctx=c.getContext("2d");ctx.drawImage(img,0,0,240,190);
     const p=ctx.getImageData(0,0,240,190).data;
     let green=0;for(let i=0;i<p.length;i+=4)if(p[i+3]>200&&p[i]<45&&p[i+1]>75&&p[i+1]<125&&p[i+2]>55&&p[i+2]<105)green++;
     return green>100;
    }));
    await page.screenshot({path:dir+"/cachet-allemagne-"+width+".png"});
    await page.locator("#detailClose").click();
    await page.evaluate(()=>{const old=window.__stampTestOriginal;Object.assign(trips.find(t=>t.id===old.id),old);delete window.__stampTestOriginal});
    await oldStyle.evaluate(e=>e.remove());
    assert.equal(await page.locator("#detailStampDiagnostic").count(),0);
    await require("./helpers/remember-mobile.cjs").exerciseRemember(page,dir,width);
    await require("./helpers/cinema-mobile.cjs").exerciseCinema(page,dir,width);
    await require("./helpers/year-mobile.cjs").exerciseYear(page,dir,width);
    assert.deepEqual(errors,[]);
    console.log("PASS editorial album "+width+"px");
   }finally{await context.close()}
  }
 }finally{await browser.close();await new Promise(ok=>server.close(ok))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
