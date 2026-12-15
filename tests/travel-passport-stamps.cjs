"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const {collection,sorted}=require("../travel/passport.js");
const {design}=require("../travel/passport-art.js");
const {NAMES}=require("../travel/countries.js");
const {visitedCodes}=require("../travel/trip-lifecycle.js");
const day="2026-12-15";
const row=(id,country_code,entry_date,cities=[],extra={})=>({id,country_code,entry_date,cities,...extra});
const rows=[
 row("dom","GN",day,["Kassa"],{user_id:"a",is_domestic:true,exit_date:day,note:"private",companions:"private"}),
 row("holiday","DE","2018-10-05",["Berlin"],{stops:[
  row("s1","FR","2018-10-07",["Paris"]),row("s2","FR","2018-10-08",["Paris","Lyon"]),
  row("s3","DE","2018-10-09",["Berlin","Düsseldorf"])]}),
 row("return","FR","2024-02-29",["Nice"]),
 row("now","SN","2026-12-14",["Dakar"],{exit_date:"2026-12-18",stops:[
  row("step","CI",day,["Abidjan"]),row("future","ML","2026-12-16")]}),
 row("planned","MA","2027-01-11"),row("deleted","CN","2023-01-02",[],{deleting:true})
];
const stamps=collection(rows,day,"a");
assert.deepEqual(stamps.map(s=>s.code),[...new Set(rows.filter(t=>!t.deleting).flatMap(t=>visitedCodes(t,day)))]);
assert.equal(stamps.length,5);
assert.doesNotMatch(JSON.stringify(stamps),/private/);
assert.deepEqual(stamps.find(s=>s.code==="FR"),{
 code:"FR",name:"France",region:"Europe",first:"2018-10-07",visits:[
  {id:"return",date:"2024-02-29",cities:["Nice"],stop:false},
  {id:"holiday",date:"2018-10-07",cities:["Paris","Lyon"],stop:true}
 ]});
assert.deepEqual(stamps[1].visits[0].cities,["Berlin","Düsseldorf"]);
assert.equal(collection(rows,"2026-12-16","a").length,6);
assert.deepEqual(sorted(stamps,"Europe","first").map(s=>s.code),["DE","FR"]);
assert.deepEqual(sorted(stamps,"Europe").map(s=>s.code),["FR","DE"]);
assert.deepEqual(sorted(stamps,"","name").map(s=>s.code),["DE","CI","FR","GN","SN"]);
assert.equal(collection([row("t","AQ",day)],day)[0].region,"Autres");
assert.deepEqual(collection([null,{},row(null,"GN",day),row("bad","<b>",day),
 row("other","CA",day,[],{user_id:"b"}),row("invalid","GB","2026-02-29")],day,"a"),[]);
assert.deepEqual(collection([],day),[]);
assert.deepEqual(collection(rows,"not-a-date"),[]);
assert.equal(design("GN","2025-02-29"),null);
assert.equal(design("'/><svg",day),null);
assert.equal(design("GN","2026-12-15",true).svg,design("GN","2026-01-01",true).svg);
const unique=new Set();
for(const code in NAMES){
 const {svg}=design(code,day);
 unique.add(svg);
 assert.match(svg,/15 DÉC 2026/);
 assert.ok(svg.includes(">"+code+"<"));
 assert.doesNotMatch(svg,/script|onload|foreignObject|href=|undefined|NaN/i);
}
assert.equal(unique.size,249);
const sw=fs.readFileSync("travel/sw.js","utf8");
for(const f of ["passport.js","passport-art.js","passport.css"]){
 assert.ok(sw.includes('"./'+f+'"'));
 assert.doesNotMatch(fs.readFileSync("travel/"+f,"utf8"),/\b(fetch|supabase|localStorage|sessionStorage|indexedDB|XMLHttpRequest|sendBeacon)\b/i);
}
console.log("OK passport stamps, stops, dates, owner, regions, 249 illustrations and local-only export");
