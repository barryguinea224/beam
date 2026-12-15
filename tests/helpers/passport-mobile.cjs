"use strict";
const assert=require("node:assert/strict");
const path="test-artifacts/mobile-navigation/passeport-";
async function exercisePassport(page,width){
 const el=s=>page.locator(s);
 const click=what=>el(what).click({timeout:5000});
 const shot=label=>page.screenshot({path:path+label+"-"+width+".png",animations:"disabled"});
 const storage=()=>page.evaluate(()=>[location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const original=await storage();
 await page.evaluate(()=>{
  window.__beforeStampBook=trips;
  const rows=[
   ["GN","Kassa","2026-12-06"],["SN","Dakar","2026-09-14"],["JP","Kyoto","2025-11-03"],
   ["FR","Paris","2024-06-21"],["MA","Marrakech","2023-03-18"],["DE","Berlin","2018-10-05"],
   ["GN","Kindia","2026-12-12"],["CA","Montréal","2016-08-14"],["IT","Rome","2027-02-20"]
  ];
  trips=rows.map(([country_code,city,entry_date],i)=>({...trips[0],id:"00000000-5555-4111-8777-00000000000"+i,
   country_code,cities:[city],entry_date,exit_date:i===7?"2016-08-25":entry_date,duration_days:i===7?12:1,
   title:"",is_domestic:country_code==="GN",stops:i===7?[{country_code:"GB",cities:["Londres"],
   entry_date:"2016-08-17",exit_date:"2016-08-18"}]:[]}));
  render();
 });
 if(width<900)await click("#mobileTravelNav [data-mobile-view=map]");
 await el("#mapPassport").scrollIntoViewIfNeeded();
 await shot("carte");
 assert.ok(await el("#mapPassport").evaluate(button=>{
  const heading=document.getElementById("travelMapTitle").getBoundingClientRect();
  const rect=button.getBoundingClientRect();
  return rect.top<heading.bottom&&rect.bottom>heading.top;
 }),"Map title and passport should share one line");
 await click("#mapPassport");
 await shot("collection");
 assert.equal(await el("#stampTotals").innerText(),"8 pays · 4 continents · 8 voyages");
 assert.equal(await el("#stampGrid button").count(),6);
 assert.equal(await el("#stampGrid [data-stamp=IT]").count(),0);
 assert.ok(await el("#stampBody").evaluate(b=>b.scrollWidth<=b.clientWidth+1));
 assert.ok(await el("#stampBody").evaluate(b=>b.scrollHeight<=b.clientHeight+1),"All six labels fit on the page at 800px");
 await click("[data-stamp=GN]");
 await shot("fiche");
 assert.equal(await el("#stampVisits button").count(),2);
 assert.match(await el("#stampFirst").innerText(),/6 déc. 2026/);
 if(width===390){
  const dl=page.waitForEvent("download",{timeout:6000});
  await click("#stampSave");
  const png=await dl;
  assert.equal(png.suggestedFilename(),"jyetais-GN-2026.png");
  await png.saveAs(path+"export-390.png");
 }
 await page.keyboard.press("Escape");
 await el("[data-stamp=GN]").waitFor({state:"visible",timeout:3000});
 assert.ok(await el("[data-stamp=GN]").evaluate(x=>document.activeElement===x));
 await click("#stampNext");
 await shot("deux");
 assert.equal(await el("#stampFolio").innerText(),"Page 2 sur 2");
 await click("[data-stamp=GB]");
 assert.match(await el("#stampVisits").innerText(),/Londres.*\s+Étape · 17 août 2016/);
 await click("#stampVisits button");
 assert.ok(await el("#tripDetailModal").isVisible());
 await click("#detailClose");
 assert.equal(await el("#stampCountry").innerText(),"Royaume-Uni");
 await click("#stampBack");
 assert.equal(await el("#stampFolio").innerText(),"Page 2 sur 2");
 await page.keyboard.press("ArrowLeft");
 assert.equal(await el("#stampFolio").innerText(),"Page 1 sur 2");
 await el("#stampRegion").selectOption("Afrique");
 await el("#stampOrder").selectOption("name");
 assert.deepEqual(await el("#stampGrid strong").allTextContents(),["Guinée","Maroc","Sénégal"]);
 await shot("trio");
 assert.ok(await el("#stampGrid button:last-child").evaluate(last=>{
  const cell=last.getBoundingClientRect(),grid=last.parentElement.getBoundingClientRect();
  return Math.abs(cell.left+cell.width/2-grid.left-grid.width/2)<1;
 }),"Last odd stamp is centred and keeps its place in the chronology");
 await click("#stampClose");
 assert.equal(await el("#stampGrid").textContent(),"");
 assert.deepEqual(await storage(),original);
 if(width<900){
  await click("#mobileNavProfile");await shot("profil");
  await click("#profilePassport");
  assert.equal(await el("#stampRegion").inputValue(),"");
  await page.evaluate(()=>{trips=[];render()});
  assert.ok(await el("#stampEmpty").isVisible());
  await click("#stampClose");
  if(width===320){
   await page.setViewportSize({width,height:568});
   await page.evaluate(()=>{trips=window.__beforeStampBook.slice(0,1);render()});
   await click("#profilePassport");
   await shot("premier");
   assert.equal(await el("#stampGrid button").count(),1);
   await el("#stampGrid button").click();
   await page.evaluate(()=>{setAccountState("unavailable")});
   assert.ok(await el("#stampBook").isHidden());
   assert.equal(await el("#stampVisits").textContent(),"");
   assert.equal(await el("#stampCountry").textContent(),"");
   await page.evaluate(()=>{setAccountState("active")});
   await page.setViewportSize({width,height:800});
  }
 }
 await page.evaluate(()=>{
  trips=window.__beforeStampBook;delete window.__beforeStampBook;
  showMobileTravelView("home",false);render();window.scrollTo(0,0);
 });
 console.log("PASS passport stamps, navigation, regions, privacy and return to itinerary",width);
}
async function exerciseOfflinePassport(page){
 await page.locator("#mobileNavProfile").click();
 await page.locator("#profilePassport").click();
 assert.equal(await page.locator("#stampTotals").innerText(),"1 pays · 1 continent · 1 voyage");
 await page.locator("#stampGrid [data-stamp=FR]").click();
 await page.locator("#stampVisits button").click();
 assert.ok(await page.locator("#detailShare").isDisabled());
 await page.locator("#detailClose").click();
 await page.locator("#stampClose").click();
 await page.locator("#mobileProfileBack").click();
}
module.exports={exercisePassport,exerciseOfflinePassport};
