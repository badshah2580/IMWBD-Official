/* IMWBD service worker (version __VER__) */
var V='imwbd-__VER__',PAGES=V+'-pages',ASSETS=V+'-assets',IMGS=V+'-img',OFFLINE=__OFFLINE__;
self.addEventListener('install',function(e){
 e.waitUntil(caches.open(PAGES).then(function(c){return c.add(new Request(OFFLINE,{cache:'reload'}))}).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){
 e.waitUntil((async function(){
  var ks=await caches.keys();
  await Promise.all(ks.filter(function(k){return k.indexOf('imwbd-')===0&&k.indexOf(V)!==0}).map(function(k){return caches.delete(k)}));
  if(self.registration.navigationPreload){try{await self.registration.navigationPreload.enable()}catch(x){}}
  await self.clients.claim();
 })());
});
function trim(c,max){return c.keys().then(function(ks){if(ks.length>max)return c.delete(ks[0]).then(function(){return trim(c,max)})})}
function ok(res){return res&&(res.ok||res.type==='opaque')}
function swr(req,name,max){
 return caches.open(name).then(function(c){
  return c.match(req).then(function(hit){
   var net=fetch(req).then(function(res){if(ok(res)){c.put(req,res.clone());trim(c,max)}return res}).catch(function(){return hit});
   return hit||net;
  });
 });
}
function cacheFirst(req,name,max){
 return caches.open(name).then(function(c){
  return c.match(req).then(function(hit){
   if(hit)return hit;
   return fetch(req).then(function(res){if(ok(res)){c.put(req,res.clone());trim(c,max)}return res});
  });
 });
}
function nav(e){
 var req=e.request;
 return caches.open(PAGES).then(function(c){
  return c.match(req).then(function(hit){
   var net=(async function(){
    var res=(await e.preloadResponse)||(await fetch(req));
    if(res&&res.ok&&!res.redirected&&res.headers.get('X-Imwbd-Cache')==='1'){c.put(req,res.clone());trim(c,30)}
    return res;
   })();
   if(!hit)return net.catch(function(){return c.match(OFFLINE)});
   /* a copy exists: if the network is slow (weak signal) show the copy after 5 seconds */
   return Promise.race([net,new Promise(function(r){setTimeout(function(){r(hit)},5000)})]).catch(function(){return hit});
  });
 });
}
self.addEventListener('fetch',function(e){
 var r=e.request;
 if(r.method!=='GET')return;
 var u=new URL(r.url);
 if(u.origin===location.origin){
  if(/\/(wp-admin|wp-login\.php|wp-json|wp-cron\.php|control-center|xmlrpc\.php)/.test(u.pathname)||u.pathname.indexOf('admin-ajax')>-1||u.searchParams.has('imwbd_cc')||u.searchParams.has('preview')||u.searchParams.has('imwbd_pwa'))return;
  if(/imwbd-sw\.js$|manifest\.webmanifest$/.test(u.pathname))return;
 }
 if(r.mode==='navigate'){e.respondWith(nav(e));return}
 if(u.origin===location.origin&&/\.(css|js|woff2?|ttf|svg|png|jpe?g|webp|gif|ico)$/i.test(u.pathname)){e.respondWith(swr(r,ASSETS,150));return}
 if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){e.respondWith(swr(r,ASSETS,150));return}
 if(r.destination==='image'){e.respondWith(cacheFirst(r,IMGS,100))}
});
