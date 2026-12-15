// Scoped to one open share dialog. Nothing is persisted or sent automatically.
(function(root){
 "use strict";
 const Film=root.BEAM_TRIP_FILM,Sound=root.BEAM_FILM_SOUND;
 if(!Film)return;
 function init(choose){
  const el=id=>document.getElementById(id);
  const dialog=el("detailShareDialog"),tab=el("shareFilm"),panel=el("filmPanel");
  const canvas=el("filmCanvas"),play=el("filmPlay"),time=el("filmTime"),dates=el("filmDates");
  const make=el("filmMake"),send=el("filmSend"),edit=el("filmEdit"),status=el("filmStatus");
  const grid=el("filmGrid"),words=el("filmWords"),done=el("filmDone");
  const style=el("filmStyle"),sound=el("filmSound"),expand=el("filmExpand"),whole=el("filmWhole");
  const bar=el("filmYearBar"),year=el("filmYear"),help=el("filmHelp"),tripHelp=help.textContent;
  const annual=()=>session?.annual;
  const reduced=()=>!!root.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let track=null,playRequest=0;
  let session=null,renderer=null,position=0,raf=0,revision=0,job=null,file=null,fileUrl="";
  let order=[],lines=[],images=new Map();
  const valid=()=>!!session?.valid()&&!panel.hidden;
  const active=ticket=>ticket===revision&&valid();
  const audible=()=>sound.value!=="none"&&Sound?.available;
  const compatible=()=>Film.formats(canvas,audible()).length>0;
  function soundtrack(){
   if(!audible())return null;
   if(!track)track=Sound.open(sound.value,renderer,Film.DURATION);
   return track;
  }
  function quiet(){
   track?.close();track=null;
  }
  const tell=message=>{if(status.textContent!==message)status.textContent=message};
  function tick(ms){
   position=Math.min(Film.DURATION,Math.max(0,ms));time.value=String(position);
   const clock="0:"+String(Math.floor(position/1000)).padStart(2,"0");
   el("filmClock").textContent=clock+" / 0:20";
   time.setAttribute("aria-valuetext",Math.floor(position/1000)+" secondes sur 20");
  }
  function pause(){
   playRequest++;track?.stop();cancelAnimationFrame(raf);raf=0;
   play.setAttribute("aria-label","Lire le film");play.removeAttribute("data-playing");
  }
  function clearFile(){
   if(fileUrl)URL.revokeObjectURL(fileUrl);
   fileUrl="";file=null;send.hidden=true;el("filmExport").hidden=true;make.hidden=false;
  }
  function lock(){
   const busy=!!job;
   play.disabled=time.disabled=expand.disabled=busy||!renderer;
   edit.disabled=dates.disabled=style.disabled=busy||!!annual()?.loading;
   year.disabled=busy;
   sound.disabled=busy||!Sound?.available;
   make.disabled=!renderer||(!busy&&!compatible());
   make.textContent=busy?"Annuler la création":"Créer le film";
  }
  function theater(on){
   if(on)dialog.dataset.theater="";
   else delete dialog.dataset.theater;
   expand.setAttribute("aria-pressed",String(on));
   expand.setAttribute("aria-label",on?"Réduire le film":"Agrandir le film");
   dialog.scrollTop=0;
  }
  expand.onclick=()=>{
   if(valid()&&!job&&renderer)theater(!dialog.hasAttribute("data-theater"));
  };
  dialog.addEventListener("cancel",e=>{
   if(!dialog.hasAttribute("data-theater"))return;
   e.preventDefault();theater(false);expand.focus({preventScroll:true});
  });
  canvas.onclick=()=>{if(renderer&&!job&&valid())play.click()};
  function release(){
   revision++;pause();job?.abort();job=null;quiet();theater(false);
   renderer?.dispose();renderer=null;canvas.width=canvas.height=0;
   clearFile();lock();tick(0);
  }
  function editor(on){
   el("filmWatch").hidden=on;
   el("shareFormats").hidden=on||!!annual();
   bar.hidden=on||!annual();
   el("filmEditor").hidden=!on;
   el("detailShareTitle").textContent=on?"Photos et textes":annual()?"Mon année en voyages":"Partager un souvenir";
   if(!on){grid.replaceChildren();words.replaceChildren()}
   dialog.scrollTop=0;
  }
  function leave(){
   if(panel.hidden)return;
   release();editor(false);panel.hidden=true;delete dialog.dataset.film;
   tab.setAttribute("aria-pressed","false");
   images.clear();tell("");
  }
  function reset(){
   if(annual()?.map)annual().map.bg.width=0;
   leave();session=null;order=[];lines=[];dates.checked=whole.checked=false;tab.hidden=true;
   delete dialog.dataset.annual;
   year.replaceChildren();year.onchange=null;el("filmStats").textContent="";bar.hidden=true;
   help.textContent=tripHelp;el("filmDateLabel").textContent="Dates";
   el("filmFrameChoice").hidden=edit.hidden=el("filmDateChoice").hidden=false;
   el("shareFormats").hidden=false;el("detailShareTitle").textContent="Partager un souvenir";
   canvas.setAttribute("aria-label","Aperçu du film vertical de 20 secondes");
   style.value=root.BEAM_TRIP_CINEMA?"cinema":"book";sound.value="none";
  }
  function configure(options){
   reset();session=options;
   if(annual()){
    const info=annual();
    dialog.dataset.annual="";bar.hidden=false;
    for(const y of info.years)year.add(new Option(y,y,false,y===info.year));
    year.onchange=()=>{if(valid()&&!job)info.change(year.value)};
    el("filmStats").textContent=info.line;
    canvas.setAttribute("aria-label","Mon année "+info.year+" en voyages · "+info.line+" · 20 secondes");
    el("filmDateLabel").textContent="Mois";
    el("filmFrameChoice").hidden=true;
    help.textContent="Jusqu’à 6 photos, dans l’ordre des voyages. Retirez toutes les photos pour un film de cachets.";
    return;
   }
   tab.hidden=options.count<2;
   order=Film.selection(options.count);
  }
  function image(index){
   if(images.has(index))return images.get(index);
   const owner=session;
   const request=(async()=>{
    const url=await owner.url(index);
    if(!url||session!==owner||!valid())throw Error("Photo indisponible");
    const img=new Image();
    img.crossOrigin="anonymous";img.referrerPolicy="no-referrer";img.alt="";
    img.src=url;await img.decode();
    if(!img.naturalWidth||session!==owner||!valid())throw Error("Photo indisponible");
    return img;
   })();
   images.set(index,request);
   request.catch(()=>{if(images.get(index)===request)images.delete(index)});
   return request;
  }
  function ready(){
   const format=Film.formats(canvas,audible())[0];
   if(format){
    const label=order.length?order.length+(order.length===1?" photo":" photos"):"Sans photos";
    tell((annual()?.partial?"Sélection incomplète · ":"")+label+" · 20 s · "+(format.startsWith("video/mp4")?"MP4":"WebM"));
   }else if(audible()&&Film.formats(canvas).length){
    tell("Pour exporter, choisissez « Sans son ».");
   }else tell("Aperçu uniquement sur ce navigateur.");
  }
  async function preview(autoPlay=false,at=0){
   if(!valid())return;
   release();editor(false);
   const ticket=revision;
   tell("Préparation de l’aperçu…");
   try{
    if(annual()?.loading){
     const data=await session.prepare();
     if(!active(ticket))return;
     session.count=data.places.length;
     Object.assign(annual(),{loading:false,places:data.places,map:data.map,partial:data.partial});
     order=data.order;edit.hidden=el("filmDateChoice").hidden=!session.count;
    }
    const decoded=await Promise.all(order.map(i=>annual()?image(i).catch(()=>null):image(i)));
    if(!active(ticket))return;
    if(annual()&&decoded.includes(null)){
     annual().partial=true;order=order.filter((_,i)=>decoded[i]);
    }
    const film={photos:decoded.filter(Boolean),lines:order.map(i=>lines[i]||""),showDates:dates.checked,
     style:style.value,whole:whole.checked,still:reduced()};
    if(annual()){
     const {year,stats,codes,map,places}=annual();
     renderer=root.BEAM_YEAR_CINEMA.painter(canvas,{...film,year,stats,codes,map,places:order.map(i=>places[i])});
    }else{
     const {country,cities,dates:period}=session.fields;
     renderer=Film.painter(canvas,{...film,place:cities||country,country,dates:period},()=>document.createElement("canvas"));
    }
    tick(at);renderer.paint(position);lock();ready();
    if(autoPlay&&!document.hidden)play.click();
   }catch{
    if(!active(ticket))return;
    release();tell("Aperçu indisponible. Choisissez d’autres photos ou réessayez.");
   }
  }
  function open(autoPlay=false){
   if(!session||(tab.hidden&&!annual())||!panel.hidden)return;
   dialog.dataset.film="";panel.hidden=false;tab.setAttribute("aria-pressed","true");
   void preview(autoPlay);
  }
  tab.onclick=choose;
  dates.onchange=style.onchange=()=>{
   if(!job&&valid())void preview(!!raf,position);
  };
  sound.onchange=()=>{
   if(job||!valid()||!renderer)return;
   const resume=!!raf;pause();quiet();clearFile();lock();ready();
   if(resume)play.click();
  };
  play.onclick=async()=>{
   if(!renderer||job||!valid())return;
   if(play.hasAttribute("data-playing")){pause();return}
   const ticket=revision,request=++playRequest;
   play.dataset.playing="";play.setAttribute("aria-label","Mettre en pause");
   if(position>=Film.DURATION){tick(0);renderer.paint(0)}
   if(audible()){
    try{
     const playing=soundtrack();
     await playing.resume();
     if(request!==playRequest||!active(ticket)||document.hidden)return;
     playing.start(position,false);
    }catch{
     if(request===playRequest&&active(ticket)){
      pause();quiet();theater(false);tell("Son indisponible. Réessayez ou choisissez « Sans son ».");
     }
     return;
    }
   }
   const start=performance.now()-position;
   function frame(now){
    if(!active(ticket)||document.hidden){pause();return}
    const ms=now-start;
    if(Math.floor(ms*Film.FPS/1000)!==Math.floor(position*Film.FPS/1000)||ms>=Film.DURATION){
     tick(ms);renderer.paint(position);
    }
    if(ms>=Film.DURATION)pause();
    else raf=requestAnimationFrame(frame);
   }
   raf=requestAnimationFrame(frame);
  };
  time.oninput=()=>{
   if(job||!renderer||!valid())return;
   pause();tick(Number(time.value));renderer.paint(position);
  };
  function thumbnail(button,index,ticket){
   image(index).then(photo=>{
    if(!active(ticket)||!button.isConnected)return;
    button.prepend(photo.cloneNode());
   }).catch(()=>{
    if(!active(ticket)||!button.isConnected)return;
    button.dataset.failed="";button.title="Photo indisponible";
   });
  }
  function renderOrder(){
   const n=order.length;
   done.disabled=!annual()&&n<2;
   el("filmCount").textContent=n+" / 6 "+(n>1?"photos":"photo");
   el("filmClear").disabled=!n;
   Array.from(grid.children).forEach((button,index)=>{
    const i=order.indexOf(index);
    button.setAttribute("aria-pressed",String(i!==-1));
    button.setAttribute("aria-label","Photo "+(index+1)+(i===-1?"":", position "+(i+1)));
    button.disabled=i===-1&&n===Film.MAX;
    button.querySelector("span").textContent=i===-1?"":String(i+1);
   });
   words.replaceChildren();
   order.forEach((index,i)=>{
    const label=document.createElement("label"),number=document.createElement("span");
    number.textContent=String(i+1);label.append(number);
    const input=document.createElement("input");input.type="text";input.autocomplete="off";
    input.maxLength=76;input.setAttribute("aria-label",(i?"Phrase":"Titre")+" pour la photo "+(i+1));
    input.placeholder=annual()?(annual().places[index].city||"Une phrase…"):
     i?"Une phrase…":"Titre · "+(session.fields.cities||session.fields.country);
    input.value=lines[index]||"";
    input.onfocus=()=>input.scrollIntoView({block:"nearest"});
    input.oninput=()=>{if(valid())lines[index]=input.value};
    label.append(input);words.append(label);
   });
  }
  edit.onclick=()=>{
   if(!valid()||job)return;
   release();editor(true);
   for(let i=0;i<session.count;i++){
    const button=document.createElement("button");button.type="button";
    button.append(document.createElement("span"));grid.append(button);
    thumbnail(button,i,revision);
    button.onclick=()=>{
     if(!valid())return;
     if(order.includes(i))order=order.filter(j=>j!==i);
     else if(order.length<Film.MAX)order.push(i);
     if(annual())order.sort((a,b)=>a-b);
     renderOrder();
    };
   }
   renderOrder();el("filmFields").scrollTop=0;grid.firstElementChild?.focus({preventScroll:true});
  };
  el("filmClear").onclick=()=>{order=[];renderOrder()};
  done.onclick=()=>{
   if((!annual()&&order.length<2)||!valid())return;
   // Do not retain any unselected decoded photos outside the editor.
   for(const i of images.keys())if(!order.includes(i))images.delete(i);
   void preview();edit.focus({preventScroll:true});
  };
  document.addEventListener("visibilitychange",()=>{
   if(document.hidden){pause();job?.abort()}
  });
  make.onclick=async()=>{
   if(!valid()||!renderer)return;
   if(job){job.abort();return}
   pause();job=new AbortController();lock();
   const ticket=revision;
   try{
    const output=soundtrack();
    if(output){
     await output.resume();
     if(!active(ticket))return;
     if(job.signal.aborted)throw new DOMException("Annulé","AbortError");
    }
    const result=await Film.record(canvas,renderer,{signal:job.signal,sound:output,onTick:p=>{
     if(!active(ticket)){job?.abort();return}
     tick(p*Film.DURATION);
     const seconds=Math.ceil((1-p)*20);
     tell(seconds?"Gardez l’écran ouvert · "+seconds+" s":"Finalisation…");
    }});
    if(!active(ticket))return;
    file=annual()?new File([result],"jyetais-"+annual().year+"."+result.name.split(".").pop(),{type:result.type}):result;
    fileUrl=URL.createObjectURL(file);
    try{send.hidden=!(navigator.share&&navigator.canShare?.({files:[file]}))}catch{send.hidden=true}
    make.hidden=true;el("filmExport").hidden=false;
    tell("Film prêt · "+file.name.split(".").pop().toUpperCase()+" · 20 s");
    el("filmSave").focus({preventScroll:true});
   }catch(error){
    if(!active(ticket))return;
    clearFile();
    tell(error?.name==="AbortError"||job?.signal.aborted?"Création interrompue. Vous pouvez réessayer.":
     audible()?"Création avec son impossible. Essayez « Sans son ».":"Création impossible. Essayez un autre navigateur ou partagez une carte.");
   }finally{
    if(ticket===revision){
     job=null;quiet();lock();
     if(valid()){tick(0);renderer.paint(0)}
    }
   }
  };
  el("filmSave").onclick=()=>{
   if(!valid()||!file)return;
   const a=document.createElement("a");
   a.href=fileUrl;a.download=file.name;document.body.append(a);a.click();a.remove();
  };
  send.onclick=async()=>{
   if(!valid()||!file)return;
   const sent=file;
   try{await navigator.share({files:[sent],title:"J’y étais"})}
   catch(e){if(valid()&&sent===file&&e?.name!=="AbortError")tell("Partage indisponible. Enregistrez le film pour le partager.")}
  };
  return {configure,open,leave,reset};
 }
 root.BEAM_FILM_PANEL={init};
})(window);
