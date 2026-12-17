// Work only on the new local files. Previously saved media are never supplied.
(function(root){
 "use strict";
 // Same name or camera date is not evidence of a duplicate. Check the full
 // bytes in small pieces only for same-sized candidates, without storing IDs.
 async function sameBytes(a,b,valid){
  if(a.size!==b.size)return false;
  try{
   for(let i=0;i<a.size;i+=65536){
    if(!valid())return false;
    const [x,y]=await Promise.all([a,b].map(f=>f.slice(i,i+65536).arrayBuffer()));
    if(x.byteLength!==Math.min(65536,a.size-i)||x.byteLength!==y.byteLength)return false;
    const left=new Uint8Array(x),right=new Uint8Array(y);
    for(let j=0;j<left.length;j++)if(left[j]!==right[j])return false;
   }
   return true;
  }catch{return false}
 }
 async function collect(files,previous,photo,valid=()=>true){
  const rows=previous.map(entry=>({entry,file:entry.file}));
  const failed=[],sizes=new Map();
  let duplicates=0;
  function group(file){
   if(!sizes.has(file.size))sizes.set(file.size,[]);
   return sizes.get(file.size);
  }
  for(const {file} of rows)group(file).push(file);
  for(const file of files){
   if(!valid())return null;
   try{await photo.validateFile(file)}
   catch(error){failed.push({name:file?.name||"Photo",error});continue}
   const matches=group(file);
   let repeated=false;
   for(const other of matches)if(await sameBytes(other,file,valid)){repeated=true;break}
   if(repeated){duplicates++;continue}
   rows.push({file});matches.push(file);
  }
  return valid()?{rows,failed,duplicates}:null;
 }

 // Keep the draft separate until the user confirms. All references are local.
 function selection(rows,limit){
  let grid=rows.slice(),order=grid.slice(),undo=null;
  function reorder(next){
   order=next;
   const keep=new Set(order);
   grid=[...order,...grid.filter(row=>!keep.has(row))];
  }
  const dated=()=>order.length>=2&&order.every(row=>!!row.stamp);
  return {
   get grid(){return grid.slice()},
   get order(){return order.slice()},
   get over(){return Math.max(0,order.length-limit)},
   get ready(){return order.length>0&&order.length<=limit},
   get sortable(){return dated()||!!undo},
   get sorted(){return !!undo},
   toggle(row){
    if(!grid.includes(row))return;
    undo=null;
    if(order.includes(row))order=order.filter(x=>x!==row);
    else order.push(row);
   },
   all(){undo=null;order=order.length?[]:grid.slice()},
   first(row){
    if(!grid.includes(row))return;
    undo=null;reorder([row,...order.filter(x=>x!==row)]);
   },
   sort(){
    if(undo){({grid,order}=undo);undo=null;return}
    if(!dated())return;
    undo={grid,order};
    reorder(order.slice().sort((a,b)=>a.stamp<b.stamp?-1:a.stamp>b.stamp?1:0));
   }
  };
 }

 function mount(){
  const el=id=>document.getElementById(id),dialog=el("photoChoice"),grid=el("choiceGrid");
  const image=el("choiceImage"),first=el("choiceFirst"),sort=el("choiceSort"),all=el("choiceAll");
  const count=el("choiceCount"),help=el("choiceHelp"),apply=el("choiceOK");
  let current=null;
  function finish(keep=false){
   const draft=current;if(!draft)return;
   current=null;
   draft.observer?.disconnect();draft.waiting.clear();
   image.onload=image.onerror=null;image.removeAttribute("src");
   for(const url of draft.urls)URL.revokeObjectURL(url);
   for(const canvas of grid.querySelectorAll("canvas"))canvas.width=canvas.height=0;
   grid.replaceChildren();el("choiceWhen").textContent=count.textContent=help.textContent="";
   if(dialog.open)dialog.close();
   draft.resolve(keep&&draft.valid()&&draft.model.ready?draft.model.order:null);
  }
  function cancel(){finish(false)}
  dialog.addEventListener("cancel",e=>{e.preventDefault();cancel()});
  dialog.addEventListener("close",()=>{if(!dialog.open)cancel()});
  el("choiceCancel").onclick=cancel;
  apply.onclick=()=>{if(current?.model.ready)finish(true)};
  function active(draft){return current===draft&&draft.valid()}

  // Only the large preview uses an original object URL. Thumbnails are
  // decoded serially near the viewport and retain at most 224x224 pixels.
  async function decode(draft,row){
   if(root.createImageBitmap){
    try{return await root.createImageBitmap(row.file,{imageOrientation:"from-image"})}catch{}
   }
   if(!active(draft))return null;
   const img=new Image(),url=URL.createObjectURL(row.file);
   draft.urls.add(url);
   try{img.src=url;await img.decode();return img}
   finally{URL.revokeObjectURL(url);draft.urls.delete(url)}
  }
  async function drawPreviews(draft){
   if(draft.drawing)return;
   draft.drawing=true;
   try{
    while(active(draft)&&draft.waiting.size){
     const tile=draft.waiting.values().next().value;draft.waiting.delete(tile);
     if(tile.drawn)continue;
     let photo;
     try{
      photo=await decode(draft,tile.row);
      if(!photo||!active(draft))return;
      const side=Math.min(photo.width,photo.height);
      const c=tile.canvas;c.width=c.height=224;
      c.getContext("2d").drawImage(photo,(photo.width-side)/2,(photo.height-side)/2,side,side,0,0,224,224);
      tile.drawn=true;
     }catch{
      if(active(draft))tile.thumb.textContent="Aperçu indisponible";
     }finally{photo?.close?.()}
    }
   }finally{draft.drawing=false}
  }
  function update(draft){
   const {model,limit,focus}=draft,order=model.order,n=order.length;
   const indexes=new Map(order.map((row,i)=>[row,i+1]));
   count.textContent=n+" / "+limit+(limit===1?" photo":" photos");
   count.toggleAttribute("data-over",!!model.over);help.toggleAttribute("data-over",!!model.over);
   help.textContent=model.over?"Décochez encore "+model.over+(model.over===1?" photo.":" photos.") :
    n?"Touchez une photo pour l’agrandir, son numéro pour la retirer.":"Touchez les cercles dans l’ordre souhaité.";
   all.textContent=n?"Tout décocher":"Tout cocher";
   sort.hidden=!model.sortable;sort.textContent=model.sorted?"Annuler le tri":"Par date";
   apply.disabled=!model.ready;
   apply.textContent=model.ready?"Garder "+n+(n>1?" photos":" photo"):"Valider";
   first.disabled=focus===order[0];
   first.textContent=first.disabled?"✓ Première photo":indexes.has(focus)?"Placer en tête":"Inclure en tête";
   let i=0;
   for(const row of model.grid){
    const tile=draft.tiles.get(row),number=indexes.get(row)||0;i++;
    tile.thumb.setAttribute("aria-label","Agrandir la photo "+i);
    tile.thumb.setAttribute("aria-current",String(focus===row));
    tile.check.setAttribute("aria-label",(number?"Retirer la photo "+i+", position "+number:"Inclure la photo "+i));
    tile.check.setAttribute("aria-pressed",String(number>0));
    tile.number.textContent=number?String(number):"";
   }
   const at=model.grid.indexOf(focus)+1;
   const stamp=focus.stamp;
   image.alt="Photo "+at+" sur "+draft.tiles.size;
   el("choiceWhen").textContent=stamp?
    root.BEAM_DATE_RANGE_PICKER.shortDate(stamp.slice(0,10))+" · "+stamp.slice(11,16):indexes.has(focus)?"Retenue "+indexes.get(focus)+" / "+n:"Non retenue";
  }
  function preview(draft,row,scroll=false){
   if(!active(draft))return;
   draft.focus=row;
   if(draft.previewUrl){
    URL.revokeObjectURL(draft.previewUrl);draft.urls.delete(draft.previewUrl);
   }
   const url=URL.createObjectURL(row.file);
   draft.previewUrl=url;draft.urls.add(url);
   el("choiceError").hidden=true;image.hidden=false;
   image.onerror=()=>{
    if(active(draft)&&draft.previewUrl===url){image.hidden=true;el("choiceError").hidden=false}
   };
   image.src=url;update(draft);
   if(scroll)draft.tiles.get(row).cell.scrollIntoView({block:"nearest",inline:"nearest"});
  }
  function move(step){
   const d=current;if(!d||!active(d))return;
   const items=d.model.grid,index=items.indexOf(d.focus);
   preview(d,items[(index+step+items.length)%items.length],true);
  }
  el("choiceNext").onclick=()=>move(1);el("choicePrev").onclick=()=>move(-1);
  dialog.onkeydown=e=>{
   if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowRight"?1:-1)}
  };
  const viewer=image.parentElement;
  viewer.ontouchstart=e=>{
   if(!current)return;
   const point=e.touches[0];
   current.gesture=e.touches.length===1?[point.clientX,point.clientY]:null;
  };
  viewer.ontouchend=e=>{
   const start=current?.gesture;if(!start||!e.changedTouches.length)return;
   current.gesture=null;
   const point=e.changedTouches[0],dx=point.clientX-start[0],dy=point.clientY-start[1];
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1);
  };
  function arrange(action){
   const d=current;if(!d||!active(d))return;
   if(action==="first")d.model.first(d.focus);else d.model.sort();
   for(const row of d.model.grid)grid.append(d.tiles.get(row).cell);
   grid.scrollTop=0;
   preview(d,d.model.order[0]);
  }
  first.onclick=()=>arrange("first");
  sort.onclick=()=>arrange("sort");
  all.onclick=()=>{if(current){current.model.all();update(current)}};
  function tileFor(draft,row){
   const cell=document.createElement("div");cell.className="choiceCell";
   const thumb=document.createElement("button"),check=document.createElement("button");
   thumb.type=check.type="button";thumb.className="choiceThumb";check.className="choiceCheck";
   const canvas=document.createElement("canvas"),number=document.createElement("span");
   canvas.width=canvas.height=0;canvas.setAttribute("aria-hidden","true");
   thumb.append(canvas);check.append(number);cell.append(thumb,check);
   thumb.onclick=()=>preview(draft,row);
   check.onclick=()=>{
    if(!active(draft))return;
    draft.model.toggle(row);preview(draft,row);
   };
   return {row,cell,thumb,check,canvas,number};
  }
  function open(rows,limit,valid){
   cancel();
   if(!valid()||!rows.length||limit<1)return Promise.resolve(null);
   return new Promise((resolve,reject)=>{
    const d=current={model:selection(rows,limit),limit,valid,resolve,tiles:new Map(),waiting:new Set(),urls:new Set()};
    try{
     const cells=new Map();
     for(const row of rows){
      const tile=tileFor(d,row);d.tiles.set(row,tile);cells.set(tile.cell,tile);grid.append(tile.cell);
     }
     dialog.showModal();grid.scrollTop=0;
     preview(d,rows[0]);
     if(root.IntersectionObserver){
      d.observer=new IntersectionObserver(entries=>{
       if(!active(d))return;
       for(const entry of entries){
        const tile=cells.get(entry.target);
        if(entry.isIntersecting&&!tile.drawn)d.waiting.add(tile);
        else d.waiting.delete(tile);
       }
       void drawPreviews(d);
      },{root:grid,rootMargin:"160px 0px"});
      for(const cell of cells.keys())d.observer.observe(cell);
     }else{
      d.waiting=new Set(d.tiles.values());void drawPreviews(d);
     }
    }catch(error){reject(error);cancel()}
   });
  }
  return {open,cancel};
 }
 const api=Object.freeze({collect,selection,mount});
 if(root)root.BEAM_PHOTO_SELECTION=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
