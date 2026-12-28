import {defaults,validate,editable,localEdit,summary,measure,finishes,fabrics,woods,floors,times,questions,limits,kinds,layouts,status,migrate,normalize,applyOps,width,sides,blocked,describe,assistantUrl} from './config.js';
import {setup} from './scene.js';
import {makePdf} from './pdf.js';
const $=id=>document.getElementById(id),storageKey='outdoor-room.v1',libraryKey='outdoor-room.library',prefsKey='outdoor-room.prefs';
const read=(k,f={})=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const coarse=matchMedia('(pointer: coarse)').matches;
let s=structuredClone(defaults),history=[],future=[],step=0,scene,online=false,ai=false,serverLead=false,busy=false,selected=null,thumbs=null,guide=null,recent=[],aiBase='',initial=null;
const prefs={zoom:1,quality:coarse?'Balanced':'High',...read(prefsKey)};
const id=crypto.randomUUID?.()||String(Date.now());
const load=d=>normalize(validate(migrate(d)));
try{s=load(read(storageKey,null))}catch{}
const hooks={
 select(i){selected=i;if(i&&step!==3)step=3;renderControls();place()},
 commit(i,p){push({items:s.items.map(it=>it.id===i?{...it,...p}:it)},{render:false});place()},
 render:place,
 view:v=>document.querySelectorAll('#views button').forEach(b=>b.classList.toggle('active',b.id===v)),
 mode({walk,arrange}){
  $('walk').setAttribute('aria-pressed',walk);$('arrange').setAttribute('aria-pressed',arrange);$('pad').hidden=!(walk&&coarse);
  $('tip').textContent=walk?'W A S D to walk • drag to look • Shift to hurry • Esc to leave':arrange?'Drag pieces to move • R rotates • Delete removes • Esc ends':'Drag to orbit • right-drag to pan • double-click to focus';
  if(!arrange)selected=null;place()
 }
};
try{scene=setup(document.querySelector('canvas'),s,hooks);scene.setQuality(prefs.quality);scene.setZoomSpeed(prefs.zoom);hooks.mode(scene.mode)}
catch(e){console.error(e);$('fallback').hidden=false;document.querySelectorAll('[data-export=png],[data-export="4k"],[data-export=glb],#png').forEach(b=>b.disabled=true)}
const titles=['Structure','Roof','Sides','Furnish','Scene'];
function record(event){
 try{localStorage.setItem('studio.'+event,id)}catch{}
 if(online)fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,id})}).catch(()=>{});
}
const say=t=>$('feedback').textContent=t;
const status_=url=>fetch(url+'/api/status',{signal:AbortSignal.timeout(6000)}).then(r=>r.json());
// A request typed before the connection check finishes waits for it instead of falling back.
let ready=Promise.resolve();
if(location.protocol.startsWith('http'))ready=status_('').then(async data=>{
 online=true;ai=data.ai;serverLead=data.leads;$('share').hidden=!data.share;record('start');
 const key=new URLSearchParams(location.search).get('d');
 if(key&&data.share)try{const res=await fetch('/api/share?key='+encodeURIComponent(key));if(!res.ok)throw Error();push(load((await res.json()).design));say('Shared design opened.')}catch{say('That shared design is unavailable.')}
}).catch(async()=>{
 record('start');
 // Static hosting has no local server: use the hosted assistant when one is configured.
 if(assistantUrl)try{if((await status_(assistantUrl)).ai){ai=true;aiBase=assistantUrl}}catch{}
});else record('start');

