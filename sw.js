/* كلماتي — offline cache. Bump CACHE on every deploy. */
const CACHE = "kalimati-v74";
const CORE = [
  "./", "index.html", "manifest.json", "icon-192.png", "icon-512.png",
  "fonts/cairo-ar.woff2", "fonts/lalezar-ar.woff2", "fonts/lalezar-lat.woff2",
  "audio/silent.mp3", "audio/welcome-ar.mp3", "audio/praise-ar.mp3",
  "audio/praise1-ar.mp3", "audio/praise2-ar.mp3", "audio/praise3-ar.mp3"
];


self.addEventListener("install", function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(CORE); }).catch(function(){}));
});


self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){ if (k !== CACHE) return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});


self.addEventListener("fetch", function(e){
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;


  var isMedia = /\.(mp3|woff2|png)$/.test(url.pathname);
  if (isMedia){
    e.respondWith(caches.open(CACHE).then(function(c){
      return c.match(req).then(function(hit){
        if (hit) return hit;
        return fetch(req).then(function(res){
          if (res && res.status === 200) c.put(req, res.clone());
          return res;
        });
      });
    }));
    return;
  }


  if (req.mode === "navigate" || /\.html$/.test(url.pathname)){
    e.respondWith(
      fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); });
        return res;
      }).catch(function(){
        return caches.match(req).then(function(hit){ return hit || caches.match("index.html"); });
      })
    );
    return;
  }


  e.respondWith(caches.match(req).then(function(hit){ return hit || fetch(req); }));
});

