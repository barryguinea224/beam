"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{execFileSync}=require("node:child_process"),{chromium}=require("playwright");
async function main(){
 const dir="test-artifacts/direct-book";fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:390,height:800}});
  await page.setContent("<html><head></head><body></body></html>");
  for(const file of ["countries.js","fr-accords.js","dashboard-filters.js","trip-lifecycle.js","trip-stops.js","activity-durations.js","flight-connections.js","printable-journal.js","direct-book.js"])await page.addScriptTag({path:path.resolve("travel",file)});
  const result=await page.evaluate(async mapSvgText=>{
   const c=document.createElement("canvas");c.width=800;c.height=450;const x=c.getContext("2d");x.fillStyle="#567d78";x.fillRect(0,0,800,450);x.fillStyle="#f8c078";x.fillRect(0,230,800,220);const photo=c.toDataURL("image/jpeg");
   const trip=(id,code,date)=>({id,country_code:code,entry_date:date,exit_date:date,duration_days:1,purpose:"tourisme",cities:["Ville fictive"]});
   const model={name:"Aminata Fictive",generatedAt:new Date("2026-12-07T12:00:00Z"),mapSvgText,trips:[{trip:{...trip("a","GN","2025-01-01"),title:"Escapade",note:"Un souvenir."},photos:[]},{trip:{...trip("b","SN","2026-01-01"),title:"Le Sénégal"},photos:[photo,photo],photoCaptions:["Première","Deuxième"],favoritePhoto:photo}]};
   const result=await window.BEAM_DIRECT_BOOK.generate(model);
   let denied=false;try{await window.BEAM_DIRECT_BOOK.generate({...model,canExport:()=>false})}catch{denied=true}
   return {pages:result.pages,bytes:Array.from(new Uint8Array(await result.blob.arrayBuffer())),denied};
  },fs.readFileSync("travel/assets/world-map.svg","utf8"));
  assert.equal(result.denied,true);assert.equal(result.pages,6,"Second photo fits on the chapter page; avoid a redundant gallery page");
  const file=path.join(dir,"fictional-direct-a5.pdf");fs.writeFileSync(file,Buffer.from(result.bytes));
  const info=execFileSync("pdfinfo",[file],{encoding:"utf8"});
  assert.match(info,/Pages:\s+6\b/);
  const dims=info.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/);
  assert.ok(dims&&Math.abs(+dims[1]-419.53)<.1&&Math.abs(+dims[2]-595.28)<.1,info);
  execFileSync("pdftoppm",["-f","1","-l","1","-r","100","-png",file,path.join(dir,"cover")]);
  console.log("PASS direct A5 dimensions, adaptive pages and session guard");
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