function persist(){try{localStorage.setItem(storageKey,JSON.stringify(s))}catch{}}
function chrome(){
 $('undo').disabled=!history.length;$('redo').disabled=!future.length;
 $('size').textContent=measure(width(s),s.unit)+' × '+measure(s.depth,s.unit);
 $('kind').textContent=(s.mount==='Wall'?'Wall-mounted':'Freestanding')+' pergola'+(s.modules>1?' • '+s.modules+' modules':'');
 $('time').querySelector('span').textContent={Day:'Day',Golden:'Golden hour',Sunset:'Sunset',Night:'Night'}[s.time];
}
function push(p,{save=true,render=true,instant=false}={}){
 const old=s;validate(p);s=normalize({...s,...p});
 if(save&&JSON.stringify(old)!==JSON.stringify(s)){history.push(old);future=[];if(history.length>80)history.shift()}
 persist();chrome();
 if(editable.some(k=>old[k]!==s[k]))scene?.update(s,instant);
 if(selected&&!s.items.some(i=>i.id===selected))selected=null;
 if(render)renderControls()
}
function restore(next){s=next;persist();chrome();scene?.update(s);if(selected&&!s.items.some(i=>i.id===selected))select(null);renderControls();say('')}
const undo=()=>{if(history.length){future.push(s);restore(history.pop())}};
const redo=()=>{if(future.length){history.push(s);restore(future.pop())}};
$('undo').onclick=undo;$('redo').onclick=redo;
for(const k of ['home','front','side','above','inside','roof'])$(k).onclick=()=>scene?.go(k);
$('reset').onclick=()=>scene?.go('home');
$('plus').onclick=()=>scene?.zoom(.8);$('minus').onclick=()=>scene?.zoom(1.25);
$('time').onclick=()=>push({time:times[(times.indexOf(s.time)+1)%times.length]});
$('arrange').onclick=()=>scene?.setArrange(!scene.mode.arrange);
$('walk').onclick=()=>scene?.setWalk(!scene.mode.walk);
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{});
const immersive=on=>{document.body.classList.toggle('immersive',on);$('show').hidden=!on};
$('hide').onclick=()=>immersive(true);$('show').onclick=()=>immersive(false);
$('collapse').onclick=()=>$('main').classList.toggle('collapsed');
for(const b of $('pad').querySelectorAll('button')){
 const k=b.dataset.key,on=v=>e=>{e.preventDefault();scene?.walkKey(k,v)};
 b.onpointerdown=on(true);b.onpointerup=b.onpointerleave=b.onpointercancel=on(false)
}
function select(i){selected=i;scene?.select(i);if(i&&!scene?.mode.arrange)scene?.setArrange(true);renderControls();place()}
function place(){
 const bar=$('itembar'),p=selected&&scene?.mode.arrange&&scene.project(selected);
 bar.hidden=!p;if(p){bar.style.left=p.x+'px';bar.style.top=p.y+'px'}
}

// Control panels. Every control writes validated state through push().
const tag=k=>status[k]?'<i class="tag '+status[k]+'" title="'+(status[k]==='verify'?'Shown by the manufacturer. Details need verification.':'Concept. Not a confirmed option.')+'"><span class="sr">'+status[k]+'</span></i>':'';
function row(title,value=''){return '<div class="row block"><h3>'+title+'</h3><span>'+value+'</span></div>'}
function colors(k,label,palette,current=s[k],attr='data-k'){
 return row(label,current)+'<div class="swatches">'+Object.entries(palette).map(([name,color])=>'<button aria-label="'+label+' '+name+'" title="'+name+'" style="--color:'+color+'" '+attr+'="'+k+'" data-v="'+name+'" aria-pressed="'+(current===name)+'"></button>').join('')+'</div>'
}
function grid(k,options,current=s[k],attr='data-k'){return '<div class="grid">'+Object.entries(options).map(([v,name])=>
 '<button '+attr+'="'+k+'" data-v="'+v+'" aria-pressed="'+(String(current)===v)+'">'+name+(tag(v)||'')+'</button>').join('')+'</div>'}
