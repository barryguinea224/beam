"use strict";
const assert=require("node:assert/strict");
const {header}=require("../travel-quick-trip.cjs");

// Use a canvas image produced by the browser, never a personal photo.
async function datedJpeg(page){
 const data=await page.evaluate(()=>{
  const canvas=document.createElement("canvas");
  canvas.width=180;canvas.height=120;
  const c=canvas.getContext("2d");
  c.fillStyle="#b7dbec";c.fillRect(0,0,180,60);
  c.fillStyle="#236d79";c.fillRect(0,60,180,60);
  c.fillStyle="#f9dfa9";c.beginPath();c.arc(118,41,12,0,Math.PI*2);c.fill();
  return canvas.toDataURL("image/jpeg").split(",")[1];
 });
 return {name:"photo-test.jpg",mimeType:"image/jpeg",
  buffer:Buffer.concat([header(),Buffer.from(data,"base64").subarray(2)])};
}
// Camera metadata and all pixels are generated inside this isolated test.
async function exerciseSelection(page,width){
 const el=id=>page.locator("#"+id),click=id=>el(id).click();
 const shot=label=>page.screenshot({path:"test-artifacts/mobile-navigation/"+label+"-"+width+".png",animations:"disabled"});
 const grid=el("choiceGrid"),checks=grid.locator(".choiceCheck"),thumbs=grid.locator(".choiceThumb");
 const sent=()=>page.evaluate(()=>[window.__excursionFixture.tripInserts.length,window.__excursionFixture.uploadTypes.length]);
 const pending=()=>page.evaluate(()=>pendingPhotos.map(e=>e.file.name));
 const wait=()=>page.waitForFunction(()=>!photoSelecting,{},{timeout:5500});
 const values=await page.evaluate(()=>Array.from({length:18},(_,i)=>{
  const c=document.createElement("canvas");c.width=480;c.height=320;
  const g=c.getContext("2d"),n=i%4,palette=[
   ["#77b5b4","#f4d395","#407b79","#143532"],
   ["#425982","#ffc29c","#bb7060","#443847"],
   ["#7e97ab","#fbdaab","#466763","#142d30"],
   ["#b28e91","#ffd887","#b6563c","#622f35"]
  ][n],sky=g.createLinearGradient(0,0,0,208);
  sky.addColorStop(0,palette[0]);sky.addColorStop(1,palette[1]);
  g.fillStyle=sky;g.fillRect(0,0,480,320);
  g.fillStyle="#ffedc1";g.beginPath();g.arc(122+i*13,93+n*21,31,0,7);g.fill();
  g.fillStyle=palette[2];g.fillRect(0,204,480,116);
  g.fillStyle=palette[3];g.beginPath();g.moveTo(0,236);g.lineTo(0,84+i*5);
  g.bezierCurveTo(136,142+n*9,240,297-i*2,480,138-n*17);g.lineTo(480,220);g.fill();
  for(let k=0;k<16;k++){g.fillStyle="#fbdda253";g.fillRect(140+i*12+Math.sin(k)*20,227+k*6,30+k*1.2,2)}
  return c.toDataURL("image/jpeg").split(",")[1];
 }));
 const files=values.map((v,i)=>({name:"souvenir-"+i+".jpg",mimeType:"image/jpeg",
  buffer:Buffer.concat([header("2025:11:16 "+String(21-i).padStart(2,"0")+":04:00"),Buffer.from(v,"base64").subarray(2)])}));
 if(width===320)await page.setViewportSize({width,height:568});
 await click("mobileNavAdd");await el("tripCities").fill("Kassa");
 await el("photos").setInputFiles([files[0],files[1],{...files[0],name:"autre-nom.jpg"}]);
 await wait();
 assert.deepEqual(await pending(),["souvenir-0.jpg","souvenir-1.jpg"]);
 assert.equal(await el("photoChoice").isVisible(),false);
 assert.match(await el("photoSelectionNote").textContent(),/1 doublon/);
 await el("photos").setInputFiles(files.slice(1));await el("photoChoice").waitFor({timeout:6000});
 assert.equal(await checks.count(),18);
 assert.equal(await el("choiceOK").isDisabled(),true);
 assert.match(await el("choiceHelp").innerText(),/3 photos/);
 assert.deepEqual(await sent(),[0,0]);
 const layout=()=>el("photoChoice").evaluate(d=>{
  const b=d.querySelector("#choiceOK").getBoundingClientRect(),g=d.querySelector("#choiceGrid");
  return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,b.bottom-innerHeight,g.clientHeight];
 });
 const [x,y,z,g]=await layout();assert.ok(x<=1&&y<=1&&z<=1&&g>=80,JSON.stringify([x,y,z,g]));
 await page.waitForFunction(()=>document.querySelector("#choiceImage").naturalWidth>0&&document.querySelectorAll("#choiceGrid canvas[width='224']").length>=6);
 await shot("tri");
 for(const i of [2,3,4])await checks.nth(i).click();
 assert.equal(await el("choiceOK").isEnabled(),true);
 await click("choiceSort");
 assert.match(await el("choiceWhen").innerText(),/04:04/);
 await click("choiceSort");
 assert.match(await el("choiceWhen").innerText(),/21:04/);
 await thumbs.nth(1).click({position:{x:16,y:44}});
 await click("choiceFirst");
 assert.match(await el("choiceWhen").innerText(),/20:04/);
 await click("choiceOK");await wait();
 const names=await pending();
 assert.equal(names.length,15);assert.equal(names[0],"souvenir-1.jpg");assert.equal(names[1],"souvenir-0.jpg");
 assert.equal(await el("tripEntryDate").inputValue(),"");
 assert.equal(await el("tripCities").inputValue(),"Kassa");
 await el("photos").setInputFiles(files[2]);await el("photoChoice").waitFor({timeout:5000});
 await click("choiceAll");assert.ok(await el("choiceOK").isDisabled());
 await page.keyboard.press("Escape");await wait();assert.deepEqual(await pending(),names);
 await click("photoOrganize");await el("photoChoice").waitFor({state:"visible",timeout:6000});
 if(width===320){
  await page.setViewportSize({width:568,height:320});
  await shot("horizontal");
  const [x,y,z,g]=await layout();
  assert.ok(x<=1&&y<=1&&z<=1&&g>=45,JSON.stringify([x,y,z,g]));
  await page.setViewportSize({width,height:568});
 }
 await click("choiceAll");
 for(const i of [0,1,2])await checks.nth(i).click();
 await click("choiceSort");
 await page.waitForFunction(()=>document.querySelectorAll("#choiceGrid canvas[width='224']").length>=6);
 await shot("ordre");await click("choiceOK");await wait();
 const kept=["souvenir-5.jpg","souvenir-1.jpg","souvenir-0.jpg"];
 assert.deepEqual(await pending(),kept);
 await el("tripPhotoDates").click();
 await shot("selection");
 assert.equal(await el("tripPersonalTitle").inputValue(),"Un dimanche à Kassa");
 await click("photoOrganize");await el("photoChoice").waitFor({state:"visible",timeout:6000});await click("choiceNext");await click("choiceFirst");await click("choiceCancel");await wait();
 assert.deepEqual(await pending(),kept);
 assert.deepEqual(await sent(),[0,0]);
 assert.equal(await grid.locator("button").count(),0);assert.equal(await el("choiceImage").getAttribute("src"),null);
 page.once("dialog",d=>d.accept());
 await click("close");
 assert.deepEqual(await pending(),[]);
 if(width===320)await page.setViewportSize({width,height:800});
 // Only new files are editable when a journey already contains photos.
 await page.evaluate(()=>openEditTrip(trips.find(t=>t.country_code==="FR").id));
 await page.waitForFunction(()=>mediaReady);
 const saved=await page.evaluate(()=>{
  existingMedia=Array.from({length:13},(_,i)=>({id:"stored-"+i,previewUnavailable:true}));
  renderPhotoGallery();updatePhotoUsage();
  return JSON.stringify(existingMedia);
 });
 await el("photos").setInputFiles(files.slice(0,3));
 await el("photoChoice").waitFor({state:"visible",timeout:6000});
 assert.equal(await checks.count(),3);
 assert.match(await el("choiceHelp").innerText(),/1 photo/);
 await checks.nth(1).click();
 await click("choiceOK");await wait();
 assert.deepEqual(await pending(),["souvenir-0.jpg","souvenir-2.jpg"]);
 assert.equal(await page.evaluate(()=>JSON.stringify(existingMedia)),saved);
 assert.equal(await page.locator("#photoGallery [data-media-id]").count(),13);
 assert.equal(await el("photoGallery").evaluate(n=>getComputedStyle(n).overflowX),"auto");
 assert.ok(await el("photoGallery").evaluate(n=>n.scrollWidth>n.clientWidth));
 assert.deepEqual(await sent(),[0,0]);
 page.once("dialog",d=>d.accept());
 await click("close");
 console.log("PASS 13 saved plus 2 pending, existing photos untouched",width);
 console.log("PASS local selection 18 to 15, editing, ordering, no implicit save, dates and cancel",width);
}
async function exerciseQuickTrip(page,width){
 await exerciseSelection(page,width);
 const el=s=>page.locator(s),input=s=>el(s).inputValue();
 const add=async()=>{
  await el("#mobileNavAdd").click();
  await el("#modal.open").waitFor();
  assert.equal(await el("#tripExtras").evaluate(e=>e.open),false);
  assert.equal(await el("#tripDatePicker").isVisible(),false);
  assert.equal(await input("#tripCountrySelect"),"");
  assert.equal(await input("#tripEntryDate"),"");
  assert.equal(await el("#saveTrip").innerText(),"Créer mon souvenir");
  assert.ok(await el(".tripChapterLabel").isVisible());
  assert.match(await el(".tripPhotoOptional").innerText(),/Les photos\s+Facultatif/);
  assert.ok(await el("#tripDestinationHeading").isVisible());
  assert.equal(await el("#photos").evaluate(n=>n.required),false);
  assert.equal(await el("#tripCountryHint").isVisible(),false);
  assert.equal(await el("#tripDateHint").isVisible(),false);
  assert.equal(await el("#tripRestoreTitle").isVisible(),false);
  assert.equal(await el(".tripSubmit .tripSaveHint").count(),0);
 };
 const checkLayout=async()=>{
  const result=await el("#tripForm").evaluate(form=>({
   overflow:form.scrollWidth-form.clientWidth,
   button:form.querySelector("#saveTrip").getBoundingClientRect().bottom<=innerHeight+1
  }));
  assert.ok(result.overflow<=1&&result.button,JSON.stringify({width,...result}));
 };
 const shot=label=>page.screenshot({path:"test-artifacts/mobile-navigation/"+label+"-"+width+".png",animations:"disabled"});
 await add();
 await checkLayout();
 await shot("ajout");
 await el("#tripSkipPhoto").click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),"tripCities");
 await el("#tripCities").fill("Kassa");
 assert.equal(await input("#tripCountrySelect"),"GN");
 assert.equal(await input("#isDomestic"),"true");
 assert.match(await el("#tripCountryHint").innerText(),/Pays proposé/);
 await el("#tripCalendar > summary").click();
 await el('[data-trip-mode="multi"]').click();
 await el("#tripDatePicker .drp-year").selectOption("2025");
 await el("#tripDatePicker .drp-month").selectOption("10");
 await el('#tripDatePicker button[data-date="2025-11-16"]').click();
 assert.equal(await el("#tripCalendar").evaluate(d=>d.open),true);
 await el('#tripDatePicker button[data-date="2025-11-17"]').click();
 assert.equal(await el("#tripCalendar").evaluate(d=>d.open),false);
 await el("#tripCalendar > summary").click();
 await el("#tripDatePicker .drp-clear").click();
 await el("#tripToday").click();
 assert.match(await el("#tripDateHint").innerText(),/Une journée/);
 assert.equal(await input("#tripEntryDate"),await page.evaluate(()=>window.BEAM_TRIP_LIFECYCLE.today()));
 assert.equal(await input("#tripEntryDate"),await input("#tripExitDate"));
 const suggestedTitle=await input("#tripPersonalTitle");
 await el("#tripPersonalTitle").fill("Mon propre titre");
 assert.equal(await el("#tripTitleCount").innerText(),"16 / 60");
 await el("#tripRestoreTitle").click();
 assert.equal(await input("#tripPersonalTitle"),suggestedTitle);
 assert.equal(await el("#tripRestoreTitle").isVisible(),false);
 await el("#tripPersonalTitle").fill("Mon propre titre");
 await el("#tripExtras > summary").click();
 assert.ok(await el("#tripNote").isVisible());
 await el("#tripExtras > summary").click();
 await el("#tripCities").fill("Dakar");
 assert.equal(await input("#tripCountrySelect"),"SN");
 assert.equal(await input("#isDomestic"),"false");
 await el("#tripSearchToggle").click();
 await el("#tripCountrySearch").fill("france");
 await el("#tripCountrySelect").selectOption("FR");
 await el("#tripCities").fill("Labé");
 assert.equal(await input("#tripCountrySelect"),"FR","manual country wins");
 assert.equal(await el("#tripCountryHint").isVisible(),false);
 assert.equal(await input("#tripPersonalTitle"),"Mon propre titre","manual title wins");
 await el("#close").click();
 await add();
 const withPhoto=width===390;
 if(withPhoto){
  await el("#photos").setInputFiles(await datedJpeg(page));
  await el("#tripPhotoDates").waitFor({timeout:5000});
  assert.equal(await input("#tripEntryDate"),"","photo dates need consent");
  await checkLayout();
  await shot("suggestion");
  await el("#tripPhotoDates").click();
 }else{
  await el("#tripCalendar > summary").click();
  await el('[data-trip-mode="day"]').click();
  await el("#tripDatePicker .drp-year").selectOption("2025");
  await el("#tripDatePicker .drp-month").selectOption("10");
  await el('#tripDatePicker button[data-date="2025-11-16"]').click();
  assert.equal(await el("#tripCalendar").evaluate(d=>d.open),false);
 }
 await el("#tripCities").fill("Kassa");
 await el("#tripCities").blur();
 assert.equal(await input("#tripEntryDate"),"2025-11-16");
 assert.equal(await input("#tripPersonalTitle"),"Un dimanche à Kassa");
 await checkLayout();
 await shot("kassa");
 await el("#saveTrip").click();
 await el("#tripDetailModal.open").waitFor({timeout:10000}).catch(async error=>{
  throw Error(error.message+" "+await el("#tripMsg").textContent()+" "+await el("#appMsg").textContent());
 });
 assert.equal(await el("#detailCountryTitle").innerText(),"Un dimanche à Kassa");
 assert.ok(await el("#detailNewChapter").isVisible());
 assert.equal(await el("#detailNewChapterText").innerText(),"Votre voyage est enregistré dans votre carnet.");
 await el("#detailNewChapterClose").click();
 assert.equal(await el("#detailNewChapter").isVisible(),false);
 const fixture=await page.evaluate(()=>window.__excursionFixture);
 assert.equal(fixture.tripInserts.length,1);
 const saved=fixture.tripInserts[0];
 assert.equal(saved.is_domestic,true);
 assert.equal(saved.country_code,"GN");
 assert.equal(saved.entry_date,saved.exit_date);
 assert.equal(saved.title,"Un dimanche à Kassa");
 assert.deepEqual(fixture.uploadTypes,withPhoto?["image/webp"]:[]);
 assert.equal(JSON.stringify(saved).includes("photo-test"),false);
 await el("#detailModeToggle").click();
 await el("#detailEdit").click();
 assert.equal(await el("#tripExtras").evaluate(d=>d.open),true);
 assert.equal(await el(".tripChapterLabel").isVisible(),false);
 assert.ok(await el(".tripChapterLabelEdit").isVisible());
 assert.equal(await el("#tripCalendar").evaluate(d=>d.open),false);
 assert.equal(await el(".tripSaveHint").isVisible(),false);
 assert.equal(await el("#tripCountryHint").isVisible(),false);
 assert.equal(await el("#tripDateHint").isVisible(),false);
 assert.equal(await el("#tripRestoreTitle").isVisible(),false);
 assert.equal(await input("#tripPersonalTitle"),"Un dimanche à Kassa");
 assert.equal(await el("#tripToday").isVisible(),false);
 await el("#close").click();
 // The current trip shortcut must lead to the existing album, never a second insert.
 await page.clock.setFixedTime(new Date("2026-11-12T11:00:00Z"));
 await add();
 await el("#tripOngoing").click({timeout:5000});
 await el("#detailMomentActions").waitFor({timeout:5000});
 assert.equal(await el("#detailCountryTitle").innerText(),"Paris");
 assert.equal(await el("#detailNewChapter").isVisible(),false);
 await el("#detailClose").click();
 if(withPhoto){
  // An overlapping date must not silently discard a selected image.
  await add();
  await el("#tripCities").fill("Berlin");
  assert.equal(await el("#tripOngoing").isVisible(),false);
  await el("#tripCountrySelect").selectOption("DE");
  await el("#tripToday").click();
  await el("#photos").setInputFiles(await datedJpeg(page));
  await el("#photoGallery button[data-pending-id]").waitFor({timeout:5000});
  assert.equal(await input("#tripEntryDate"),"2026-11-12","manual date wins");
  await el("#saveTrip").click();
  await el("#tripOverlapOffer").waitFor({timeout:5000});
  assert.equal(await el("#tripOverlapStop").isVisible(),false);
  assert.equal(await el("#photoGallery button[data-pending-id]").count(),1);
  await el("#photoGallery button[data-pending-id]").click();
  await el("#photoPendingRemove").click();
  assert.equal(await el("#tripOverlapStop").isVisible(),true);
  await el("#tripOverlapEditDates").click();
  assert.equal(await el("#tripDatePicker").isVisible(),true);
  await el("#close").click();
 }
 assert.equal(await page.evaluate(()=>window.__excursionFixture.tripInserts.length),1);
 console.log("PASS quick trip "+width+" px, "+(withPhoto?"JPEG to WebP":"without photos")+", correction, insert and album");
}
module.exports={exerciseQuickTrip};
