// Mon année en voyages · a 9:16 atlas printed on the same canvas as the trip film.
// Only pixels, country codes, the first city, optional month and approved text enter the painter.
(function(root){
 "use strict";
 const Film=root.BEAM_TRIP_FILM,Review=root.BEAM_YEAR_REVIEW,Names=root.BEAM_COUNTRIES.NAMES;
 const {W,H,DURATION}=Film;
 const emerald="#103e35",paper="#fffbef",gold="#f1cf8d",copper="#875520";
 const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>.5-.5*Math.cos(Math.PI*clamp(n));
 const months="janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
 const make=()=>{const c=document.createElement("canvas");c.width=W;c.height=H;return c};
 function print(g,s,x,y,px,color,style="",max=614,space=0){
  const sans=style==="sans";
  g.font=(sans?"500 ":style==="italic"?"italic ":"")+px+"px "+(sans?"Poppins,system-ui,sans-serif":"Georgia,serif");
  g.textAlign="center";g.fillStyle=color;
  if(space&&"letterSpacing" in g)g.letterSpacing=space+"px";
  g.fillText(s,x,y,max);
  if(space&&"letterSpacing" in g)g.letterSpacing="0px";
 }
 function line(g,color,w,x,y,x2,y2){
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
 }
 function star(g,x,y,r,color){
  g.beginPath();g.fillStyle=color;
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,v=i%2?r*.27:r;g.lineTo(x+v*Math.cos(a),y+v*Math.sin(a));
  }
  g.closePath();g.fill();
 }
 function ornament(g,y,color){
  line(g,color,1.5,224,y,326,y);star(g,360,y,15,color);line(g,color,1.5,394,y,496,y);
 }
 // The sunset postmark is vector artwork so it stays sharp in the export.
 function stamp(g,x,y,size,color,label,p){
  const k=ease(p);if(!k)return;
  g.save();g.globalAlpha*=k;g.translate(x,y);g.rotate(-.13+.15*(1-k));
  const s=size*(1.38-.38*k)/100;g.scale(s,s);g.strokeStyle=color;g.lineCap="round";
  for(const r of [98,91]){
   g.beginPath();g.lineWidth=r===98?3:1.5;g.arc(0,0,r,0,Math.PI*2);g.stroke();
  }
  const text=Array.from("J’Y ÉTAIS");
  text.forEach((letter,i)=>{
   g.save();g.rotate((i-4)*.225);print(g,letter,0,-67,21,color,"sans");g.restore();
  });
  g.lineWidth=3.7;
  for(let i=0;i<9;i++){
   const a=Math.PI*(1+i/8),c=Math.cos(a),d=Math.sin(a);
   line(g,color,3,40*c,40*d,50*c,50*d);
  }
  g.beginPath();g.arc(0,0,29,Math.PI,2*Math.PI);g.stroke();
  line(g,color,3,-55,0,55,0);
  for(let j=0;j<3;j++){
   const w=50-8*j,t=12+11*j;
   g.beginPath();g.moveTo(-w,t);
   g.bezierCurveTo(-w*.5,t-10,-w*.5,t+10,0,t);
   g.bezierCurveTo(w*.5,t-10,w*.5,t+10,w,t);g.stroke();
  }
  star(g,-71,0,11,color);star(g,71,0,11,color);
  print(g,label,0,68,22,color,"sans",96,2);g.restore();
 }
 // Rasterise only the local Natural Earth outlines once. Locations are country
 // centroids, never GPS coordinates, airport locations or the user's residence.
 function atlas(source,centroids,codes){
  if(!source||!centroids||!root.Path2D)return null;
  const stops=codes.map(code=>({code,point:root.BEAM_FLIGHT_CONNECTIONS.point(centroids,code)})).filter(p=>p.point);
  if(!stops.length)return null;
  const paths=new DOMParser().parseFromString(source,"image/svg+xml").querySelectorAll("path[data-country][d]");
  if(!paths.length)return null;
  const bg=make();bg.height=650;
  const g=bg.getContext("2d"),xs=stops.map(s=>s.point[0]),ys=stops.map(s=>s.point[1]);
  const left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys);
  const zoom=Math.min(5.8,552/Math.max(1,right-left),452/Math.max(1,bottom-top));
  const dx=360-(left+right)/2*zoom,dy=355-(top+bottom)/2*zoom;
  g.fillStyle="#e0ece4";g.fillRect(0,0,W,bg.height);
  for(let x=dx%84;x<W;x+=84)line(g,"#d0e1d9",1,x,0,x,bg.height);
  for(let y=dy%84;y<bg.height;y+=84)line(g,"#d0e1d9",1,0,y,W,y);
  g.save();g.translate(dx,dy);g.scale(zoom,zoom);
  g.lineWidth=1.5/zoom;g.strokeStyle=paper;
  for(const node of paths){
   const path=new Path2D(node.getAttribute("d"));
   g.fillStyle=codes.includes(node.getAttribute("data-country"))?"#5d9680":"#bfcec4";
   g.fill(path);g.stroke(path);
  }
  g.restore();
  const points=stops.map(({point:[x,y],code})=>({x:x*zoom+dx,y:y*zoom+dy,code}));
  return {bg,points};
 }
 function drawRoute(g,map,p,still){
  const {points,bg}=map;
  g.save();g.translate(0,270);g.drawImage(bg,0,0);g.lineCap="round";
  // Rest briefly at each country. Switch the caption when the next point
  // is closer and let the last name linger before the first photograph.
  const beat=(still?1:clamp((p-.09)/.69))*(points.length-1);
  const t=Math.floor(beat)+ease((beat%1)/.8);
  const last=Math.floor(t);let head=points[0];
  for(let i=1;i<=Math.ceil(t);i++){
   const a=points[i-1],b=points[i],q=clamp(t-i+1);
   const u=(a.x+b.x)/2,v=Math.min(a.y,b.y)-Math.min(104,Math.hypot(a.x-b.x,a.y-b.y)*.28);
   const cx=a.x+(u-a.x)*q,cy=a.y+(v-a.y)*q;
   head={x:cx*(1-q)+(u+(b.x-u)*q)*q,y:cy*(1-q)+(v+(b.y-v)*q)*q};
   g.beginPath();g.moveTo(a.x,a.y);g.quadraticCurveTo(cx,cy,head.x,head.y);
   g.lineWidth=8;g.strokeStyle="#fff6dc";g.stroke();g.lineWidth=4;g.strokeStyle="#b26624";g.stroke();
  }
  for(const pt of [...points.slice(0,last+1),head]){
   g.beginPath();g.arc(pt.x,pt.y,points.length>25?5:9,0,2*Math.PI);
   g.fillStyle="#99521c";g.fill();g.lineWidth=4;g.strokeStyle=paper;g.stroke();
  }
  g.beginPath();g.arc(head.x,head.y,still?17:16+10*(Math.sin(p*5*Math.PI)**2),0,Math.PI*2);
  g.lineWidth=3;g.strokeStyle="#b26624";g.stroke();g.restore();
  return points[Math.round(t)].code;
 }
 // Always show the whole original, with matte borders for very wide or tall prints.
 function photo(g,img,y,height,wide,progress){
  const iw=img.naturalWidth,ih=img.naturalHeight,scale=Math.min((wide?W:624)/iw,height/ih);
  const w=iw*scale,h=ih*scale,x=(W-w)/2,top=y+(height-h)*(.46+.08*progress);
  if(!wide){g.fillStyle="#fff";g.fillRect(x-9,top-9,w+18,h+18)}
  g.drawImage(img,x,top,w,h);
 }
 function painter(canvas,film){
  canvas.width=W;canvas.height=H;
  const {year,stats,codes,places,photos,still}=film;
  const ctx=canvas.getContext("2d",{alpha:false}),dark=film.style==="cinema";
  const bg=dark?emerald:paper,ink=dark?paper:emerald,accent=dark?gold:copper;
  const buffer=make(),aux=buffer.getContext("2d",{alpha:false});
  const scenes=photos.length?places:Review.spread(codes,6).map(code=>({code}));
  const start=photos.length>2?6400:8600,close=17000,step=(close-start)/scenes.length;
  const cues=[3000,...scenes.map((_,i)=>start+step*i),close];
  function footer(g,y){
   const parts=[stats.trips+" voyage"+(stats.trips>1?"s":""),stats.countries+" pays"];
   if(stats.cities)parts.push(stats.cities+" ville"+(stats.cities>1?"s":""));
   print(g,parts.join("  ·  "),360,y,31,ink,"sans");
   print(g,stats.days+" jour"+(stats.days>1?"s":"")+" de voyage",360,y+65,46,accent,"italic");
  }
  function scene(g,index,p){
   g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
   const printIndex=index-2,isPage=printIndex>=0&&printIndex<scenes.length;
   const alternate=isPage&&printIndex%2===0;
   const base=alternate?ink:bg,text=alternate?bg:ink,tint=base===paper?copper:gold;
   const motion=still?.5:ease(p),impact=still?1:p*4.6;
   g.fillStyle=base;g.fillRect(0,0,W,H);
   if(index===0){
    print(g,"MON ANNÉE EN VOYAGES",360,112,24,accent,"sans",610,5);
    print(g,year,360,296,194,ink);
    print(g,"Quelle aventure !",360,374,62,accent,"italic");
    if(photos.length)photo(g,photos[0],418,530,false,motion);
    else stamp(g,360,673,184,accent,year,impact);
    footer(g,1062);
   }else if(index===1){
    print(g,year,360,121,30,accent,"sans",480,6);
    print(g,codes.length>1?"D’un pays à l’autre":"Ma destination",360,211,69,ink,"italic");
    let code;
    if(film.map)code=drawRoute(g,film.map,p,still);
    else{
     code=codes[Math.min(codes.length-1,Math.floor(p*codes.length))];
     stamp(g,360,602,215,accent,code,impact);
    }
    print(g,codes.length>6?stats.countries+" pays":Names[code],360,1041,72,ink);ornament(g,1117,accent);
   }else if(isPage){
    const spot=scenes[printIndex],pic=photos[printIndex],line=film.lines[printIndex];
    const heading=film.showDates&&spot.month?months[spot.month-1]+" "+year:year;
    print(g,heading.toLocaleUpperCase("fr"),360,112,28,tint,"sans",560,5);
    if(pic)photo(g,pic,167,723,!alternate,motion);
    else stamp(g,360,497,238,tint,spot.code,impact);
    const title=line||spot.city||Names[spot.code];
    const trimmed=Array.from(title);
    g.font="italic 58px Georgia,serif";
    if(g.measureText(title).width>466){
     const mid=Math.floor(trimmed.length/2);
     const split=trimmed.findIndex((ch,i)=>i>=mid-5&&i<=mid+5&&ch===" ");
     const at=split<0?mid:split;
     print(g,trimmed.slice(0,at).join(""),286,976,53,text,"italic",466);
     print(g,trimmed.slice(at).join("").trim(),286,1034,53,text,"italic",466);
    }else print(g,title,286,1010,72,text,"italic",466);
    if(title!==Names[spot.code])print(g,Names[spot.code],286,1095,30,tint,"sans",466,2);
    if(pic)stamp(g,609,1012,68,tint,spot.code,impact);
    else star(g,606,993,31,tint);
    const w=490/scenes.length;
    for(let i=0;i<scenes.length;i++){
     g.globalAlpha=i===printIndex?1:.26;g.fillStyle=tint;g.fillRect(115+i*w,1172,w-8,4);
    }
   }else{
    ornament(g,167,accent);
    stamp(g,360,416,154,accent,year,impact);
    print(g,"En "+year+",",360,730,98,ink);
    print(g,"j’y étais.",360,875,140,accent,"italic");
    footer(g,1037);
   }
   g.restore();
  }
  function paint(ms){
   const t=Math.max(0,Math.min(ms,DURATION));
   const i=cues.filter(at=>t>=at).length,from=cues[i-1]||0,to=cues[i]||DURATION;
   scene(ctx,i,(t-from)/(to-from));
   if(!still&&i<cues.length&&to-t<260){
    scene(aux,i+1,0);ctx.globalAlpha=ease(1-(to-t)/260);
    ctx.drawImage(buffer,0,0);ctx.globalAlpha=1;
   }
  }
  return {paint,cues,dispose(){buffer.width=buffer.height=0}};
 }
 root.BEAM_YEAR_CINEMA=Object.freeze({atlas,painter});
})(window);
