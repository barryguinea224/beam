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
 console.log("PASS dates JPEG locales, titres, pays, cas ambigus et cache public");
}
module.exports={header,check};
if(require.main===module)check().catch(e=>{console.error(e);process.exitCode=1});
