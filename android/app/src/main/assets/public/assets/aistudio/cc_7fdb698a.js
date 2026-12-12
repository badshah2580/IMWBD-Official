(function(){
'use strict';
var C=window.CC,root=document.getElementById('cc');
var IC={
 dash:'<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
 imp:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
 mov:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4"/>',
 tv:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 2l4 4 4-4"/>',
 set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
 site:'<path d="M3 12l9-9 9 9M5 10v10h14V10"/>',
 wp:'<circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
 star:'<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
 slide:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M10 9l5 3-5 3z"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 up:'<path d="M12 19V5M5 12l7-7 7 7"/>',
 dl:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
 ani:'<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9zM6 14l.7 1.6L8.3 16l-1.6.7L6 18.3l-.7-1.6L3.7 16l1.6-.4z"/>'
};
function ic(n,s){return '<svg width="'+(s||18)+'" height="'+(s||18)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+IC[n]+'</svg>'}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function $(s,c){return (c||root).querySelector(s)}
function $$(s,c){return Array.prototype.slice.call((c||root).querySelectorAll(s))}
function api(op,data,file){
 var f=new FormData();f.append('action','imwbd_cc');f.append('nonce',C.nonce);f.append('op',op);f.append('data',JSON.stringify(data||{}));
 if(file)f.append('file',file);
 return fetch(C.ajax,{method:'POST',body:f,credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
  if(!j||!j.success){var e=new Error(j&&j.data&&j.data.msg?j.data.msg:'Error');e.data=j&&j.data;throw e}return j.data});
}
var tEl;function toast(m,er){if(!tEl){tEl=document.createElement('div');tEl.className='toast';document.body.appendChild(tEl)}tEl.textContent=m;tEl.className='toast show'+(er?' er':'');clearTimeout(tEl._t);tEl._t=setTimeout(function(){tEl.className='toast'+(er?' er':'')},2600)}
var dirty=false;window.addEventListener('beforeunload',function(e){if(dirty){e.preventDefault();e.returnValue=''}});

/* ---------- shell ---------- */
var NAV=[['dash','dash','Dashboard'],['import','imp','Import'],['list/movies','mov','Movies'],['list/tvshows','tv','Series'],['list/anime','ani','Anime']];
if(C.canOpts)NAV.push(['settings','set','Settings']);
root.innerHTML='<div class="app"><aside class="side"><div class="brand"><i>'+ic('set',17)+'</i><div>Control Center<small>'+esc(C.site)+'</small></div></div><nav class="nav">'+
 NAV.map(function(n){return '<a href="#'+n[0]+'" data-r="'+n[0]+'">'+ic(n[1])+n[2]+'</a>'}).join('')+
 '<div class="sep"></div><a href="'+esc(C.home)+'">'+ic('site')+'View site</a><a href="'+esc(C.admin)+'">'+ic('wp')+'WP Admin</a></nav>'+
 '<div class="who">Logged in as<b>'+esc(C.user)+'</b></div></aside><main class="main" id="v"></main></div>'+
 '<nav class="mnav">'+NAV.map(function(n){return '<a href="#'+n[0]+'" data-r="'+n[0]+'">'+ic(n[1],20)+n[2]+'</a>'}).join('')+'<a href="'+esc(C.home)+'">'+ic('site',20)+'Site</a></nav>';
var V=$('#v');

function route(){
 var h=location.hash.replace(/^#/,'')||'dash',p=h.split('/');
 $$('[data-r]').forEach(function(a){var r=a.getAttribute('data-r');a.classList.toggle('on',h===r||(p[0]==='edit'||p[0]==='new')&&r==='list/'+(curType||'movies')||h.indexOf(r+'/')===0)});
 V.oninput=null;V.onclick=null;lastHash=location.hash;
 V.className='main view';void V.offsetWidth;
 window.scrollTo(0,0);
 if(p[0]==='dash')return dash();
 if(p[0]==='import')return imp();
 if(p[0]==='list')return list(p[1]==='tvshows'?'tvshows':p[1]==='anime'?'anime':'movies');
 if(p[0]==='edit')return edit(parseInt(p[1],10)||0);
 if(p[0]==='new')return edit(0,p[1]==='tvshows'?'tvshows':'movies',p[2]==='anime');
 if(p[0]==='settings'&&C.canOpts)return settings();
 dash();
}
var lastHash=location.hash;
window.addEventListener('hashchange',function(){if(dirty&&!confirm('You have unsaved changes. Leave anyway?')){history.replaceState(null,'',lastHash||'#dash');return}dirty=false;route()});
var curType='movies';
function loading(){V.innerHTML='<div class="spin"></div>'}
function fail(e){V.innerHTML='<div class="card empty">'+esc(e.message)+'</div>'}
function keyNote(){return C.hasKey?'':'<div class="note">TMDB key is missing, so import will not work. '+(C.canOpts?'<a href="#settings">Add it in Settings</a>.':'Ask an admin to add it.')+'</div>'}
function tName(t){return t==='tvshows'?'Series':'Movie'}
function stBadge(s){return s==='publish'?'<span class="bdg pub">Published</span>':'<span class="bdg dr">'+(s==='draft'?'Draft':esc(s))+'</span>'}

/* ---------- item row ---------- */
function row(it){
 return '<div class="it" data-id="'+it.id+'">'+(it.thumb?'<img src="'+esc(it.thumb)+'" alt="" loading="lazy">':'<div class="ph"></div>')+
 '<div class="t"><b>'+esc(it.title)+'</b><small>'+stBadge(it.status)+' <span>'+tName(it.type)+'</span>'+(it.year?'<span>'+esc(it.year)+'</span>':'')+(it.rating?'<span>&#9733; '+esc(it.rating)+'</span>':'')+
 (it.links?'<span>'+it.links+' links</span>':'<span class="bdg no">No links</span>')+'</small></div>'+
 '<div class="act"><button class="ico'+(it.slider?' on':'')+'" data-a="slider" title="Show in slider">'+ic('slide',16)+'</button>'+
 '<button class="ico'+(it.featured?' on':'')+'" data-a="featured" title="Featured">'+ic('star',16)+'</button>'+
 '<a class="ico" href="'+esc(it.link)+'" target="_blank" title="View">'+ic('eye',16)+'</a>'+
 '<a class="btn sm" href="#edit/'+it.id+'">'+ic('edit',15)+'Edit</a>'+
 (it.status==='publish'?'<button class="btn sm ghost" data-a="draft">Unpublish</button>':(C.canPub?'<button class="btn sm pri" data-a="publish">Publish</button>':''))+
 '<button class="ico" data-a="trash" title="Move to trash">'+ic('trash',16)+'</button></div></div>';
}
function bindRows(box,onChange){
 box.addEventListener('click',function(e){
  var b=e.target.closest('[data-a]');if(!b)return;var r=b.closest('.it'),id=+r.getAttribute('data-id'),a=b.getAttribute('data-a'),pr;
  if(a==='trash'){if(!confirm('Move this to trash?'))return;pr=api('trash',{id:id}).then(function(){r.style.opacity='.3';r.remove();toast('Moved to trash');onChange&&onChange()})}
  else if(a==='slider'||a==='featured'){pr=api('flag',{id:id,key:a,val:!b.classList.contains('on')}).then(function(it){r.outerHTML=row(it);toast(a==='slider'?(it.slider?'Added to slider':'Removed from slider'):(it.featured?'Marked featured':'Removed from featured'))})}
  else{pr=api('status',{id:id,status:a}).then(function(it){r.outerHTML=row(it);toast(a==='publish'?'Published':'Moved to drafts')})}
  b.disabled=true;pr.catch(function(er){b.disabled=false;toast(er.message,1)});
 });
}

/* ---------- dashboard ---------- */
function dash(){
 loading();
 api('stats').then(function(d){
  C.hasKey=d.hasKey;var m=d.counts.movies,t=d.counts.tvshows,an=d.counts.anime||{publish:0,draft:0};
  V.innerHTML='<div class="top"><div><h1>Hi, '+esc(C.user)+'</h1><p>Everything about your site in one place.</p></div></div>'+keyNote()+
  '<div class="stats"><div class="stat"><b>'+m.publish+'</b><span>Movies live</span></div><div class="stat"><b>'+t.publish+'</b><span>Series live</span></div><div class="stat"><b>'+an.publish+'</b><span>Anime live</span></div>'+
  '<div class="stat"><b>'+(m.draft+t.draft)+'</b><span>Drafts waiting</span></div><div class="stat"><b>'+d.nolinks+'</b><span>Live without download links</span></div></div>'+
  '<div class="quick"><a class="btn pri" href="#import">'+ic('imp')+'Import from TMDB / IMDb</a><a class="btn" href="#new/movies">'+ic('plus')+'Add movie</a><a class="btn" href="#new/tvshows">'+ic('plus')+'Add series</a><a class="btn" href="#new/tvshows/anime">'+ic('plus')+'Add anime series</a><a class="btn" href="#new/movies/anime">'+ic('plus')+'Add anime movie</a></div>'+
  '<div class="card"><h3>Auto categories <span>put every movie and series into the right menu categories</span></h3><div class="bar" style="margin:0"><button class="btn pri" id="frecat">Auto-categorize all</button></div><div class="note" id="frm" style="display:none;margin-top:10px"></div></div>'+
  '<div class="card"><h3>Auto download links <span>fetch links from the source site for every item that has none</span></h3><div class="bar" style="margin:0"><button class="btn pri" id="fbulk">Fetch links for all without links</button></div><div class="note" id="fbm" style="display:none;margin-top:10px"></div></div>'+
  '<div class="card"><h3>Source sites: new uploads <span>check the last 3 days (movies, series, anime) from all sources and auto upload what you do not have</span></h3><div class="bar" style="margin:0"><button class="btn pri" id="srbtn">Check last 3 days &amp; auto upload</button></div><div class="note" id="srlog" style="display:none;margin-top:10px;max-height:300px;overflow:auto"></div></div>'+
  '<div class="card"><h3>Recently added</h3><div class="list" id="rec">'+(d.recent.length?d.recent.map(row).join(''):'<div class="empty">Nothing yet. Start with Import.</div>')+'</div></div>';
  bindRows($('#rec'));
  var fr=$('#frecat');if(fr)fr.addEventListener('click',function(){
   var b=this,log=$('#frm');log.style.display='block';log.textContent='Working...';b.disabled=true;
   (function step(o){api('recat_bulk',{offset:o}).then(function(r){
    log.textContent=r.next+' items checked';
    if(r.done){b.disabled=false;toast('Done: '+r.next+' items categorized');if(r.counts){var c=r.counts;log.textContent=r.next+' items checked | Dual Audio: '+c['Dual Audio']+', Hindi Dubbed: '+c['Hindi Dubbed']+', HEVC: '+c['HEVC Collection']+', Top 250: '+c['IMDb Top 250 Movies']}}else{step(r.next)}
   }).catch(function(er){b.disabled=false;toast(er.message,1)})})(0);
  });
  var sb=$('#srbtn');if(sb)sb.addEventListener('click',function(){
   var b=this,log=$('#srlog'),ok=0,ex=0,bad=0,dr=0,i=0,items=[],fl=[],dl=[];log.style.display='block';log.textContent='Checking source site...';b.disabled=true;
   function end(){b.disabled=false;log.textContent='Done: '+ok+' uploaded, '+dr+' saved as draft (not on TMDB, details taken from the source site), '+ex+' already had, '+bad+' failed'+(dl.length?'\n\nDrafts - check the details and poster, then publish:\n'+dl.join('\n'):'')+(fl.length?'\n\nFailed:\n'+fl.join('\n'):'');log.style.whiteSpace='pre-wrap';toast('Done: '+ok+' uploaded')}
   api('sr_list').then(function(r){items=r.items;var nt=(r.notes||[]).join(' | ');if(!items.length){b.disabled=false;log.textContent='Nothing new found. '+nt;return}log.textContent=nt;
    (function step(){
     if(i>=items.length)return end();
     var it=items[i++];log.textContent=i+'/'+items.length+' '+(it.type==='tvshows'?'[Series] ':'')+(it.anime?'[Anime] ':'')+it.ref+' | '+ok+' uploaded, '+dr+' drafts, '+ex+' had, '+bad+' failed';
     api('sr_import',{ref:it.ref,type:it.type,anime:it.anime,src:it.src,url:it.url||''}).then(function(x){if(x.state==='ok')ok++;else if(x.state==='draft'){dr++;dl.push(x.title+' (#'+x.id+') - from source: '+(x.got||'title only'))}else if(x.state==='exists')ex++;else{bad++;fl.push(it.ref+' <- '+it.src+' => '+(x.msg||'failed'))}step()}).catch(function(e){bad++;fl.push(it.ref+' => '+e.message);step()});
    })();
   }).catch(function(er){b.disabled=false;log.textContent=er.message;toast(er.message,1)});
  });
  var fb=$('#fbulk');if(fb)fb.addEventListener('click',function(){
   var b=this,done=[],ok=0,bad=0,last='',log=$('#fbm');log.style.display='block';log.textContent='Working...';b.disabled=true;
   (function step(){
    api('fetch_bulk',{done:done}).then(function(r){
     r.tried.forEach(function(i){done.push(i)});
     r.results.forEach(function(x){if(x.ok)ok++;else{bad++;last=x.title+': '+String(x.msg).slice(0,200)}});
     log.textContent=ok+' done, '+bad+' failed, '+r.remaining+' left';
     if(r.tried.length&&r.remaining>0){step()}else{b.disabled=false;toast('Finished: '+ok+' done, '+bad+' failed');if(bad)log.textContent+=' | Last error - '+last}
    }).catch(function(er){b.disabled=false;toast(er.message,1)});
   })();
  });
 }).catch(fail);
}

/* ---------- import ---------- */
function imp(){
 V.innerHTML='<div class="top"><div><h1>Import</h1><p>Search by name, or paste IMDb / TMDB IDs and links.</p></div>'+
 '<div style="display:flex;gap:14px;align-items:center"><label class="chk"><input type="checkbox" id="ian">Anime</label><select class="in" id="ist" style="width:auto">'+(C.canPub?'<option value="publish">Publish right away</option>':'')+'<option value="draft" selected>Save as draft</option></select></div></div>'+keyNote()+
 '<div class="card"><h3>Search by title <span>add the year like "Inception (2010)" for exact match</span></h3>'+
 '<form class="bar" id="sf"><input class="in" id="sq" placeholder="Movie or series name" required><select class="in" id="stp" style="width:auto;flex:none"><option value="movies">Movie</option><option value="tvshows">Series</option></select><button class="btn pri">Search</button></form><div id="sr"></div></div>'+
 '<div class="card"><h3>Bulk import <span>one per line, any amount; they import one by one</span></h3>'+
 '<textarea class="in" id="bk" rows="7" placeholder="tt4154796&#10;https://www.imdb.com/title/tt1375666/&#10;https://www.themoviedb.org/tv/92749&#10;299534"></textarea>'+
 '<div class="bar" style="margin-top:12px"><span style="align-self:center;color:var(--mut);font-size:13px">Plain TMDB numbers are</span><select class="in" id="btp" style="width:auto"><option value="movies">Movies</option><option value="tvshows">Series</option></select><button class="btn pri" id="bgo">'+ic('dl')+'Import all</button><button class="btn" id="bstop" style="display:none">Stop</button></div>'+
 '<div class="prog" id="bp" style="display:none"><i></i></div><div class="log" id="bl"></div></div>';
 var st=function(){return $('#ist').value},an=function(){return $('#ian').checked?1:0};
 $('#sf').addEventListener('submit',function(e){
  e.preventDefault();var q=$('#sq').value.trim(),tp=$('#stp').value,box=$('#sr');if(!q)return;
  box.innerHTML='<div class="spin"></div>';
  api('tmdb_search',{q:q,type:tp}).then(function(rs){
   if(!rs.length){box.innerHTML='<div class="empty">No results.</div>';return}
   box.innerHTML='<div class="res">'+rs.map(function(r){
    return '<div class="rc"><div class="pi" style="background-image:url(\''+esc(r.poster)+'\')"></div><div class="bd"><b>'+esc(r.title)+'</b><small>'+esc(r.year)+'</small>'+
    (r.have?'<a class="btn sm" href="#edit/'+r.have+'">Imported - edit</a>':'<button class="btn sm pri" data-t="'+r.tmdb+'">Import</button>')+'</div></div>'}).join('')+'</div>';
  }).catch(function(er){box.innerHTML='<div class="empty">'+esc(er.message)+'</div>'});
 });
 $('#sr').addEventListener('click',function(e){
  var b=e.target.closest('[data-t]');if(!b)return;b.disabled=true;b.textContent='Importing...';
  api('import',{ref:b.getAttribute('data-t'),type:$('#stp').value,status:st(),anime:an()}).then(function(it){
   b.outerHTML='<a class="btn sm" href="#edit/'+it.id+'">Done - edit</a>';toast('Imported: '+it.title)
  }).catch(function(er){b.disabled=false;b.textContent='Import';toast(er.message,1)});
 });
 var stop=false;
 $('#bstop').addEventListener('click',function(){stop=true});
 $('#bgo').addEventListener('click',function(){
  var lines=$('#bk').value.split(/\n/).map(function(s){return s.trim()}).filter(Boolean),tp=$('#btp').value,s=st(),i=0,ok=0,go=$('#bgo'),bar=$('#bp'),lg=$('#bl');
  if(!lines.length)return;stop=false;go.disabled=true;$('#bstop').style.display='';bar.style.display='';lg.innerHTML='';
  function next(){
   bar.firstChild.style.width=(i/lines.length*100)+'%';
   if(i>=lines.length||stop){go.disabled=false;$('#bstop').style.display='none';toast((stop?'Stopped. ':'Finished. ')+ok+' imported');return}
   var ref=lines[i++],d=document.createElement('div');d.innerHTML='<span>'+esc(ref)+'</span><span>...</span>';lg.prepend(d);
   api('import',{ref:ref,type:tp,status:s,anime:an()}).then(function(it){ok++;d.className='ok';d.innerHTML='<span>'+esc(it.title)+'</span><a href="#edit/'+it.id+'">Edit</a>'})
   .catch(function(er){var ex=er.data&&er.data.existing;d.className=ex?'sk':'er';d.innerHTML='<span>'+esc(ref)+': '+esc(er.message)+'</span>'+(ex?'<a href="#edit/'+ex.id+'">'+esc(ex.title)+'</a>':'')})
   .then(next);
  }
  next();
 });
}

/* ---------- list ---------- */
function list(type){
 curType=type;var page=1;
 V.innerHTML='<div class="top"><div><h1>'+(type==='anime'?'Anime':type==='tvshows'?'Series':'Movies')+'</h1><p id="lc">&nbsp;</p></div>'+(type==='anime'?'<div class="quick" style="margin:0"><a class="btn pri" href="#new/tvshows/anime">'+ic('plus')+'Add series</a><a class="btn" href="#new/movies/anime">'+ic('plus')+'Add movie</a></div>':'<a class="btn pri" href="#new/'+type+'">'+ic('plus')+'Add '+(type==='tvshows'?'series':'movie')+'</a>')+'</div>'+
 '<div class="bar"><input class="in" id="ls" placeholder="Search titles">'+(type==='anime'?'<select class="in" id="lsub" style="width:auto;flex:none"><option value="">Series + movies</option><option value="series">Series only</option><option value="movies">Movies only</option></select>':'')+'<select class="in" id="lst" style="width:auto;flex:none"><option value="">All</option><option value="publish">Published</option><option value="draft">Drafts</option></select>'+
 '<select class="in" id="lfl" style="width:auto;flex:none"><option value="">Any</option><option value="slider">In slider</option><option value="featured">Featured</option></select></div>'+
 '<div class="card" style="padding:8px 16px"><div class="list" id="ll"></div></div><div class="pager" id="lp"></div>';
 var box=$('#ll'),tm;
 function load(){
  box.innerHTML='<div class="spin"></div>';
  api('list',{type:type,sub:$('#lsub')?$('#lsub').value:'',s:$('#ls').value.trim(),status:$('#lst').value,flag:$('#lfl').value,page:page}).then(function(d){
   $('#lc').textContent=d.total+' total';
   box.innerHTML=d.items.length?d.items.map(row).join(''):'<div class="empty">Nothing found.</div>';
   $('#lp').innerHTML=d.pages>1?'<button class="btn sm" '+(page<=1?'disabled':'')+' data-p="-1">Prev</button><span>Page '+page+' of '+d.pages+'</span><button class="btn sm" '+(page>=d.pages?'disabled':'')+' data-p="1">Next</button>':'';
  }).catch(function(er){box.innerHTML='<div class="empty">'+esc(er.message)+'</div>'});
 }
 bindRows(box);
 $('#ls').addEventListener('input',function(){clearTimeout(tm);tm=setTimeout(function(){page=1;load()},350)});
 $('#lst').addEventListener('change',function(){page=1;load()});if($('#lsub'))$('#lsub').addEventListener('change',function(){page=1;load()});$('#lfl').addEventListener('change',function(){page=1;load()});
 $('#lp').addEventListener('click',function(e){var b=e.target.closest('[data-p]');if(!b)return;page+=+b.getAttribute('data-p');load();window.scrollTo(0,0)});
 load();
}

/* ---------- editor ---------- */
var COLS={
 servers:[['name','Server name'],['url','Embed URL (https://...)']],
 links:[['label','Link name'],['url','URL (https://...)'],['quality','Quality'],['lang','Language'],['size','Size']],
 people:[['name','Name'],['role','Character / job'],['url','Photo URL'],['grp','Director or Cast']]
};
function repHtml(k,rows){return '<div class="rep" data-rep="'+k+'">'+(rows||[]).map(function(r){return rrHtml(k,r)}).join('')+'</div><button type="button" class="btn sm" data-add="'+k+'" style="margin-top:8px">'+ic('plus',15)+'Add row</button>'}
function rrHtml(k,r){r=r||{};return '<div class="rr" style="--n:'+COLS[k].length+'">'+COLS[k].map(function(c){return '<input class="in" data-c="'+c[0]+'" placeholder="'+esc(c[1])+'" value="'+esc(r[c[0]]||'')+'">'}).join('')+'<button type="button" class="ico" data-del title="Remove">'+ic('x',15)+'</button></div>'}
function repVal(k){return $$('[data-rep="'+k+'"] .rr').map(function(rr){var o={};$$('[data-c]',rr).forEach(function(i){o[i.getAttribute('data-c')]=i.value.trim()});return o})}
function tagBox(k,vals,sugg){
 return '<div class="tags" data-tags="'+k+'">'+(vals||[]).map(function(v){return '<span data-v="'+esc(v)+'">'+esc(v)+'<button type="button" data-rm>&times;</button></span>'}).join('')+
 '<input list="dl-'+k+'" placeholder="Type and press Enter"></div><datalist id="dl-'+k+'">'+(sugg||[]).map(function(s){return '<option value="'+esc(s)+'">'}).join('')+'</datalist>';
}
function tagVal(k){return $$('[data-tags="'+k+'"] span').map(function(s){return s.getAttribute('data-v')})}
function addTag(box,v){v=v.trim().replace(/,$/,'');if(!v||tagValBox(box).indexOf(v)>-1)return;var s=document.createElement('span');s.setAttribute('data-v',v);s.innerHTML=esc(v)+'<button type="button" data-rm>&times;</button>';box.insertBefore(s,box.querySelector('input'));dirty=true}
function tagValBox(box){return $$('span',box).map(function(s){return s.getAttribute('data-v')})}

function edit(id,type,anime){
 loading();
 var pTerms=api('terms'),pItem=id?api('get',{id:id}):Promise.resolve({id:0,type:type,status:'draft',title:'',content:'',thumb:'',thumb_id:0,meta:{},servers:[],links:[],people:[],genres:anime?['Anime']:[],cats:[],slider:false,featured:false});
 Promise.all([pItem,pTerms]).then(function(r){renderEdit(r[0],r[1])}).catch(fail);
}
function fld(k,l,v,ph,full){return '<label class="f'+(full?' full':'')+'"><span>'+l+'</span><input class="in" data-m="'+k+'" value="'+esc(v||'')+'" placeholder="'+esc(ph||'')+'"></label>'}
function renderEdit(d,terms){
 curType=d.type;dirty=false;var m=d.meta||{},thumbId=null,posterUrl='';
 var isAn=(d.genres||[]).concat(d.cats||[]).some(function(x){return String(x).toLowerCase()==='anime'});
 $$('[data-r]').forEach(function(a){a.classList.toggle('on',a.getAttribute('data-r')==='list/'+d.type)});
 V.innerHTML='<div class="top"><div><h1>'+(d.id?'Edit '+tName(d.type).toLowerCase():'New '+tName(d.type).toLowerCase())+'</h1><p>'+(d.id?stBadge(d.status)+' &nbsp;<a href="'+esc(d.link)+'" target="_blank" style="text-decoration:underline">View on site</a>':'Fill it in by hand, or fetch everything from TMDB first.')+'</p></div>'+
 '<a class="btn ghost" href="#list/'+d.type+'">Back to list</a></div>'+
 '<div class="card"><h3>Fetch from TMDB / IMDb <span>fills title, description, poster, details, cast, trailer, screenshots - servers and links stay</span></h3>'+
 '<div class="bar" style="margin:0"><input class="in" id="fr" placeholder="tt1375666, TMDB ID / link, or a title" value="'+esc(m.imdb_id||'')+'"><button class="btn pri" id="fgo">Fetch and fill</button></div></div>'+
 '<div class="edit" style="margin-top:16px"><div class="pst"><div class="poster" id="pv">'+(d.thumb?'<img src="'+esc(d.thumb)+'" alt="">':'No poster')+'</div>'+
 '<div style="display:flex;flex-direction:column;gap:8px">'+(C.canUp?'<label class="btn sm" style="cursor:pointer">'+ic('up',15)+'Upload poster<input type="file" accept="image/*" id="pf" hidden></label>':'')+
 '<input class="in" id="pu" placeholder="or paste poster image URL">'+(d.thumb?'<button type="button" class="btn sm ghost" id="prm">Remove poster</button>':'')+'</div></div>'+
 '<div><div class="card"><h3>Basics</h3><div class="grid two">'+
 '<label class="f full"><span>Title</span><input class="in" id="et" value="'+esc(d.title)+'" required></label>'+
 '<label class="f full"><span>Description</span><textarea class="in" id="ec" rows="5">'+esc(d.content)+'</textarea></label>'+
 '<label class="f"><span>Status</span><select class="in" id="es">'+(C.canPub?'<option value="publish"'+(d.status==='publish'?' selected':'')+'>Published</option>':'')+'<option value="draft"'+(d.status!=='publish'?' selected':'')+'>Draft</option></select></label>'+
 '<div style="display:flex;gap:18px;align-items:end;flex-wrap:wrap"><label class="chk"><input type="checkbox" id="esl"'+(d.slider?' checked':'')+'>In slider</label><label class="chk"><input type="checkbox" id="ean"'+(isAn?' checked':'')+'>Anime</label><label class="chk"><input type="checkbox" id="efe"'+(d.featured?' checked':'')+'>Featured</label></div>'+
 '</div></div>'+
 '<div class="card"><h3>Details</h3><div class="grid">'+fld('quality','Quality badge',m.quality,'Dual Audio ORG')+fld('rating','Rating',m.rating,'7.8')+fld('year','Year',m.year,'2024')+
 fld('runtime','Runtime (min)',m.runtime,'148')+fld('language','Language',m.language,'Hindi, English')+fld('original','Original title',m.original)+
 fld('director',d.type==='tvshows'?'Creator':'Director',m.director)+fld('imdb_id','IMDb ID',m.imdb_id,'tt1375666')+fld('tmdb_id','TMDB ID',m.tmdb_id)+
 fld('cast','Cast (names, comma separated)',m.cast,'',true)+'</div></div>'+
 '<div class="card"><h3>Genres and categories</h3><div class="grid two"><label class="f"><span>Genres</span>'+tagBox('genres',d.genres,terms.genres)+'</label><label class="f"><span>Categories</span>'+tagBox('cats',d.cats,terms.collections)+'</label></div></div>'+
 '<div class="card"><h3>Download links <span>shown in the Links table</span></h3><div class="bar" style="margin:0 0 10px"><button type="button" class="btn sm pri" id="flk">Fetch links from source</button></div><div class="note" id="flm" style="display:none"></div>'+repHtml('links',d.links)+'</div>'+
 '<div class="card"><h3>Player servers <span>embed URLs for the Watch tab</span></h3>'+repHtml('servers',d.servers)+'</div>'+
 '<div class="card"><h3>Media</h3><div class="grid two">'+fld('trailer','Trailer (YouTube link)',m.trailer,'https://www.youtube.com/watch?v=...',true)+fld('backdrop','Backdrop image URL',m.backdrop,'',true)+
 '<label class="f full"><span>Screenshots (one URL per line)</span><textarea class="in" data-m="shots" rows="4">'+esc(m.shots)+'</textarea></label></div></div>'+
 '<div class="card"><h3>Cast and director with photos</h3>'+repHtml('people',d.people)+'</div>'+
 '</div></div><div class="savebar"><span class="grow" id="sv">'+(d.id?'':'Not saved yet')+'</span>'+(d.id?'<button class="btn dan" id="etr">'+ic('trash',16)+'</button>':'')+'<button class="btn pri" id="esv">Save</button></div>';

 V.oninput=function(){dirty=true;$('#sv').textContent='Unsaved changes'};
 V.onclick=function(e){
  var a=e.target.closest('[data-add]');if(a){var box=$('[data-rep="'+a.getAttribute('data-add')+'"]');box.insertAdjacentHTML('beforeend',rrHtml(a.getAttribute('data-add')));box.lastChild.querySelector('input').focus();dirty=true;return}
  var dl=e.target.closest('[data-del]');if(dl){dl.closest('.rr').remove();dirty=true;return}
  var rm=e.target.closest('[data-rm]');if(rm){rm.parentNode.remove();dirty=true;return}
 };
 $$('.tags input').forEach(function(i){
  i.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===','){e.preventDefault();addTag(i.parentNode,i.value);i.value=''}else if(e.key==='Backspace'&&!i.value){var l=$$('span',i.parentNode).pop();if(l){l.remove();dirty=true}}});
  i.addEventListener('change',function(){if(i.value){addTag(i.parentNode,i.value);i.value=''}});
  i.addEventListener('blur',function(){if(i.value){addTag(i.parentNode,i.value);i.value=''}});
 });
 var ean=$('#ean');if(ean)ean.addEventListener('change',function(){
  ['genres','cats'].forEach(function(k){var box=$('[data-tags="'+k+'"]');if(!box)return;
   if(ean.checked){if(k==='genres')addTag(box,'Anime')}
   else $$('span',box).forEach(function(sp){if(String(sp.getAttribute('data-v')).toLowerCase()==='anime')sp.remove()});
  });dirty=true;
 });
 var pf=$('#pf');if(pf)pf.addEventListener('change',function(){
  if(!pf.files[0])return;$('#pv').innerHTML='<div class="spin"></div>';
  api('upload',{},pf.files[0]).then(function(r){thumbId=r.id;posterUrl='';$('#pv').innerHTML='<img src="'+esc(r.url)+'" alt="">';dirty=true;toast('Poster uploaded - press Save')})
  .catch(function(er){$('#pv').innerHTML='No poster';toast(er.message,1)});
 });
 $('#pu').addEventListener('change',function(){var u=this.value.trim();if(/^https?:\/\//.test(u)){posterUrl=u;thumbId=null;$('#pv').innerHTML='<img src="'+esc(u)+'" alt="">'}});
 var prm=$('#prm');if(prm)prm.addEventListener('click',function(){thumbId=-1;posterUrl='';$('#pv').innerHTML='No poster';dirty=true});

 function collect(){
  var meta={};$$('[data-m]').forEach(function(i){meta[i.getAttribute('data-m')]=i.value.trim()});
  var o={id:d.id,type:d.type,title:$('#et').value.trim(),content:$('#ec').value,status:$('#es').value,slider:$('#esl').checked,featured:$('#efe').checked,meta:meta,
   genres:tagVal('genres'),cats:tagVal('cats'),servers:repVal('servers'),links:repVal('links'),people:repVal('people')};
  if(thumbId!==null)o.thumb_id=thumbId;if(posterUrl)o.poster_url=posterUrl;return o;
 }
 function save(){
  var o=collect();if(!o.title){toast('Title is required',1);$('#et').focus();return Promise.reject()}
  var b=$('#esv');b.disabled=true;b.textContent='Saving...';
  return api('save',o).then(function(r){
   dirty=false;b.disabled=false;b.textContent='Save';toast(r.warn?'Saved, but poster failed: '+r.warn:'Saved');
   if(!d.id){location.hash='edit/'+r.id}else{edit(r.id)}return r;
  }).catch(function(er){b.disabled=false;b.textContent='Save';if(er)toast(er.message,1);throw er});
 }
 $('#esv').addEventListener('click',function(){save().catch(function(){})});
 var flk=$('#flk');if(flk)flk.addEventListener('click',function(){
  if(!d.id){toast('Save first, then fetch links',1);return}
  if(dirty&&!confirm('Unsaved changes will be lost. Continue?'))return;
  var b=this;b.disabled=true;b.textContent='Fetching...';
  var m=$('#flm');
  function er(e){b.disabled=false;b.textContent='Fetch links from source';m.textContent=e.message;m.style.display='block';toast('Could not fetch links',1)}
  api('fetch_links',{id:d.id}).then(function(r){
   if(r.episodes>0){
    m.style.display='block';m.textContent='Series: '+r.episodes+' episodes found, fetching...';
    (function step(){api('fetch_links_step',{id:d.id}).then(function(x){
     m.textContent='Episodes '+x.i+' / '+x.total+(x.miss?' ('+x.miss+' without links)':'');
     if(x.done){dirty=false;toast('Done');edit(d.id)}else{step()}
    }).catch(er)})();
   }else{dirty=false;toast(r.count+' links added');edit(d.id)}
  }).catch(er);
 });
 document.onkeydown=function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&$('#esv')){e.preventDefault();save().catch(function(){})}};
 var tr=$('#etr');if(tr)tr.addEventListener('click',function(){if(!confirm('Move this to trash?'))return;api('trash',{id:d.id}).then(function(){dirty=false;toast('Moved to trash');location.hash='list/'+d.type}).catch(function(er){toast(er.message,1)})});
 $('#fgo').addEventListener('click',function(){
  var ref=$('#fr').value.trim(),b=this;if(!ref){$('#fr').focus();return}
  if(!C.hasKey){toast('Add the TMDB key in Settings first',1);return}
  b.disabled=true;b.textContent='Fetching...';
  var run=d.id?api('fetch',{id:d.id,ref:ref}).then(function(){return d.id}):api('import',{ref:ref,type:d.type,status:'draft'}).then(function(it){return it.id});
  run.then(function(nid){dirty=false;toast('Filled from TMDB');if(nid===d.id)edit(nid);else location.hash='edit/'+nid})
  .catch(function(er){b.disabled=false;b.textContent='Fetch and fill';var ex=er.data&&er.data.existing;if(ex){if(confirm('Already imported as "'+ex.title+'". Open it?'))location.hash='edit/'+ex.id}else toast(er.message,1)});
 });
}

/* ---------- settings ---------- */
function settings(){
 loading();
 api('settings_get').then(function(s){
  function t(k,l,ph,full,type){return '<label class="f'+(full?' full':'')+'"><span>'+l+'</span><input class="in" '+(type?'type="'+type+'"':'')+' data-s="'+k+'" value="'+esc(s[k])+'" placeholder="'+esc(ph||'')+'"></label>'}
  function c(k,l){return '<label class="chk"><input type="checkbox" data-s="'+k+'"'+(String(s[k])==='1'?' checked':'')+'>'+l+'</label>'}
  V.innerHTML='<div class="top"><div><h1>Settings</h1><p>Theme options, import and look.</p></div></div>'+
  '<div class="card"><h3>Import (TMDB / IMDb)</h3><div class="grid two">'+t('tmdb_key','TMDB API key or Read Access Token','',true)+t('omdb_key','OMDb key (optional, for real IMDb rating)','',true)+
  t('tmdb_lang','Import language','en-US')+t('shots_count','Screenshots to import','4',false,'number')+
  t('suffix_movie','Movie title ending','',true)+t('suffix_tv','Series title ending','',true)+'<div class="full">'+c('import_year','Add (year) after imported titles')+'</div></div></div>'+
  '<div class="card"><h3>Download links <span>auto fetch and short link</span></h3><div class="grid two">'+t('fj_source','Link source URL (change when the domain changes)','https://fojik.com/',true)+t('fj_source_more','Backup source sites (tried when the first has no match; separate with commas; own search URL after a |; add | anime to search it first for anime)','https://second-site.com/ | ?s={q}, https://third-site.com/',true)+t('fj_search','Search URL (optional, use {q} for the movie name)','?s={q}',true)+'<div class="full">'+c('fj_auto','Fetch links automatically after import and on publish (only when Links is empty)')+'</div>'+
  t('sh_api','Shortener API URL ({key} = API key, {url} = long link)','https://yourshortener.com/api?api={key}&url={url}&format=text',true)+t('sh_key','Shortener API key','',true)+'<div class="full">'+c('sh_on','Send every download button through my shortener first')+'</div></div></div>'+
  '<div class="card"><h3>Home page</h3><div class="grid two">'+t('slider_count','Slider items','6',false,'number')+t('featured_count','Featured items','10',false,'number')+
  '<div class="full">'+c('show_az','Show A-Z bar')+c('show_sidebar','Show sidebar')+'</div></div></div>'+
  '<div class="card"><h3>Movies section <span>the Movies row on the home page</span></h3><div class="grid two">'+t('movies_title','Section name','Latest Movies')+t('movies_home_count','Items on mobile','10',false,'number')+t('movies_home_count_d','Items on desktop','10',false,'number')+'<div class="full">'+c('movies_home','Show the Movies row on the home page')+'</div></div></div>'+
  '<div class="card"><h3>Series section <span>the TV &amp; Web Series row on the home page</span></h3><div class="grid two">'+t('series_title','Section name','TV & Web Series')+t('series_home_count','Items on mobile','10',false,'number')+t('series_home_count_d','Items on desktop','10',false,'number')+'<div class="full">'+c('series_home','Show the Series row on the home page')+'</div></div></div>'+
  '<div class="card"><h3>App download page <span>the APK page at /app/ (the theme includes your APK; paste a link only to use a newer one)</span></h3><div class="grid two">'+t('app_apk','APK link (optional)','https://yoursite.com/wp-content/uploads/IMWBD.apk')+t('app_title','App name','')+t('app_dev','Developer','')+t('app_ver','Version','1.0.0')+t('app_size','File size','1.3 MB')+t('app_android','Android version','7.0+')+t('app_updated','Updated','12 Dec 2026')+t('app_telegram','Telegram link','https://t.me/')+t('app_facebook','Facebook link','https://facebook.com/')+t('app_desc','Short description','')+'<div class="full">'+c('app_on','Enable the app page')+c('app_menu','Show an App link in the header menu')+c('app_footer','Show the app button in the footer')+c('app_review_auto','Publish visitor ratings automatically')+'</div></div></div>'+
 '<div class="card"><h3>Anime section <span>all anime, series and movies together, at /anime/</span></h3><div class="grid two">'+t('anime_title','Section name','Anime')+t('anime_home_count','Items on mobile','10',false,'number')+t('anime_home_count_d','Items on desktop','10',false,'number')+'<div class="full">'+c('anime_menu','Show in the header menu')+c('anime_home','Show an Anime row on the home page')+c('anime_split','Keep anime out of the Movies and Series sections')+'</div></div></div>'+
  '<div class="card"><h3>Mobile app (PWA) <span>install to the home screen, faster repeat visits, offline page</span></h3><div class="grid two">'+t('pwa_name','App name','')+t('pwa_short','Short name (under the icon)','',false)+'<div class="full">'+c('pwa_on','Enable the app')+c('pwa_banner','Show the "Add to Home Screen" banner')+'</div><div class="full" style="color:var(--mut);font-size:13px">Icon: your Site Icon from Appearance > Customize. Without one, an icon in the accent colour is drawn automatically.</div></div></div>'+
  '<div class="card"><h3>Look and feel</h3><div class="grid two"><label class="f"><span>Accent colour</span><input class="in" type="color" data-s="accent" value="'+esc(s.accent||'#d01c1c')+'" style="padding:4px;height:44px"></label><div></div>'+
  '<div class="full">'+c('page_bg','Poster faded behind movie pages')+c('motion','Animations')+c('fonts','Modern fonts (Sora + Inter)')+'</div></div></div>'+
  '<div class="card"><h3>Footer</h3><div class="grid two">'+t('footer_email','Contact email','',true,'email')+
  '<label class="f full"><span>Footer notice</span><textarea class="in" data-s="footer_notice" rows="3">'+esc(s.footer_notice)+'</textarea></label></div></div>'+
  '<div class="savebar"><span class="grow" id="sv"></span><button class="btn pri" id="ssv">Save settings</button></div>';
  V.oninput=function(){dirty=true;$('#sv').textContent='Unsaved changes'};
  $('#ssv').addEventListener('click',function(){
   var o={},b=this;$$('[data-s]').forEach(function(i){o[i.getAttribute('data-s')]=i.type==='checkbox'?(i.checked?'1':'0'):i.value});
   b.disabled=true;api('settings_save',o).then(function(r){dirty=false;b.disabled=false;C.hasKey=!!(r.tmdb_key&&r.tmdb_key.trim());document.documentElement.style.setProperty('--a',r.accent);$('#sv').textContent='';toast('Settings saved')})
   .catch(function(er){b.disabled=false;toast(er.message,1)});
  });
 }).catch(fail);
}

route();
})();
