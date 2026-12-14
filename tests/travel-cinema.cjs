"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const Film=require("../travel/trip-film.js");
const {plan}=require("../travel/trip-cinema.js");
const Sound=require("../travel/trip-film-sound.js");
function checkFraming(){
 const photos=[[1400,800],[500,1200],[950,960],[800,1200],[960,960],[1400,760]]
  .map(([width,height])=>({width,height}));
 const seen=new Set(),widths=[];
 function makeCanvas(){
  const ctx={
   fillRect(){},save(){},restore(){},translate(){},rotate(){},beginPath(){},lineTo(){},
   moveTo(){},arc(){},fill(){},stroke(){},fillText(){},
   measureText(t){return {width:t.length*22}},
   createLinearGradient(){return {addColorStop(){}}},
   drawImage(source,...args){
    if(!photos.includes(source)||this.canvas.width===6)return; // palette or transition
    assert.equal(this.imageSmoothingQuality,"high");
    if(source===photos[1])widths.push(args[2]);
    assert.equal(args.length,4,"A full photo must not use a source crop");
    const [,,w,h]=args;
    assert.ok(Math.abs(w/h-source.width/source.height)<.0001,"Keep the photo's aspect ratio");
    seen.add(source);
   }
  };
  return ctx.canvas={getContext:()=>ctx};
 }
 for(const style of ["cinema","book"])for(const still of [false,true]){
  seen.clear();
  const film={style,photos,still,whole:true,place:"Kassa",country:"Guinée",
   lines:["Une journée avec toute la famille aux îles de Loos","Départ","","Au bord de l’eau","Entre amis","Le retour"]};
  const player=Film.painter(makeCanvas(),film,makeCanvas);
  for(let t=0;t<=Film.DURATION;t+=125)player.paint(t);
  player.dispose();
  assert.equal(seen.size,photos.length,"Every chosen image gets its own frame");
 }
 for(const [width,whole,still] of [[360,false,false],[1440,false,false],[1440,true,false],[1440,false,true]]){
  photos[1]={width,height:width*9/16};
  const film={style:"cinema",photos,whole,still};
  const s=plan(film,Film.DURATION)[1],player=Film.painter(makeCanvas(),film,makeCanvas);
  widths.length=0;
  player.paint(s.start);player.paint(s.start+s.length*.85);
  player.dispose();
  assert.equal(widths[1],Film.W,"The entire landscape must be visible before the cut");
  if(whole||still||width<Film.W)assert.equal(widths[0],Film.W,"Avoid extra zoom");
  else assert.ok(widths[0]>Film.W&&widths[0]<=width,"Only use available source pixels");
 }
}
function check(){
 checkFraming();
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
