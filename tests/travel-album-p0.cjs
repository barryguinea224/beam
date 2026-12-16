"use strict";
// Pure P0 album contracts with fictional content only.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const ALBUM=require("../travel/trip-album.js");
const HTML=fs.readFileSync("travel/index.html","utf8");
const CSS=fs.readFileSync("travel/trip-album.css","utf8");
const MIGRATION=fs.readFileSync("travel/supabase/migrations/20261118100000_trip_album_p0.sql","utf8");
const SHARE=fs.readFileSync("travel/trip-share.js","utf8");
const OFF=fs.readFileSync("travel/offline-store.js","utf8");
const SW=fs.readFileSync("travel/sw.js","utf8");
const title=ALBUM.title;
const flights=require("../travel/flight-connections.js"),centres=require("../travel/assets/world-centroids.json");
assert.deepEqual(ALBUM.mapFrame([],[]),[0,0,1000,445],"Missing country centres retain the whole map");
for(const [home,codes] of [["GN",["FR","DE"]],["GN",["SN"]],["FJ",["JP","US"]],["",["DE"]],["GB",["AU","CA","MX","ZA"]]]){
 const routes=flights.routes(home,codes,centres);
 const points=[home,...codes].map(code=>flights.point(centres,code)).filter(Boolean);
 const [x,y,w,h]=ALBUM.mapFrame(points,routes);
 assert.ok(x>=0&&y>=0&&x+w<=1028.01&&y+h<=445.01);
 if(home==="FJ")assert.ok(x+w-centres.FJ[0]>=w*.025,"Keep the marker inside the frame at the edge of the map");
 for(const [px,py] of [...points,...routes.map(r=>r.control)])
  assert.ok(px>=x&&py>=y&&px<=x+w&&py<=y+h,"The frame must contain every route and its markers");
 if(home==="GN"||!home)assert.ok(w<=300,"Focus on nearby destinations without losing the home country");
}
assert.equal(title("  Le Japon, enfin.  ","Japon"),"Le Japon, enfin.");
assert.equal(title("","Japon"),"Japon");
assert.equal(title(null,"France"),"France");
assert.equal(title("X".repeat(61),"France"),"France");
assert.equal(ALBUM.featured([],[]).length,0,"Zero photos => zero moments");
assert.deepEqual(ALBUM.coverHeading({cities:["Kassa"]},"Guinée"),{heading:"Kassa",subtitle:"",country:"Guinée"});
assert.deepEqual(ALBUM.coverHeading({cities:["Labé"],title:"Retour au village"},"Guinée"),
 {heading:"Retour au village",subtitle:"Labé",country:"Guinée"});
assert.deepEqual(ALBUM.coverHeading({cities:["Dakar","Thiès"]},"Sénégal"),
 {heading:"Sénégal",subtitle:"Dakar, Thiès",country:""});
assert.deepEqual(ALBUM.coverHeading({},"France"),{heading:"France",subtitle:"",country:""});
assert.equal(ALBUM.coverHeading({cities:["Conakry"],title:"conakry"},"Guinée").subtitle,"");
const moment=[{id:"m1",title:"Trois instants",happened_on:"2026-11-12"}];
const linked=[1,2,3,4].map(n=>({id:"photo-"+n,activity_id:"m1",width:900,height:1200}));
for(const [number,expected] of [[1,1],[2,2],[3,3],[4,3]]){
 const html=ALBUM.featuredHTML(moment,linked.slice(0,number));
 assert.equal((html.match(/data-album-photo-id=/g)||[]).length,expected,"1–3 photos per moment");
 if(number===1)assert.doesNotMatch(html,/albumMomentGallery/);
 if(number===2)assert.match(html,/albumMomentGallery-2/);
 if(number>=3)assert.match(html,/albumMomentGallery-3/);
}
assert.deepEqual(ALBUM.featured(moment,linked).map(x=>x.photos.length),[3]);
const trip={cities:["Kyoto","Tokyo"],duration_days:11,stops:[{country_code:"JP",cities:["Tokyo"]}]};
assert.match(ALBUM.statsHTML(trip,0),/11 jours/);
assert.match(ALBUM.statsHTML(trip,0),/2 villes/);
assert.match(ALBUM.statsHTML(trip,0),/0 photo(?!s)/);
assert.ok(ALBUM.statsHTML({cities:["Paris"],duration_days:1},1).includes("1 jour</span>"));
assert.ok(ALBUM.statsHTML({cities:["Paris"],duration_days:1},1).includes("1 ville</span>"));
assert.ok(ALBUM.statsHTML(trip,1).includes("1 photo</span>"));
assert.ok(ALBUM.statsHTML(trip,2).includes("2 photos</span>"));
assert.doesNotMatch(ALBUM.statsHTML(trip,0,true),/>0 photos</);
const one=[{id:"photo-a",width:700,height:1200,activity_id:null}];
assert.equal(ALBUM.featured([{id:"activity-a",title:"Visite"}],one).length,0,
 "One photo, no linked moment => beautiful cover only");
