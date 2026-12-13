"use strict";
const {assertCacheName}=require("./helpers/cache-name.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const LIST=require("../travel/trip-list.js");
const rows=[
 {id:"a",country_code:"SN",entry_date:"2025-09-02",exit_date:"2025-09-10"},
 {id:"b",country_code:"GN",entry_date:"2024-02-02",exit_date:"2024-02-10"},
 {id:"c",country_code:"FR",entry_date:"2026-11-08",exit_date:"2026-11-18"}
];
const names=x=>({FR:"France",GN:"Guinée",SN:"Sénégal"})[x];
const ids=list=>list.map(x=>x.id);
const original=ids(rows);
assert.deepEqual(ids(LIST.order(rows,"recent",names)),["c","a","b"]);
assert.deepEqual(ids(LIST.order(rows,"oldest",names)),["b","a","c"]);
assert.deepEqual(ids(LIST.order(rows,"country",names)),["c","b","a"]);
assert.deepEqual(ids(rows),original,"Sorting must not change original rows");
assert.equal(LIST.normalize("bad"),"recent");
let stored=null;
const storage={getItem(k){assert.equal(k,LIST.KEY);return stored},setItem(k,v){assert.equal(k,LIST.KEY);stored=v}};
assert.equal(LIST.read(storage),"recent");
assert.equal(LIST.write(storage,"oldest"),"oldest");
assert.equal(LIST.read(storage),"oldest");
assert.equal(LIST.write(storage,"evil"),"recent");
const blocked={getItem(){throw Error("Storage blocked")},setItem(){throw Error("Storage blocked")}};
assert.equal(LIST.read(blocked),"recent");
assert.equal(LIST.write(blocked,"country"),"country");
const html=fs.readFileSync("travel/index.html","utf8");
const css=fs.readFileSync("travel/trip-list.css","utf8");
const sw=fs.readFileSync("travel/sw.js","utf8");
for(const id of ["tripListToolbar","tripListSummary","tripListMap","tripListFilter","tripListSort","tripSortMenu"])assert.ok(html.includes('id="'+id+'"'));
for(const mode of LIST.MODES)assert.ok(html.includes('data-trip-sort="'+mode+'"'));
assert.match(css,/#tripListToolbar\{position:sticky;/);
assert.match(css,/top:env\(safe-area-inset-top/);
assert.match(html,/LIST\.order\(visible\.filter\(/);
assert.match(html,/LIST\.write\(sortStorage\(\),choice\.dataset\.tripSort\)/);
assert.ok(html.includes('scrollIntoView({behavior:"smooth",block:"start"})'));
assert.ok(sw.includes("./trip-list.js")&&sw.includes("./trip-list.css"));
assertCacheName(sw);
console.log("PASS premium list: three sort modes, local storage, toolbar and cache");

// A real stop can be the only part of a trip the traveller remembers.
const stay={id:"island",entry_date:"2025-12-29",exit_date:"2026-01-02",title:"Un jour sur l’île",
 country_code:"GN",cities:["Kassa"],note:"PRIVATENOTE",companions:"PRIVATEPERSON",hotel:"PRIVATEHOTEL",
 stops:[{country_code:"CI",cities:["Grand-Bassam"]},{country_code:"SN",cities:["Dakar"]}]};
const carnet=[{...stay,deleting:true,id:"removed"},stay,{...rows[2],cities:["Paris"]},
 {id:"next",entry_date:"2027-06-30",exit_date:"2027-07-04",country_code:"SN",cities:["Dakar"]}];
const previous=JSON.stringify(carnet);
const index=LIST.searchIndex(carnet,code=>names(code)||"Côte d’Ivoire","2026-12-13");
const lookup=q=>LIST.search(index,q).map(r=>r.trip.id);
assert.deepEqual(lookup(""),["c","island","next"]);
for(const q of ["guinee  KASSA","Île","grand bass","cote d'ivoire","Dakar Kassa","janvier 2026","décembre 2025"])
 assert.deepEqual(lookup(q),["island"],q);
assert.equal(LIST.search(index,"bassam")[0].stop.country,"Côte d’Ivoire");
assert.deepEqual(lookup("2026"),["c","island"]);
assert.deepEqual(lookup("senegal"),["island","next"]);
assert.deepEqual(lookup("juillet 2027"),["next"]);
for(const term of ["dec. 2025","31 déc. 2025","Kassa 01/01/2026","2025-12-30","2 janvier 2026"])
 assert.deepEqual(lookup(term),["island"],term);
for(const term of ["3 janv. 2026","28/12/2025","32 déc. 2025","2027-07-05"])assert.deepEqual(lookup(term),[]);
for(const q of ["décembre 2026","janvier 2025","PRIVATE","2024","kassa Paris"])assert.deepEqual(lookup(q),[]);
assert.doesNotMatch(JSON.stringify(index),/PRIVATE|removed/);
assert.equal(JSON.stringify(carnet),previous);
console.log("PASS local notebook search, mixed terms, accents, stops, date boundaries, exclusions");
