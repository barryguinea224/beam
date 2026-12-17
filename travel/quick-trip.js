// Suggestions for a new album. All processing stays on the device.
(function(root){
 "use strict";
 const range=root?.BEAM_DATE_RANGE_PICKER||(typeof require==="function"&&require("./date-range-picker.js"));
 const life=root?.BEAM_TRIP_LIFECYCLE||(typeof require==="function"&&require("./trip-lifecycle.js"));

 // Only exact names. Leave unknown or mixed destinations to the traveller.
 const places=new Map();
 const normalize=name=>name.trim().normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
  .replace(/[’'-]/g," ").replace(/\s+/g," ");
 for(const [code,names] of Object.entries({
  GN:"Conakry|Kassa|Île de Kassa|Îles de Loos|Îles de Los|Roume|Tamara|Kindia|Dubréka|Coyah|Forécariah|Boffa|Boké|Kamsar|Fria|Mamou|Dalaba|Pita|Labé|Mali Yembering|Tougué|Koubia|Gaoual|Koundara|Dabola|Dinguiraye|Faranah|Kouroussa|Kankan|Siguiri|Mandiana|Kérouané|Kissidougou|Guéckédou|Macenta|Beyla|Lola|Nzérékoré|N’Zérékoré|Yomou",
  SN:"Dakar|Thiès|Saint-Louis du Sénégal",ML:"Bamako",SL:"Freetown",GW:"Bissau",LR:"Monrovia",
  CI:"Abidjan|Yamoussoukro",MA:"Casablanca|Rabat|Marrakech",FR:"Paris|Lyon|Marseille",
  SA:"La Mecque|Médine|Djeddah",AE:"Dubaï|Abou Dabi",TR:"Istanbul|Ankara"
 })){
  for(const name of names.split("|"))places.set(normalize(name),code);
 }
 function countryFor(value){
  const codes=String(value).split(",").map(name=>places.get(normalize(name)));
  return codes[0]&&codes.every(code=>code===codes[0])?codes[0]:"";
 }
 function titleFor(value,start,end){
  const city=value.trim(),date=range.parse(start);
  if(!city||city.includes(",")||!date||!range.parse(end)||end<start)return "";
  const when=start===end?"Un "+range.longDate(start).split(" ")[0]:"Séjour";
  const where=/^îles? /i.test(city)?(city.toLowerCase().startsWith("îles ")?"aux îles "+city.slice(5):"sur l’île "+city.slice(4)):
   /^les /i.test(city)?"aux "+city.slice(4):/^le /i.test(city)?"au "+city.slice(3):"à "+city;
  const title=when+" "+where;
  return title.length<=60?title:"";
 }

 // JPEG APP1 / TIFF. Follow just the Exif IFD pointer to DateTimeOriginal.
 // Offsets are relative to this segment. Never follow GPS, thumbnail or next-IFD pointers.
 function takenOn(view,today){
  const order=view.getUint16(0);
  if(order!==0x4949&&order!==0x4d4d)return "";
  const little=order===0x4949;
  const word=i=>view.getUint16(i,little),long=i=>view.getUint32(i,little);
  if(word(2)!==42)return "";
  function find(offset,tag,type,count){
   if(offset<8||offset+2>view.byteLength)return 0;
   const n=word(offset);
   if(offset+2+n*12>view.byteLength)return 0;
   for(let i=offset+2;i<offset+2+n*12;i+=12){
    if(word(i)===tag&&word(i+2)===type&&long(i+4)===count)return long(i+8);
   }
   return 0;
  }
  const exif=find(long(4),0x8769,4,1);
  const at=find(exif,0x9003,2,20);
  if(at<8||at+20>view.byteLength)return "";
  const stamp=String.fromCharCode(...new Uint8Array(view.buffer,view.byteOffset+at,19));
  if(!/^\d{4}:\d{2}:\d{2} [0-2]\d:[0-5]\d:[0-5]\d$/.test(stamp)||Number(stamp.slice(11,13))>23)return "";
  const day=stamp.slice(0,10).replaceAll(":","-");
  return day>="1900-01-01"&&day<=today&&range.parse(day)?day+"T"+stamp.slice(11):"";
 }
 async function readStamp(file,today=life.today()){
  // A missing, truncated or non-standard header must never block photo selection.
  try{
   const bytes=await file.slice(0,128*1024).arrayBuffer(),data=new DataView(bytes);
   if(data.getUint16(0)!==0xffd8)return "";
   let p=2;
   while(p+4<=data.byteLength&&data.getUint8(p++)===0xff){
    while(p<data.byteLength&&data.getUint8(p)===0xff)p++;
    const marker=data.getUint8(p++);
    if(marker===0xda||marker===0xd9)break;
    const size=data.getUint16(p);
    if(size<2||p+size>data.byteLength)break;
    if(marker===0xe1&&size>=16&&data.getUint32(p+2)===0x45786966&&data.getUint16(p+6)===0){
     return takenOn(new DataView(bytes,p+8,size-8),today);
    }
    p+=size;
   }
  }catch{}
  return "";
 }
 async function readDate(file,today=life.today()){
  return (await readStamp(file,today)).slice(0,10);
 }
 function photoPeriod(dates){
  if(!dates.length||dates.some(day=>!range.parse(day)))return null;
  const sorted=dates.slice().sort();
  return {start:sorted[0],end:sorted[sorted.length-1]};
 }

 function mount({form,picker,setMode,setCountry,resume}){
  const el=id=>form.querySelector("#"+id);
  const city=el("tripCities"),country=el("tripCountrySelect"),search=el("tripCountrySearch");
  const entry=el("tripEntryDate"),exit=el("tripExitDate"),calendar=el("tripCalendar");
  const title=el("tripPersonalTitle"),titleLabel=el("tripTitleLabel"),titleDefault=titleLabel.textContent;
  const fromPhotos=el("tripPhotoDates"),ongoing=el("tripOngoing");
  let countryManual=false,titleManual=false,classificationManual=false,period=null,ongoingId=null;

  function suggestCountry(){
   if(countryManual||form.dataset.mode!=="create")return;
   const code=countryFor(city.value);
   if(country.value!==code)setCountry(code,!classificationManual);
  }
  function refresh(){
   const creating=form.dataset.mode==="create";
   const start=entry.value,end=exit.value,complete=start&&end;
   const suggestedCountry=creating&&!countryManual&&!!country.value&&countryFor(city.value)===country.value;
   const countryHint=el("tripCountryHint");
   countryHint.hidden=!suggestedCountry;
   countryHint.textContent=suggestedCountry?"Pays proposé d’après le lieu · modifiable":"";
   const dateHint=el("tripDateHint");
   const oneDay=creating&&!!complete&&start===end;
   dateHint.hidden=!oneDay;dateHint.textContent=oneDay?"Une journée · excursion ou court séjour":"";
   const summary=el("tripDateSummary");
   summary.textContent=start?range.summary(start===end?"day":"multi",start,end):"Choisir les dates";
   el("tripToday").hidden=!creating||!!start;
   fromPhotos.hidden=!creating||!period||!!start;
   if(!fromPhotos.hidden){
    fromPhotos.textContent="D’après les photos · "+(period.start===period.end?range.shortDate(period.start):
     range.shortDate(period.start)+" – "+range.shortDate(period.end));
   }
   if(creating&&!titleManual){
    title.value=titleFor(city.value,start,end);
    titleLabel.textContent=title.value?"Titre proposé · modifiable":titleDefault;
   }
   el("tripTitleField").hidden=creating&&!complete&&!titleManual;
   el("tripTitleCount").textContent=title.value.length+" / 60";
   const suggestion=creating?titleFor(city.value,start,end):"";
   el("tripRestoreTitle").hidden=!suggestion||!titleManual||title.value===suggestion;
   const purpose=el("tripPurpose").selectedOptions[0]?.textContent||"";
   el("tripDefaults").textContent=purpose+(country.value?
    (el("isDomestic").value==="true"?" · Voyage intérieur":" · Voyage international"):"");
  }
  function showSearch(open){
   search.hidden=!open;
   el("tripSearchToggle").setAttribute("aria-expanded",String(open));
   el("tripSearchToggle").textContent=open?"Fermer la recherche":"Rechercher";
  }
  function useDates(start,end){
   setMode(start===end?"day":"multi");
   entry.value=start;exit.value=end;
   picker.sync();
   entry.dispatchEvent(new Event("change",{bubbles:true}));
   calendar.open=false;
   calendar.querySelector("summary").focus();
  }
  function hideOngoing(){ongoing.hidden=true;ongoingId=null}
  form.addEventListener("input",hideOngoing);
  form.addEventListener("change",event=>{
   hideOngoing();
   if(event.target===entry||event.target===exit||event.target===country||
      event.target===el("isDomestic")||event.target===el("tripPurpose"))refresh();
  });
  city.addEventListener("input",()=>{suggestCountry();refresh()});
  city.addEventListener("blur",()=>queueMicrotask(refresh));
  title.addEventListener("input",()=>{titleManual=true;titleLabel.textContent=titleDefault;refresh()});
  el("tripRestoreTitle").onclick=()=>{titleManual=false;refresh();title.focus()};
  el("isDomestic").addEventListener("change",()=>{classificationManual=true});
  country.addEventListener("change",()=>{
   countryManual=!!country.value;classificationManual=false;
   if(country.value&&search.value){setCountry(country.value,false);showSearch(false)}
  });
  search.addEventListener("input",()=>{countryManual=true;refresh()});
  el("tripSearchToggle").onclick=()=>{
   if(search.hidden){showSearch(true);search.focus();return}
   if(search.value)setCountry(country.value,true);
   showSearch(false);refresh();
  };
  // Only a direct day selection closes the editor, not initialization or clearing.
  calendar.addEventListener("click",event=>{
   const day=event.target.closest?.("button[data-date]");
   // The picker redraws its grid before this bubbling handler runs.
   if(!day||day.disabled||!calendar.open||!event.composedPath().includes(el("tripDatePicker")))return;
   const selected=picker.state();
   if(selected.entry&&selected.exit){calendar.open=false;calendar.querySelector("summary").focus()}
  });
  el("tripSkipPhoto").onclick=()=>city.focus();
  el("tripToday").onclick=()=>{const today=life.today();useDates(today,today)};
  fromPhotos.onclick=()=>{if(period)useDates(period.start,period.end)};
  ongoing.onclick=()=>{if(ongoingId)resume(ongoingId)};

  function photos(rows){
   const any=rows.length>0;
   form.toggleAttribute("data-has-photos",any);
   if(any)hideOngoing();
   el("tripPhotoLabel").textContent=form.dataset.mode!=="create"?"Ajouter des photos":any?"Ajouter":"Choisir mes photos";
   el("photos").setAttribute("aria-label",any?"Ajouter d’autres photos":el("tripPhotoLabel").textContent);
   el("tripSkipPhoto").hidden=any||form.dataset.mode!=="create";
   period=photoPeriod(rows.map(row=>row.takenOn));
   refresh();
  }
  function start(creating,trips=[]){
   form.dataset.mode=creating?"create":"edit";
   countryManual=titleManual=classificationManual=!creating;
   titleLabel.textContent=titleDefault;
   calendar.open=false;el("tripExtras").open=!creating;
   hideOngoing();showSearch(false);
   photos([]);
   if(creating){
    const current=trips.filter(t=>!t.deleting&&life.state(t)==="ongoing");
    if(current.length===1){
     const trip=current[0];
     ongoingId=trip.id;
     ongoing.textContent="Ajouter un moment au voyage en cours · "+(trip.title||trip.cities?.join(", ")||trip.country_code);
     ongoing.hidden=false;
    }
   }
   form.scrollTop=0;
  }
  return {start,photos,refresh};
 }
 const api=Object.freeze({readStamp,readDate,photoPeriod,titleFor,countryFor,mount});
 if(root)root.BEAM_QUICK_TRIP=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:undefined);
