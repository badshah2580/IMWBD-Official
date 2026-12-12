(function(){
var d=document,h=d.documentElement,b=d.body;
var cfg=window.IMWBD_UI||{};
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var lowEnd=(navigator.deviceMemory&&navigator.deviceMemory<=3)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4&&innerWidth<900)||(navigator.connection&&navigator.connection.saveData);
if(cfg.motion&&!reduce&&!lowEnd){h.classList.add('mo')}
var fine=window.matchMedia&&matchMedia('(hover: hover) and (pointer: fine)').matches;
function $(s,c){return (c||d).querySelector(s)}
function $$(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s))}
function el(t,cls,html){var e=d.createElement(t);if(cls)e.className=cls;if(html)e.innerHTML=html;return e}

/* ---------- images: fade in when loaded ---------- */
$$('.p img,.shp img,.shot img,.slide img,.pph img,.li .t img').forEach(function(img){
  var box=img.parentNode;
  function done(){img.classList.add('ld');if(box)box.classList.add('ok')}
  if(img.complete&&img.naturalWidth){done()}else{img.addEventListener('load',done);img.addEventListener('error',done)}
});
$$('.p,.shp,.shot,.slide,.pph,.li .t').forEach(function(x){if(!x.querySelector('img'))x.classList.add('ok')});

/* ---------- scroll reveal with stagger ---------- */
if(h.classList.contains('mo')&&'IntersectionObserver' in window){
  var groups=['.row:not(.car) > .c','.sims > .sm','.infog > .otl','.ppl > li','.shots > .shot','.lt tr','aside .wg','.share','.lh','.lt-wrap','.hd','.simh h4','.entry','.cap2'];
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -6% 0px',threshold:.06});
  groups.forEach(function(sel){
    var last=null,i=0;
    $$(sel).forEach(function(n){
      var p=n.parentNode;if(p!==last){last=p;i=0}
      n.classList.add('rv');n.style.setProperty('--d',Math.min(i++,10)*0.05+'s');io.observe(n);
    });
  });
}

/* ---------- card tilt + glare (desktop only) ---------- */
if(fine&&h.classList.contains('mo')){
  $$('.c .p').forEach(function(p){
    p.addEventListener('pointermove',function(e){
      var r=p.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      p.style.setProperty('--ry',((x-.5)*10).toFixed(2)+'deg');p.style.setProperty('--rx',((.5-y)*10).toFixed(2)+'deg');
      p.style.setProperty('--gx',(x*100).toFixed(1)+'%');p.style.setProperty('--gy',(y*100).toFixed(1)+'%');
    });
    p.addEventListener('pointerleave',function(){p.style.removeProperty('--rx');p.style.removeProperty('--ry')});
  });
}

/* ---------- poster morph into the movie page (view transitions) ---------- */
d.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('.c a, .sm a');if(!a)return;
  $$('.p').forEach(function(x){x.style.viewTransitionName=''});
  var sp=$('.shp');if(sp)sp.style.viewTransitionName='none';
  var p=a.querySelector('.p');if(p)p.style.viewTransitionName='poster';
},true);
window.addEventListener('pageshow',function(){$$('.p').forEach(function(x){x.style.viewTransitionName=''});var n=$('.nprog');if(n)n.classList.remove('go')});

/* ---------- loading bar on navigation ---------- */
var np=el('div','nprog');b.appendChild(np);
d.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('a[href]');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.button!==0)return;
  if(a.target==='_blank'||a.hasAttribute('download'))return;
  var u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(u.origin!==location.origin||(u.pathname===location.pathname&&u.search===location.search))return;
  np.classList.add('go');
});

/* ---------- header: shadow + hide on scroll down ---------- */
var hd=$('header'),lastY=window.scrollY,mn=$('#mnav'),sf=$('header .search-form');
var rp=null;if(b.classList.contains('single')&&$('.stabs')){rp=el('div','rprog');b.appendChild(rp)}
var top=$('.top'),fab=null,links=$('#links');
if(links){fab=el('a','fab','<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg> '+(cfg.dl||'Download'));fab.href='#links';b.appendChild(fab)}
var linksSeen=false,ticking=false,lastP='';
if(fab&&'IntersectionObserver' in window){new IntersectionObserver(function(es){linksSeen=es[0].isIntersecting||es[0].boundingClientRect.top<0;onScroll()}).observe(links)}
function onScroll(){
  var y=window.scrollY,max=Math.max(1,d.documentElement.scrollHeight-innerHeight),p=Math.min(1,y/max);
  if(hd){
    hd.classList.toggle('sc',y>10);
    var open=(mn&&mn.classList.contains('open'))||(sf&&sf.classList.contains('open'));
    hd.classList.toggle('hid',!open&&y>lastY&&y>260);
  }
  var pv=p.toFixed(3);if(pv!==lastP){lastP=pv;if(rp)rp.style.setProperty('--p',pv);if(top)top.style.setProperty('--p',pv)}
  if(top)top.classList.toggle('show',y>500);
  if(fab){fab.classList.toggle('show',y>350&&!linksSeen)}
  lastY=y;ticking=false;
}
window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(onScroll)}},{passive:true});
onScroll();

