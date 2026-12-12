(function(){
var C=window.imwbdPWA||{};
if(!('serviceWorker' in navigator))return;
if(!C.on){
 navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){var s=r.active&&r.active.scriptURL||'';if(/imwbd-sw\.js|imwbd_pwa=sw/.test(s))r.unregister()})}).catch(function(){});
 return;
}
window.addEventListener('load',function(){navigator.serviceWorker.register(C.sw,{scope:C.scope}).catch(function(){})});
var ev=null;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e;window.imwbdInstallEvent=e;document.dispatchEvent(new Event('imwbd-installable'));if(C.banner)setTimeout(function(){show(false)},4000)});
if(!C.banner)return;

var KEY='imwbd_pwa_x',T=C.t||{},bar=null;
function standalone(){return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true}
function snoozed(){try{var t=parseInt(localStorage.getItem(KEY)||'0',10);return t&&Date.now()-t<7*864e5}catch(e){return false}}
function snooze(){try{localStorage.setItem(KEY,String(Date.now()))}catch(e){}}
function close(){if(bar){bar.classList.remove('show');var b=bar;setTimeout(function(){b.remove()},300);bar=null}}
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML}
function show(ios){
 if(bar||standalone()||snoozed())return;
 bar=document.createElement('div');bar.className='pwa-bar';bar.setAttribute('role','dialog');
 bar.innerHTML='<img src="'+esc(C.icon)+'" alt="" width="40" height="40"><div class="pwa-tx"><b>'+esc(T.title)+'</b>'+(ios?'<span>'+esc(T.ios)+'</span>':'')+'</div>'+
  '<div class="pwa-bt">'+(ios?'':'<button type="button" class="pwa-go">'+esc(T.install)+'</button>')+'<button type="button" class="pwa-no">'+esc(ios?T.ok:T.later)+'</button></div>';
 document.body.appendChild(bar);
 requestAnimationFrame(function(){requestAnimationFrame(function(){if(bar)bar.classList.add('show')})});
 bar.querySelector('.pwa-no').addEventListener('click',function(){snooze();close()});
 var go=bar.querySelector('.pwa-go');
 if(go)go.addEventListener('click',function(){
  if(!ev)return;ev.prompt();
  ev.userChoice.then(function(r){if(r&&r.outcome!=='accepted')snooze();ev=null;close()}).catch(close);
 });
}
window.addEventListener('appinstalled',function(){ev=null;close()});
var ua=navigator.userAgent||'';
if(/iphone|ipad|ipod/i.test(ua)&&/safari/i.test(ua)&&!/crios|fxios|edgios/i.test(ua)&&!standalone()){setTimeout(function(){show(true)},5000)}
})();
