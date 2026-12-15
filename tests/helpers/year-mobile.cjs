"use strict";
// Uses the same synthetic account and the optional, already intercepted cinema images.
const assert=require("node:assert/strict"),fs=require("node:fs/promises");
async function exerciseYear(page,dir,width){
 const el=id=>page.locator("#"+id),click=id=>el(id).click({timeout:5500});
 const wait=()=>page.locator("#filmPlay:enabled").waitFor({timeout:8000});
 const move=t=>el("filmTime").evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event("input"))},t);
 const shot=name=>page.screenshot({path:dir+"/annee-"+name+"-"+width+".png",animations:"disabled"});
 const snap=()=>page.evaluate(()=>[location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const open=()=>page.locator(".yearInvitation").click({timeout:6500});
 const checkFit=async()=>assert.ok(await el("detailShareDialog").evaluate(d=>
  d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1),"fit year film at "+width);
 await page.reload();
 await page.waitForFunction(()=>document.querySelector("#dashboardTitle")?.textContent==="Voyageuse Fictive");
 await page.clock.setFixedTime(new Date("2026-12-15T12:00:00Z"));
 await page.setViewportSize({width,height:width===320?568:810});
 await page.evaluate(()=>{
  const sample=trips[0],mock=window.__premiumFixture;
  const trip=(n,code,city,date)=>({...sample,id:"22222222-3333-4444-8888-"+String(n).padStart(12,"0"),
   title:"NEVER_DRAW_TITLE",note:"NEVER_DRAW_NOTE",is_domestic:code==="GN",companions:"NEVER_DRAW_PEOPLE",
   country_code:code,entry_date:date,exit_date:date,duration_days:1,cities:[city],stops:[],cover_media_id:null});
  trips=[trip(1,"GN","Kassa","2026-01-11"),trip(2,"SN","Dakar","2026-03-05"),
   trip(3,"GN","Îles de Loos","2026-05-14"),trip(4,"MA","Rabat","2026-09-20"),
   trip(5,"GN","Conakry","2026-10-01"),trip(6,"FR","Paris","2025-12-15")];
  trips[2].title="Les pieds dans le sable";
  const photo=mock.photos[0];
  mock.photos.splice(0,mock.photos.length,...Array.from({length:6},(_,i)=>({...photo,id:"p"+i,
   trip_id:trips[i-i%2].id,user_id:user.id,storage_path:"fictional/trip/cine-"+(i+1)+".webp",
   caption:"NEVER_DRAW_CAPTION",width:512,height:512})));
  mock.photos.push({...mock.photos[0],user_id:"another",id:"wrong",storage_path:"never_sign.webp"});
  window.annualText=new Set();
  const orig=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(...args){
   if(this.canvas.id==="filmCanvas")annualText.add(args[0]);return orig.apply(this,args);
  };
  render();scrollTo(0,0);
 });
 const before=await snap();
 assert.equal(await page.locator(".yearInvitation").count(),1);
 assert.match(await page.locator(".yearInvitation").textContent(),/5 voyages · 3 pays · 5 jours/);
 assert.ok(await page.evaluate(()=>__premiumFixture.requests.every(q=>!q.filters.some(f=>Array.isArray(f[1])))));
 await page.waitForFunction(()=>document.querySelector(".memoryNext"));
 await page.locator(".memoryNext").click();
 await page.waitForFunction(()=>document.querySelector(".memoryLead+.yearInvitation"));
 await page.waitForFunction(()=>document.querySelector('.memoryLead img[data-is-private="true"]')?.naturalWidth>0,null,{timeout:6000});
 await page.locator(".yearInvitation").evaluate(e=>e.scrollIntoView({block:"center"}));
 await page.waitForFunction(()=>document.querySelector(".yearInvitation").getBoundingClientRect().bottom<innerHeight-80);
 assert.ok(await page.locator(".yearInvitation").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await shot("carnet");
 // Change year before the first request returns. Do not let old pictures through.
 await page.evaluate(()=>{__premiumFixture.holdMedia=new Promise(ok=>{__premiumFixture.releaseYear=ok})});
 await open();
 await el("filmYear").selectOption("2025");
 await page.evaluate(()=>__premiumFixture.releaseYear());
 await wait();await move(0);
 assert.equal(await el("filmYear").inputValue(),"2025");
 assert.equal(await el("filmEdit").isVisible(),false);
 assert.match(await el("filmStatus").textContent(),/Sans photos/);
 await move(10000);await shot("cachet");
 await el("filmYear").selectOption("2026");await wait();await move(550);
 assert.equal(await el("filmStats").textContent(),"5 voyages · 3 pays · 5 villes · 5 jours");
 assert.match(await el("filmStatus").textContent(),/6 photos/);
 assert.equal(await el("shareFormats").isVisible(),false);
 assert.ok(await page.evaluate(()=>!__premiumFixture.signs.includes("never_sign.webp")));
 await shot("intro");await checkFit();
 const trace=()=>el("filmCanvas").evaluate(c=>c.getContext("2d").getImageData(0,270,720,650).data.reduce((a,v)=>(Math.imul(a,33)+v)>>>0,5381));
 await move(3250);
 const first=await trace();await move(5900);
 assert.notEqual(await trace(),first);
 assert.ok(await page.evaluate(()=>window.annualText.has("D’un pays à l’autre")));
 assert.ok(await page.evaluate(()=>window.annualText.has("Maroc")),"show final country at arrival");
 await shot("carte");await click("filmExpand");await shot("grand");
 assert.equal(await page.locator("#filmWatch .filmControls").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(6, 20, 17)");
 await click("filmExpand");await click("filmEdit");
 assert.equal(await page.locator("#filmGrid button").count(),6);
 await click("filmClear");
 assert.equal(await el("filmDone").isEnabled(),true);
 await click("filmDone");await wait();
 assert.match(await el("filmStatus").textContent(),/Sans photos/);
 await click("filmEdit");
 for(const i of [5,1,3,2,0,4])await page.locator("#filmGrid button").nth(i).click();
 assert.deepEqual(await page.locator("#filmGrid button span").allTextContents(),["1","2","3","4","5","6"]);
 await page.locator("#filmWords input").nth(2).fill("Le temps d’une marée");
 await click("filmDone");await wait();await move(10750);await shot("photo");
 await move(19400);await shot("fin");
 const words=await page.evaluate(()=>[...annualText].join(" "));
 assert.match(words,/En 2026,/);assert.match(words,/j’y étais\./);assert.match(words,/Le temps d’une marée/);
 assert.doesNotMatch(words,/NEVER_DRAW|SYNTHETIC|fictional|PRIVATE|Les pieds dans le sable|@|janvier|octobre/i);
 if(width===390){
  await click("filmDates");await wait();await move(7400);
  assert.ok(await page.evaluate(()=>window.annualText.has("JANVIER 2026")));
  await click("filmMake");await page.waitForFunction(()=>document.querySelector("#filmStatus").textContent.includes("écran ouvert"),null,{timeout:6000});
  assert.ok(await el("filmYear").isDisabled());
  await el("filmSave").waitFor({state:"visible",timeout:33500});
  const save=page.waitForEvent("download");await click("filmSave");const file=await save;
  assert.match(file.suggestedFilename(),/^jyetais-2026\.(mp4|webm)$/);
  const path=dir+"/annee-film."+file.suggestedFilename().split(".").pop();await file.saveAs(path);
  assert.ok((await fs.stat(path)).size>25000);
  await el("filmYear").selectOption("2025");await wait();
  assert.equal(await el("filmSave").isVisible(),false);
 }else{
  await click("filmMake");await page.waitForFunction(()=>document.querySelector("#filmStatus").textContent.includes("écran ouvert"),null,{timeout:5000});
 }
 await click("detailShareClose");
 assert.equal(await el("filmCanvas").evaluate(c=>c.width),0);
 assert.equal(await el("filmStats").textContent(),"");
 assert.equal(await el("filmYear").evaluate(e=>e.options.length),0);
 assert.equal(await el("shareFormats").evaluate(e=>e.hidden),false);
 assert.equal(await el("detailShareTitle").textContent(),"Partager un souvenir");
 assert.deepEqual(await snap(),before);
 await page.emulateMedia({reducedMotion:"reduce"});
 await open();await wait();
 assert.ok(await el("filmPlay").evaluate(e=>!e.hasAttribute("data-playing")));
 await page.evaluate(()=>setAccountState("unavailable"));
 assert.equal(await el("detailShareDialog").isVisible(),false);
 assert.equal(await el("filmCanvas").evaluate(c=>c.width),0);
 assert.deepEqual(await page.evaluate(()=>[__excursionFixture.tripInserts.length,__excursionFixture.activityInserts.length,__excursionFixture.stopInserts.length]),[0,0,0]);
 console.log("PASS annual stats, years, stamps, animated map, annual export and reset",width);
}
module.exports={exerciseYear};
