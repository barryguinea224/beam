// J'y étais PWA — PRIVATE BY DEFAULT.
// Cache only audited public assets; the shell itself never contains private data.
// Never cache Supabase, signed links, personal trips, photos or API responses.
const CACHE_NAME = "beam-travel-shell-v1-20261216-jyetais-v1033-premiere-derniere-fois";
const SCOPE_PATH = "/travel/";
const PUBLIC_SHELL = [
  "./index.html", "./config.js", "./offline-bootstrap.js", "./pwa.js", "./offline-store.js", "./offline-readonly.css",
  // Public legal documents: never any account/session data.
  "./confidentialite.html", "./conditions.html", "./legal.css",
  "./access.js", "./fr-accords.js", "./avatar.js", "./photo-utils.js", "./photo-upload.js", "./trip-detail.js", "./trip-album.js", "./trip-album.css", "./trip-share.js", "./trip-cinema.js", "./trip-film.js", "./trip-film-sound.js", "./trip-film-panel.js", "./trip-premium.css", "./visa-guide.js",
  "./countries.js", "./country-picker.js", "./factual-pdf.js", "./factual-pdf-file.js",
  "./journal-stats.js", "./dashboard-filters.js", "./dashboard-filters.css", "./home-simple.css", "./printable-journal.js", "./family-booklet.js", "./direct-book.js",
  "./visual-cards.js", "./visual-cards.css", "./trip-list.js", "./remember.js", "./year-review.js", "./year-cinema.js", "./passport-art.js", "./passport.js", "./passport.css", "./living-map.js", "./living-map.css", "./trip-list.css", "./photo-sheet.css",
  "./profile-cover.js", "./profile-cover-ui.js", "./profile-cover.css",
  "./flight-connections.js", "./flight-connections.css",
  "./continents.js", "./trip-slideshow.js", "./passport-home.css", "./carnet.css", "./vendor/supabase.umd.js",
  "./loyalty-programs.js", "./loyalty-ui.js", "./loyalty.css", "./account-settings.css",
  "./activity-durations.js", "./activity-duration.css",
  "./trip-stops.js", "./trip-stops.css", "./day-excursions.js", "./trip-lifecycle.js", "./quick-trip.js", "./photo-selection.js", "./quick-trip.css", "./day-excursions.css", "./date-range-picker.js", "./date-range-picker.css",
  "./assets/fonts/Poppins-Regular.woff2", "./assets/fonts/Poppins-Medium.woff2", "./assets/fonts/Poppins-SemiBold.woff2", "./assets/fonts/Poppins-Bold.woff2", "./assets/fonts/OFL.txt",
  "./assets/countries/fr.svg", "./assets/countries/ma.svg", "./assets/countries/gn.svg", "./assets/countries/sa.svg", "./assets/countries/tr.svg", "./assets/countries/sn.svg", "./assets/world-map.svg", "./assets/world-centroids.json", "./assets/stay-airline.svg", "./assets/stay-hotel.svg", "./manifest.webmanifest",
  "./assets/brand/icon-192.png", "./assets/brand/icon-512.png", "./assets/brand/icon-maskable-512.png",
  "./assets/brand/jyetais-logo.svg", "./assets/brand/jyetais-icon.svg",
  // Keep the 30 audited popular SVGs in the offline PUBLIC shell. Other ISO
  // SVGs load from the same origin online; no private data or runtime caching.
  ...["ae","be","bh","ca","cd","cg","ci","cn","de","dz","es","fr","gb","gf","gh","gn","gp","it","ma","ml","mq","mt","pt","re","sa","sg","sl","sn","tr","us"].map(code => "./assets/flags/" + code + ".svg")
];
const SAFE_PATHS = new Set(PUBLIC_SHELL.map(path => new URL(path, self.registration.scope).pathname));

function isPublicShell(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  return url.origin === self.location.origin &&
    url.search === "" && url.hash === "" &&
    url.pathname.startsWith(SCOPE_PATH) &&
    SAFE_PATHS.has(url.pathname);
}

