// J'y étais · P0 album, pure owner-scoped rendering helpers.
// No private URL is stored here. Images are signed on demand in index.html.
(function(root){
"use strict";
const FR=root?.BEAM_FR_ACCORDS||(typeof require==="function"?require("./fr-accords.js"):null);
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
})[c]);
const title=(value,country)=>{
 const v=typeof value==="string"?value.trim():"";
 return v&&v.length<=60?v:String(country||"Voyage");
};
// A personal title wins. For an untitled single destination, lead with the place.
function coverHeading(trip,country){
 const places=(Array.isArray(trip?.cities)?trip.cities:[]).map(s=>String(s||"").trim()).filter(Boolean);
 const subtitle=places.join(", ");
 const fallback=places.length===1&&subtitle.length<=60?subtitle:country;
 const heading=title(trip?.title,fallback);
 const same=(a,b)=>a.localeCompare(b,"fr",{sensitivity:"base"})===0;
 // Quick titles such as “Un dimanche à Kassa” already name the destination.
 const named=places.length===1&&heading.toLocaleLowerCase("fr-FR").endsWith(" à "+subtitle.toLocaleLowerCase("fr-FR"));
 return {heading,subtitle:named||same(subtitle,heading)||same(subtitle,country)?"":subtitle,
  country:same(heading,country)?"":country};
}
function featured(activities,photos){
 const byActivity=new Map();
 for(const photo of Array.isArray(photos)?photos:[]){
  if(!photo?.activity_id)continue;
  if(!byActivity.has(photo.activity_id))byActivity.set(photo.activity_id,[]);
  const list=byActivity.get(photo.activity_id);
  if(list.length<3)list.push(photo);
 }
 return (Array.isArray(activities)?activities:[])
  .filter(a=>a?.id&&byActivity.has(a.id))
  .map(a=>({activity:a,photo:byActivity.get(a.id)[0],photos:byActivity.get(a.id)}))
  .sort((a,b)=>String(a.activity.happened_on||"9999-12-31").localeCompare(
    String(b.activity.happened_on||"9999-12-31"))||
    String(a.activity.id).localeCompare(String(b.activity.id)))
  .slice(0,5);
}
function date(iso){
 if(typeof iso!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return "";
 const d=new Date(iso+"T12:00:00Z");
 return Number.isNaN(+d)?"":new Intl.DateTimeFormat("fr-FR",
  {day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(d);
}
function featuredHTML(activities,photos){
 return featured(activities,photos).map(({activity,photos:linked})=>{
  const buttons=linked.map((photo,index)=>
   '<button type="button" class="albumMomentPhoto albumMomentPhoto-'+orientation(photo)+
    (linked.length>1?(index===0?' albumMomentPhoto-main':' albumMomentPhoto-small'):"")+
    ' photoTap" data-id="'+esc(photo.id)+'" data-album-photo-id="'+esc(photo.id)+
    '" aria-label="Voir la photo '+(index+1)+' du moment '+esc(activity.title||"Souvenir")+'">'+
    '<span class="albumPhotoWait" aria-hidden="true"></span></button>').join("");
  const gallery=linked.length===1?buttons:
   '<div class="albumMomentGallery albumMomentGallery-'+linked.length+'">'+buttons+'</div>';
  const duration=Number(activity.duration_days);
  const meta=[activity.place?String(activity.place):"",Number.isInteger(duration)&&duration>=2&&duration<=30?FR.count(duration,"jour"):""].filter(Boolean).map(esc).join(" · ");
  return '<article class="albumMoment" data-activity-id="'+esc(activity.id)+'">'+gallery+
   '<div class="albumMomentStory">'+
    (activity.happened_on?'<time datetime="'+esc(activity.happened_on)+'">'+esc(date(activity.happened_on))+'</time>':"")+
    '<h4>'+esc(activity.title||"Souvenir")+'</h4>'+
    (meta?'<p>'+meta+'</p>':"")+
   '</div></article>';
 }).join("");
}
function orientation(row){
 const w=Number(row?.width),h=Number(row?.height);
 return w>0&&h>0?(h>w*1.15?"portrait":w>h*1.3?"landscape":"square"):"square";
}
function printRatio(row){
 const w=Number(row?.width),h=Number(row?.height);
 return Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0?Math.max(.45,Math.min(3,w/h)):1;
}
function mosaicHTML(photos,canEdit=false){
 const rows=Array.isArray(photos)?photos:[];
 // Preserve chronology. Pair close-ups with wider shots in the same row,
 // fitting the photos to each other instead of leaving gaps under landscapes.
 function tile(row){
  const shape=orientation(row);
  return '<figure class="albumTile albumTile-'+shape+'" style="--print-ratio:'+printRatio(row).toFixed(4)+'" data-media-id="'+esc(row.id)+'">'+
   '<button type="button" class="albumTilePhoto photoTap" data-id="'+esc(row.id)+
    '" data-album-photo-id="'+esc(row.id)+'" aria-label="Voir cette photo'+
    (canEdit?' et choisir comme couverture':'')+'">'+
     '<span class="albumPhotoWait" aria-hidden="true"></span></button>'+
    (canEdit?'<figcaption>Toucher pour les options</figcaption>':"")+
  '</figure>';
 }
 const strips=[];
 function strip(items){
  const single=items.length===1;
  const ratio=items.reduce((sum,row)=>sum+printRatio(row),0);
  return '<div class="albumStrip'+(single?' albumLead':'')+'" style="--strip-ratio:'+ratio.toFixed(4)+'">'+items.map(tile).join("")+'</div>';
 }
 let i=0;
 // Two wide anchor prints frame a longer sequence when both ends suit it.
 const anchors=rows.length>=6&&rows.length%2===0&&orientation(rows[0])==="landscape"&&orientation(rows[rows.length-1])==="landscape";
 if(rows.length%2||anchors)strips.push(strip([rows[i++]]));
 const end=anchors?rows.length-1:rows.length;
 for(;i<end;i+=2)strips.push(strip(rows.slice(i,i+2)));
 if(anchors)strips.push(strip([rows[rows.length-1]]));
 return strips.join("");
}
function statsHTML(trip,photoCount,offline=false){
 const names=[...(Array.isArray(trip?.cities)?trip.cities:[]),
  ...(Array.isArray(trip?.stops)?trip.stops.flatMap(s=>Array.isArray(s.cities)?s.cities:[]):[])];
 const cities=new Set(names.map(s=>String(s||"").trim().toLocaleLowerCase("fr-FR")).filter(Boolean)).size;
 const count=Number(trip?.duration_days)||1;
 const photos=offline?"— photos":FR.count(photoCount,"photo");
 return '<span>'+esc(FR.count(count,"jour"))+'</span>'+
 '<span aria-hidden="true">·</span><span>'+esc(FR.count(cities,"ville"))+'</span>'+
 '<span aria-hidden="true">·</span><span>'+esc(photos)+'</span>';
}
// Frame the country centres and the full Bézier control polygon. These are
// projected coordinates from the bundled 1000 × 445 map, not GPS positions.
function mapFrame(points,routes){
 if(!points.length)return [0,0,1000,445];
 const all=points.concat(routes.map(r=>r.control));
 const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
 const width=Math.min(1000,Math.max(points.length===1?165:104,(right-left)*1.28,(bottom-top)*2.05));
 const height=Math.min(445,width/1.65);
 // Allow a sliver of ocean outside the artwork for edge markers (e.g. Fiji).
 const origin=(a,b,size,limit)=>Math.max(0,Math.min(Math.max(limit,b+width*.028)-size,(a+b-size)/2));
 return [origin(left,right,width,1000),origin(top,bottom,height,445),width,height];
}
// Prefer the outside of each arc for a label. On crowded maps leave the
// marker and let the accessible country list and the stops carry the name.
function labelMap(svg,frame,pins,routes){
 const [x,y,w,h]=frame,em=w/28;
 const group=svg.ownerDocument.createElementNS(svg.namespaceURI,"g");
 group.setAttribute("class","albumMapNames");
 group.setAttribute("font-size",em);
 svg.appendChild(group);
 const occupied=[];
 const block=([cx,cy],r)=>occupied.push([cx-r,cy-r,cx+r,cy+r]);
 for(const pin of pins)block(pin.point,em*.39);
 for(const {from,control,to} of routes){
  for(let i=1;i<24;i++){
   const t=i/24,u=1-t;
   block(from.map((v,k)=>u*u*v+2*u*t*control[k]+t*t*to[k]),em*.14);
  }
 }
 for(const {point:[cx,cy],name} of pins){
  const text=svg.ownerDocument.createElementNS(svg.namespaceURI,"text");
  text.textContent=name;
  group.appendChild(text);
  const half=text.getComputedTextLength()/2+.22*em,dy=em*.7;
  const shift=(cx>x+w/2?1:-1)*(half+em*.52);
  // A close neighbour may occupy a side while an arc crosses the vertical
  // positions. Try the four diagonals before dropping the label.
  const candidates=[[shift,0],[-shift,0],[0,-1.3*em],[0,1.3*em],
   [shift,-dy],[shift,dy],[-shift,-dy],[-shift,dy]];
  const spot=candidates.find(([dx,offset])=>{
   const l=cx+dx-half,r=cx+dx+half,t=cy+offset-dy,b=cy+offset+dy;
   if(l<x+em*.4||r>x+w-em*.4||t<y+em*.3||b>y+h-em*.3)return false;
   if(occupied.some(([a,b0,c,d])=>a<r&&l<c&&b0<b&&t<d))return false;
   occupied.push([l,t,r,b]);
   return true;
  });
  if(!spot){text.remove();continue}
  text.setAttribute("x",cx+spot[0]);
  text.setAttribute("y",cy+spot[1]+em*.34);
 }
}
const api=Object.freeze({title,coverHeading,featured,featuredHTML,orientation,mosaicHTML,statsHTML,mapFrame,labelMap});
if(root)root.BEAM_TRIP_ALBUM=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
