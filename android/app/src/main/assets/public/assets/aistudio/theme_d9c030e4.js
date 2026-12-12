(function(){
document.documentElement.className+=' js';
/* tabs */
function openTab(name){
 document.querySelectorAll('.stabs a').forEach(function(x){x.classList.remove('on')});
 document.querySelectorAll('.tp').forEach(function(x){x.classList.remove('on')});
 var a=document.querySelector('.stabs a[data-tab="'+name+'"]');if(a){a.classList.add('on')}
 var p=document.getElementById('tp-'+name);if(p){p.classList.add('on')}
}
document.querySelectorAll('.stabs a[data-tab]').forEach(function(a){a.addEventListener('click',function(){openTab(a.dataset.tab)})});
if(document.querySelector('.stabs')&&!document.querySelector('.tp.on')){openTab('info')}
document.querySelectorAll('[data-goto]').forEach(function(b){b.addEventListener('click',function(){
 openTab(b.dataset.goto);var t=document.querySelector('.stabs');if(t){t.scrollIntoView({behavior:'smooth',block:'start'})}})});
/* servers */
document.querySelectorAll('.srv button').forEach(function(b){b.addEventListener('click',function(){
 var f=document.querySelector('#tp-watch .pl iframe');if(f){f.referrerPolicy=/youtube\.com|youtube-nocookie\.com|youtu\.be/i.test(b.dataset.src)?'strict-origin-when-cross-origin':'no-referrer';f.src=b.dataset.src}
 document.querySelectorAll('.srv button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');});});
/* mobile menu + back to top */
var t=document.querySelector('.menu-toggle'),mn=document.getElementById('mnav');if(t&&mn){t.addEventListener('click',function(){mn.classList.toggle('open');var s=document.querySelector('header .search-form');if(s){s.classList.remove('open')}})}
var st=document.querySelector('.search-toggle'),sf=document.querySelector('header .search-form');
if(st&&sf){st.addEventListener('click',function(){sf.classList.toggle('open');if(mn){mn.classList.remove('open')}if(sf.classList.contains('open')){var i=sf.querySelector('input');if(i){i.focus()}}})}
var up=document.querySelector('.top');if(up){up.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'})})}
/* featured carousel */
document.querySelectorAll('.car-btn').forEach(function(b){b.addEventListener('click',function(){
 var hd=b.closest('.hd'),car=hd?hd.nextElementSibling:null;if(!car)return;
 car._hold=Date.now()+8000;
 var dir=parseInt(b.dataset.dir,10)||1,c0=car.firstElementChild,gap=parseFloat(getComputedStyle(car).columnGap)||0,cw=c0?c0.offsetWidth+gap:car.clientWidth,pv=Math.max(1,Math.round(car.clientWidth/cw));
 if(dir>0&&car.scrollLeft+car.clientWidth>=car.scrollWidth-4){car.scrollTo({left:0,behavior:'smooth'})}else if(dir<0&&car.scrollLeft<=4){car.scrollTo({left:car.scrollWidth,behavior:'smooth'})}else{car.scrollBy({left:dir*cw*pv,behavior:'smooth'})}})});
/* featured carousel: auto slide one card at a time (pauses on touch, hover, button use, or when off-screen) */
document.querySelectorAll('.row.car').forEach(function(car){
 var vis=true;car._hold=0;
 function go(){var c0=car.firstElementChild;if(!c0||car.scrollWidth-car.clientWidth<=4)return;
  var gap=parseFloat(getComputedStyle(car).columnGap)||0,cw=c0.offsetWidth+gap;
  if(car.scrollLeft+car.clientWidth>=car.scrollWidth-4){car.scrollTo({left:0,behavior:'smooth'})}else{car.scrollBy({left:cw,behavior:'smooth'})}}
 car.addEventListener('touchstart',function(){car._hold=Date.now()+10000},{passive:true});
 if('IntersectionObserver' in window){new IntersectionObserver(function(es){vis=es[0].isIntersecting}).observe(car)}
 setInterval(function(){if(vis&&!document.hidden&&Date.now()>car._hold&&!car.matches(':hover'))go()},3500);
});
/* slider */
var sl=document.querySelector('.slides');
if(sl){
 var slides=sl.querySelectorAll('.slide'),dots=document.querySelector('.dots'),prev=document.querySelector('.sl-prev'),next=document.querySelector('.sl-next');
 function step(){return slides.length?slides[0].offsetWidth+16:300}
 function perView(){return Math.max(1,Math.round(sl.clientWidth/step()))}
 function build(){
  if(!dots)return;dots.innerHTML='';
  var n=Math.max(1,slides.length-perView()+1);
  for(var i=0;i<n;i++){(function(i){var d=document.createElement('i');d.addEventListener('click',function(){sl.scrollTo({left:i*step(),behavior:'smooth'})});dots.appendChild(d)})(i)}
  mark();
 }
 function mark(){
  if(!dots)return;var idx=Math.round(sl.scrollLeft/step());
  dots.querySelectorAll('i').forEach(function(d,i){d.className=i===idx?'on':''});
 }
 if(prev)prev.addEventListener('click',function(){sl.scrollBy({left:-step(),behavior:'smooth'})});
 if(next)next.addEventListener('click',function(){
  if(sl.scrollLeft+sl.clientWidth>=sl.scrollWidth-4){sl.scrollTo({left:0,behavior:'smooth'})}else{sl.scrollBy({left:step(),behavior:'smooth'})}});
 sl.addEventListener('scroll',function(){window.requestAnimationFrame(mark)});
 window.addEventListener('resize',build);build();
 var hold=0,vis=true;
 sl.addEventListener('touchstart',function(){hold=Date.now()+10000},{passive:true});
 if('IntersectionObserver' in window){new IntersectionObserver(function(es){vis=es[0].isIntersecting}).observe(sl)}
 setInterval(function(){if(next&&vis&&Date.now()>hold&&!sl.matches(':hover')){next.click()}},6000);
}
})();
