"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const Q=require("../travel/quick-trip.js");

// Minimal synthetic JPEG application segment with a DateTimeOriginal and no pixels.
function header(when="2025:11:16 10:12:00",little=true,tag=0x9003){
 const tiff=Buffer.alloc(64),w=little?"writeUInt16LE":"writeUInt16BE",l=little?"writeUInt32LE":"writeUInt32BE";
 tiff.write(little?"II":"MM",0);tiff[w](42,2);tiff[l](8,4);
 tiff[w](1,8);tiff[w](0x8769,10);tiff[w](4,12);tiff[l](1,14);tiff[l](26,18);
 tiff[w](1,26);tiff[w](tag,28);tiff[w](2,30);tiff[l](20,32);tiff[l](44,36);
 tiff.write(when,44);
 return Buffer.concat([Buffer.from([255,216,255,225,0,tiff.length+8]),Buffer.from("Exif\0\0"),tiff]);
}
async function check(){
 const today="2026-12-01",day=data=>Q.readDate(new Blob([data]),today);
 for(const little of [true,false])assert.equal(await day(header(undefined,little)),"2025-11-16");
 assert.equal(await day(header("2024:02:29 23:59:59")),"2024-02-29");
 for(const invalid of ["2025:02:29 00:00:00","2026:12:02 00:00:00","2022:12:01 24:11:15","0000:00:00 00:00:00"]){
  assert.equal(await day(header(invalid)),"");
 }
 const badPointer=header();badPointer.writeUInt32LE(0xfffffff0,30);
 for(const data of [Buffer.alloc(1),Buffer.from("PNG"),header().subarray(0,46),badPointer,header(undefined,true,0x0132)]){
  assert.equal(await day(data),"","Do not guess from incomplete data or file modification time");
 }
 let bytes=0;
 assert.equal(await Q.readDate({slice(start,end){bytes=end-start;throw Error("no access")}}),"");
 assert.ok(bytes>0&&bytes<=128*1024);
 assert.equal(Q.photoPeriod([]),null);
 assert.equal(Q.photoPeriod(["2025-11-16",""]),null);
 assert.deepEqual(Q.photoPeriod(["2025-11-17","2025-11-16"]),{start:"2025-11-16",end:"2025-11-17"});
 for(const name of ["kassa","Île de Kassa","  labe ","N’Zérékoré","Labé, Kankan"])assert.equal(Q.countryFor(name),"GN");
 assert.equal(Q.countryFor("Dakar"),"SN");
 for(const name of ["Labé, Dakar","Mali","Paris,","inconnu",""])assert.equal(Q.countryFor(name),"");
 assert.equal(Q.titleFor("Kassa","2025-11-16","2025-11-16"),"Un dimanche à Kassa");
 assert.equal(Q.titleFor("Labé","2025-11-16","2025-11-18"),"Séjour à Labé");
 assert.equal(Q.titleFor("Labé, Pita","2025-11-16","2025-11-18"),"");
 assert.equal(Q.titleFor("A".repeat(60),"2025-11-16","2025-11-18"),"");
 const html=fs.readFileSync("travel/index.html","utf8"),sw=fs.readFileSync("travel/sw.js","utf8");
 for(const file of ["quick-trip.css","quick-trip.js"])assert.ok(html.includes("./"+file)&&sw.includes("./"+file));
 assert.ok(html.indexOf('id="photos"')<html.indexOf('id="tripCities"'));
 const pick=require("../travel/photo-selection.js");
 const photo=require("../travel/photo-utils.js");
 const exifBytes=header("2025:11:16 04:55:31"),camera=new Blob([exifBytes],{type:"image/jpeg"});
 assert.equal(await Q.readStamp(camera,today),"2025-11-16T04:55:31");
 assert.equal(await Q.readStamp(new Blob([header("2026:12:02 00:00:00")]),today),"");
 const sample=(name,last=0)=>Object.assign(new Blob([exifBytes,new Uint8Array(100004),Uint8Array.of(last)],{type:"image/jpeg"}),{name});
 const existing={file:sample("une-photo.jpg")};
 const batch=await pick.collect([sample("copie.jpg"),sample("une-photo.jpg",1),sample("renommée.jpg",1),new Blob(["invalid"])],[existing],photo);
 assert.equal(batch.duplicates,2);
 assert.equal(batch.failed.length,1);
 assert.equal(batch.rows.length,2);
 assert.equal(batch.rows[0].entry,existing);
 assert.equal(await pick.collect([camera],[],photo,()=>false),null);
 const rows=Array.from({length:19},(_,i)=>({stamp:"2026-02-13T10:"+String(59-i).padStart(2,"0")+":00",index:i}));
 const d=pick.selection(rows,15);
 assert.equal(d.over,4);assert.equal(d.ready,false);
 rows.slice(0,4).forEach(x=>d.toggle(x));
 assert.ok(d.ready);assert.equal(d.order.length,15);
 d.sort();assert.equal(d.order[0],rows.at(-1));d.sort();
 assert.equal(d.order[0],rows[4]);
 d.first(rows[11]);assert.equal(d.order[0],rows[11]);
 d.all();assert.equal(d.ready,false);d.toggle(rows[5]);d.toggle(rows[2]);
 assert.deepEqual(d.order,[rows[5],rows[2]]);
 assert.deepEqual(rows.map(row=>row.index),Array.from({length:19},(_,i)=>i));
 const mixed=pick.selection([rows[1],{},rows[2]],2);
 assert.equal(mixed.sortable,false);assert.equal(mixed.over,1);
 assert.deepEqual(mixed.grid,mixed.order);mixed.toggle(mixed.grid[1]);assert.ok(mixed.sortable);
 const script=fs.readFileSync("travel/photo-selection.js","utf8");
 assert.doesNotMatch(script,/\.storage\b|XMLHttpRequest|fetch\(|indexedDB|localStorage|sessionStorage|\.from\("media"\)|\.from\("trips"\)/);
 assert.ok(html.includes("./photo-selection.js")&&sw.includes("./photo-selection.js"));
 console.log("PASS local duplicates across picks, last byte, mixed dates, quota, undo, first photo and untouched input");
 console.log("PASS dates JPEG locales, titres, pays, cas ambigus et cache public");
}
module.exports={header,check};
if(require.main===module)check().catch(e=>{console.error(e);process.exitCode=1});
