/* كلماتي — offline cache. Bump CACHE on every deploy. */
const CACHE = "kalimati-v104";
const CORE = [
  "./", "index.html", "play.html", "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png",
  "audio-manifest.json",
  "fonts/cairo-ar.woff2", "fonts/lalezar-ar.woff2", "fonts/lalezar-lat.woff2",
  "audio/silent.mp3", "audio/music-loop.mp3", "audio/welcome-ar.mp3", "audio/praise-ar.mp3",
  "audio/praise1-ar.mp3", "audio/praise2-ar.mp3", "audio/praise3-ar.mp3"
];


self.addEventListener("install", function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(CORE); }).catch(function(){}));
});


var warming = false;
function warmAudio(){
  if (warming) return;
  warming = true;
  caches.open(CACHE).then(function(c){
    return c.match("audio-manifest.json").then(function(r){
      return r ? r.json() : fetch("audio-manifest.json").then(function(x){ return x.json(); });
    }).then(function(list){
      var i = 0, CONC = 4;
      function next(){
        if (i >= list.length) return;
        var batch = list.slice(i, i + CONC);
        i += CONC;
        Promise.all(batch.map(function(u){
          return c.match(u).then(function(hit){
            if (hit) return;
            return fetch(u, {cache:"no-store"}).then(function(res){
              if (res && res.status === 200) return c.put(u, res.clone());
            }).catch(function(){});
          });
        })).then(next).catch(function(){});
      }
      next();
    });
  }).catch(function(){}).then(function(){ warming = false; });
}

self.addEventListener("message", function(e){
  if (e.data && e.data.type === "warm-audio") warmAudio();
});


self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){ if (k !== CACHE) return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); }).then(function(){ setTimeout(warmAudio, 3000); })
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

