"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {journey,frame,indexEntries,lifeChapters}=require("../travel/living-map.js");
const coords=require("../travel/assets/world-centroids.json");
const day="2026-06-20";
const row=(id,country_code,entry_date,extra={})=>({id,country_code,entry_date,cities:[],...extra});
const rows=[
 row("a","FR","2021-06-02",{cities:["Paris"],note:"private",companions:"private",stops:[
  row("b","GB","2021-06-04",{cities:["Londres"]}),
  row("c","GB","2021-06-06",{cities:["Oxford"]})
 ]}),
 row("e","GN","2026-06-20",{exit_date:"2026-06-20",is_domestic:true}),
 row("f","FR","2026-01-08",{stops:[row("g","JP","2026-09-20")]}),
 row("h","DE","2024-02-30"),row("i","US","2025-06-24",{deleting:true}),
 row("j","MA","2012-06-04",{user_id:"someone else"}),row("k","XX","2024-06-15"),
 row("l","SN","2027-01-10")
];
const events=journey({rows,owner:"a",today:day});
assert.deepEqual(events.map(v=>[v.id,v.code,v.visit,v.countries,v.continents]),[
 ["a","FR",1,1,1],["a","GB",1,2,1],["f","FR",2,2,1],["e","GN",1,3,2]
]);
assert.equal(events[1].stop,true);
assert.deepEqual(events[1].cities,["Londres","Oxford"]);
assert.equal(events[3].year,"2026");
assert.doesNotMatch(JSON.stringify(events),/private/);
assert.deepEqual(journey({rows,owner:"a",today:"2020-01-01"}),[]);
assert.deepEqual(journey({rows:null,owner:"a",today:day}),[]);
assert.equal(journey({rows,owner:"a",today:"2026-09-20"}).length,5);
assert.deepEqual(frame(null,1),[0,0,1000,445]);
for(const point of Object.values(coords)){
 for(const ratio of [.64,1,1.9,3]){
  const [left,top,w,h]=frame(point,ratio,{width:460,height:220});
  assert.ok([left,top,w,h].every(Number.isFinite));
  assert.ok(point[0]>=left&&point[0]<=left+w&&point[1]>=top&&point[1]<=top+h);
  assert.ok(Math.abs(w/h-ratio)<.001);
 }
}
assert.deepEqual(indexEntries(events).map(g=>[g.year,g.entries.map(e=>e.index)]),[["2021",[0,1]],["2026",[2,3]]]);
assert.deepEqual(indexEntries(events,"france 2026").flatMap(g=>g.entries.map(e=>e.index)),[2]);
assert.deepEqual(indexEntries(events,"LONDRES").flatMap(g=>g.entries.map(e=>e.index)),[1]);
assert.deepEqual(indexEntries(events,"  Guinee  ").flatMap(g=>g.entries.map(e=>e.index)),[3]);
assert.deepEqual(indexEntries(events,"inexistant"),[]);
assert.deepEqual(indexEntries([]),[]);
const life=lifeChapters(events);
assert.equal(life.first.item.id,"a");
assert.equal(life.last.item.id,"e");
assert.equal(life.trips,3);
assert.equal(life.visits,4);
assert.equal(life.countries,3);
assert.deepEqual(life.continents.map(c=>[c.name,c.index]),[["Europe",0],["Afrique",3]]);
assert.deepEqual(life.returns.map(r=>[r.first.item.code,r.last.index,r.visits]),[["FR",2,2]]);
assert.deepEqual(life.years.map(y=>[y.year,y.trips,y.countries,y.visits]),[["2021",1,2,2],["2026",2,2,2]]);
assert.deepEqual(life.years.map(y=>y.destinations),[["France","Royaume-Uni"],["France","Guinée"]]);
assert.deepEqual(life.years.map(y=>y.photoCandidates),[["a"],["f","e"]]);
const stopOnly=lifeChapters([events[1]]);
assert.deepEqual(stopOnly.years[0].photoCandidates,[]);
assert.equal(lifeChapters([]),null);
assert.equal(lifeChapters(events.slice(0,1)).returns.length,0);
assert.doesNotMatch(JSON.stringify(life),/private/);
const sw=fs.readFileSync("travel/sw.js","utf8");
for(const f of ["living-map.js","living-map.css"]){
 assert.ok(sw.includes('"./'+f+'"'));
 assert.doesNotMatch(fs.readFileSync("travel/"+f,"utf8"),/\b(fetch|supabase|localStorage|sessionStorage|indexedDB|XMLHttpRequest|sendBeacon|geolocation)\b/i);
}
console.log("PASS living map dates, ownership, repeated visits, offline shell, framing and privacy");
