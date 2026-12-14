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
  return '<article class="albumMoment" data-activity-id="'+esc(activity.id)+'">'+gallery+
   '<div class="albumMomentStory">'+
    (activity.happened_on?'<time datetime="'+esc(activity.happened_on)+'">'+esc(date(activity.happened_on))+'</time>':"")+
    '<h4>'+esc(activity.title||"Souvenir")+'</h4>'+
    (activity.place?'<p>'+esc(activity.place)+'</p>':"")+
   '</div></article>';
 }).join("");
}
function orientation(row){
 const w=Number(row?.width),h=Number(row?.height);
 return w>0&&h>0?(h>w*1.15?"portrait":w>h*1.3?"landscape":"square"):"square";
}
function mosaicHTML(photos,canEdit=false){
 const rows=Array.isArray(photos)?photos:[];
 // Preserve chronology. Pair close-ups with wider shots in the same row,
 // fitting the photos to each other instead of leaving gaps under landscapes.
 function tile(row){
  const shape=orientation(row);
  return '<figure class="albumTile albumTile-'+shape+'" data-media-id="'+esc(row.id)+'">'+
   '<button type="button" class="albumTilePhoto photoTap" data-id="'+esc(row.id)+
    '" data-album-photo-id="'+esc(row.id)+'" aria-label="Voir cette photo'+
    (canEdit?' et choisir comme couverture':'')+'">'+
     '<span class="albumPhotoWait" aria-hidden="true"></span></button>'+
    (canEdit?'<figcaption>Toucher pour les options</figcaption>':"")+
  '</figure>';
 }
 const strips=[];
 let i=0;
 if(rows.length%2)strips.push('<div class="albumStrip albumLead">'+tile(rows[i++])+'</div>');
 for(;i<rows.length;i+=2)strips.push('<div class="albumStrip">'+tile(rows[i])+tile(rows[i+1])+'</div>');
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
const api=Object.freeze({title,coverHeading,featured,featuredHTML,orientation,mosaicHTML,statsHTML});
if(root)root.BEAM_TRIP_ALBUM=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