async function deleteTravelCaches() {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith("beam-travel-shell-"))
    .map(name => caches.delete(name)));
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PUBLIC_SHELL.map(path => new URL(path, self.registration.scope).href));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("beam-travel-shell-") &&
      name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type !== "BEAM_CLEAR_PUBLIC_SHELL") return;
  event.waitUntil((async () => {
    try {
      await deleteTravelCaches();
      event.ports?.[0]?.postMessage({type:"BEAM_SHELL_CLEARED"});
    } catch {
      event.ports?.[0]?.postMessage({type:"BEAM_SHELL_CLEAR_FAILED"});
    }
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  // Absolutely no fetch interception for Supabase URLs, cross-origin CDN,
  // private photos, signed URL query strings, POST, or unknown files.
  const url = new URL(request.url);
  // No interception or cache for any external origin, including ididentite.com.
  if (url.origin !== self.location.origin) return;
  // Public visa pages and /visas/fiches.json must bypass this worker entirely.
  if (url.pathname.startsWith("/visas/")) return;
  const isBareHome = request.method === "GET" &&
    url.origin === self.location.origin && url.pathname === SCOPE_PATH &&
    url.search === "" && url.hash === "";
  if (!isPublicShell(request) && !isBareHome) return;

  event.respondWith((async () => {
    if (request.mode === "navigate") {
      try {
        // Network-first for navigation. Do NOT cache the network response.
        // Revalidate with the server (ETag/304 when supported) so an online
        // security update wins without always re-downloading unchanged files.
        return await fetch(request, {cache:"no-cache"});
      } catch {
        // The install-time HTML is a public, data-free shell. Private journeys
        // exist ONLY in the user's 30-day IndexedDB copy, never in CacheStorage.
        const cache = await caches.open(CACHE_NAME);
        if (isBareHome || url.pathname === SCOPE_PATH + "index.html") {
          const shellUrl = new URL("./index.html", self.registration.scope).href;
          const cachedShell = await cache.match(shellUrl, {ignoreSearch:false});
          if (cachedShell) return cachedShell;
        }
        if (url.pathname === SCOPE_PATH + "confidentialite.html" ||
            url.pathname === SCOPE_PATH + "conditions.html") {
          const cachedPublicLegal = await cache.match(request, {ignoreSearch:false});
          if (cachedPublicLegal) return cachedPublicLegal;
        }
        // If the public shell is missing, return a neutral, fresh fallback:
        // app document. Works even after logout purges the shell caches.
        return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#174d3a"><title>J'y étais · Hors ligne</title>
<style>body{margin:0;background:#f7f5ef;color:#17231f;font:17px system-ui,sans-serif}
main{max-width:520px;margin:12vh auto;padding:28px}h1{font:normal 40px Poppins,system-ui,sans-serif;line-height:1.1}
small{color:#174d3a;font-weight:700;letter-spacing:.12em}</style></head>
<body><main><small>J'y étais</small>
<h1>Connexion nécessaire pour consulter votre carnet</h1>
<p>Vos voyages et photos sont privés et indisponibles hors ligne. Reconnectez-vous à Internet pour continuer.</p>
<button onclick="location.reload()">Réessayer</button></main></body></html>`, {
          status:503,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}
        });
      }
    }
    // All public assets are NETWORK-FIRST with HTTP revalidation, even when an older shell is cached.
    // Never add runtime responses to the cache: the only cached data is the
    // vetted public install-time shell, and private requests bypass this SW.
    try {
      return await fetch(request, {cache:"no-cache"});
    } catch {
      const cache = await caches.open(CACHE_NAME);
      const fallback = await cache.match(request, {ignoreSearch:false});
      if (fallback) return fallback;
      return new Response("Ressource indisponible sans connexion.", {
        status:503,
        headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}
      });
    }
  })());
});
