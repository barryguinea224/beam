"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const {years,summary,select}=require("../travel/year-review.js");
const now="2026-12-15";
const trip=(id,code,date,end=date,extra={})=>Object.freeze({id,country_code:code,entry_date:date,exit_date:end,
 note:"PRIVATE",title:"PRIVATE",companions:"PRIVATE",cities:[],...extra});
const rows=Object.freeze([
 trip("a","GN","2025-12-30","2026-01-02",{is_domestic:true,cities:["Kassa","Conakry"],cover_media_id:"cover",
  stops:[trip("before","GM","2025-12-31"),trip("now","SN","2026-01-02",undefined,{cities:["Dakar"]})]}),
 trip("b","SN","2026-01-02","2026-01-05",{cities:["Dakar","  DAKAR  ","Saint-Louis"]}),
 trip("c","GN","2026-09-20",undefined,{cities:["kassa"]}),
 trip("future","DE","2027-11-24"),trip("current","CA","2026-11-28",now),
 trip("hidden","MA","2026-11-28",undefined,{deleting:true}),trip("bad","FR","2026-02-29"),
 trip("reverse","GB","2024-04-04","2024-03-25"),trip("b","IE","2026-01-02","2026-01-05"),null
]);
assert.deepEqual(years(rows,now),["2026","2025"]);
const review=summary(rows,"2026",now);
assert.deepEqual(review.stats,{trips:3,countries:2,cities:4,days:6});
assert.deepEqual(review.codes,["GN","SN"]);
assert.deepEqual(summary(rows,"2025",now).codes,["GN","GM"]);
assert.equal(summary(rows,"2025",now).stats.days,2);
assert.equal(summary(rows,"2027",now),null);
assert.equal(summary(rows,"2024",now),null);
assert.equal(summary([trip("leap","GN","2024-01-01","2024-12-31")],"2024",now).stats.days,366);
assert.equal(summary([rows[2]],"2026",now).line,"1 voyage · 1 pays · 1 ville · 1 jour");
assert.doesNotMatch(JSON.stringify(review),/PRIVATE/);
const pic=(id,trip_id,user_id="mine",is_favorite=false)=>({id,trip_id,user_id,storage_path:"photo-"+id,is_favorite,caption:"PRIVATE"});
const media=[pic("bad","a","other"),pic("x","b"),pic("ok","b","mine",true),pic("early","a"),
 pic("cover","a"),pic("late","c"),pic("no","hidden"),pic("late","c")];
const pick=select(review.entries,media,"mine");
assert.deepEqual(pick.paths,["photo-early","photo-cover","photo-x","photo-ok","photo-late"]);
assert.equal(pick.places[0].month,1);
assert.doesNotMatch(JSON.stringify(pick.places),/PRIVATE|photo-|mine/);
const many=Array.from({length:100},(_,i)=>({id:i+1,code:"GN",cover:"cover"+i,month:1,city:"Kassa"}));
const all=many.flatMap((e,i)=>[pic("first"+i,e.id),pic("cover"+i,e.id),pic("fav"+i,e.id,"mine",true)]);
for(const n of [1,2,6,7,11,25,100]){
 const pool=select(many.slice(0,n),all,"mine");
 assert.ok(pool.paths.length<=12);assert.equal(pool.order.length,Math.min(6,n*3));
 const chosen=pool.order.map(i=>pool.paths[i]);
 assert.ok(chosen.includes("photo-cover0")&&chosen.includes("photo-cover"+(n-1)));
 if(n>=6)assert.ok(chosen.every(p=>p.startsWith("photo-cover")));
 if(n===6)assert.ok(chosen.every((p,i)=>p==="photo-cover"+i));
}
assert.deepEqual(select(review.entries,media,"nobody").order,[]);
for(const name of ["year-review","year-cinema"]){
 const source=fs.readFileSync("travel/"+name+".js","utf8");
 assert.doesNotMatch(source,/localStorage|sessionStorage|indexedDB|\.note\b|\.caption\b|\.companions\b|fetch\(|navigator\.share/);
 for(const src of ["travel/index.html","travel/sw.js"])assert.ok(fs.readFileSync(src,"utf8").includes("./"+name+".js"));
}
console.log("PASS annual chronology, leap year, unique days, stop and city counts, photo limits, favourites and privacy");
