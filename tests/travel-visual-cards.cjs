"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const root=path.resolve("travel");
const ctx=vm.createContext({window:{},URL});
vm.runInContext(fs.readFileSync(path.join(root,"countries.js"),"utf8"),ctx);
vm.runInContext(fs.readFileSync(path.join(root,"fr-accords.js"),"utf8"),ctx);
vm.runInContext(fs.readFileSync(path.join(root,"visual-cards.js"),"utf8"),ctx);
const CARD=ctx.window.BEAM_VISUAL_CARDS;
const COUNTRIES=ctx.window.BEAM_COUNTRIES;
assert.equal(CARD.COUNTRY_ART.length,6);
assert.equal(COUNTRIES.ORDER.length,249,"canonical ISO catalogue must contain 249 entries");
assert.equal(CARD.FLAG_CODES.length,249,"all ISO flags must be available in trip cards");
assert.deepEqual(Array.from(CARD.FLAG_CODES),Array.from(COUNTRIES.ORDER),
 "trip-card flags must track the canonical ISO ordering, not a manually maintained subset");
assert.equal(new Set(CARD.FLAG_CODES).size,249);
assert.ok(Object.isFrozen(CARD.FLAG_CODES),"country flags must stay immutable");
for(const code of CARD.COUNTRY_ART){
 const p=path.join(root,"assets","countries",code.toLowerCase()+".svg");
 assert.ok(fs.existsSync(p),"Missing local SVG landscape "+code);
 assert.ok(fs.statSync(p).size<40960,"Vector must be smaller than 40KB: "+code);
 const vector=fs.readFileSync(p,"utf8");
 assert.match(vector,/<svg\b[^>]*width="1600"[^>]*height="680"/,"All landscapes must be intrinsically 1600×680");
 assert.match(vector,/viewBox="0 0 1600 680"/,"Scalable 1600×680 viewBox");
 assert.doesNotMatch(vector,/<script|foreignObject|\sonload=|href="https?:|<image\b/i,"No script, raster image, or external resources");
 assert.equal(CARD.countryArt(code),"./assets/countries/"+code.toLowerCase()+".svg");
 if(code!=="SN")assert.ok(!fs.existsSync(path.join(root,"assets","countries",code.toLowerCase()+".webp")),"No obsolete low-res image: "+code);
}
for(const code of COUNTRIES.ORDER){
 assert.ok(COUNTRIES.valid(code));
 const p=path.join(root,"assets","flags",code.toLowerCase()+".svg");
 assert.ok(fs.existsSync(p),"Missing BEAM-local flag "+code);
 const txt=fs.readFileSync(p,"utf8");
 assert.match(txt,/<svg\b/);
 assert.ok(!/<script|<foreignObject|\sonload=/i.test(txt),"Suspicious SVG: "+code);
 assert.equal(CARD.flag(code),"./assets/flags/"+code.toLowerCase()+".svg");
 const tripCard=CARD.markup({id:"60000000-0000-4000-8000-000000000001",
  country_code:code,cities:["Ville"],duration_days:1,is_domestic:false},
  COUNTRIES.NAMES[code],"Tourisme","octobre 2026");
 assert.ok(tripCard.includes('<img class="journeyFlag" src="./assets/flags/'+code.toLowerCase()+'.svg"'),
  "The actual trip card must render its local flag: "+code);
 assert.equal((tripCard.match(/class="journeyFlag"/g)||[]).length,1,
  "Exactly one flag icon per trip card: "+code);
}
assert.ok(fs.existsSync(path.join(root,"assets","flags","LICENSE")));
const credit=fs.readFileSync(path.join(root,"assets","CREDITS.md"),"utf8");
assert.match(credit,/MIT/);assert.match(credit,/40 Ko/);
assert.equal(CARD.flag("NZ"),"./assets/flags/nz.svg","New Zealand is now a local SVG");
assert.equal(CARD.flag("JP"),"./assets/flags/jp.svg","Japan is now a local SVG");
assert.equal(CARD.countryArt("NZ"),"","No network request for missing destination art");
assert.equal(CARD.flag("ZZ"),"");assert.equal(CARD.countryArt("ZZ"),"");
assert.equal(CARD.countryArt("FR"),"./assets/countries/fr.svg");
assert.equal(CARD.flag("FR"),"./assets/flags/fr.svg");
const id="60000000-0000-4000-8000-000000000001";
const trip={id,country_code:"FR",cities:["Paris",'<img src=x onerror=alert(1)>'],
 entry_date:"2026-06-01",exit_date:"2026-06-10",duration_days:10,purpose:"tourisme",is_domestic:false,
 cover_media_id:"70000000-0000-4000-8000-000000000001"};
const html=CARD.markup(trip,"France","Tourisme","1 → 10 juin 2026");
assert.ok(html.includes('class="tripOpen'));
assert.ok(html.includes('loading="lazy"'));
assert.ok(html.includes('src="./assets/flags/fr.svg"'));
assert.ok(html.includes('src="./assets/countries/fr.svg"'));
assert.ok(html.includes("France"));
assert.ok(!html.includes("Tourisme"),"Purpose remains in the detail, not the cover");
assert.equal((html.match(/<button\b/g)||[]).length,1,"One button wraps the complete card");
assert.ok(html.indexOf('class="tripOpen journeyLink"')<html.indexOf('class="journeyMedia"'));
assert.ok(html.indexOf('class="journeyMedia"')<html.indexOf('class="journeyContent"'));
assert.match(html,/Ouvrir le récit ›/);
assert.ok(!html.includes("journeyShade"),"The gradient is CSS, on the bottom only");
assert.ok(!html.includes("journeyPhotoCount"),"Private photo badge is added only after media verification");
assert.ok(html.includes('class="journeyCountry"')&&html.includes('class="journeyCities"'));
const shortTrip={...trip,country_code:"GN",title:"Un dimanche à Kassa",cities:["Kassa"],duration_days:1};
const shortCover=require("../travel/trip-album.js").coverHeading(shortTrip,"Guinée");
const memory=CARD.markup(shortTrip,"Guinée","Tourisme","6 déc. 2026",shortCover);
assert.ok(memory.includes('class="journeyCountry">Un dimanche à Kassa</span>'));
assert.ok(memory.includes('class="journeyFooter">6 déc. 2026</span>'));
assert.ok(!memory.includes('class="journeyCities"'));
const extras=CARD.markup({...trip,stops:[{country_code:"CA"}],
 companions:"Aïssatou",airline:"Compagnie fictive",hotel:"Hôtel fictif"},"France","Tourisme","10 → 20 oct. 2026");
for(const secret of ["Aïssatou","Compagnie fictive","Hôtel fictif","1 étape"])
 assert.ok(!extras.includes(secret),"Secondary details not on the cover: "+secret);
const titled=CARD.markup({...trip,title:"Le récit de Paris"},"France","Tourisme","10 → 20 oct. 2026");
assert.match(titled,/class="journeyCountry">Le récit de Paris/);
assert.match(titled,/class="journeyCode">France/);
assert.match(titled,/10 → 20 oct\. 2026 · 10 jours/);
assert.match(CARD.markup({...trip,title:"   "},"France","Tourisme","2026"),/class="journeyCountry">France/);
const htmlInjection=CARD.markup({...trip,title:'<img src=x onerror=alert(1)>'},
 "France","Tourisme","10 → 20 oct. 2026");
assert.ok(!htmlInjection.includes('<img src=x'),"Personal title must be escaped");
assert.ok(htmlInjection.includes('&lt;img src=x onerror=alert(1)&gt;'));
assert.ok(!html.includes('<img src=x'),"Untrusted cities must not become markup");
assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'),"Untrusted cities must be HTML-escaped");
assert.ok(!html.includes("70000000-0000-4000-8000-000000000001"),
  "Private cover ID should not appear in the public HTML");
const fallback=CARD.markup({...trip,country_code:"NZ",cities:["Auckland"]},"Nouvelle-Zélande","Tourisme","juin 2026");
assert.ok(!fallback.includes("journeyBackdrop"),"Unsupported country uses CSS fallback");
assert.ok(fallback.includes('<img class="journeyFlag" src="./assets/flags/nz.svg"'),
 "A country without a local backdrop must still show its local flag");
assert.ok(fallback.includes("Nouvelle-Zélande"),"Country name replaces ISO code on the cover");
const japan=CARD.markup({...trip,country_code:"JP",cities:["Tokyo"]},"Japon","Tourisme","octobre 2026");
assert.ok(japan.includes('<img class="journeyFlag" src="./assets/flags/jp.svg"'),
 "Japan flag must be visible on the actual trip card");
assert.ok(!japan.includes("journeyBackdrop"),"Japan has no WebP backdrop but keeps its flag");
const invalid=CARD.markup({...trip,country_code:"ZZ"},"Pays inconnu","Tourisme","octobre 2026");
assert.ok(!invalid.includes('<img class="journeyFlag"'),"Unknown ISO values must not create image URLs");
const SUPABASE="https://my-stage.supabase.co";
assert.equal(CARD.trustedSignedUrl("https://my-stage.supabase.co/storage/v1/object/sign/media/uid/path.webp?token=TEST",SUPABASE),
 "https://my-stage.supabase.co/storage/v1/object/sign/media/uid/path.webp?token=TEST");
for(const url of [
 "https://evil.example/storage/v1/object/sign/media/uid/x.webp",
 "http://my-stage.supabase.co/storage/v1/object/sign/media/uid/x.webp",
 "https://my-stage.supabase.co/storage/v1/object/public/media/uid/x.webp",
 "data:image/png;base64,AA==","javascript:alert(1)"
])assert.equal(CARD.trustedSignedUrl(url,SUPABASE),"","Untrusted signed URL: "+url);
const index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const js=index.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(js);new vm.Script(js);
assert.ok(index.includes('src="./visual-cards.js"'));
assert.ok(index.includes('href="./visual-cards.css"'));
assert.ok(js.includes('window.BEAM_VISUAL_CARDS.markup('));
assert.ok(js.includes('IntersectionObserver'));
assert.ok(js.includes('.eq("trip_id",tripId).eq("user_id",uid)'),
 "Photo lookup must be scoped to both trip and owner");
assert.ok(js.includes("rows.filter(row=>row.trip_id===tripId&&row.user_id===uid"),
 "Signed images must belong to the requested owner and journey");
assert.ok(js.includes("p.id===coverId")&&js.includes("p.is_favorite===true")&&js.includes("owned[0]"),
 "Priority: chosen cover, favorite, then first owned photo");
assert.ok(js.includes("if(!owned.length)return"),"No photo badge when there is no photo");
assert.ok(js.includes("offlineMode||!navigator.onLine"),"No private media while offline");
assert.ok(js.includes('createSignedUrl(row.storage_path,300)'));
assert.ok(js.includes('trustedSignedUrl(signed.signedUrl,C.supabaseUrl)'));
assert.ok(js.includes('writePhotoRole("cover_media_id")'),"cover selection opens the shared photo-action handler");
assert.ok(js.includes('S.from("trips").update({[field]:selected})'),"photo roles must persist through one owner-scoped update");
assert.ok(js.includes('.eq("id",state.tripId).eq("user_id",user.id)'),"cover update scoped to owner and journey");
assert.ok(js.includes('for(const field of ["cover_media_id","airline_media_id","hotel_media_id"])'),
 "deleting a selected media must reset all three roles in the browser");
assert.ok(!js.includes('https://images.unsplash.com'));
assert.ok(js.includes('FR.count(owned.length,"photo")'),"Owner-verified photo labels");
assert.ok(js.includes("scheduleCoverImages()"),"Visible-card lazy loading");
assert.ok(!js.includes('flagcdn'));
const css=fs.readFileSync(path.join(root,"visual-cards.css"),"utf8");
assert.ok(!/url\s*\(/i.test(css),"Card CSS must never fetch third-party backgrounds");
assert.ok(css.includes("aspect-ratio:4/5"));
assert.ok(css.includes("inset:43% 0 0"),"Gradient remains at bottom");
const pdf=fs.readFileSync(path.join(root,"factual-pdf.js"),"utf8");
assert.ok(!/cover_media_id|storage_path|photo/.test(pdf.split("const FIELDS=")[1].split(";")[0]));
console.log("PASS visual cards: 249 ISO SVG files and card icons incl. JP/NZ, local original SVG, signed URL host, escaped HTML, owner media query, unchanged factual PDF");
