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
    order(){return Promise.resolve({data:fetchRows(),error:null})},
    then(ok,fail){return Promise.resolve({data:fetchRows(),error:null}).then(ok,fail)}
   };
   function fetchRows(){
    window.__premiumFixture.requests.push({table,filters});
    if(filters.some(([k,v])=>k==="user_id"&&v!==uid))return [];
    const collection=table==="media"?photos:activities;
    const match=filters.find(([k])=>k==="trip_id")?.[1];
    return collection.filter(p=>!match||p.trip_id===match).map(row=>({...row}));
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

async function main(){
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
    if(url.hostname==="fixture.invalid")return route.fulfill({status:200,contentType:"image/svg+xml",body:colorSvg(0)});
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
    assert.equal(await page.locator("#detailTitle").isVisible(),false);
    assert.equal(await page.locator("#detailNote").innerText(),await page.evaluate(()=>window.__premiumFixture.rows[0].note));
    assert.equal(await page.locator("#detailStats + #detailNoteSection + #detailFeaturedSection").count(),1);
    assert.equal(await page.locator("#detailNoteToggle").isVisible(),false);
    assert.ok(await page.locator("#detailSheet").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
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
    await page.locator("#slidePrevious").click();
    await page.waitForFunction(()=>document.querySelector("#slideCounter").textContent==="1/4");
    await page.screenshot({path:dir+"/revivre-"+width+".png"});
    await page.locator("#detailSlideshowClose").click();
    await page.locator("#detailPellicule").scrollIntoViewIfNeeded();
    for(const tile of await page.locator("#detailPellicule .albumTile").all()){
     await tile.scrollIntoViewIfNeeded();
     await tile.locator("img").waitFor({state:"attached"});
     await tile.locator("img").evaluate(img=>img.decode());
    }
    assert.equal(await page.locator("#detailPhotoTotal").innerText(),"4 photos");
    assert.equal(await page.locator("#detailScrollBack").isVisible(),true);
    assert.equal(await page.locator("#detailPellicule .albumPhotoRetry").count(),0);
    await page.locator("#detailPellicule").scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+"/gallery-"+width+".png"});
    await page.locator("#detailScrollBack").click();
    assert.equal(await page.locator("#tripDetailModal").isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log("PASS editorial album "+width+"px");
   }finally{await context.close()}
  }
 }finally{await browser.close();await new Promise(ok=>server.close(ok))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