const toggle=(k,label)=>'<button class="toggle" data-k="'+k+'" aria-pressed="'+s[k]+'">'+label+'<i></i></button>';
function fields(k){
 const units=s.unit==='ft'?['ft','in']:[s.unit];
 return units.map(u=>{
  const v=u==='ft'?Math.floor(Math.round(s[k]/25.4)/12):u==='in'?Math.round(s[k]/25.4)%12:u==='m'?s[k]/1000:s[k]/10;
  return '<input aria-label="'+k+' '+u+'" data-dim="'+k+'" data-u="'+u+'" type="number" step="any" value="'+v+'"><small>'+u+'</small>'
 }).join('')
}
const unitText={angle:v=>v+'°',glow:v=>v+'%',warmth:v=>v+' K'};
function slider(k,label){
 const [a,b]=limits[k],value=unitText[k]?'<b id="'+k+'Value">'+unitText[k](s[k])+'</b>':'<span class="dim" id="'+k+'Fields">'+fields(k)+'</span>';
 return row(label+tag(k),value)+'<input type="range" aria-label="'+label+'" min="'+a+'" max="'+b+'" step="'+(k==='warmth'?50:1)+'" value="'+s[k]+'" data-range="'+k+'">'
}
function itemPanel(){
 const it=s.items.find(i=>i.id===selected);if(!it)return '';
 return '<div class="selected"><div class="row"><h3>'+kinds[it.kind].label+tag(it.kind)+'</h3><button data-act="done">Done</button></div>'+
  colors('fabric','Fabric',fabrics,it.fabric,'data-item')+colors('wood','Wood',woods,it.wood,'data-item')+
  '<div class="grid act"><button data-act="rotl">Rotate ⟲</button><button data-act="rotr">Rotate ⟳</button><button data-act="dup">Duplicate</button><button data-act="del">Delete</button></div></div>'
}
function guidePanel(){
 if(!guide)return '<button class="link" data-guide="open">Plan the layout for me →</button>';
 return '<div class="selected"><div class="row"><h3>Plan the layout</h3><button data-guide="close" aria-label="Close">×</button></div>'+
  row(questions.use[0])+grid('use',{Relaxing:'Relaxing',Dining:'Dining',Entertaining:'Entertaining'},guide.use,'data-g')+
  row('How many people, usually?')+grid('people',{2:'2',4:'4',6:'6',8:'8'},guide.people,'data-g')+
  '<button class="solid wide" data-guide="apply">Arrange the room</button></div>'
}
function catalog(){
 const groups={};for(const [k,v] of Object.entries(kinds))(groups[v.group]??=[]).push(k);
 if(!thumbs&&scene){thumbs={};scene.thumbs(Object.keys(kinds).map(k=>[k,{fabric:s.fabric,wood:s.wood}])).then(t=>{thumbs=t;if(step===3)renderControls()}).catch(()=>{})}
 return Object.entries(groups).map(([g,list])=>row(g)+'<div class="catalog">'+list.map(k=>
  '<button data-add="'+k+'" title="Add '+kinds[k].label.toLowerCase()+'">'+(thumbs?.[k]?'<img src="'+thumbs[k]+'" alt="">':'<span class="ph"></span>')+'<span>'+kinds[k].label+tag(k)+'</span></button>').join('')+'</div>').join('')
}
function renderControls(){
 $('tabs').innerHTML=titles.map((v,i)=>'<button role="tab" aria-selected="'+(i===step)+'" aria-pressed="'+(i===step)+'" data-step="'+i+'">'+v+'</button>').join('');
 const wall=s.mount==='Wall';
 $('controls').innerHTML=[
 ()=>row('Units')+grid('unit',{ft:'Feet & inches',m:'Meters',cm:'Centimeters'})+slider('span',s.modules>1?'Module width':'Width')+slider('depth','Depth')+slider('height','Height')+
  row('Modules'+tag('modules'),measure(width(s),s.unit)+' overall')+grid('modules',{1:'One',2:'Two',3:'Three'})+
  row('Mounting'+tag('mount'))+grid('mount',{Freestanding:'Freestanding',Wall:'Wall-mounted'}),
 ()=>colors('frame','Frame',finishes)+colors('roof','Louvers',finishes)+slider('angle','Louver angle')+grid('angle',{0:'Closed',45:'Filtered',90:'Open',115:'Fully open'})+
  row('Lighting')+toggle('led','Integrated LED')+(s.led?slider('glow','Brightness')+slider('warmth','Warmth'):''),
 ()=>sides.map(k=>row(k[0].toUpperCase()+k.slice(1)+' side',wall&&k==='back'?'House wall':'')+(wall&&k==='back'?'':grid(k,{None:'Open',Screen:'Screen',Glass:'Glass',Curtain:'Curtain'}))).join('')+
  '<p class="note">Screens and glass follow the module bays. Each change animates in place.</p>',
 ()=>guidePanel()+itemPanel()+row('Layouts')+'<div class="grid">'+layouts.map(l=>'<button data-layout="'+l+'">'+l+'</button>').join('')+'</div>'+catalog()+
  (s.items.length?row('In the room',s.items.length+' pieces')+'<div class="chips">'+s.items.map(i=>'<button data-pick="'+i.id+'" aria-pressed="'+(i.id===selected)+'">'+kinds[i.kind].label+'</button>').join('')+'</div>':'')+
  colors('fabric','Cushions, all pieces',fabrics)+colors('wood','Wood, all pieces',woods),
 ()=>row('Time of day')+grid('time',{Day:'Day',Golden:'Golden hour',Sunset:'Sunset',Night:'Night'})+row('Floor'+tag('floor'))+grid('floor',Object.fromEntries(floors.map(f=>[f,f])))+
  row('Rendering')+grid('quality',{High:'High detail',Balanced:'Balanced'},prefs.quality,'data-pref')+
  row('Zoom sensitivity','<b>'+prefs.zoom+'×</b>')+'<input type="range" aria-label="Zoom sensitivity" min=".3" max="2.5" step=".1" value="'+prefs.zoom+'" data-pref-range="zoom">'+
  '<p class="note">Right-drag or two fingers pan. Double-click focuses. Walk uses W A S D or the arrows. Press H to hide controls.</p>'
 ][step]();
 $('next').innerHTML=(step===4?'Review design':'Next • '+titles[step+1])+'<span>→</span>';
}
function tab(i){step=i;renderControls();$('aside').scrollTop=0}
$('tabs').onclick=e=>{const v=e.target.closest('[data-step]')?.dataset.step;if(v!=null)tab(+v)};
$('next').onclick=()=>step===4?review():tab(step+1);
function rotate(by){
 const it=s.items.find(i=>i.id===selected);if(!it)return;
 const next={...it,rot:((it.rot+by)%360+540)%360-180};
 if(blocked(s,next))return say('No room to turn it here. Move it first.');
 push({items:s.items.map(i=>i===it?next:i)})
}
function act(a){
 if(!selected)return;
 if(a==='rotl'||a==='rotr')return rotate(a==='rotl'?-45:45);
 if(a==='rotl15'||a==='rotr15')return rotate(a==='rotl15'?-15:15);
 if(a==='done')return select(null);
 if(a==='dup'){push(applyOps(s,[{op:'duplicate',target:selected}]));return select(s.items.at(-1).id)}
 if(a==='del'){push(applyOps(s,[{op:'remove',target:selected}]));select(null)}
}
$('itembar').onclick=e=>{const a=e.target.closest('[data-act]')?.dataset.act;if(a)try{act(a)}catch(err){say(err.message)}};
$('controls').onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;const d=btn.dataset;
 try{
  if(d.add){push(applyOps(s,[{op:'add',kind:d.add}]));select(s.items.at(-1).id);say('Added '+kinds[d.add].label.toLowerCase()+'. Drag it to place it.');return}
  if(d.act)return act(d.act);
  if(d.pick)return select(d.pick===selected?null:d.pick);
  if(d.layout){push(applyOps(s,[{op:'layout',kind:d.layout}]));select(null);return}
  if(d.guide){
   if(d.guide==='open')guide={use:['Dining','Entertaining'].includes(s.use)?s.use:'Relaxing',people:'4'};
   else if(d.guide==='apply'){const n=+guide.people;push({use:guide.use,...applyOps(s,[{op:'layout',kind:guide.use==='Dining'?(n>6?'Dining 8':'Dining 6'):guide.use==='Entertaining'?'Entertain':n>2?'Conversation':'Lounge'}])});guide=null}
   else guide=null;
   return renderControls()
  }
  if(d.g){guide[d.g]=d.v;return renderControls()}
  if(d.pref){prefs[d.pref]=d.v;localStorage.setItem(prefsKey,JSON.stringify(prefs));scene?.setQuality(prefs.quality);return renderControls()}
  if(d.item){return push({items:s.items.map(i=>i.id===selected?{...i,[d.item]:d.v}:i)})}
  const {k,v}=d;if(!k)return;
  if(k==='fabric'||k==='wood')return push({[k]:v,items:s.items.map(i=>({...i,[k]:v}))});
  push({[k]:v==null?!s[k]:typeof s[k]==='number'?+v:v});
  [...$('controls').querySelectorAll('button')].find(b=>b.dataset.k===k&&b.dataset.v===v)?.focus({preventScroll:true})
 }catch(err){say(err.message)}
};
$('controls').oninput=e=>{
 const pr=e.target.dataset.prefRange;
 if(pr){prefs[pr]=+e.target.value;scene?.setZoomSpeed(prefs.zoom);e.target.previousElementSibling.querySelector('b').textContent=prefs.zoom+'×';localStorage.setItem(prefsKey,JSON.stringify(prefs));return}
 const k=e.target.dataset.range;if(!k)return;
 if(!initial)initial=s;
 push({[k]:+e.target.value},{save:false,render:false,instant:true});
 if(unitText[k])$(k+'Value').textContent=unitText[k](s[k]);else $(k+'Fields').innerHTML=fields(k);
};
$('controls').onchange=e=>{
 const k=e.target.dataset.dim;
 if(k){
  const list=[...$(k+'Fields').querySelectorAll('input')];
  const v=Math.round(list.reduce((n,input)=>n+(input.valueAsNumber||0)*({ft:304.8,in:25.4,m:1000,cm:10}[input.dataset.u]),0));
  try{push({[k]:v});say('')}catch(err){say(err.message);renderControls()}
 }else if(initial&&e.target.dataset.range){
  if(JSON.stringify(initial)!==JSON.stringify(s)){history.push(initial);future=[]}initial=null;chrome();renderControls()
 }
};
$('command').onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const text=$('edit').value.trim(),before=s;
 if(!text)return;
 busy=true;$('apply').disabled=true;$('edit').readOnly=true;
 const form=$('command');
 try{
  const history_=text.match(/^(undo|redo)( that| it| the last change)?[.!]?$/i);
  if(history_){history_[1].toLowerCase()==='undo'?undo():redo();$('edit').value='';return}
  // With an assistant configured it reads every request; the keyword parser is only the offline fallback.
  let p=null;
  await ready;
  if(ai){
   form.classList.add('busy');form.setAttribute('aria-busy','true');scene?.thinking(true);say('Designing your space…');
   if(coarse)$('edit').blur();
   const state=Object.fromEntries(editable.map(k=>[k,s[k]]));
   let res;
   try{res=await fetch(aiBase+'/api/edit',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(35000),body:JSON.stringify({text,state,previous:recent})})}
   catch(err){if(err.name==='TimeoutError')throw Error('The design assistant took too long. Nothing changed.')}
   if(res){
    const data=await res.json().catch(()=>({}));
    if(!res.ok||data.question||!data.patch)throw Error(data.question||'The design assistant is unavailable. Nothing changed.');
    if(before!==s)throw Error('Your design changed while I was working. Send that again.');
    p=validate(data.patch,true)
   }
  }
  p??=localEdit(text,s);
  if(!Object.keys(p).length)throw Error('Try “add an L-shaped beige sofa facing the garden”, “open the louvers halfway”, “dining for eight” or “glass on the front”.');
  push(p);recent=[...recent,text].slice(-6);
  const applied=s,message=describe(before,s);
  $('edit').value='';
  await scene?.settled();
  say(s===applied?message:'');
 }catch(err){say(err.message)}
 finally{busy=false;$('apply').disabled=false;$('edit').readOnly=false;form.classList.remove('busy');form.removeAttribute('aria-busy');scene?.thinking(false)}
};
addEventListener('keydown',e=>{
 if(e.target.closest?.('input,textarea,select')||document.querySelector('dialog[open]'))return;
 const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(mod&&k==='z'){e.preventDefault();e.shiftKey?redo():undo()}
 else if(mod&&k==='y'){e.preventDefault();redo()}
 else if(mod&&k==='d'&&selected){e.preventDefault();try{act('dup')}catch(err){say(err.message)}}
 else if(mod)return;
 else if(k==='escape'){if(scene?.mode.walk)scene.setWalk(false);else if(selected)select(null);else if(scene?.mode.arrange)scene.setArrange(false);else immersive(false)}
 else if(selected&&(k==='delete'||k==='backspace')){e.preventDefault();act('del')}
 else if(selected&&k==='r')act(e.shiftKey?'rotl15':'rotr15');
 else if(k==='h'&&!scene?.mode.walk)immersive(!document.body.classList.contains('immersive'));
});

