// J’y étais · hand-drawn travel souvenirs. The only inputs are a catalogue
// code and a calendar date. No seals, document numbers or account details.
(function(root){
 "use strict";
 const ISO=root?.BEAM_COUNTRIES||(typeof require==="function"?require("./countries.js"):null);
 const DAY=root?.BEAM_DAY_EXCURSIONS||(typeof require==="function"?require("./day-excursions.js"):null);
 const colors=["#146250","#a1442b","#2c5482","#803c57","#1e6576","#79501b","#594680"];
 const months="JAN FÉV MARS AVR MAI JUIN JUIL AOÛT SEPT OCT NOV DÉC".split(" ");
 const sun='<circle cx="32" cy="-14" r="7" fill="currentColor" stroke="none"/>';
 const sea='<path d="M-50 17q8-5 16 0t16 0 16 0 16 0 16 0 16 0M-37 24q6-4 12 0t12 0 12 0 12 0 12 0 12 0"/>';
 const palm='<path d="M-33 14Q-32-5-19-17M-28 14Q-29-5-19-17M-19-17Q-36-27-44-8Q-34-17-19-17Q-6-29 6-15Q-6-20-19-17Q-11-16-8-4Q-6-17-19-17Q-23-29-35-29Q-25-27-19-17Q-40-13-37 0Q-31-12-19-17Q-16-28-6-30Q-16-30-19-17Z" fill="currentColor" stroke-width="1.4"/>';
 const canoe='<path d="M-9 4q19 7 51-2l-10 9H1Z" fill="currentColor"/><path d="M14-9 26 9M14-9l-3-4"/>';
 const mountains='<path d="M-52 14-15-21 0-6 10-15 41 14M-30-6l10-2 5-6 5 6 8 0M-6 0 8-15 16-7 24-11 51 14M-47 15H49M-31 21H29"/>';
 const roofs='<path d="M-49 9h14V-4l11-8 11 8v13h12v-28l9-9 9 9V9h9V-2l10-6 10 6V9M-49 15H49M-29 21H32M-25-4V2M6-16h4M6-8h4M36-1v3"/>';
 const star='<path d="M0-6 1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6Z" fill="currentColor" stroke="none"/>';
 const motifs={
  compass:'<circle r="26"/><path d="M-32 0h11M21 0H32M0-32v11M0 21v11M-47 0h8M39 0h8"/><path d="M-14 15-5-6 14-15 5 6Z"/><path d="M14-15-5-6 5 6Z" fill="currentColor"/>',
  globe:'<circle r="27"/><ellipse rx="12" ry="27"/><path d="M-27 0H27M-22-15Q0-9 22-15M-22 15Q0 9 22 15M-39-6h-9m0 12h9M39-6h9m0 12h-9"/>',
  suitcase:'<rect x="-37" y="-16" width="74" height="39" rx="5"/><path d="M-10-17v-8h20v8M-24-16v39M24-16v39M-31-4v7M31-4v7"/><path d="M-12 6 10-6 8 3-12 6l7 3M-1 4l-3 7" fill="currentColor"/>',
  camera:'<path d="M-38-12h20l6-10h24l6 10h20V22h-76ZM23-6h8M-31-18h7M-37 0h19M18 0h19"/><circle cy="4" r="16"/><circle cy="4" r="10"/><path d="M-5 4q0-5 5-5"/>',
  plane:'<path d="M-35 16-46 5-41 3-29 8-10-2-34-18-25-21 3-10 30-23Q48-27 39-15L9 0-3 26-10 28-3 5-30 16Z" fill="currentColor"/><path d="M-47 22h17M24 10h19M18 18h30"/>',
  map:'<path d="M-40-18-13-25 13-16 40-23V17L13 24-13 15-40 22ZM-13-25V15M13-16V24"/><path d="M-33 10Q-15-14-5-3T24-5" stroke-dasharray="3 6"/><circle cx="28" cy="-8" r="4" fill="currentColor"/>',
  islands:palm+canoe+sea+sun,
  tree:'<path fill="currentColor" d="M-17 21Q-9 15-10 0L-21-8-40-12-35-16-23-13-28-20-21-20-16-11-5-6-6-19-15-25-9-26-1-20 4-29 8-28 5-18 3-7 17-14 21-24 27-22 23-15 40-19 42-16 22-10 10 0Q8 15 17 21Z"/><path d="M-49 21q23-4 42 0t55 0"/><path d="M-48-11Q-52-19-40-19Q-35-28-23-23Q-15-26-14-18ZM-19-24Q-19-30-10-30Q-3-35 7-31Q17-32 19-25ZM13-20Q15-29 27-26Q33-30 41-24Q53-24 50-17Z" fill="currentColor" stroke-width="1"/>',
  bridge:'<path d="M-53 9H53M-40 8V-15h5V8M35 8V-15h5V8M-51 6Q-43-2-40-13M-35-12Q0 25 35-12M40-13Q43-2 51 6M-23-1V8M23-1V8M-14 4V8M14 4V8"/> '+sea+sun,
  tower:'<path d="M0-33V-24M-3-24h6L5-9 9 5 19 21H10Q0 4-10 21H-19L-9 5-5-9Z" fill="currentColor"/><path d="M-7-10H7M-12 5H12M-33 21H33M-43 14h9m26 13H8M29 7h14"/><path d="M-2-6 2 2H-2L2-6" stroke="#fffbef" stroke-width="1.6"/>',
  gate:'<path d="M-47 20H47M-40 14H40M-44-9H44L39-15H-39ZM-40-4H40M-33-4V14M-20-4V14M-7-4V14M7-4V14M20-4V14M33-4V14M-11-16l-4-8 6 4 5-6 4 6 4-6 5 6 6-4-4 8" stroke-width="4"/>',
  fuji:'<circle cx="27" cy="-12" r="13" fill="currentColor"/><path d="M-52 14Q-26 4-11-20H4Q17 2 48 14ZM-22-6l8-1 5 4 6-10 7 8 7-1 7 3M-44 20H41M-17 26H21"/>',
  clock:'<path d="M-48 18H48M-33 17V-13h16v30M-36-13l11-17 11 17ZM-25-30v-4M-31 1h13M-28 5v9m6-9v9M-17 6H39v10M-8 9v5M1 9v5M11 9v5M21 9v5M31 9v5M-10 5V-1l4-5 4 5v6M30 5V-1l4-5 4 5v6M-44 24H37"/><circle cx="-25" cy="-6" r="4"/>',
  medina:'<path d="M-47 18h94M-39 18V1l5 3 5-3 5 3V-12h15V8l4-3V1l5 3 5-3 5 3Q25-26 42 4v14M-25-12v-6h17v6M-20-18v-7h7v7M-17-25v-6M-19-7v3M-14-7v3M-18 17v-7q2-6 5 0v7M24 18v-7q4-10 8 0v7M-30 24H30"/>'+sun,
  pyramid:'<path d="M-54 17-10-23 24 17M-10-23-18 17M12 1 26-14 54 17H-54M26-14 23 12M-35 23h68"/>',
  maple:'<path fill="currentColor" d="M0-30 7-16 14-19 11-1 24-13 25-6 36-8 31 2 36 5 16 17 19 23 2 20 1 30-1 30-2 20-19 23-16 17-36 5-31 2-36-8-25-6-24-13-11-1-14-19-7-16Z"/>',
  skyline:'<path fill="currentColor" d="M-49 16V6h8V-7h9V9h6V-14h3v-7h4v7h3V3h7V-6h7V8h5V-18h4V-24h6v6h4V9h7V-3h7V6h6V0h8v16ZM10-24v-8M-47 23H47"/>',
  dome:'<path d="M-49 20h98M-32 19V-15l3-10 3 10V9h6V0h40v9h6v-24l3-10 3 10v34M-19 0q2-19 19-20Q16-18 19 0M0-21v-7M-7 19V10q7-12 14 0v9M-16 6v6M16 6v6M-37-11h14M23-11h14M-33 26H33"/>',
  dunes:'<path d="M-51 10Q-29-8-5-4T49 6M-49 18Q-4-7 49 13M-24 22Q1 9 35 18M-17 26H11"/><circle cx="-21" cy="-16" r="9"/>',
  sail:'<path d="M-33 7h65l-9 6h-47ZM-15 3Q-3-9-2-28L-4 3ZM3-26V3H29Q12-3 3-26Z" fill="currentColor"/>'+sea+sun,
  peak:mountains+sun,
  town:roofs+sun,
  spire:'<path d="M-50 19H50M-34 18V-2h9v20M-14 19V4h6V-8h4V-19h4V-33M0-23h3v11h4V0h5V9h5v10M25 19V0l9-8v27M-29 25h58"/>'+sun,
  china:'<path d="M-48 19h96M-27 8v11M27 8v11M-12 8v10M12 8v10M0-30v6M-34 6Q-12 4 0-5Q12 4 34 6ZM-29-5Q-10-8 0-16Q10-8 29-5ZM-22-16Q-8-17 0-24Q8-17 22-16ZM-36 25H36"/>',
  arches:'<path d="M-44 19V-10L-29-22Q2-9 44-9V19ZM-44-4H44M-44 9H44M-40 17v-5M-29 17v-5M-17 17v-5M-5 17v-5M7 17v-5M19 17v-5M31 17v-5M-36 6V2Q-32-5-28 2V6M-15 6V2Q-11-5-7 2V6M6 6V2Q10-5 14 2V6M27 6V2Q31-5 35 2V6M-29 25h58"/>'
 };
 const places={
  GN:[0,0,"islands"],SN:[5,1,"tree"],MA:[1,2,"medina"],FR:[2,0,"tower"],DE:[0,1,"gate"],
  GB:[6,2,"clock"],US:[2,1,"skyline"],JP:[3,3,"fuji"],CA:[3,1,"maple"],CI:[1,3,"bridge"],
  ML:[5,2,"dunes"],TR:[4,3,"dome"],EG:[5,0,"pyramid"],AE:[6,1,"spire"],SA:[0,2,"dome"],
  GW:[0,3,"islands"],CV:[4,1,"sail"],GM:[2,0,"sail"],LR:[5,1,"islands"],NE:[1,0,"dunes"],
  MR:[5,3,"dunes"],DZ:[4,0,"dunes"],TN:[6,1,"medina"],AT:[5,1,"peak"],NP:[2,2,"peak"],
  BE:[6,3,"town"],NL:[1,1,"town"],ES:[1,3,"town"],GR:[2,2,"sail"],MV:[4,0,"islands"],
  IT:[1,0,"arches"],CN:[3,2,"china"],SL:[4,2,"sail"],PT:[4,0,"sail"],CH:[3,3,"peak"]
 };
 const frames=[
  '<circle cx="120" cy="95" r="86"/><circle cx="120" cy="95" r="80" stroke-width="1.5"/>',
  '<path d="M34 17H206L224 35V155L206 173H34L16 155V35Z"/><path d="M37 24H203L217 38V152L203 166H37L23 152V38Z" stroke-width="1.6"/>',
  '<path d="M38 169V89a82 78 0 0 1 164 0v80Z"/><path d="M45 162V89a75 71 0 0 1 150 0v73Z" stroke-width="1.6"/>',
  '<ellipse cx="120" cy="95" rx="109" ry="78"/><ellipse cx="120" cy="95" rx="102" ry="72" stroke-width="1.6"/>'
 ];
 const generic=["compass","globe","suitcase","camera","plane","map"];
 const mark=(x,y)=>'<g transform="translate('+x+' '+y+')">'+star+'</g>';
 function design(code,date,onlyYear=false){
  if(!ISO.valid(code)||!DAY.validDate(date))return null;
  const n=(code.charCodeAt(0)-65)*26+code.charCodeAt(1)-65;
  const [ink,shape,scene]=places[code]||[n%7,Math.floor(n/7)%4,generic[(n+Math.floor(n/28))%generic.length]];
  const color=colors[ink],box=shape===1,arch=shape===2,circle=shape===0;
  const dateLine=onlyYear?date.slice(0,4):date.slice(8)+" "+months[+date.slice(5,7)-1]+" "+date.slice(0,4);
  const arc='J’Y ÉTAIS'.split("").map((c,i)=>{
   const a=(i-4)*.218,x=120+Math.sin(a)*(circle||arch?65:80),y=(circle||arch?99:91)-Math.cos(a)*(circle||arch?64:48);
   return '<text x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" transform="rotate('+(a*(circle||arch?55:38)).toFixed(1)+' '+x.toFixed(2)+' '+y.toFixed(2)+')">'+c+'</text>';
  }).join("");
  const spread=box?76:circle?66:arch?64:85;
  const svg='<svg viewBox="0 0 240 190" width="240" height="190" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" color="'+color+'">'+
   '<g fill="none" stroke="currentColor" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round">'+frames[shape]+
   '<g transform="translate(120 84)" stroke-width="2.8">'+motifs[scene]+'</g>'+
   '<path stroke-width="2" d="M64 115H176M64 142H176"/>'+
   (box?'<path d="M41 44H59M181 44H199M36 61V71M204 61V71M36 101V111M204 101V111" stroke-width="2"/>':"")+'</g>'+
   '<g font-family="Arial,sans-serif" font-weight="bold" text-anchor="middle" fill="currentColor" font-size="16">'+
    (box?'<text x="120" y="48" letter-spacing="3">J’Y ÉTAIS</text>':arc)+mark(120-spread,86)+mark(120+spread,86)+
    '<text x="120" y="135" font-size="18" letter-spacing=".4">'+dateLine+'</text>'+
    '<text x="121" y="'+(circle?162:157)+'" font-size="14" letter-spacing="3">'+code+'</text></g></svg>';
  return {color,svg,tilt:[-6,5,-3,4,-4,6][n%6]};
 }
 const api=Object.freeze({design});
 if(root)root.BEAM_STAMP_ART=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