const mosaic=ALBUM.mosaicHTML(one,true);
assert.match(mosaic,/albumTile-portrait/);
assert.match(mosaic,/data-album-photo-id="photo-a"/);
assert.match(mosaic,/Toucher pour les options/);
const photos=[
 {id:"p",activity_id:"a2",width:800,height:1400},
 {id:"l",activity_id:"a1",width:1600,height:900},
 {id:"s",activity_id:null,width:1000,height:1000}
];
assert.equal(ALBUM.orientation(photos[0]),"portrait");
assert.equal(ALBUM.orientation(photos[1]),"landscape");
assert.equal(ALBUM.orientation(photos[2]),"square");
const acts=[
 {id:"a2",title:"Lever de soleil",place:"Mont Fuji",happened_on:"2026-10-12"},
 {id:"a1",title:"Shinjuku",place:"Tokyo",happened_on:"2026-10-10"},
 {id:"a3",title:"Jour sans photo",place:"Osaka",happened_on:"2026-10-13"}
];
assert.deepEqual(ALBUM.featured(acts,photos).map(x=>x.activity.id),["a1","a2"],
 "Moments photo-linked, ordered by date");
assert.doesNotMatch(ALBUM.featuredHTML(acts,photos),/Jour sans photo/);
assert.match(ALBUM.featuredHTML(acts,photos),/albumMomentPhoto/);
assert.match(ALBUM.featuredHTML(acts,photos),/albumMomentPhoto-portrait/);
assert.equal(ALBUM.featured(Array.from({length:7},(_,i)=>({id:"a"+i,happened_on:"2026-10-"+String(i+1).padStart(2,"0")})),
 Array.from({length:7},(_,i)=>({id:"p"+i,activity_id:"a"+i}))).length,5);
const malicious=ALBUM.featuredHTML([{id:"x",title:'<img src=x onerror=alert(1)>',place:"<script>"}],
 [{id:"p",activity_id:"x"}]);
assert.doesNotMatch(malicious,/<img src=x|<script>/);
assert.match(malicious,/&lt;img/);
assert.match(ALBUM.mosaicHTML(photos),/albumTile-landscape/);
assert.match(ALBUM.mosaicHTML(photos),/albumTile-portrait/);
assert.equal(typeof ALBUM.routeHTML,"undefined","No duplicate itinerary route list");
assert.match(CSS,/min\(62svh,540px\)/);
assert.match(CSS,/linear-gradient/);
assert.match(CSS,/albumTile-landscape/);
assert.match(CSS,/albumTile-portrait/);
assert.ok(CSS.includes(".albumMomentPhoto img{display:block;width:100%;height:100%;object-fit:cover"));
assert.ok(CSS.includes("#detailPellicule .albumTilePhoto img{display:block;width:100%;height:100%;object-fit:contain"));
assert.ok(!CSS.includes(".albumRoute"),"Decorative route bar removed");
assert.ok(CSS.includes("#detailAlbumMap path[data-country]"),"Real SVG countries are styled");
assert.ok(CSS.includes("#detailNoteSection .detailSouvenirCard"),"Souvenir style override present");
assert.ok(!HTML.includes('id="detailItinerary"'),"Duplicate textual itinerary removed");
assert.match(CSS,/min-height:48px/);
assert.match(HTML,/id="detailSlideshowOpen"[^>]*>.*Revivre/);
const reviveTag=HTML.match(/<button id="detailSlideshowOpen"[^>]*>/)?.[0]||"";
assert.ok(reviveTag,"Revivre button present");
assert.ok(!reviveTag.includes("disabled"),"Revivre must never start disabled");
assert.ok(HTML.includes('button.hidden=!hasPhotos'),"0 photo: Revivre hidden");
assert.ok(HTML.includes('button.classList.toggle("hidden",!hasPhotos)'),"Hidden survives album flex CSS");
assert.ok(HTML.includes('button.disabled=false'),"Revivre remains enabled");
assert.ok(HTML.includes('if(count===1)void detailOpenLightbox(0,$("#detailSlideshowOpen"))'),"1 photo: existing viewer");
assert.ok(HTML.includes('else if(count>=2)SLIDESHOW.open()'),"2+ photos: existing slideshow");
assert.ok(HTML.includes('id="photoUsage" class="photoHelp" role="status" aria-live="polite">0 / 15 photos enregistrées'));
assert.match(HTML,/id="detailNoPhotoAdd"/);
assert.ok(CSS.includes("#tripDetailModal #detailLifecycle.detailLifecycle-ongoing{background:#fff;color:#17392b}"));
assert.ok(CSS.includes("#tripDetailModal #detailFacts.detailFacts"));
assert.ok(CSS.includes("width:calc(100% - 32px)"));
assert.match(HTML,/id="detailTimelineDisclosure"/);
assert.ok(HTML.includes("if(!detailAlbumScrollUnlocked||!window.IntersectionObserver"),
 "Only two private URLs may be signed on initial album opening");
