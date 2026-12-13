"use strict";
// P2: real page with synthetic data. No production requests or writes.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("playwright");
const {serve,fictionalSupabase}=require("./travel-day-excursions-mobile.cjs");
const {exerciseQuickTrip}=require("./helpers/quick-trip-mobile.cjs");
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
    await page.goto("http://127.0.0.1:"+server.address().port+"/travel/");
    await page.waitForFunction(()=>document.querySelector("#dashboardTitle")?.textContent==="Voyageuse Fictive"&&document.querySelector("#trips .journeyTrip"));
    const vis=sel=>page.locator(sel).isVisible();
    const nav=page.locator("#mobileTravelNav");
    if(width>=900){
     assert.equal(await nav.isVisible(),false);
     assert.equal(await vis("#travelHero"),true);assert.equal(await vis("#travelMapPanel"),true);
     continue;
    }
    assert.equal(await nav.isVisible(),true);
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
    await page.screenshot({path:"test-artifacts/mobile-navigation/home-"+width+".png"});
    await nav.locator('[data-mobile-view="map"]').click();
    await page.locator("#map svg").waitFor({state:"visible"});
    assert.equal(await vis("#homeCountries"),true);
    assert.equal(await vis("#mobileMapStats"),true);
    assert.equal(await vis("#countryListToggle"),false);
    assert.equal(await page.locator("#countryList .countryChip[hidden]").count(),0);
    assert.equal(await vis("#travelPanels"),false);
    await page.screenshot({path:"test-artifacts/mobile-navigation/map-"+width+".png"});
    await page.locator('#countryList .countryChip[data-country="FR"]').click();
    assert.equal(await nav.locator('[data-mobile-view="carnet"]').getAttribute("aria-current"),"page");
    assert.equal(await vis("#travelPanels"),true);
    assert.equal(await vis("#pdf"),true);
    assert.equal(await vis("#printJournal"),true);
    assert.equal(await page.locator(".carnetGroupHeading").first().innerText(),"2026");
    const exportTop=await page.locator("#pdf").evaluate(el=>el.getBoundingClientRect().top);
    const listTop=await page.locator("#travelTripsPanel").evaluate(el=>el.getBoundingClientRect().top);
    assert.ok(exportTop<listTop,"Exports precede travel index");
    await page.screenshot({path:"test-artifacts/mobile-navigation/carnet-"+width+".png"});
    await nav.locator("#mobileNavAdd").click();
    await page.locator("#modal").waitFor({state:"visible"});
    await page.locator("#close").click();
    await nav.locator("#mobileNavProfile").click();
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
    await exerciseQuickTrip(page,width);
    assert.deepEqual(errors,[]);
    console.log("PASS mobile destinations "+width);
   }finally{await ctx.close()}
  }
 }finally{await browser.close();await new Promise(ok=>server.close(ok))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
