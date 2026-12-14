"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const Film=require("../travel/trip-film.js");
const {plan}=require("../travel/trip-cinema.js");
const Sound=require("../travel/trip-film-sound.js");
function check(){
 for(const name of ["trip-film","trip-cinema","trip-film-sound","trip-film-panel"]){
  const js=fs.readFileSync("travel/"+name+".js","utf8");
  assert.doesNotMatch(js,/\.note\b|\.caption\b|\.companions\b|\.storage\b|localStorage|indexedDB|getUserMedia|XMLHttpRequest|\bfetch\(/);
  assert.ok(fs.readFileSync("travel/sw.js","utf8").includes("./"+name+".js"));
 }
 for(let n=2;n<=6;n++){
  const photos=Array.from({length:n},(_,i)=>({width:i%2?1800:600,height:900}));
  const scenes=plan({photos,lines:["Kassa","Port de Boulbinet"]},Film.DURATION);
  assert.equal(scenes[0].start,0);assert.equal(scenes.at(-1).end,20000);
  assert.equal(scenes.filter(s=>s.snap).length,n>2?1:0);
  scenes.forEach((s,i)=>{
   assert.equal(s.image,photos[i]);
   if(i)assert.equal(s.start,scenes[i-1].end);
   if(s.snap)assert(s.snap>s.start&&s.snap<s.end);
   assert.equal(s.wide,i%2===1);
   assert.ok(s.length>2000);
  });
 }
 const photos=Array(6).fill({width:500,height:500});
 const clip={photos,lines:["Kassa","Une courte phrase.","Une vraie journée de repos après plusieurs semaines sur la route.","Oui."]};
 const timing=plan(clip,20000);
 assert(timing[2].length>timing[1].length);
 assert.deepEqual(timing,plan({...clip,phone:"private",note:"private",name:"private"},20000));
 assert.equal(Sound.score("none",{},20000),null);
 const cues=timing.slice(1).map(s=>s.snap??s.start),snap=timing.at(-2).snap;
 const wave=Sound.score("coast",{cues,snap},20000),clicks=Sound.score("clicks",{cues},20000);
 const peak=(v,from,to)=>{
  let max=0;
  for(let i=Math.floor(from*Sound.rate/1000);i<to*Sound.rate/1000;i++)max=Math.max(max,Math.abs(v[i]));
  return max;
 };
 for(const ch of [...wave,...clicks]){
  assert.equal(ch.length,Sound.rate*20);assert(peak(ch,0,20000)<1);
  assert(peak(ch,snap,snap+120)>.22);
 }
 assert(peak(wave[0],0,35)<.01&&peak(wave[0],19945,20000)<.01);
 assert.equal(peak(clicks[0],0,1300),0);
 assert.deepEqual(wave,Sound.score("coast",{cues,snap},20000));
 console.log("PASS private cinema timeline, cuts, generated stereo audio and silence");
}
if(require.main===module)check();
module.exports={check};