assert.ok(HTML.includes('$("#detailSheet").scrollTop<12'),"After scroll, remaining private thumbnails load progressively");
assert.match(HTML,/id="detailFeaturedSection"/);
assert.match(HTML,/id="detailPelliculeSection"/);
assert.match(HTML,/id="photoMomentToggle"/);
assert.match(HTML,/id="tripPersonalTitle" name="title" maxlength="60"/);
assert.match(HTML,/\.update\(\{activity_id:selected\}\)/);
assert.match(HTML,/S\.from\("media"\)\.select\("id,storage_path,caption,activity_id,width,height"\)/);
assert.match(MIGRATION,/foreign key\(activity_id,trip_id,user_id\)/);
assert.match(MIGRATION,/on delete set null\(activity_id\)/);
assert.match(MIGRATION,/security invoker set search_path=''/);
assert.match(MIGRATION,/char_length\(title\)<=60/);
assert.doesNotMatch(MIGRATION,/enforce_media_photo_quota/);
assert.doesNotMatch(MIGRATION,/travel_history_pdf/);
assert.match(SHARE,/function safeTrip\(/);
assert.doesNotMatch(SHARE,/trip\?\.title/);
assert.match(OFF,/title:safeText\(x\?\.title,60\)/);
assert.doesNotMatch(OFF,/photo_url:|storage_path:|signedUrl:/);
assert.match(SW,/\.\/trip-album\.js/);
assert.match(SW,/\.\/trip-album\.css/);
new vm.Script(ALBUM.featuredHTML.toString());
console.log("PASS album P0: 4 states, privacy, featured/mosaic, SQL invariant and UX");

// Portrait films can use only the explicit edit, public fields and decoded pixels.
const FILM=require("../travel/trip-film.js");
assert.deepEqual([FILM.W,FILM.H,FILM.DURATION],[720,1280,20000]);
assert.deepEqual(FILM.selection(0),[]);
assert.deepEqual(FILM.selection(2),[0,1]);
assert.deepEqual(FILM.selection(15),[0,3,6,8,11,14]);
assert.throws(()=>FILM.painter({},{photos:[{}]}),/photos/);
assert.deepEqual(FILM.formats({}),[]);
for(const name of ["trip-film","trip-film-panel"]){
 const contents=fs.readFileSync("travel/"+name+".js","utf8");
 assert.ok(SW.includes("./"+name+".js")&&HTML.includes("./"+name+".js"));
 assert.doesNotMatch(contents,/\.note\b|\.caption\b|\.companions\b|\bfetch\(|\.storage\b|localStorage|indexedDB|getUserMedia|XMLHttpRequest/);
}
for(let n=1;n<=15;n++){
 const positions=FILM.selection(n);
 assert.equal(positions.at(-1),n-1);
 assert.equal(new Set(positions).size,Math.min(6,n));
 const markup=ALBUM.mosaicHTML(Array.from({length:n},(_,i)=>({id:"x"+i})));
 assert.equal((markup.match(/class="albumStrip/g)||[]).length,Math.ceil(n/2));
 assert.equal((markup.match(/data-album-photo-id/g)||[]).length,n);
}
console.log("PASS film selection, local renderer and paired prints");

const wideSequence=Array.from({length:6},(_,i)=>({id:"wide-"+i,width:i===0||i===5?1600:800,height:900}));
const wideMarkup=ALBUM.mosaicHTML(wideSequence);
assert.equal((wideMarkup.match(/albumStrip albumLead/g)||[]).length,2);
assert.deepEqual([...wideMarkup.matchAll(/data-album-photo-id="([^"]+)"/g)].map(m=>m[1]),wideSequence.map(r=>r.id));
assert.match(wideMarkup,/--print-ratio:1\.7778/);

const longMoment=ALBUM.featuredHTML([{id:"a-long",title:"Randonnée",place:"Montagne",duration_days:3}],[{id:"p-long",activity_id:"a-long"}]);
assert.match(longMoment,/Montagne · 3 jours/);
