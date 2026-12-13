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
async function exerciseQuickTrip(page,width){
 const el=s=>page.locator(s),input=s=>el(s).inputValue();
 const add=async()=>{
  await el("#mobileNavAdd").click();
  await el("#modal.open").waitFor();
  assert.equal(await el("#tripExtras").evaluate(e=>e.open),false);
  assert.equal(await el("#tripDatePicker").isVisible(),false);
  assert.equal(await input("#tripCountrySelect"),"");
  assert.equal(await input("#tripEntryDate"),"");
  assert.equal(await el("#saveTrip").innerText(),"Créer mon souvenir");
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
 await el("#tripToday").click();
 assert.equal(await input("#tripEntryDate"),await page.evaluate(()=>window.BEAM_TRIP_LIFECYCLE.today()));
 assert.equal(await input("#tripEntryDate"),await input("#tripExitDate"));
 await el("#tripPersonalTitle").fill("Mon propre titre");
 await el("#tripCities").fill("Dakar");
 assert.equal(await input("#tripCountrySelect"),"SN");
 assert.equal(await input("#isDomestic"),"false");
 await el("#tripSearchToggle").click();
 await el("#tripCountrySearch").fill("france");
 await el("#tripCountrySelect").selectOption("FR");
 await el("#tripCities").fill("Labé");
 assert.equal(await input("#tripCountrySelect"),"FR","manual country wins");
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
  await el("#tripCalendar > summary").click();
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
 assert.equal(await input("#tripPersonalTitle"),"Un dimanche à Kassa");
 assert.equal(await el("#tripToday").isVisible(),false);
 await el("#close").click();
 // The current trip shortcut must lead to the existing album, never a second insert.
 await page.clock.setFixedTime(new Date("2026-11-12T11:00:00Z"));
 await add();
 await el("#tripOngoing").click({timeout:5000});
 await el("#detailMomentActions").waitFor({timeout:5000});
 assert.equal(await el("#detailCountryTitle").innerText(),"Paris");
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
