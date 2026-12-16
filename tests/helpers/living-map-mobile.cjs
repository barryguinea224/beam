"use strict";
const assert=require("node:assert/strict");
function fictionalVisits(){
 window.__beforeLivingMap=trips;
 const rows=[
  ["SN","Dakar","2014-02-19"],["DE","Berlin","2018-04-08"],["GB","Londres","2019-08-02"],
  ["AE","Dubaï","2021-05-11"],["US","New York","2023-05-05"],["CA","Montréal","2024-08-18"],
  ["JP","Kyoto","2025-10-03"],["GN","Île de Kassa","2026-06-14"],["GN","Kindia","2026-10-03"],
  ["IT","Rome","2027-03-14"]
 ];
 trips=rows.map(([country_code,city,entry_date],i)=>({...trips[0],id:"00000000-5777-4111-8777-00000000000"+i,
  title:"",country_code,cities:[city],entry_date,exit_date:i===1?"2018-04-16":entry_date,
  duration_days:i===1?9:1,is_domestic:country_code==="GN",note:null,
  stops:i===1?[{country_code:"FR",entry_date:"2018-04-11",exit_date:"2018-04-12",cities:["Paris"]}]:[]}));
 render();
}
async function exerciseMap(page,width){
 const el=s=>page.locator(s);
 const click=id=>el("#"+id).click({timeout:5500});
 const shot=label=>page.screenshot({path:"test-artifacts/mobile-navigation/vivante-"+label+"-"+width+".png",animations:"disabled"});
 const storage=()=>page.evaluate(()=>[location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const original=await storage();
 await page.evaluate(fictionalVisits);
 if(width<900)await click('mobileTravelNav [data-mobile-view="map"]');
 await el("#map svg").waitFor({state:"visible",timeout:6000});
 if(width===390){
  await page.setViewportSize({width:389,height:739});
  await click("mapPassport");await shot("six");
  const two=await el("#stampGrid button:nth-child(5) span").boundingBox(),one=await el("#stampGrid button:nth-child(6) span").boundingBox();
  assert.ok(Math.abs(two.y-one.y)<1,"Long country names align with their neighbours");
  await click("stampNext");await shot("trois");await click("stampClose");
  await page.setViewportSize({width:390,height:800});
 }
 // Regression: deliberately simulate an older CSS response during an update.
 await page.evaluate(()=>{
  for(const sheet of document.styleSheets){
   if(!sheet.href?.endsWith("/living-map.css"))continue;
   for(let i=sheet.cssRules.length-1;i>=0;i--){
    const rule=sheet.cssRules[i];
    if(/lm(?:Life|Story)/.test(rule.cssText))sheet.deleteRule(i);
   }
  }
 });
 await click("lmStoryOpen");
 assert.equal(await el("#lmTitle").innerText(),"Ma vie en voyages");
 assert.ok(await el("#lmStory").isVisible());
 assert.equal(await el(".lmLifeCover").evaluate(e=>getComputedStyle(e).display),"block");
 assert.equal(await el(".lmLifeStats").evaluate(e=>getComputedStyle(e).display),"grid");
 assert.equal(await el(".lmLifeMemory").first().evaluate(e=>getComputedStyle(e).display),"grid");
 assert.ok(await el(".lmLifeSeal").first().evaluate(e=>e.getBoundingClientRect().width>=55));
 assert.ok(await el("#livingMap .lmScroll").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await shot("ma-vie");
 // Synthetic private photo, no real backend requests. Preserve the stamp-only
 // version when no owned photo exists, then test one selected cover.
 assert.equal(await el(".lmLifeWithPhoto").count(),0);
 await click("lmClose");
 const fixtureUrl=await page.evaluate(()=>{
  const uid=user.id,id=trips.find(t=>t.country_code==="SN").id;
  const de=trips.find(t=>t.country_code==="DE").id,ae=trips.find(t=>t.country_code==="AE").id;
  const [gnFirst,gnLast]=trips.filter(t=>t.country_code==="GN").map(t=>t.id);
  const url=new URL("/storage/v1/object/sign/media/fixture-first.webp?token=fake",C.supabaseUrl).href;
  window.__lifePhotoFixture={from:S.from,storageFrom:S.storage.from,paths:[]};
  const rows=[
   {id:"foreign",user_id:"someone-else",trip_id:id,storage_path:"other.webp"},
   {id:"favorite",user_id:uid,trip_id:id,storage_path:"favorite.webp",is_favorite:true},
   {id:"cover",user_id:uid,trip_id:id,storage_path:"cover.webp"},
   {id:"de-photo",user_id:uid,trip_id:de,storage_path:"de.webp"},
   {id:"ae-photo",user_id:uid,trip_id:ae,storage_path:"ae.webp"},
   {id:"gn-first-photo",user_id:uid,trip_id:gnFirst,storage_path:"gn-first.webp"},
   {id:"gn-last-photo",user_id:uid,trip_id:gnLast,storage_path:"gn-last.webp"}
  ];
  trips.find(t=>t.id===id).cover_media_id="cover";
  const previous=window.__lifePhotoFixture;
  S.from=table=>{
   const q=previous.from.call(S,table);
   if(table!=="media")return q;
   const filters={};
   const query={select(){return query},eq(k,v){filters[k]=v;return query},order(){return query},
    then(ok,fail){return Promise.resolve({data:[id,de,ae,gnFirst,gnLast].includes(filters.trip_id)?rows:[],error:null}).then(ok,fail)}};
   return query;
  };
  S.storage.from=()=>({createSignedUrl:async path=>{previous.paths.push(path);return {data:{signedUrl:path.startsWith("gn-")?url+"&visit="+path:url},error:null}}});
  return url;
 });
 await page.route(fixtureUrl,route=>route.fulfill({status:200,contentType:"image/svg+xml",headers:{"cache-control":"no-store"},body:'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#497660"/><circle cx="450" cy="260" r="140" fill="#c9ac74"/></svg>'}));
 for(const path of ["gn-first.webp","gn-last.webp"])await page.route(fixtureUrl+"&visit="+path,route=>route.fulfill({status:200,contentType:"image/svg+xml",headers:{"cache-control":"no-store"},body:'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect width="600" height="900" fill="'+(path==="gn-first.webp"?"#497660":"#b58b48")+'"/></svg>'}));
 await click("lmStoryOpen");
 await el(".lmLifeWithPhoto img").waitFor({state:"visible",timeout:6000});
 assert.equal(await el(".lmLifeWithPhoto").count(),1);
 assert.ok(await el(".lmLifeMemory").first().locator("img").evaluate(img=>img.complete&&img.naturalWidth===900&&getComputedStyle(img).objectFit==="contain"));
 assert.deepEqual(await page.evaluate(()=>window.__lifePhotoFixture.paths.filter(p=>p==="cover.webp")),["cover.webp"]);
 assert.ok(await el("#livingMap .lmScroll").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await shot("ma-vie-photo");
 const horizons=el(".lmHorizons .lmLifeMemory");
 assert.equal(await horizons.count(),3);
 await horizons.nth(0).scrollIntoViewIfNeeded();
 await horizons.nth(0).locator(".lmHorizonPhoto img").waitFor({state:"visible",timeout:6000});
 await horizons.nth(1).scrollIntoViewIfNeeded();
 await horizons.nth(1).locator(".lmHorizonPhoto img").waitFor({state:"visible",timeout:6000});
 assert.equal(await horizons.nth(1).evaluate(b=>getComputedStyle(b).gridTemplateAreas),'"info plate"');
 assert.ok(await horizons.nth(0).locator(".lmHorizonPhoto img").evaluate(img=>img.naturalWidth===900&&getComputedStyle(img).objectFit==="contain"));
 await horizons.nth(2).scrollIntoViewIfNeeded();
 assert.equal(await horizons.nth(2).locator(".lmHorizonPhoto").count(),0);
 assert.deepEqual((await page.evaluate(()=>window.__lifePhotoFixture.paths.filter(p=>!p.startsWith("gn-")))).sort(),["ae.webp","cover.webp","de.webp"]);
 assert.ok(await el("#livingMap .lmScroll").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await shot("horizons-photo");
 const pair=el(".lmReturnPair"),prints=pair.locator(".lmReturnVisit");
 assert.equal(await pair.count(),1);assert.equal(await prints.count(),2);
 await pair.scrollIntoViewIfNeeded();
 await prints.nth(0).locator("img").waitFor({state:"visible",timeout:6000});
 await prints.nth(1).locator("img").waitFor({state:"visible",timeout:6000});
 assert.match(await prints.nth(0).innerText(),/Première visite.*14 juin/s);
 assert.match(await prints.nth(1).innerText(),/Dernière visite.*3 oct/s);
 assert.match(await prints.nth(0).locator("img").getAttribute("src"),/visit=gn-first.webp$/);
 assert.match(await prints.nth(1).locator("img").getAttribute("src"),/visit=gn-last.webp$/);
 assert.equal(await pair.locator(".lmLifeSeal").count(),2);
 assert.ok(await pair.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 assert.deepEqual((await page.evaluate(()=>window.__lifePhotoFixture.paths)).sort(),["ae.webp","cover.webp","de.webp","gn-first.webp","gn-last.webp"]);
 await shot("retours-diptyque");
 const annual=el(".lmAnnualTimeline .lmLifeYear");
 assert.equal(await annual.count(),8);
 const y2018=annual.filter({has:page.locator("strong",{hasText:"2018"})});
 await y2018.scrollIntoViewIfNeeded();
 await y2018.locator(".lmAnnualPlate img").waitFor({state:"visible",timeout:6000});
 assert.match(await y2018.innerText(),/Allemagne/);
 assert.match(await y2018.innerText(),/France/);
 assert.match(await y2018.innerText(),/1 voyage · 2 pays/);
 assert.match(await y2018.innerText(),/Photo du voyage · Allemagne/);
 assert.equal(await y2018.locator("img").count(),1);
 assert.equal(await y2018.locator("img").evaluate(img=>getComputedStyle(img).objectFit),"contain");
 const y2019=annual.filter({has:page.locator("strong",{hasText:"2019"})});
 await y2019.scrollIntoViewIfNeeded();
 assert.equal(await y2019.locator(".lmAnnualPlate .lmLifeSeal").count(),1);
 const y2026=annual.filter({has:page.locator("strong",{hasText:"2026"})});
 await y2026.scrollIntoViewIfNeeded();
 await y2026.locator(".lmAnnualPlate img").waitFor({state:"visible",timeout:6000});
 assert.ok(await y2026.evaluate(b=>b.classList.contains("lmAnnualWide")));
 assert.ok(await el("#livingMap .lmScroll").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 assert.deepEqual((await page.evaluate(()=>window.__lifePhotoFixture.paths)).sort(),["ae.webp","cover.webp","de.webp","gn-first.webp","gn-last.webp"]);
 await shot("annees-illustrees");
 const final=el(".lmLifeFinal"),last=final.locator(".lmFinalMemory");
 await last.scrollIntoViewIfNeeded();
 await last.locator(".lmFinalPicture img").waitFor({state:"visible",timeout:6000});
 assert.match(await last.innerText(),/Dernier souvenir du carnet.*Guinée.*3 oct.*Kindia/s);
 assert.match(await last.locator("img").getAttribute("src"),/visit=gn-last.webp$/);
 assert.equal(await last.locator("img").evaluate(img=>getComputedStyle(img).objectFit),"contain");
 assert.equal(await last.locator(".lmLifeSeal").count(),1);
 assert.equal(await final.locator(".lmFinalQuote").innerText(),"Il reste tant de pages à écrire…");
 assert.ok(await final.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 assert.deepEqual((await page.evaluate(()=>window.__lifePhotoFixture.paths)).sort(),["ae.webp","cover.webp","de.webp","gn-first.webp","gn-last.webp"]);
 await final.locator(".lmFinalQuote").scrollIntoViewIfNeeded();
 await shot("derniere-page");
 await y2018.click();
 assert.ok(await el("#lmIndex").isVisible());
 assert.equal(await el("#lmIndexSearch").inputValue(),"2018");
 assert.equal(await el(".lmIndexEntry").count(),2);
 assert.equal(await el(".lmAnnualPlate img").count(),0);
 assert.equal(await el(".lmFinalPicture img").count(),0);
 await click("lmClose");
 assert.equal(await el(".lmReturnPlate img").count(),0);
 assert.equal(await el(".lmHorizonPhoto img").count(),0);
 assert.equal(await el(".lmLifePhoto img").count(),0);
 await page.evaluate(()=>{
  S.from=window.__lifePhotoFixture.from;S.storage.from=window.__lifePhotoFixture.storageFrom;
  delete window.__lifePhotoFixture;delete trips.find(t=>t.country_code==="SN").cover_media_id;
 });
 await page.unroute(fixtureUrl);
 for(const path of ["gn-first.webp","gn-last.webp"])await page.unroute(fixtureUrl+"&visit="+path);
 await click("lmStoryOpen");
 assert.equal(await el(".lmReturnPlate .lmLifeSeal").count(),2);
 assert.equal(await el(".lmReturnPlate img").count(),0);
 const finalFallback=el(".lmLifeFinal .lmFinalMemory");
 assert.equal(await finalFallback.locator(".lmLifeSeal").count(),1);
 assert.equal(await finalFallback.locator("img").count(),0);
 await finalFallback.click();
 assert.ok(await el("#tripDetailModal").isVisible());
 assert.equal(await el("#detailCountryTitle").innerText(),"Kindia");
 await click("detailClose");
 assert.ok(await el("#lmStory").isVisible());
 await el(".lmReturnVisit").last().click();
 assert.ok(await el("#tripDetailModal").isVisible());
 assert.equal(await el("#detailCountryTitle").innerText(),"Kindia");
 await click("detailClose");
 assert.ok(await el("#lmStory").isVisible());
 await el(".lmLifeMemory").first().click();
 assert.ok(await el("#tripDetailModal").isVisible());
 await click("detailClose");
 assert.ok(await el("#lmStory").isVisible());
 await el(".lmLifeYear").first().click();
 assert.ok(await el("#lmIndex").isVisible());
 assert.equal(await el("#lmIndexSearch").inputValue(),"2014");
 await el(".lmIndexEntry").first().click();
 assert.equal(await el("#lmName").innerText(),"Sénégal");
 await click("lmClose");
 await page.waitForFunction(()=>!document.querySelector("#livingMap").open);
 await el("#lmOpen").scrollIntoViewIfNeeded();
 await shot("carte");
 assert.equal(await el("#lmPeriod").innerText(),"2014 – 2026 · 9 pays");
 await page.emulateMedia({reducedMotion:"reduce"});
 await click("lmOpen");
 await el("#lmDrawing [data-spot=SN]").waitFor({timeout:5000});
 await shot("dakar");
 assert.equal(await el("#lmPlay").getAttribute("data-mode"),"start");
 assert.equal(await el("#lmCount").innerText(),"1 sur 10");
 assert.equal(await el("#lmName").innerText(),"Sénégal");
 assert.equal(await el("#lmDrawing [data-land=IT].lmPast").count(),0);
 assert.equal(await el("#lmYear option[value='2027']").count(),0);
 assert.equal(await el("#lmDrawing [id]").count(),0);
 await el("#lmYear").selectOption("2018");
 assert.equal(await el("#lmName").innerText(),"Allemagne");
 await click("lmNext");
 assert.equal(await el("#lmCities").innerText(),"Paris");
 assert.equal(await el("#lmPlace").innerText(),"Étape");
 assert.equal(await el("#lmDrawing .lmPast").count(),3);
 await shot("paris");
 await click("lmAlbum");
 assert.ok(await el("#tripDetailModal").isVisible());
 assert.equal(await el("#detailCountryTitle").innerText(),"Berlin");
 await click("detailClose");
 assert.equal(await el("#lmCities").innerText(),"Paris");
 assert.equal(await el("#lmCount").innerText(),"3 sur 10");
 assert.equal(await el("#lmPlay").getAttribute("data-mode"),"start");
 await el("#lmDrawing [data-spot=FR]").waitFor({timeout:4000});
 await page.keyboard.press("ArrowRight");
 assert.equal(await el("#lmCities").innerText(),"Londres");
 await el("#lmSeek").press("End");
 await shot("retour");
 assert.equal(await el("#lmCount").innerText(),"10 sur 10");
 assert.equal(await el("#lmPlace").innerText(),"2ᵉ visite");
 assert.equal(await el("#lmStats").innerText(),"9 pays · 4 continents");
 assert.equal(await el("#lmPlay").getAttribute("data-mode"),"again");
 await click("lmWorld");
 assert.equal(await el("#lmDrawing svg").getAttribute("viewBox"),"0 0 1000 445");
 await shot("monde");
 assert.ok(await el("#livingMap .lmScroll").evaluate(b=>b.scrollWidth<=b.clientWidth+1));
 await click("lmPlay");
 assert.equal(await el("#lmCount").innerText(),"1 sur 10");
 assert.equal(await el("#lmPlay").getAttribute("data-mode"),"pause");
 await click("lmPlay");
 await page.keyboard.press("Escape");
 await page.waitForFunction(()=>!document.querySelector("#livingMap").open&&!document.querySelector("#lmName").textContent,null,{timeout:3500});
 assert.equal(await el("#lmDrawing svg").count(),0);
 await page.emulateMedia({reducedMotion:"no-preference"});
 if(width===390){
  await click("lmOpen");
  await page.waitForFunction(()=>document.querySelector("#lmCount").textContent==="2 sur 10",null,{timeout:6600});
  await click("lmPlay");
  assert.equal(await el("#lmPlay").getAttribute("data-mode"),"start");
  await click("lmClose");
 }
 if(width===320){
  await page.setViewportSize({width,height:568});
  await click("lmOpen");await el("#lmYear").selectOption("2021");await shot("compact");
  await page.evaluate(()=>{trips=[];render()});
  assert.equal(await el("#lmOpen").isVisible(),false);
  assert.equal(await el("#lmName").textContent(),"");
  assert.equal(await el("#livingMap").isVisible(),false);
  await page.setViewportSize({width,height:800});
 }
 await page.evaluate(()=>{
  trips=window.__beforeLivingMap;delete window.__beforeLivingMap;
  showMobileTravelView("home",false);render();window.scrollTo(0,0);
 });
 assert.deepEqual(await storage(),original);
 console.log("PASS living map controls, year, country, privacy and return",width);
}
async function exerciseMapOffline(page){
 await page.locator('#mobileTravelNav [data-mobile-view="map"]').click();
 await page.locator("#lmOpen").click();
 await page.locator("#lmDrawing [data-spot=FR]").waitFor({timeout:4000});
 assert.equal(await page.locator("#lmTimeline").isVisible(),false);
 await page.locator("#lmAlbum").click();
 assert.ok(await page.locator("#detailShare").isDisabled());
 await page.locator("#detailClose").click();
 await page.locator("#lmClose").click();
 await page.locator('#mobileTravelNav [data-mobile-view="home"]').click();
}
module.exports={exerciseMap,exerciseMapOffline,fictionalVisits};
