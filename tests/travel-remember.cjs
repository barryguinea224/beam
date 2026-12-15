"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {choices,chapters}=require("../travel/remember.js");
function check(){
 const row=(id,start,end=start,extra={})=>Object.freeze({id,entry_date:start,exit_date:end,...extra});
 const today="2026-12-14",at=(...rows)=>choices(rows,today);
 const kassa=row("GN","2025-12-14",undefined,{is_domestic:true,note:"SECRET",companions:"PRIVATE"});
 const older=row("MA","2022-11-10","2022-11-17"),recent=row("SN","2026-11-20");
 const inputs=Object.freeze([older,recent,kassa]);
 assert.deepEqual(choices(inputs,today),[{id:"GN",label:"Il y a un an, jour pour jour"},{id:"MA",label:"Souvenir du jour"}]);
 assert.deepEqual(at(kassa,kassa),at(kassa));
 const ordered=Object.freeze([recent,kassa,older,row("SN2","2022-03-02")]);
 assert.deepEqual([...chapters(ordered,"GN")],[["2026",["SN"]],["2025",[]],["2022",["MA","SN2"]]]);
 assert.deepEqual([...chapters(ordered,"MA")],[["2026",["SN"]],["2025",["GN"]],["2022",["SN2"]]]);
 assert.deepEqual([...chapters([row("two","2023-12-30","2024-01-06")])],[["2023",["two"]]]);
 assert.equal([...chapters(ordered)].flatMap(([,ids])=>ids).join(","),"SN,GN,MA,SN2");
 assert.deepEqual(at(older),[]);
 assert.deepEqual(at(recent),[]);
 assert.deepEqual(at(kassa,row("now","2026-12-11",today)),[]);
 assert.deepEqual(at(kassa,row("now",today,"2026-12-16")),[]);
 assert.deepEqual(at(kassa,row("soon","2027-12-14"),row("gone","2023-12-14",undefined,{deleting:true}),
  row("bad","2024-02-30"),row("before","2025-12-24","2025-12-14"),null),at(kassa));
 assert.equal(at(recent,row("month","2026-11-14")).length,1);
 assert.equal(at(recent,row("month","2026-11-15")).length,0);
 assert.deepEqual(at(row("x","2023-12-12","2023-12-17")),[{id:"x",label:"Il y a 3 ans, jour pour jour"}]);
 assert.deepEqual(choices([row("cross","2023-12-29","2024-01-03")],"2026-01-02"),
  [{id:"cross",label:"Il y a 2 ans, jour pour jour"}]);
 const leap=row("leap","2024-02-29");
 assert.deepEqual(choices([leap],"2025-02-28"),[]);
 assert.deepEqual(choices([leap],"2025-03-01"),[]);
 assert.equal(choices([leap],"2028-02-29")[0].label,"Il y a 4 ans, jour pour jour");
 assert.deepEqual(choices([row("x","2023-02-28","2023-03-01")],"2028-02-29"),[]);
 assert.deepEqual(choices([leap],"2026-02-29"),[]);
 const many=Object.freeze(Array.from({length:120},(_,i)=>row("stay"+i,"2022-06-01")));
 const a=choices(many,today),b=choices(many,"2026-12-15");
 assert.deepEqual(a,choices(many,today));
 assert.equal(a[1].id,b[0].id);assert.equal(new Set(a.map(r=>r.id)).size,120);
 const source=fs.readFileSync("travel/remember.js","utf8");
 assert.doesNotMatch(source,/localStorage|sessionStorage|indexedDB|fetch\(|\.from\(|storage_path|\.note\b|companions|innerHTML\s*\+=/);
 for(const file of ["travel/index.html","travel/sw.js"])assert.match(fs.readFileSync(file,"utf8"),/\.\/remember\.js/);
 console.log("PASS anniversary, year boundary, leap day, freshness, priorities, local rotation and privacy");
}
if(require.main===module)check();
module.exports={check};