/* ---------- ripple on buttons ---------- */
d.addEventListener('pointerdown',function(e){
  if(!h.classList.contains('mo'))return;
  var t=e.target.closest&&e.target.closest('.btn,.dl,.srv button,.contact,.car-btn,.share a,.share button,.fab');if(!t)return;
  var r=t.getBoundingClientRect(),s=Math.max(r.width,r.height),k=el('span','rip');
  k.style.width=k.style.height=s+'px';k.style.left=(e.clientX-r.left-s/2)+'px';k.style.top=(e.clientY-r.top-s/2)+'px';
  t.appendChild(k);setTimeout(function(){k.remove()},650);
});

/* ---------- tabs: sliding ink ---------- */
var tabs=$('.stabs');
if(tabs){
  var ink=el('span','ink');tabs.appendChild(ink);tabs.classList.add('has-ink');
  function moveInk(){var a=$('.stabs a.on');if(!a){ink.style.width='0';return}ink.style.width=a.offsetWidth+'px';ink.style.transform='translateX('+(a.offsetLeft)+'px)'}
  new MutationObserver(moveInk).observe(tabs,{subtree:true,attributes:true,attributeFilter:['class']});
  window.addEventListener('resize',moveInk);moveInk();
}

/* ---------- rating count-up ---------- */
var rb=$('.chip.rate b');
if(rb&&h.classList.contains('mo')){
  var end=parseFloat(rb.textContent);
  if(!isNaN(end)){var t0=null;rb.textContent='0.0';
    requestAnimationFrame(function f(ts){if(!t0)t0=ts;var k=Math.min(1,(ts-t0)/900),e=1-Math.pow(1-k,3);rb.textContent=(end*e).toFixed(1);if(k<1)requestAnimationFrame(f)});}
}

/* ---------- screenshots lightbox ---------- */
var shots=$$('.shot img');
if(shots.length){
  var lb=el('div','lb','<img alt=""><button class="x" aria-label="Close">&times;</button><button class="pv" aria-label="Previous">&#8249;</button><button class="nx" aria-label="Next">&#8250;</button><span class="ct"></span>');
  b.appendChild(lb);var li=$('img',lb),ct=$('.ct',lb),cur=0,sx=0;
  function show(i){cur=(i+shots.length)%shots.length;li.src=shots[cur].currentSrc||shots[cur].src;ct.textContent=(cur+1)+' / '+shots.length}
  function open(i){show(i);lb.classList.add('open');b.style.overflow='hidden'}
  function close(){lb.classList.remove('open');b.style.overflow=''}
  shots.forEach(function(s,i){s.parentNode.addEventListener('click',function(){open(i)})});
  $('.x',lb).addEventListener('click',close);
  $('.pv',lb).addEventListener('click',function(e){e.stopPropagation();show(cur-1)});
  $('.nx',lb).addEventListener('click',function(e){e.stopPropagation();show(cur+1)});
  lb.addEventListener('click',function(e){if(e.target===lb)close()});
  lb.addEventListener('touchstart',function(e){sx=e.touches[0].clientX},{passive:true});
  lb.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>50)show(cur+(dx<0?1:-1))});
  d.addEventListener('keydown',function(e){if(!lb.classList.contains('open'))return;if(e.key==='Escape')close();if(e.key==='ArrowRight')show(cur+1);if(e.key==='ArrowLeft')show(cur-1)});
}

/* ---------- toast + copy link + native share ---------- */
var toastEl=null;
function toast(msg){if(!toastEl){toastEl=el('div','toast');b.appendChild(toastEl)}toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toastEl._t);toastEl._t=setTimeout(function(){toastEl.classList.remove('show')},2200)}
var sh=$('.share');
if(sh){
  var cp=el('button','',(cfg.copy||'Copy link'));cp.type='button';
  cp.addEventListener('click',function(){
    var u=location.href.split('#')[0];
    if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){toast(cfg.copied||'Link copied')})}
    else{var ta=el('textarea');ta.value=u;b.appendChild(ta);ta.select();try{d.execCommand('copy');toast(cfg.copied||'Link copied')}catch(x){}ta.remove()}
  });
  sh.appendChild(cp);
  if(navigator.share){var ns=el('button','',(cfg.share||'Share'));ns.type='button';ns.style.background='var(--red)';ns.addEventListener('click',function(){navigator.share({title:d.title,url:location.href.split('#')[0]}).catch(function(){})});sh.appendChild(ns)}
}

/* ---------- "/" focuses search ---------- */
d.addEventListener('keydown',function(e){
  if(e.key!=='/'||/input|textarea|select/i.test((e.target.tagName||''))||e.target.isContentEditable)return;
  var i=$('header .search-form input');if(!i)return;e.preventDefault();
  if(sf&&getComputedStyle(sf).display==='none'){sf.classList.add('open')}i.focus();
});
})();
