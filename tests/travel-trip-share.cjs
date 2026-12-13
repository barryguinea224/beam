"use strict";
const {assertCacheName}=require("./helpers/cache-name.cjs");
// Privacy-focused unit checks: only an explicit share allowlist may reach canvas.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const SHARE=require("../travel/trip-share.js");
const DETAIL=require("../travel/trip-detail.js");
assert.equal(SHARE.WIDTH,1080);
assert.equal(SHARE.HEIGHT,1350);
const trip={
 country_code:"FR",cities:["Paris"],entry_date:"2026-10-10",exit_date:"2026-10-20",
 duration_days:11,title:"NEVER_TITLE",caption:"NEVER_CAPTION",phone:"NEVER_PHONE_224",email:"NEVER_EMAIL",postal_address:"NEVER_ADDRESS",
 nationality:"NEVER_NATIONALITY",companions:"NEVER_COMPANIONS",note:"NEVER_PRIVATE_NOTE",
 miles:"NEVER_MILES",travel_history_pdf:"NEVER_EMBASSY"
};
const fields=SHARE.safeTrip(trip,"France","10 → 20 oct. 2026");
assert.deepEqual(fields,{country:"France",cities:"Paris",dates:"10 → 20 oct. 2026",days:11});
const rendered=[];
const ctx={
 fillStyle:"",strokeStyle:"",font:"",textAlign:"",
 fillRect(){},drawImage(){},beginPath(){},roundRect(){},save(){},clip(){},restore(){},moveTo(){},lineTo(){},stroke(){},
 arc(){},fill(){},bezierCurveTo(){},
 fillText(...args){rendered.push(args[0])},measureText(t){return {width:String(t).length*22}}
};
const canvas={width:0,height:0,getContext(){return ctx}};
SHARE.draw(canvas,{...fields});
assert.equal(canvas.width,1080);
assert.equal(canvas.height,1350);
assert.ok(rendered.includes("France"));
assert.ok(rendered.some(x=>x.includes("Paris")));
assert.ok(rendered.some(x=>x.includes("J'y étais")));
assert.doesNotMatch(rendered.join(" "),/2026|oct\./);
const photos=[{width:1200,height:600},{width:800,height:1000},{width:900,height:900}];
const drawn=[];ctx.drawImage=(image,...args)=>drawn.push([image,...args]);
SHARE.draw(canvas,{...fields,cover:photos[0],photos,showDates:true});
assert.ok(rendered.some(x=>x.includes(fields.dates)));
assert.equal(drawn.length,3,"The cover appears only once in the postcard");
assert.deepEqual(drawn.map(d=>d[0]),photos);
const oldCount=rendered.length;
drawn.length=0;
SHARE.draw(canvas,{...fields,cover:photos[1],photos,format:"status",showDates:false});
assert.deepEqual([canvas.width,canvas.height],[1080,1920]);
assert.equal(drawn.length,1);
assert.equal(drawn[0][0],photos[1]);
assert.equal(drawn[0].length,5,"Full photo without source clipping");
assert.ok(Math.abs(drawn[0][3]/drawn[0][4]-.8)<.001);
assert.doesNotMatch(rendered.slice(oldCount).join(" "),/2026|oct\./);
const labels=[];
ctx.fillText=(str,x,y)=>labels.push({str,x,y});
SHARE.draw(canvas,{...fields,cities:"A".repeat(140),country:"B".repeat(80),cover:photos[0]});
assert.ok(labels.some(t=>t.str.endsWith("…")));
for(const line of labels.filter(t=>t.x<1000))assert.ok(line.x+ctx.measureText(line.str).width<=1008,line.str);
for(const forbidden of ["NEVER_TITLE","NEVER_CAPTION","NEVER_PHONE_224","NEVER_EMAIL","NEVER_ADDRESS","NEVER_NATIONALITY",
 "NEVER_COMPANIONS","NEVER_PRIVATE_NOTE","NEVER_MILES","NEVER_EMBASSY"]){
 assert.doesNotMatch(rendered.join(" "),new RegExp(forbidden),"Forbidden data reached the 1080x1350 drawing");
}
const html=fs.readFileSync("travel/index.html","utf8");
const sw=fs.readFileSync("travel/sw.js","utf8");
const css=fs.readFileSync("travel/trip-premium.css","utf8");
for(const id of ["detailShare","detailShareDialog","detailShareSend","detailShareSave",
 "detailSharePreview","detailGalleryCount","detailLightbox","detailCountryTitle",
 "detailStopsSection","detailActivitiesSection","detailNoteSection"]){
 assert.match(html,new RegExp('id="'+id+'"'));
}
assert.match(html,/navigator\.share\(\{files:\[detailShareFile\],title:"J'y étais"\}\)/);
assert.match(html,/SHARE\.safeTrip\(trip,countryName\(trip\.country_code\)/);
assert.match(html,/Math\.min\(3,detailPhotoRows\.length\)/);
assert.match(html,/detailPhotoRows\.slice\(0,2\)\.map\(/);
assert.match(html,/S\.from\("media"\)\.select\("id,storage_path,caption,activity_id,width,height"\)\.eq\("user_id",user\.id\)\.eq\("trip_id",id\)/);
assert.match(css,/scroll-snap-type:x mandatory/);
assert.match(css,/aspect-ratio:100 \/ 56/);
assert.match(css,/#detailShareSend\[hidden\]/);
assert.ok(!sw.includes("cache.put("));
assert.ok(sw.includes("./trip-share.js")&&sw.includes("./trip-premium.css"));
assertCacheName(sw);
assert.match(DETAIL.photos([{id:"one",url:"https://fixture.invalid/p.webp"}]),/photoTap/);
console.log("PASS private PNG share allowlist, 1080×1350 & 1080×1920, synchronous file share, snap gallery and offline shell");
