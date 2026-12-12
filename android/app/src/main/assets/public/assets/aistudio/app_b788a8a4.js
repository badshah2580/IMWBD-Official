(function(){
var C=window.imwbdApp||{},T=C.t||{};
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
/* star picker */
var rating=0,pick=$$('.ap-pick button');
pick.forEach(function(b){b.addEventListener('click',function(){rating=parseInt(b.getAttribute('data-v'),10);pick.forEach(function(x){x.classList.toggle('on',parseInt(x.getAttribute('data-v'),10)<=rating)})})});
/* send a rating */
var send=$('#ap-send'),msg=$('#ap-msg');
function say(t,ok){msg.textContent=t;msg.className='ap-msg '+(ok?'ok':'err')}
if(send)send.addEventListener('click',function(){
	if(!rating)return say(T.pickStar,false);
	var name=$('#ap-name').value.trim();if(!name)return say(T.name,false);
	var fd=new FormData();fd.append('action','imwbd_app_review');fd.append('rating',rating);fd.append('name',name);fd.append('review',$('#ap-text').value);fd.append('website',$('#ap-hp').value);
	send.disabled=true;say(T.sending,true);
	fetch(C.ajax,{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
		send.disabled=false;
		if(j&&j.success){say(j.data.msg,true);$('#ap-name').value='';$('#ap-text').value='';rating=0;pick.forEach(function(x){x.classList.remove('on')})}
		else say((j&&j.data&&j.data.msg)||T.fail,false);
	}).catch(function(){send.disabled=false;say(T.fail,false)});
});
/* sort reviews */
var box=$('#ap-rvs');
$$('.ap-tabs button').forEach(function(b){b.addEventListener('click',function(){
	$$('.ap-tabs button').forEach(function(x){x.classList.toggle('on',x===b)});
	var k=b.getAttribute('data-s'),items=$$('.ap-rv',box);
	items.sort(function(a,c){var ar=+a.getAttribute('data-r'),cr=+c.getAttribute('data-r'),at=+a.getAttribute('data-t'),ct=+c.getAttribute('data-t');
		return k==='hi'?(cr-ar||ct-at):k==='lo'?(ar-cr||ct-at):(ct-at)});
	items.forEach(function(i){box.appendChild(i)});
})});
/* install the web app (PWA) from this page when the browser allows it */
var wrap=$('#ap-pwa'),btn=$('#ap-pwa-btn');
function standalone(){return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true}
function ready(){if(wrap&&!standalone())wrap.hidden=false}
if(window.imwbdInstallEvent)ready();
document.addEventListener('imwbd-installable',ready);
if(btn)btn.addEventListener('click',function(){
	var e=window.imwbdInstallEvent;if(!e)return;
	e.prompt();e.userChoice.then(function(){window.imwbdInstallEvent=null;wrap.hidden=true}).catch(function(){});
});
})();
