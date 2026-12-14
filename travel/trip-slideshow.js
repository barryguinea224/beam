// Private in-memory slideshow. Every image URL comes from the existing owner-scoped signer.
// Never write private URLs to caches, storage, logs, HTML source or third-party origins.
(function(root){
 "use strict";
 const DURATION=5000;
 function init({overlay,stage,closeButton,imageBox,caption,context,counter,status,progress,
   previousButton,nextButton,toggleButton,shareButton,onShare,getRows,getContext,sign,available}){
  const doc=overlay.ownerDocument;
  const end=doc.getElementById("memoryEnd"),replay=doc.getElementById("memoryReplay"),read=doc.getElementById("memoryRead");
  let memory=null;
  const playing=()=>active&&(!memory||memory.phase==="playing");
  let active=false,paused=false,index=0,epoch=0,clock=null,focus=null,touchStart=null,swipedAt=0;
  let ready=false,remaining=DURATION,started=0,loading=null;
  const reduced=()=>!!root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  function clearClock(){
   if(clock===null)return;
   remaining=Math.max(0,remaining-(root.performance.now()-started));
   root.clearTimeout(clock);clock=null;
  }
  function schedule(){
   if(!playing()||!ready||paused||clock!==null)return;
   started=root.performance.now();
   clock=root.setTimeout(()=>{clock=null;void go(1)},remaining);
  }
  function label(){
   overlay.dataset.paused=String(paused);
   counter.textContent=String(index+1)+"/"+String(getRows().length);
   status.textContent=paused?"En pause":ready?"Lecture":"Chargement…";
   if(toggleButton){toggleButton.dataset.paused=String(paused);toggleButton.setAttribute("aria-label",paused?"Reprendre la lecture":"Mettre en pause")}
   stage.setAttribute("aria-label","Photo "+(index+1)+" sur "+getRows().length+". Toucher pour "+(paused?"reprendre":"mettre en pause"));
  }
  function setProgress(){
   if(!progress)return;
   progress.replaceChildren(...getRows().map((_,i)=>{
    const part=doc.createElement("span");
    part.className=i<index?"is-seen":i===index?"is-current":"";
    return part;
   }));
  }
  function cancelLoad(){
   if(!loading)return;
   loading.onload=loading.onerror=null;
   loading.removeAttribute("src");loading=null;
  }
  function paint(img,row){
   const content=[];
   if(img){
    // Small, transient matte behind the complete image. No second image request.
    const bg=doc.createElement("canvas");bg.width=30;bg.height=36;bg.setAttribute("aria-hidden","true");
    bg.getContext("2d")?.drawImage(img,0,0,30,36);
    content.push(bg,img);
   }else{
    const note=doc.createElement("p");
    note.textContent=getRows().length>1?"Photo indisponible. Passez à la suivante.":"Photo indisponible.";content.push(note);
   }
   imageBox.replaceChildren(...content);
   caption.textContent=String(row.caption||"").trim().slice(0,500);
   caption.hidden=!caption.textContent;
   if(context){
    context.textContent=getContext?.(row)||"";
    context.hidden=!context.textContent;
   }
   if(shareButton)shareButton.disabled=!img;
   ready=true;overlay.dataset.ready="true";label();schedule();
  }
  async function display(){
   if(!active)return;
   const ticket=++epoch,rows=getRows(),row=rows[index];
   if(!row){close();return}
   clearClock();cancelLoad();remaining=DURATION;ready=false;
   if(shareButton)shareButton.disabled=true;
   overlay.dataset.ready="false";label();setProgress();
   const current=()=>active&&ticket===epoch&&getRows()[index]===row;
   // Keep the previous frame until the next one has loaded, including on slow connections.
   let url="";
   try{url=await sign(index)}catch{}
   if(!current())return;
   if(!url){paint(null,row);return}
   const img=doc.createElement("img");
   loading=img;
   img.alt="Photo privée du voyage";img.referrerPolicy="no-referrer";
   img.dataset.isPrivate="true";img.className="slidePhoto"+(reduced()?" reduced":"");
   img.onload=()=>{
    if(!current())return;
    loading=null;img.onload=img.onerror=null;paint(img,row);
    if(rows.length>1&&(!memory||index+1<rows.length))void sign((index+1)%rows.length);
   };
   img.onerror=()=>{
    if(!current())return;
    loading=null;img.onload=img.onerror=null;paint(null,row);
   };
   img.src=url;
  }
  async function go(step){
   if(!playing())return;
   if(memory&&step>0&&index+step>=getRows().length){finishMemory();return}
   if(getRows().length<2)return;
   index=(index+step+getRows().length)%getRows().length;
   await display();
  }
  function toggle(){
   if(!playing())return;
   paused=!paused;if(paused)clearClock();else schedule();label();
  }
  function show(){
   focus=doc.activeElement;active=true;paused=!!doc.hidden;index=0;swipedAt=0;
   overlay.style.setProperty("--slide-time",DURATION+"ms");
   overlay.hidden=false;overlay.classList.add("open");overlay.setAttribute("aria-hidden","false");
  }
  function open(){
   if(active||!available()||getRows().length<2)return false;
   show();stage.focus();void display();
   return true;
  }
  // A home replay starts only on a direct tap. While the normal album loads,
  // the close button stays usable. A late response cannot reopen a closed story.
  function prepareMemory({title,label,dates,onDismiss}){
   if(active||!end||!replay||!read)return false;
   memory={phase:"waiting",onDismiss};
   doc.getElementById("memoryEndTitle").textContent=title;
   doc.getElementById("memoryEndWhen").textContent=label;
   doc.getElementById("memoryEndDates").textContent=dates;
   overlay.dataset.memory="waiting";overlay.dataset.ready="false";
   stage.inert=true;status.textContent="Chargement…";
   show();closeButton.focus();
   return true;
  }
  function startMemory(){
   if(!active||!memory||memory.phase==="playing")return;
   if(!available()||!getRows().length){finishMemory(true);return}
   memory.phase="playing";overlay.dataset.memory="playing";
   end.hidden=true;stage.inert=false;
   index=0;paused=!!doc.hidden;swipedAt=0;
   previousButton.hidden=getRows().length===1;
   nextButton.setAttribute("aria-label",getRows().length===1?"Terminer le souvenir":"Photo suivante");
   stage.focus();void display();
  }
  function finishMemory(unavailable=false){
   clearClock();cancelLoad();epoch++;ready=false;touchStart=null;
   memory.phase="end";overlay.dataset.memory="end";
   overlay.dataset.ready="true";stage.inert=true;
   replay.hidden=unavailable;
   if(unavailable)doc.getElementById("memoryEndWhen").textContent="Photos indisponibles";
   end.hidden=false;
   (unavailable?read:replay).focus();
  }
  function dismiss(){
   const back=memory?.onDismiss;
   close();
   back?.();
  }
  replay?.addEventListener("click",startMemory);
  read?.addEventListener("click",()=>close());
  function close(){
   if(!active)return;
   active=false;epoch++;clearClock();cancelLoad();touchStart=null;ready=false;
   if(memory){
    end.hidden=true;memory=null;delete overlay.dataset.memory;stage.inert=false;
    previousButton.hidden=false;nextButton.setAttribute("aria-label","Photo suivante");
    for(const id of ["memoryEndTitle","memoryEndWhen","memoryEndDates"])doc.getElementById(id).textContent="";
   }
   overlay.classList.remove("open");overlay.hidden=true;overlay.setAttribute("aria-hidden","true");
   imageBox.replaceChildren();caption.textContent="";counter.textContent="";status.textContent="";progress?.replaceChildren();
   if(context)context.textContent="";
   if(focus?.isConnected)focus.focus({preventScroll:true});focus=null;
  }
  closeButton.addEventListener("click",event=>{event.stopPropagation();dismiss()});
  previousButton?.addEventListener("click",()=>{void go(-1)});
  nextButton?.addEventListener("click",()=>{void go(1)});
  toggleButton?.addEventListener("click",toggle);
  shareButton?.addEventListener("click",()=>{
   if(!playing()||!ready||shareButton.disabled)return;
   if(!paused)toggle();
   onShare?.(index);
  });
  doc.addEventListener("visibilitychange",()=>{if(doc.hidden&&active&&!paused)toggle()});
  stage.addEventListener("click",()=>{if(Date.now()-swipedAt>700)toggle()});
  stage.addEventListener("touchstart",event=>{
   const touch=event.changedTouches?.[0];
   if(touch)touchStart={x:touch.clientX,y:touch.clientY};
  },{passive:true});
  stage.addEventListener("touchend",event=>{
   if(!touchStart)return;
   const touch=event.changedTouches?.[0],dx=touch?touch.clientX-touchStart.x:0,
    dy=touch?touch.clientY-touchStart.y:0;
   touchStart=null;
   if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.2){
    swipedAt=Date.now();event.preventDefault();void go(dx<0?1:-1);
   }
  },{passive:false});
  // A native share dialog can sit over the slideshow. Leave its keys to the browser.
  overlay.addEventListener("keydown",event=>{
   if(!active)return;
   if(event.key==="Escape"){event.preventDefault();dismiss()}
   else if(event.key==="ArrowRight"){event.preventDefault();void go(1)}
   else if(event.key==="ArrowLeft"){event.preventDefault();void go(-1)}
   else if((event.key===" "||event.key==="Enter")&&event.target===stage){event.preventDefault();toggle()}
   else if(event.key==="Tab"){
    const last=memory?.phase==="waiting"?closeButton:memory?.phase==="end"?read:
     shareButton&&!shareButton.disabled?shareButton:nextButton;
    if(event.shiftKey&&event.target===closeButton){event.preventDefault();last.focus()}
    else if(!event.shiftKey&&event.target===last){event.preventDefault();closeButton.focus()}
   }
  });
  return Object.freeze({open,prepareMemory,startMemory,close,go,toggle,get active(){return active},get paused(){return paused},get index(){return index}});
 }
 const api=Object.freeze({init});
 if(root)root.BEAM_TRIP_SLIDESHOW=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
