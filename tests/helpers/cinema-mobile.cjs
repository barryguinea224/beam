"use strict";
// Runs last, on a fresh page with the same synthetic-only network rules.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
async function exerciseCinema(page,dir,width){
 const el=id=>page.locator("#"+id),click=id=>el(id).click({timeout:5500});
 const shot=stage=>page.screenshot({path:dir+"/cinema-"+stage+"-"+width+".png",animations:"disabled"});
 const ready=()=>page.locator("#filmPlay:enabled").waitFor({timeout:7000});
 const move=t=>el("filmTime").evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event("input"))},t);
 const bound=()=>el("detailShareDialog").evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
 const snapshot=()=>page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage),location.href]);
 await page.setViewportSize({width,height:width===320?568:814});
 await page.addInitScript(()=>{
  window.soundContexts=[];
  const Context=window.AudioContext;
  window.AudioContext=class extends Context{constructor(...args){super(...args);window.soundContexts.push(this)}};
 });
 await page.reload();
 await page.waitForFunction(()=>document.querySelector("#dashboardTitle")?.textContent==="Voyageuse Fictive");
 if(process.env.CINEMA_FIXTURES)await page.route(/fixture\.invalid\/.*cine-[1-6]\.webp/,route=>{
  const n=route.request().url().match(/cine-([1-6])/)[1];
  return route.fulfill({headers:{"Access-Control-Allow-Origin":"*"},contentType:"image/jpeg",
   path:path.join(process.env.CINEMA_FIXTURES,"kassa-cine-"+n+".jpg")});
 });
 await page.evaluate(()=>{
  const trip=trips.find(t=>t.country_code==="FR"),mock=window.__premiumFixture;
  Object.assign(trip,{country_code:"GN",cities:["Kassa"],stops:[],title:"NEVER_DRAW_PRIVATE_TITLE",note:"NEVER_DRAW_PRIVATE_NOTE",is_domestic:true,cover_media_id:null});
  const sample=mock.photos[0];
  mock.photos.splice(0,mock.photos.length,...Array.from({length:6},(_,i)=>({...sample,
   id:"77777777-7777-4777-8777-77777777777"+(i+1),caption:"NEVER_DRAW_"+i,
   storage_path:"fictional/trip/cine-"+(i+1)+".webp",width:512,height:512})));
  mock.activities.length=0;render();
  window.strings=new Set();
  const write=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(...args){
   if(this.canvas.id==="filmCanvas")window.strings.add(args[0]);
   return write.apply(this,args);
  };
 });
 await page.locator(".journeyTrip").filter({hasText:"Kassa"}).locator(".tripOpen").click({timeout:7000});
 await click("detailAlbumFilm");await ready();
 await page.waitForFunction(()=>Number(document.querySelector("#filmTime").value)>120);
 await click("filmPlay");await move(0);
 const before=await snapshot();
 assert.equal(await el("filmSound").inputValue(),"none");
 assert.equal(await el("filmStyle").inputValue(),"cinema");
 assert.match(await el("filmStatus").innerText(),/^6 photos · 20 s · (MP4|WebM)$/);
 assert.equal(await el("filmWhole").isChecked(),false);
 assert.equal(await page.evaluate(()=>soundContexts.length),0);
 assert.ok((await bound()).every(n=>n<=1));
 const signs=await page.evaluate(()=>__premiumFixture.signs.length);
 await move(4800);await el("filmStyle").selectOption("book");await ready();
 assert.equal(await el("filmTime").inputValue(),"4800");
 await el("filmStyle").selectOption("cinema");await ready();
 await click("filmEdit");
 await el("filmWhole").check();
 const lines=["Kassa","J’avais promis une photo à chacun.","Même le poisson a eu droit à son portrait.",
  "Puis elle m’a demandé… « Et toi ? »","De toute la journée, c’est ma photo préférée.","La seule que je n’ai pas prise."];
 const visibleField=async input=>assert.ok(await input.evaluate(node=>{
  const rect=id=>document.getElementById(id).getBoundingClientRect();
  const r=node.getBoundingClientRect(),footer=rect("filmDone"),fields=rect("filmFields");
  return r.top>=fields.top-1&&r.bottom<=fields.bottom+1&&fields.bottom<=footer.top&&
   footer.bottom<=innerHeight+1&&rect("detailShareClose").top>=0;
 }),"The whole focused caption should be visible above the preview button");
 for(let i=0;i<lines.length;i++){
  const input=page.locator("#filmWords input").nth(i);
  await input.fill(lines[i]);await visibleField(input);
 }
 await shot("editor");
 await page.setViewportSize({width,height:364});
 const inputs=page.locator("#filmWords input");
 await inputs.first().focus();await visibleField(inputs.first());
 await inputs.last().focus();await visibleField(inputs.last());
 await page.setViewportSize({width,height:width===320?568:814});
 await click("filmDone");await ready();
 await move(4300);await shot("whole");
 await el("filmStyle").selectOption("book");await ready();
 await click("filmEdit");assert.equal(await el("filmWhole").isChecked(),true);
 assert.equal(await page.locator("#filmWords input").nth(1).inputValue(),lines[1]);
 await el("filmWhole").uncheck();await click("filmDone");await ready();
 await el("filmStyle").selectOption("cinema");await ready();
 const formats=await page.evaluate(()=>BEAM_TRIP_FILM.formats(document.querySelector("#filmCanvas"),true));
 console.log("Audio codecs",formats);
 // Simulate a phone that can save silent videos only. Don't offer a muted
 // export behind the user's back or make them re-enter their text.
 await page.evaluate(()=>{
  const recorder=window.MediaRecorder;
  window.MediaRecorder=class extends recorder{
   static isTypeSupported(type){return !type.includes(",")&&recorder.isTypeSupported(type)}
  };
  window.restoreRecorder=()=>{window.MediaRecorder=recorder};
 });
 await el("filmSound").selectOption("coast");
 assert.equal(await el("filmMake").isEnabled(),false);
 assert.match(await el("filmStatus").innerText(),/Sans son/);
 await el("filmSound").selectOption("none");
 assert.equal(await el("filmMake").isEnabled(),true);
 await page.evaluate(()=>window.restoreRecorder());
 await el("filmSound").selectOption("coast");
 assert.equal(await el("filmStatus").innerText(),"6 photos · 20 s · "+(formats[0].startsWith("video/mp4")?"MP4":"WebM"));
 await shot("mix");await click("filmExpand");
 assert.equal(await el("filmMake").isVisible(),false);
 assert.ok((await bound()).every(n=>n<=1),"expanded frame must fit");
 await click("filmCanvas");
 await page.waitForFunction(()=>Number(document.querySelector("#filmTime").value)>180,null,{timeout:5000});
 await click("filmPlay");await move(14720);await shot("projection");
 assert.equal(await page.evaluate(()=>soundContexts.length),1);
 await page.keyboard.press("Escape");
 assert.equal(await el("filmExpand").getAttribute("aria-pressed"),"false");
 assert.equal(await el("filmTime").inputValue(),"14720");
 assert.equal(await el("filmMake").isEnabled(),true);
 assert.equal(await page.evaluate(()=>__premiumFixture.signs.length),signs);
 assert.deepEqual(await snapshot(),before);
 await click("filmMake");
 await page.waitForFunction(()=>document.querySelector("#filmStatus").textContent.includes("écran ouvert"),null,{timeout:5000});
 assert.equal(await el("filmSound").isDisabled(),true);
 assert.equal(await el("filmStyle").isDisabled(),true);
 if(width===320){
  await click("filmMake");await page.locator("#filmSound:enabled").waitFor();
  assert.match(await el("filmStatus").innerText(),/interrompue/);
  await el("filmSound").selectOption("clicks");await click("filmMake");
  await page.waitForFunction(()=>document.querySelector("#filmStatus").textContent.includes("écran ouvert"),null,{timeout:5000});
 }else{
  await el("filmSave").waitFor({state:"visible",timeout:33000});
  const saved=page.waitForEvent("download");await click("filmSave");const file=await saved;
  const pathname=dir+"/cinema-kassa."+file.suggestedFilename().split(".").at(-1);
  await file.saveAs(pathname);assert.ok((await fs.stat(pathname)).size>20000);
  const result=await page.evaluate(async()=>{
   const v=document.createElement("video");
   const url=await new Promise(resolve=>{
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){resolve(this.href)};
    try{document.getElementById("filmSave").click()}finally{HTMLAnchorElement.prototype.click=click}
   });
   const dimensions=await new Promise((resolve,reject)=>{
    v.onloadeddata=()=>resolve([v.videoWidth,v.videoHeight]);
    v.onerror=()=>reject(Error("movie failed to decode"));
    v.preload="auto";v.muted=true;v.playsInline=true;v.src=url;
   });
   const ac=new AudioContext();
   try{
    const audio=await ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
    const rms=Math.sqrt(audio.getChannelData(0).reduce((sum,v)=>sum+v*v,0)/audio.length);
    return {dimensions,seconds:audio.duration,rms};
   }finally{await ac.close();v.removeAttribute("src");v.load()}
  });
  console.log("PASS decoded audio/video",pathname,result);
  assert.deepEqual(result.dimensions,[720,1280]);
  assert.ok(result.seconds>19&&result.seconds<21&&result.rms>.005);
  assert.doesNotMatch(await page.evaluate(()=>[...window.strings].join(" ")),/NEVER_DRAW|SYNTHETIC|2026|PRIVATE/);
  await el("filmSound").selectOption("none");
  assert.equal(await el("filmSave").isVisible(),false);
 }
 await click("detailShareClose");
 await page.waitForFunction(()=>soundContexts.every(c=>c.state==="closed"),null,{timeout:2500});
 assert.equal(await el("filmSound").inputValue(),"none");
 assert.equal(await el("filmWhole").isChecked(),false);
 assert.equal(await el("filmCanvas").evaluate(c=>c.width),0);
 assert.deepEqual(await snapshot(),before);
 assert.deepEqual(await page.evaluate(()=>[__excursionFixture.tripInserts.length,__excursionFixture.activityInserts.length,__excursionFixture.stopInserts.length]),[0,0,0]);
 console.log("PASS full photo framing, audio fallback, soundtrack, larger preview, cancel, privacy, cleanup",width);
}
module.exports={exerciseCinema};
