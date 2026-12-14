"use strict";
// QA only. The Kassa images are synthetic scenes from the demonstration film.
// Every request is intercepted. The exercise uses the same mock as home tests.
const {chromium}=require("playwright"),{serve}=require("../travel-day-excursions-mobile.cjs");
const {UID,vendor}=require("./home-photo-fixture.cjs");
const fs=require("node:fs/promises");
const id=n=>"10000000-aaaa-4bbb-8ccc-"+String(n).padStart(12,"0");
function day(i,title,city,d){
 return {id:id(i),title,cities:[city],country_code:"GN",is_domestic:true,entry_date:d,exit_date:d,duration_days:1,purpose:"tourisme",deleting:false};
}
const rows=[day(1,"Île de Room","Île de Room","2026-11-29"),day(2,"Bel Air","Bel Air","2026-09-20"),day(3,"Un dimanche à Kassa","Kassa","2025-12-14")];
const media=[[3,2,"On riait encore de la traversée."],[3,1,"On s’était juré de revenir."],[3,6,"La dernière pirogue."],[1,1],[2,6]].map(([trip,scene,caption],i)=>({id:id(10+i),user_id:UID,trip_id:id(trip),storage_path:"scene-"+scene+".jpg",width:512,height:512,caption,created_at:"2025-12-14T16:00:0"+i+"Z"}));
const server=serve({vendorSdk:vendor({rows,media,name:"Voyageuse Fictive"})});
async function run(){
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
 const dir="test-artifacts/editorial-album";
 await fs.mkdir(dir,{recursive:true});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:"block"});
 const page=await ctx.newPage();
 page.setDefaultTimeout(6000);page.on("pageerror",e=>console.log("Error",e.message));
 await page.route("**/*",route=>{
  const u=new URL(route.request().url());
  if(u.hostname==="127.0.0.1")return route.continue();
  const img=u.hostname==="fixture.invalid"&&u.pathname.match(/scene-([126])\.jpg$/);
  if(img)return route.fulfill({status:200,headers:{"Access-Control-Allow-Origin":"*"},contentType:"image/jpeg",path:__dirname+"/kassa-scene-"+img[1]+".jpg"});
  return route.abort();
 });
 await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
 await page.goto("http://127.0.0.1:"+server.address().port+"/travel/");
 await page.waitForFunction(()=>[...document.querySelectorAll("#trips .journeyBackdrop")].filter(im=>im.dataset.isPrivate==="true"&&im.complete&&im.naturalWidth>0).length===3);
 await page.evaluate(()=>document.fonts.ready);
 const snap=label=>page.screenshot({path:dir+"/kassa-"+label+".png",animations:"disabled"});
 await snap("accueil");
 await page.locator(".memoryStart").click();
 const ready=()=>page.waitForFunction(()=>document.querySelector('#detailSlideshow[data-ready="true"] img')?.naturalWidth);
 await ready();await page.locator("#slideToggle").click();await snap("lecture");
 for(let i=1;i<=2;i++){await page.locator("#slideNext").click();await ready()}
 await page.locator("#slideNext").click();await page.locator("#memoryRead").waitFor();
 await snap("fin");console.log("PASS Kassa synthetic scenes");
 }finally{await browser.close();await new Promise(ok=>server.close(ok))}
}
run().catch(e=>{console.error(e);process.exitCode=1});
