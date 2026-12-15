"use strict";
// P2: real page with synthetic data. No production requests or writes.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("playwright");
const {serve,fictionalSupabase}=require("./travel-day-excursions-mobile.cjs");
const {exerciseQuickTrip}=require("./helpers/quick-trip-mobile.cjs");
const {exercisePassport,exerciseOfflinePassport}=require("./helpers/passport-mobile.cjs");
const {exerciseMap,exerciseMapOffline}=require("./helpers/living-map-mobile.cjs");
async function exerciseFinder(page,width){
 const shot=label=>page.screenshot({path:"test-artifacts/mobile-navigation/"+label+"-"+width+".png"});
 const get=s=>page.locator(s),field=get("#finderQuery"),rows=get("#finderResults .finderRow");
 const trigger=get(width<900?"#mobileFindTrip":"#listFindTrip");
 const storage=()=>page.evaluate(()=>[location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await page.evaluate(()=>{
  window.finderTestTrips=trips;
  const extra={...trips[0],id:"99999999-5555-4111-8777-888888888881",country_code:"GN",
   cities:["Kassa"],title:"Un dimanche à Kassa",entry_date:"2026-12-06",exit_date:"2026-12-06",
   duration_days:1,is_domestic:true,note:"PRIVATEQUERY",stops:[]};
  trips=[extra,...trips.map(t=>t.country_code==="FR"?{...t,stops:[
   {country_code:"DE",cities:["Berlin"],entry_date:"2026-11-09",exit_date:"2026-11-10",position:1}
  ]}:t)];
  render();
 });
 const before=await storage();
 assert.ok(await trigger.isVisible());
 assert.ok(await trigger.evaluate(b=>b.clientHeight>=44&&b.clientWidth>=44));
 await trigger.click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),"finderQuery");
 assert.equal(await rows.count(),3);
 assert.match(await rows.last().innerText(),/À venir/);
 await shot("recherche");
 await field.fill("6 déc. 2026");
 assert.equal(await rows.count(),1);
 assert.match(await rows.first().innerText(),/Kassa/);
 await field.fill("Paris 12/11/2026");
 assert.equal(await rows.count(),1);
 assert.match(await rows.first().innerText(),/France/);
 await field.fill("PRIVATEQUERY");
 assert.equal(await rows.count(),0);
 assert.equal(await get("#finderHint").isVisible(),true);
 await field.fill("guinee 2026");
 assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/Kassa/);
 assert.deepEqual(await storage(),before);
 await get("#finderClear").click();
 assert.equal(await field.inputValue(),"");assert.equal(await rows.count(),3);
 await field.fill("berlin 2026");
 assert.equal(await rows.count(),1);
 assert.match(await rows.first().innerText(),/Paris/);
 assert.match(await rows.first().innerText(),/Étape · Berlin, Allemagne/);
 await shot("etape");
 await field.press("Enter");
 assert.equal(await get("#tripDetailModal").isVisible(),true);
 assert.equal(await get("#detailCountryTitle").innerText(),"Paris");
 await get("#detailClose").click();
 assert.equal(await field.inputValue(),"berlin 2026");
 assert.equal(await rows.first().evaluate(b=>document.activeElement===b),true);
 await get("#finderBack").click();
 assert.equal(await field.inputValue(),"");assert.equal(await rows.count(),0);
 await page.evaluate(()=>{
  trips.push(...Array.from({length:28},(_,i)=>({...trips[0],id:"fictif-"+i,
   title:i===0?'<b>Récit</b> '+"x".repeat(40):"Kassa au matin "+i})));
  render();
 });
 await trigger.click();
 await field.fill("Kassa");
 if(width<900){
  // Model the remaining viewport above Android's virtual keyboard.
  await page.evaluate(()=>{
   Object.defineProperty(visualViewport,"height",{value:322,configurable:true});
   visualViewport.dispatchEvent(new Event("resize"));
  });
  assert.ok(await get("#tripFinder").evaluate(d=>d.getBoundingClientRect().bottom<=323));
  await shot("clavier");
 }
 assert.equal(await rows.count(),24);
 assert.equal(await get("#finderResults b").count(),0);
 assert.ok(await get("#finderList").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await get("#finderMore").click();
 assert.equal(await rows.count(),29);
 assert.ok(await get("#finderMore").isHidden());
 if(width<900){
  await rows.last().scrollIntoViewIfNeeded();
  assert.ok(await rows.last().evaluate(row=>row.getBoundingClientRect().bottom<=323));
  await page.evaluate(()=>{
   delete visualViewport.height;
   visualViewport.dispatchEvent(new Event("resize"));
  });
  assert.ok(await get("#tripFinder").evaluate(d=>d.getBoundingClientRect().height>600));
 }
 await rows.last().click();
 await get("#detailClose").click();
 assert.equal(await rows.count(),29);
 assert.ok(await get("#finderList").evaluate(el=>el.scrollTop>0));
 assert.equal(await rows.last().evaluate(b=>document.activeElement===b),true);
 await page.keyboard.press("Escape");
 await page.waitForFunction(()=>!document.querySelector("#tripFinder").open&&!document.querySelector("#finderQuery").value);
 assert.equal(await rows.count(),0);
 await page.evaluate(()=>{trips=window.finderTestTrips;delete window.finderTestTrips;render();window.scrollTo(0,0)});
 console.log("PASS notebook search, planned stays, stops, keyboard, return and long list",width);
}
async function main(){
 await require("./travel-quick-trip.cjs").check();
 const server=serve();await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 await fs.mkdir("test-artifacts/mobile-navigation",{recursive:true});
 try{
  for(const width of [320,390,1280]){
   const ctx=await browser.newContext({viewport:{width,height:800},isMobile:width<900,hasTouch:width<900,serviceWorkers:"block"});
   const page=await ctx.newPage(),errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=="127.0.0.1")return route.abort();
    if(url.pathname==="/travel/vendor/supabase.umd.js")return route.fulfill({status:200,contentType:"application/javascript",body:"("+fictionalSupabase.toString()+")();"});
    return route.continue();
   });
   try{
    // Keep the two recent trips recent, independently of the real build date.
    await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
    await page.goto("http://127.0.0.1:"+server.address().port+"/travel/");
    await page.waitForFunction(()=>document.querySelector("#dashboardTitle")?.textContent==="Voyageuse Fictive"&&document.querySelector("#trips .journeyTrip"));
    const vis=sel=>page.locator(sel).isVisible();
    // Lazy SVGs can be replaced during a rerender. Check every live image
    // after layout, and fail if a country illustration or flag is missing.
    const waitCovers=expected=>page.waitForFunction(n=>{
     const cards=Array.from(document.querySelectorAll("#trips .completedTripsList .journeyTrip"));
     return cards.length===n&&cards.every(card=>[".journeyBackdrop",".journeyFlag"].every(selector=>{
      const img=card.querySelector("img"+selector);
      return img?.complete&&img.naturalWidth>0&&img.naturalHeight>0&&img.getBoundingClientRect().width>0;
     }));
    },expected,{timeout:8500});
    const nav=page.locator("#mobileTravelNav");
    await exerciseFinder(page,width);
    await exercisePassport(page,width);
    await exerciseMap(page,width);
    if(width>=900){
     assert.equal(await nav.isVisible(),false);
     for(const sel of ["#mobileAllTrips","#mobileNavProfile","#mobileMemories","#mobileProfileBack"])assert.equal(await vis(sel),false);
     assert.deepEqual(errors,[]);
     assert.equal(await vis("#travelHero"),true);assert.equal(await vis("#travelMapPanel"),true);
     continue;
    }
    assert.equal(await nav.isVisible(),true);
    assert.deepEqual(await nav.locator("button").allInnerTexts(),["Carnet","Ajouter","Carte"]);
    assert.equal(await page.locator("#mobileProfileAvatar").innerText(),"VF");
    for(const sel of ["#mobileNavProfile","#mobileAllTrips","#mobileTravelNav button"]){
     const boxes=await page.locator(sel).evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
     assert.ok(boxes.every(r=>r.width>=44&&r.height>=44&&r.left>=0&&r.right<=width+1),JSON.stringify(boxes));
    }
    for(const sel of ["#travelMapPanel","#travelHero","#dashboardTitle","#homeStats","#homeActions","#printJournal","#pdf","#homeCountries","#welcomeCard","#filterAnchor","#tripListToolbar","#trips .upcomingTripsSection"]){
     assert.equal(await vis(sel),false,"Home must not show "+sel);
    }
    assert.equal(await vis("#mobileHomeHeading"),true);
    assert.equal(await vis("#trips .completedTripsList>.journeyTrip:first-child"),true);
    const columns=await page.locator("#trips .completedTripsList").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
    assert.equal(columns,2);
    const ratio=await page.locator("#trips .completedTripsList .journeyBackdrop").first().evaluate(el=>getComputedStyle(el).aspectRatio);
    assert.equal(ratio,"4 / 5");
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<=1,"Horizontal overflow "+width);
    await waitCovers(1);
    await page.screenshot({path:"test-artifacts/mobile-navigation/home-"+width+".png"});
    await page.locator("#mobileAllTrips").click();
    assert.equal(await vis("#mobileCarnetHeading"),true);
    assert.equal(await vis("#trips .upcomingTripsSection"),true);
    assert.equal(await vis("#printJournal"),true);
    assert.equal(await vis("#pdf"),true);
    await page.locator("#mobileMemories").click();
    assert.equal(await vis("#mobileHomeHeading"),true);
    await nav.locator('[data-mobile-view="map"]').click();
    await page.locator("#map svg").waitFor({state:"visible"});
    assert.equal(await vis("#homeCountries"),true);
    assert.equal(await vis("#mobileMapStats"),true);
    assert.equal(await page.locator("#mobileMapContinents + span").innerText(),"Continent");
    assert.equal(await page.locator("#mobileMapDays + span").innerText(),"Jours de voyage");
    assert.equal(await vis("#countryListToggle"),false);
    assert.equal(await page.locator("#countryList .countryChip[hidden]").count(),0);
    assert.equal(await vis("#travelPanels"),false);
    await page.screenshot({path:"test-artifacts/mobile-navigation/map-"+width+".png"});
    await page.locator('#countryList .countryChip[data-country="FR"]').click();
    assert.equal(await nav.locator('[data-mobile-view="home"]').getAttribute("aria-current"),"page");
    assert.equal(await vis("#travelPanels"),true);
    assert.equal(await vis("#pdf"),true);
    assert.equal(await vis("#printJournal"),true);
    assert.equal(await page.locator(".carnetGroupHeading").first().innerText(),"2026");
    const exportTop=await page.locator("#pdf").evaluate(el=>el.getBoundingClientRect().top);
    const listTop=await page.locator("#travelTripsPanel").evaluate(el=>el.getBoundingClientRect().top);
    assert.ok(exportTop<listTop,"Exports precede travel index");
    await page.screenshot({path:"test-artifacts/mobile-navigation/carnet-"+width+".png"});
    await page.locator("#mobileFindTrip").click();
    await page.locator("#finderQuery").fill("Rabat");
    assert.match(await page.locator("#finderResults").innerText(),/Rabat/);
    await page.locator("#finderBack").click();
    assert.equal(await page.locator("#trips .journeyTrip").count(),1,"Preserve original country filter");
    assert.equal(await vis("#activeFilterChips button"),true);
    await nav.locator("#mobileNavAdd").click();
    await page.locator("#modal").waitFor({state:"visible"});
    await page.locator("#close").click();
    await page.locator("#mobileNavProfile").click();
    await page.locator("#mobileProfileBack").click();
    assert.equal(await vis("#mobileCarnetHeading"),true);
    assert.equal(await vis("#activeFilterChips button"),true,"Keep country filter on profile return");
    assert.equal(await page.evaluate(()=>document.activeElement.id),"mobileNavProfile");
    await page.locator("#mobileNavProfile").click();
    assert.equal(await vis("#mobileProfileHeading"),true);
    assert.equal(await vis("#dashboardTitle"),true);
    assert.equal(await vis("#mobileProfileMenu"),true);
    assert.equal(await vis("#accountEmailValue"),false);
    assert.equal(await vis("#accountPhoneValue"),false);
    assert.equal(await vis("#accountAddressValue"),false);
    assert.equal(await vis("#myAccount"),false);
    await page.screenshot({path:"test-artifacts/mobile-navigation/profile-"+width+".png"});
    await page.locator("#mobileProfileMenu [data-account-section=personal]").click();
    await page.locator("#myAccount").waitFor({state:"visible"});
    assert.equal(await vis("#accountEmailValue"),true);
    assert.equal(await vis("#offlineSetting"),false);
    await page.locator("#closeAccount").click();
    await page.locator("#mobileProfileMenu [data-account-section=offline]").click();
    assert.equal(await vis("#offlineSetting"),true);
    assert.equal(await vis("#accountEmailValue"),false);
    await page.locator("#closeAccount").click();
    await page.locator("#mobileProfileMenu [data-account-section=settings]").click();
    assert.equal(await vis("#accountEmailValue"),false);
    assert.equal(await vis("#accountSensitive"),true);
    await page.locator("#closeAccount").click();
    await nav.locator('[data-mobile-view="home"]').click();
    assert.equal(await vis("#travelHero"),false);
    assert.equal(await vis("#mobileHomeHeading"),true);
    // Repeat visits must show distinct dates and keep two columns.
    await page.evaluate(()=>{
     trips.push({...trips.find(t=>t.country_code==="FR"),id:"99999999-7777-4555-8666-123456789012",
      country_code:"GN",title:"Un dimanche à Kassa",cities:["Kassa"],is_domestic:true,
      entry_date:"2026-12-06",exit_date:"2026-12-06",duration_days:1,note:""});
     render();
    });
    const cards=page.locator("#trips .completedTripsList .journeyTrip");
    assert.equal(await cards.count(),2);
    const [first,second]=await cards.evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));
    assert.ok(first.right<second.left&&first.top===second.top);
    assert.equal(await cards.first().locator(".journeyFooter").isVisible(),true);
    await waitCovers(2);
    await page.screenshot({path:"test-artifacts/mobile-navigation/souvenirs-"+width+".png"});
    await page.evaluate(()=>{
     trips.push({...trips.find(t=>t.country_code==="FR"),id:"99999999-7777-4555-8666-123456789013",
      country_code:"SN",title:"Dakar",cities:["Dakar"],entry_date:"2026-06-19",exit_date:"2026-06-21",duration_days:3,note:""});
     render();
    });
    await waitCovers(3);
    const [cover,left,right]=await cards.evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));
    assert.ok(cover.width>left.width*2&&left.top===right.top&&cover.bottom<left.top);
    await page.screenshot({path:"test-artifacts/mobile-navigation/couverture-"+width+".png"});
    await page.evaluate(()=>{trips.pop();render()});
    await cards.first().locator(".tripOpen").click();
    assert.equal(await vis("#detailNoteSection"),false);
    assert.equal(await page.locator("#detailCountryTitle").innerText(),"Un dimanche à Kassa");
    await page.locator("#detailClose").click();
    await page.evaluate(()=>{trips.pop();render()});
    await page.evaluate(()=>{trips=[];render()});
    assert.equal(await vis("#mobileFindTrip"),false);
    assert.equal(await vis("#addFirstTrip"),true);
    await page.locator("#mobileNavProfile").click();
    await page.locator("#mobileProfileBack").click();
    assert.equal(await vis("#addFirstTrip"),true);
    await page.evaluate(()=>{trips=window.__excursionFixture.rows.filter(t=>t.country_code==="MA");render()});
    await page.locator("#mobileFutureLink").click();
    assert.equal(await vis("#trips .upcomingTripsSection"),true);
    await page.evaluate(()=>{trips=window.__excursionFixture.rows.slice();render()});
    await page.locator("#mobileMemories").click();
    await exerciseQuickTrip(page,width);
    await page.evaluate(()=>showOfflineCopy({
      ownerId:user.id,updatedAt:Date.now(),profile:{display_name:"Voyageuse Fictive",country_of_residence:"GN"},
      trips:[{...window.__excursionFixture.rows[0],note:null}],activities:[]
    }));
    assert.equal(await vis("#offlineBanner"),true);
    await exerciseOfflinePassport(page);
    await exerciseMapOffline(page);
    await page.locator("#mobileFindTrip").click();
    await page.locator("#finderQuery").fill("ParIs");
    await page.locator("#finderResults .finderRow").click();
    assert.equal(await page.locator("#detailShare").isDisabled(),true);
    await page.locator("#detailClose").click();
    assert.equal(await page.locator("#finderQuery").inputValue(),"ParIs");
    await page.locator("#finderBack").click();
    assert.equal(await page.locator("#mobileNavAdd").isDisabled(),true);
    await page.locator("#trips .completedTripsList .tripOpen").first().click();
    assert.equal(await page.locator("#detailCountryTitle").innerText(),"Paris");
    assert.equal(await vis("#detailNoteSection"),false);
    assert.equal(await page.locator("#detailShare").isDisabled(),true);
    await page.locator("#detailClose").click();
    await page.locator("#mobileAllTrips").click();
    assert.equal(await page.locator("#pdf").isDisabled(),true);
    assert.equal(await page.locator("#printJournal").isDisabled(),true);
    await page.locator("#mobileFindTrip").click();
    await page.locator("#finderQuery").fill("Paris");
    await page.evaluate(()=>setAccountState("unavailable"));
    assert.equal(await vis("#tripFinder"),false);
    assert.equal(await page.locator("#finderQuery").inputValue(),"");
    assert.equal(await page.locator("#finderResults").innerText(),"");
    console.log("PASS empty, upcoming only and offline notebook "+width);
    assert.deepEqual(errors,[]);
    console.log("PASS mobile destinations "+width);
   }finally{await ctx.close()}
  }
 }finally{await browser.close();await new Promise(ok=>server.close(ok))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