function download(name,data,type){
 const a=document.createElement('a');a.download=name;
 const url=type?URL.createObjectURL(new Blob([data],{type})):data;a.href=url;a.click();if(type)setTimeout(()=>URL.revokeObjectURL(url),5000)
}
const design=()=>({version:2,design:s});
function pdf(){
 const shot=scene?.snapshot({width:1600,type:'image/jpeg',quality:.88});
 const bytes=shot&&Uint8Array.from(atob(shot.url.split(',')[1]),c=>c.charCodeAt(0));
 return makePdf({title:'Outdoor room design',subtitle:new Date().toLocaleDateString()+' • Concept preview',image:shot&&{bytes,width:shot.width,height:shot.height},rows:summary(s),notes:s.notes,
  footer:'Concept preview. Colours, sizes and hardware are approximate and need manufacturer confirmation. Furniture is shown for scale and is not part of the estimate. Site work, including footings, depends on your property.'})
}
async function exporter(kind){
 try{
  if(kind==='json')download('Outdoor-room.json',JSON.stringify(design(),null,2),'application/json');
  else if(kind==='png')download('Outdoor-room.png',scene.snapshot({width:Math.max(1920,innerWidth*2)}).url);
  else if(kind==='4k')download('Outdoor-room-4K.png',scene.snapshot({width:3840}).url);
  else if(kind==='glb')download('Outdoor-room.glb',await scene.glb(),'model/gltf-binary');
  else if(kind==='pdf')download('Outdoor-room.pdf',pdf(),'application/pdf');
 }catch(err){console.error(err);$('result').textContent=say('Export failed. Save the design file instead.')}
}
document.addEventListener('click',e=>{const k=e.target.closest('[data-export]')?.dataset.export;if(k)exporter(k);if(e.target.closest('[data-close]'))e.target.closest('dialog').close()});
$('png').onclick=()=>exporter('png');
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 try{
  const file=e.target.files[0];if(!file)return;if(file.size>40000)throw Error();
  const o=JSON.parse(await file.text());if(![1,2].includes(o.version))throw Error();
  push(load(o.design));$('library').close();say('Design restored.')
 }catch{say('Open a design file saved from this studio.')}finally{e.target.value=''}
};
// Saved designs live in this browser. Thumbnails make them easy to tell apart.
const library=()=>{const l=read(libraryKey,[]);return Array.isArray(l)?l:[]};
function renderLibrary(){
 const list=library();
 $('saved').innerHTML=list.length?list.map((d,i)=>'<div class="saved"><img src="'+(d.thumb||'')+'" alt=""><div><b></b><small>'+new Date(d.date).toLocaleDateString()+'</small></div>'+
  '<label class="cmp"><input type="checkbox" data-cmp="'+i+'">Compare</label><button data-open="'+i+'">Open</button><button class="x" data-del="'+i+'" aria-label="Delete">×</button></div>').join(''):'<p class="note">No saved designs yet.</p>';
 $('saved').querySelectorAll('b').forEach((b,i)=>b.textContent=list[i].name);
 $('compare').hidden=true
}
$('designs').onclick=()=>{renderLibrary();$('library').showModal()};
$('saveForm').onsubmit=e=>{
 e.preventDefault();const list=library();
 const thumb=scene?.snapshot({width:360,type:'image/jpeg',quality:.78}).url||'';
 list.unshift({name:$('saveName').value.trim()||'Design '+(list.length+1),date:Date.now(),thumb,design:s});
 try{localStorage.setItem(libraryKey,JSON.stringify(list.slice(0,12)));$('saveName').value='';$('libraryNote').textContent='Saved.'}catch{$('libraryNote').textContent='Browser storage is full. Delete a design first.'}
 renderLibrary()
};
$('saved').onclick=e=>{
 const d=e.target.dataset,list=library();
 if(d.open!=null){try{push(load(list[+d.open].design));$('library').close();say('Opened '+list[+d.open].name+'.')}catch{$('libraryNote').textContent='That design could not be opened.'}}
 if(d.del!=null){list.splice(+d.del,1);localStorage.setItem(libraryKey,JSON.stringify(list));renderLibrary()}
};
$('saved').onchange=()=>{
 const picks=[...$('saved').querySelectorAll('[data-cmp]:checked')].map(c=>library()[+c.dataset.cmp]);
 if(picks.length!==2){$('compare').hidden=true;return}
 try{
  const [a,b]=picks.map(p=>({...p,rows:summary(load(p.design))}));
  $('compare').innerHTML='<div class="pair"><img src="'+a.thumb+'" alt=""><img src="'+b.thumb+'" alt=""></div>'+a.rows.slice(0,-1).map(([k,v],i)=>{
   const w=b.rows[i][1];return '<div class="crow'+(v!==w?' diff':'')+'"><span>'+k+'</span><span></span><span></span></div>'}).join('');
  $('compare').querySelectorAll('.crow').forEach((r,i)=>{r.children[1].textContent=a.rows[i][1];r.children[2].textContent=b.rows[i][1]});
  $('compare').hidden=false
 }catch{$('libraryNote').textContent='One of those designs could not be read.'}
};
$('share').onclick=async()=>{
 try{
  const res=await fetch('/api/share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({design:s})}),data=await res.json();
  if(!res.ok||!data.key)throw Error();
  const url=location.origin+'/?d='+data.key;await navigator.clipboard?.writeText(url).catch(()=>{});say('Link copied: '+url)
 }catch{say('Sharing needs the local server.')}
};
$('print').onclick=()=>window.print();
$('notes').oninput=e=>push({notes:e.target.value},{save:false,render:false});
function review(){
 if(scene)$('shot').src=scene.snapshot({width:1200,type:'image/jpeg',quality:.86}).url;else $('shot').hidden=true;
 $('summary').innerHTML=summary(s).slice(0,-1).map(([k,v])=>'<div class="row">'+k+'<span>'+v+'</span></div>').join('');
 $('details').innerHTML=Object.entries(questions).map(([k,[title,...opts]])=>'<div class="row"><label for="'+k+'">'+title+'</label><select id="'+k+'">'+opts.map(v=>'<option '+(v===s[k]?'selected':'')+'>'+v+'</option>').join('')+'</select></div>').join('');
 $('details').onchange=e=>push({[e.target.id]:e.target.value},{save:false,render:false});
 $('notes').value=s.notes;$('result').textContent='';$('lead').hidden=true;$('contact').hidden=false;
 $('estimate').textContent='Price available after review. Site work, including post footings, depends on your property. Furniture is shown for scale.';
 const baseline=$('estimate').textContent,snapshot=s;
 if(online)fetch('/api/estimate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({design:Object.fromEntries(editable.map(k=>[k,s[k]]))})})
 .then(r=>r.json()).then(({range})=>{
  if(range&&snapshot===s){
   const price=range.map(n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})).join(' to ');
   $('estimate').textContent=baseline.replace('Price available after review.','Planning estimate '+price+' including typical installation. A final quote requires a site review.')
  }
 }).catch(()=>{});
 $('dialog').showModal();$('dialog').scrollTop=0;record('review')
}
$('review').onclick=review;
$('contact').onclick=()=>{
 $('contact').hidden=true;$('lead').hidden=false;
 $('leadInfo').textContent=serverLead?'Save contact details and the design to this local demo server. No email will be sent.':'Download a request to share with the office. Nothing is sent automatically.';
 $('submitLead').textContent=serverLead?'Save request locally':'Download request';
 $('lead').elements.name.focus()
};
$('lead').onsubmit=async e=>{
 e.preventDefault();const data={...design(),contact:Object.fromEntries(new FormData(e.target)),id};
 if(serverLead){
  try{const res=await fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(!res.ok)throw Error();
  $('result').textContent='Saved on this computer. No email sent.'}catch{$('result').textContent='Could not save. Try again.';return}
 }else {download('Consultation-request.json',JSON.stringify(data,null,2),'application/json');$('result').textContent='Request prepared. Share the downloaded file with your contact.'}
 $('lead').hidden=true;e.target.reset()
};
push({},{save:false})
