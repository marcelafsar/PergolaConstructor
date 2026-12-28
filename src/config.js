// Editable catalog, limits and pure design rules shared by the browser, server and tests. Sizes in mm for state, metres for placement.
export const finishes={Graphite:'#2a2c2f',Anthracite:'#45484c',Chalk:'#ebe9df',Silver:'#a9abaa',Bronze:'#6f5a46',Clay:'#aa7459',Olive:'#68715c'};
export const fabrics={Linen:'#dcccb4',Sand:'#c6b194',Ivory:'#eee8dc',Mist:'#a4b5b5',Sage:'#979d80',Sienna:'#b46e4c',Charcoal:'#4b4a48',Navy:'#2f3c50'};
export const woods={Teak:'#ab7244',Oak:'#c29a6b',Walnut:'#6a4a34',Black:'#2b2a28'};
export const floors=['Teak deck','Grey composite','Limestone','Concrete','Lawn'];
export const times=['Day','Golden','Sunset','Night'];
export const sideTypes=['None','Screen','Glass','Curtain'];
export const mounts=['Freestanding','Wall'];
export const sides=['left','back','right','front'];
// verify: shown in manufacturer material, but codes, sizes or fit still need confirmation. concept: not a confirmed product option.
export const status={height:'verify',modules:'verify',mount:'verify',Glass:'verify',Curtain:'concept',warmth:'concept',floor:'concept',Heater:'concept',Kitchen:'concept'};
export const kinds={
 Sofa:{label:'Teak sofa',group:'Seating',w:2.38,d:.84,h:.8},
 Modular:{label:'Low modular sofa',group:'Seating',w:2.7,d:1.02,h:.72},
 Corner:{label:'L-shaped sofa',group:'Seating',w:2.9,d:1.9,h:.72},
 Chair:{label:'Teak lounge chair',group:'Seating',w:.86,d:.84,h:.8},
 Club:{label:'Club armchair',group:'Seating',w:.9,d:.88,h:.74},
 Seat:{label:'Dining chair',group:'Seating',w:.52,d:.56,h:.88},
 Table:{label:'Teak coffee table',group:'Tables',w:1.22,d:.66,h:.4},
 Stone:{label:'Round stone table',group:'Tables',w:.9,d:.9,h:.36},
 Side:{label:'Side table',group:'Tables',w:.45,d:.45,h:.5},
 Dining:{label:'Dining table for 6',group:'Tables',w:2,d:1,h:.76},
 Dining8:{label:'Dining table for 8',group:'Tables',w:2.6,d:1.05,h:.76},
 Planter:{label:'Olive tree',group:'Garden',w:.46,d:.46,h:1.5},
 Grass:{label:'Grass planter',group:'Garden',w:.5,d:.5,h:1.1},
 Lantern:{label:'Lantern',group:'Garden',w:.3,d:.3,h:.5},
 Rug:{label:'Outdoor rug',group:'Garden',w:3.02,d:2.58,h:.02,flat:true},
 Kitchen:{label:'Outdoor kitchen',group:'Kitchen & heat',w:2.2,d:.7,h:.95},
 Heater:{label:'Patio heater',group:'Kitchen & heat',w:.6,d:.6,h:2.2}
};
export const families={sofa:['Sofa','Modular','Corner'],chair:['Chair','Club','Seat'],table:['Table','Stone','Side','Dining','Dining8'],plant:['Planter','Grass']};
export const layouts=['Lounge','Conversation','Dining 6','Dining 8','Entertain','Empty'];
export const zones=['center','front','back','left','right','opposite','corner'];
export const facings=['front','back','left','right','center'];
const seating=['Sofa','Modular','Corner','Chair','Club','Seat'];
// Public URL of the hosted assistant for the static site (see worker/). Empty keeps GitHub Pages offline-only. Never a key.
export const assistantUrl='https://outdoor-room-assistant.marcel-studio.workers.dev';
export const questions={
 use:['How will you use the room?','Relaxing','Dining','Entertaining','Other'],
 site:['Where will it go?','Unsure','Patio','Deck','Garden','Poolside','Other'],
 surface:['What’s under the posts?','Unsure','Concrete','Pavers','Timber','Soil','Other']
};
export const limits={span:[3600,6000],depth:[3200,4500],height:[2300,3000],modules:[1,3],angle:[0,115],glow:[10,100],warmth:[2200,4000]};
const P=.136;
export const width=s=>s.modules*s.span-(s.modules-1)*136;
export function bounds(s){
 const W=width(s)/1000,D=s.depth/1000;
 return {W,D,x0:-W/2-.37,x1:W/2+.37,z0:s.mount==='Wall'?-D/2:-D/2-.37,z1:D/2+.37}
}
export function extent(it){
 const k=kinds[it.kind],a=it.rot*Math.PI/180,c=Math.abs(Math.cos(a)),n=Math.abs(Math.sin(a));
 return [c*k.w/2+n*k.d/2,n*k.w/2+c*k.d/2]
}
export function posts(s){
 const {W,D}=bounds(s),S=s.span/1000,z=D/2-P/2,out=[];
 for(let i=0;i<=s.modules;i++){const x=-W/2+P/2+i*(S-P);out.push([x,z]);if(s.mount!=='Wall')out.push([x,-z])}
 return out
}
const round=v=>Math.round(v*100)/100;
const norm=r=>{r=((Math.round(r)%360)+540)%360-180;return r};
function clampItem(s,it){
 const b=bounds(s),[hx,hz]=extent(it),c=(v,a,z)=>a>z?(a+z)/2:Math.min(z,Math.max(a,v));
 return {...it,x:round(c(it.x,b.x0+hx,b.x1-hx)),z:round(c(it.z,b.z0+hz,b.z1-hz))}
}
export function blocked(s,it,items=s.items){
 if(kinds[it.kind].flat)return false;
 const [hx,hz]=extent(it);
 if(posts(s).some(([x,z])=>Math.abs(x-it.x)<hx+P/2+.02&&Math.abs(z-it.z)<hz+P/2+.02))return true;
 return items.some(o=>{
  if(o.id===it.id||kinds[o.kind].flat)return false;
  const [ox,oz]=extent(o);return Math.abs(o.x-it.x)<hx+ox-.005&&Math.abs(o.z-it.z)<hz+oz-.005
 })
}
function findSpot(s,it,items){
 for(let r=0;r<=6;r+=.1){
  const n=Math.max(1,Math.round(r*36));
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2,c=clampItem(s,{...it,x:it.x+r*Math.sin(a),z:it.z+r*Math.cos(a)});
   if(!blocked(s,c,items))return c
  }
 }
 return null
}
// Drag rule: stay on the floor, slide along a blocked axis, otherwise hold the last legal spot.
export function constrain(s,id,x,z){
 const it=s.items.find(i=>i.id===id);if(!it)return null;
 for(const c of [{x,z},{x,z:it.z},{x:it.x,z}]){
  const next=clampItem(s,{...it,...c});
  if(!blocked(s,next))return {x:next.x,z:next.z}
 }
 return {x:it.x,z:it.z}
}
function settle(s,items){
 const out=[];
 for(const it of items){let c=clampItem(s,it);if(blocked(s,c,out))c=findSpot(s,c,out)||c;out.push(c)}
 return out
}
function facingRot(f,x,z){
 if(f==='center')return Math.hypot(x,z)<.3?0:norm(Math.round(Math.atan2(-x,-z)*180/Math.PI/15)*15);
 return {front:0,back:180,left:-90,right:90}[f]??0
}
function anchor(s,zone,kind){
 const {W,D}=bounds(s),it={kind,rot:0,x:0,z:0,id:'_'};
 if(zone==='corner'){
  for(const [a,b] of [[1,-1],[-1,-1],[1,1],[-1,1]]){const c={...it,x:a*(W/2-.5),z:b*(D/2-.5)};if(!blocked(s,clampItem(s,c)))return [c.x,c.z]}
  return [W/2-.5,-D/2+.5]
 }
 return {front:[0,D/2-.75],back:[0,-D/2+.75],left:[-W/2+.75,0],right:[W/2-.75,0]}[zone]||[0,0]
}
const nextId=items=>'i'+(1+Math.max(0,...items.map(i=>+i.id.slice(1)||0)));
function addItem(w,kind,o={}){
 const zone=o.zone||(families.plant.includes(kind)||['Lantern','Heater'].includes(kind)?'corner':kind==='Kitchen'?'right':'center');
 let [x,z]=anchor(w,zone,kind);x=o.x??x;z=o.z??z;const face=o.facing||(seating.includes(kind)||kind==='Kitchen'?'center':'');
 let it={id:nextId(w.items),kind,x,z,rot:o.rot!==undefined?norm(o.rot):face?facingRot(face,x,z):0,fabric:o.fabric||w.fabric,wood:o.wood||w.wood},spot=findSpot(w,o.x===undefined&&o.z===undefined?it:clampItem(w,it),w.items);
 if(!spot){
  // Full room: a new sofa or table takes the place of one from the same family.
  const fam=Object.values(families).find(f=>f.includes(kind)),old=w.items.find(i=>fam?.includes(i.kind));
  const rest=w.items.filter(i=>i!==old);
  spot=old&&findSpot(w,{...it,x:old.x,z:old.z,rot:o.facing?it.rot:old.rot},rest);
  if(!spot)throw limit('No free floor for the '+kinds[kind].label.toLowerCase()+'. Remove or move a piece first.');
  w.items=rest;
 }
 it=spot;
 if(face==='center'&&o.rot===undefined){const r={...it,rot:facingRot('center',it.x,it.z)};if(!blocked(w,r))it=r}
 w.items=[...w.items,it];return it
}
export function layout(name,s){
 const {W,D}=bounds(s);let n=0;
 const it=(kind,x,z,rot=0)=>({id:'i'+(++n),kind,x:round(x),z:round(z),rot,fabric:s.fabric||'Linen',wood:s.wood||'Teak'});
 const cx=Math.min(W/2-.77,1.22),cz=Math.min(.89,D/2-.78),back=-Math.min(1,D/2-.68);
 let out=[];
 if(name==='Lounge'||name==='Conversation'){
  out=[it('Rug',0,0),it('Sofa',0,back),it('Table',0,.05),it('Chair',-cx,cz,139)];
  out.push(name==='Lounge'?it('Planter',W/2-.47,W<4.3?-.09:-D/2+.58):it('Chair',cx,cz,-139));
 }else if(name==='Dining 6'){
  out=[it('Rug',0,0),it('Dining',0,0)];
  for(const x of [-.65,0,.65])out.push(it('Seat',x,.8,180),it('Seat',x,-.8,0));
  out.push(it('Planter',W/2-.5,-D/2+.55));
 }else if(name==='Dining 8'){
  out=[it('Rug',0,0),it('Dining8',0,0)];
  for(const x of [-.85,0,.85])out.push(it('Seat',x,.82,180),it('Seat',x,-.82,0));
  out.push(it('Seat',-1.6,0,90),it('Seat',1.6,0,-90),it('Lantern',W/2-.4,-D/2+.45));
 }else if(name==='Entertain'){
  out=[it('Rug',-.3,-.1),it('Corner',-.45,-D/2+1.4),it('Stone',.1,.35),it('Kitchen',W/2-.55,0,-90),it('Heater',-W/2+.55,D/2-.5),it('Grass',W/2-.45,D/2-.45)];
 }
 return settle(s,out)
}
const base={span:5250,depth:4000,height:2550,modules:1,mount:'Freestanding',frame:'Graphite',roof:'Graphite',angle:57,
 left:'None',right:'None',back:'None',front:'None',led:false,glow:70,warmth:2700,time:'Day',floor:'Teak deck',fabric:'Linen',wood:'Teak',
 items:[],unit:'ft',notes:'',site:'Unsure',use:'Relaxing',surface:'Unsure'};
export const defaults={...base,items:layout('Lounge',base)};
const lists={frame:Object.keys(finishes),roof:Object.keys(finishes),fabric:Object.keys(fabrics),wood:Object.keys(woods),floor:floors,time:times,mount:mounts,unit:['ft','m','cm'],
 ...Object.fromEntries(sides.map(k=>[k,sideTypes])),...Object.fromEntries(Object.entries(questions).map(([k,a])=>[k,a.slice(1)]))};
export const editable=Object.keys(defaults).filter(k=>!['notes','site','use','surface','unit'].includes(k));
const itemKeys=['fabric','id','kind','rot','wood','x','z'];
function checkItems(v){
 if(!Array.isArray(v)||v.length>40)throw Error('Keep the room to 40 pieces or fewer.');
 const ids=new Set();
 for(const it of v){
  if(!it||typeof it!=='object'||Array.isArray(it)||Object.keys(it).sort().join()!==itemKeys.join())throw Error('Unsupported furniture entry.');
  if(typeof it.id!=='string'||!/^[a-z0-9]{1,12}$/.test(it.id)||ids.has(it.id))throw Error('Unsupported furniture entry.');
  if(!Object.hasOwn(kinds,it.kind)||!Object.hasOwn(fabrics,it.fabric)||!Object.hasOwn(woods,it.wood))throw Error('Choose an available piece and finish.');
  if(![it.x,it.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=20)||!Number.isInteger(it.rot)||Math.abs(it.rot)>180)throw Error('Furniture is outside the room.');
  ids.add(it.id)
 }
}
export function validate(p,command=false){
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Choose a valid design.');
 for(const [k,v] of Object.entries(p)){
  if(!Object.hasOwn(defaults,k)||(command&&!editable.includes(k)))throw Error('Unsupported option. Check your design.');
  if(k==='items'){checkItems(v);continue}
  if(typeof v!==typeof defaults[k])throw Error('Unsupported option. Check your design.');
  if(Object.hasOwn(lists,k)&&!lists[k].includes(v))throw Error('Choose an available finish or option.');
  if(Object.hasOwn(limits,k)){let [a,b]=limits[k];if(!Number.isInteger(v)||v<a||v>b)throw Error(k+' must be '+a+' to '+b+(['span','depth','height'].includes(k)?' mm.':'.'))}
  if(k==='notes'&&v.length>800)throw Error('Please shorten your notes.');
 }
 return p;
}
// Cross-field rules applied after every change: a wall replaces the back enclosure, pieces stay on the floor.
export function normalize(s){
 const out={...s,back:s.mount==='Wall'?'None':s.back};
 out.items=s.items.map(it=>clampItem(out,it));
 return out
}
// Version 1 designs used furniture toggles, boolean screens and a dusk switch.
export function migrate(d){
 if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Choose a valid design.');
 if(!('sofa' in d||'chairs' in d||'dusk' in d||typeof d.left==='boolean'))return {...base,items:defaults.items,...d};
 const {sofa,chairs,table,plant,rug,dusk,...rest}=d,out={...base,...rest};
 for(const k of sides)if(typeof d[k]==='boolean')out[k]=d[k]?'Screen':'None';
 out.time=dusk?'Night':'Day';
 const full=layout('Conversation',out),keep=[rug&&'Rug',sofa&&'Sofa',table&&'Table'].filter(Boolean);
 out.items=full.filter(i=>keep.includes(i.kind));
 out.items.push(...full.filter(i=>i.kind==='Chair').slice(0,chairs|0));
 if(plant)out.items.push(layout('Lounge',out).find(i=>i.kind==='Planter'));
 out.items=settle(out,out.items.map((i,n)=>({...i,id:'i'+(n+1)})));
 return out
}
function pick(w,t){
 t=String(t||'').toLowerCase().trim();if(!t)return [];
 if(t==='all')return w.items;
 const byId=w.items.filter(i=>i.id===t);if(byId.length)return byId;
 if(Object.hasOwn(groups,t))return w.items.filter(i=>groups[t].includes(i.kind));
 const fam=families[t.replace(/s$/,'')],ks=Object.keys(kinds).filter(k=>k.toLowerCase()===t||kinds[k].label.toLowerCase()===t);
 return w.items.filter(i=>ks.includes(i.kind)||fam?.includes(i.kind))
}
// Whole seating groups are placed rigidly so chairs stay square to their table and clear of posts and other pieces.
export const maxSeats={dining:10,lounge:8};
export const groups={dining:['Dining','Dining8','Seat'],lounge:['Sofa','Modular','Corner','Chair','Club','Table','Stone','Side'],seating};
// Errors marked buyer explain a real limit of the room and are safe to show as they are.
const limit=message=>Object.assign(Error(message),{buyer:true});
const numbers=['no','one','two','three','four','five','six','seven','eight','nine','ten'];
const spell=n=>numbers[n]||String(n);
function diningSet(n){
 const kind=n>6?'Dining8':'Dining',{w,d}=kinds[kind],chair=kinds.Seat.d,ends=n<3?0:n%2?1:n>=8?2:0,along=n-ends,out=[[kind,0,0,0]];
 const row=(count,z,rot)=>{const step=count>1?Math.min(.9,(w-.1)/count):0;for(let i=0;i<count;i++)out.push(['Seat',(i-(count-1)/2)*step,z,rot])};
 row(Math.ceil(along/2),(d+chair)/2+.02,180);row(Math.floor(along/2),-(d+chair)/2-.02,0);
 if(ends)out.push(['Seat',(w+chair)/2+.02,0,-90]);if(ends>1)out.push(['Seat',-(w+chair)/2-.02,0,90]);
 return out
}
// The first sofa sits at the back and faces the garden; chairs close the sides.
function loungeSet(n,sofa='Sofa'){
 const chair=sofa==='Modular'?'Club':'Chair',table=n===1?'Side':sofa==='Modular'?'Stone':'Table';
 if(n<3)return [[table,0,0,0],...[[-1.08,90],[1.08,-90]].slice(0,n).map(([x,r])=>[chair,x,0,r])];
 const out=[[table,0,0,0],[sofa,0,-1.05,0]];let rest=n-2;
 if(n>4){out.push([sofa,0,1.05,180]);rest=n-4}
 const x=sofa==='Modular'?1.85:1.7,spots=rest>2?[[-x,-.46,90],[x,-.46,-90],[-x,.46,90],[x,.46,-90]]:[[-x,0,90],[x,0,-90]];
 for(const [cx,cz,r] of spots.slice(0,rest))out.push([chair,cx,cz,r]);
 return out
}
function inside(s,it){
 const b=bounds(s),[hx,hz]=extent(it);
 return it.x-hx>=b.x0-.001&&it.x+hx<=b.x1+.001&&it.z-hz>=b.z0-.001&&it.z+hz<=b.z1+.001
}
function placeGroup(w,set,origin,spins,finish){
 const first=+nextId(w.items).slice(1);
 for(let r=0;r<=3;r+=.1){
  const steps=r?Math.round(r*30):1;
  for(let i=0;i<steps;i++){
   const a=i/steps*Math.PI*2,cx=origin[0]+r*Math.sin(a),cz=origin[1]+r*Math.cos(a);
   for(const spin of spins){
    const c=Math.cos(spin*Math.PI/180),n=Math.sin(spin*Math.PI/180);
    const made=set.map(([kind,x,z,rot],j)=>({id:'i'+(first+j),kind,x:round(cx+x*c+z*n),z:round(cz-x*n+z*c),rot:norm(rot+spin),...finish}));
    if(made.every(p=>inside(w,p)&&!blocked(w,p,w.items)))return made
   }
  }
 }
 return null
}
function group(w,o){
 const type=o.op,n=o.seats,max=maxSeats[type];
 if(!Number.isInteger(n)||n<1)throw Error('Say how many people to seat.');
 if(n>max)throw limit(type==='dining'?'The largest dining table seats '+max+'. Try '+max+' or fewer, or add a lounge area for the rest.':'The lounge seats up to '+max+' comfortably. Try '+max+' or fewer.');
 const replaced=w.items.filter(i=>groups[type].includes(i.kind)),anchorPiece=replaced.find(i=>type==='dining'?i.kind.startsWith('Dining'):families.table.includes(i.kind));
 const seat=replaced.find(i=>seating.includes(i.kind));
 const finish={fabric:o.fabric||seat?.fabric||w.fabric,wood:o.wood||seat?.wood||w.wood};
 w.items=w.items.filter(i=>!replaced.includes(i));
 const origin=o.zone?anchor(w,o.zone,'Rug'):anchorPiece?[anchorPiece.x,anchorPiece.z]:[0,0];
 const turn=o.facing?facingRot(o.facing,origin[0],origin[1]):0;
 const set=type==='dining'?diningSet(n):loungeSet(n,o.kind==='Modular'?'Modular':'Sofa');
 const spins=type==='dining'?(anchorPiece&&Math.abs(anchorPiece.rot)===90?[90,0]:[0,90]):o.facing?[turn]:[0,90,-90,180];
 const made=placeGroup(w,set,origin,spins,finish);
 if(!made)throw limit((type==='dining'?'Dining':'A lounge')+' for '+spell(n)+' does not fit'+(w.items.some(i=>!kinds[i.kind].flat)?' around the other pieces. Remove some first, or ask for fewer seats.':' in this footprint. Ask for fewer seats or a larger pergola.'));
 w.items=[...w.items,...made]
}
const opKeys=['op','target','kind','zone','facing','fabric','wood','count','seats','x','z','rot'];
// One grammar for buttons, the offline parser and the assistant. Returns {items} or throws a short buyer-facing message.
export function applyOps(s,ops){
 if(!Array.isArray(ops)||ops.length>16)throw Error('Too many changes at once.');
 const w={...s,items:[...s.items]};
 for(const o of ops){
  if(!o||typeof o!=='object'||Object.keys(o).some(k=>!opKeys.includes(k)))throw Error('Unsupported furniture change.');
  if(o.zone&&!zones.includes(o.zone)||o.facing&&!facings.includes(o.facing)||o.fabric&&!Object.hasOwn(fabrics,o.fabric)||o.wood&&!Object.hasOwn(woods,o.wood))throw Error('Choose an available placement or finish.');
  if(['x','z','rot'].some(k=>o[k]!==undefined&&!(Number.isFinite(o[k])&&Math.abs(o[k])<=(k==='rot'?360:20))))throw Error('Furniture is outside the room.');
  if(o.op==='clear'){w.items=[];continue}
  if(o.op==='dining'||o.op==='lounge'){group(w,o);if(w.items.length>40)throw Error('Keep the room to 40 pieces or fewer.');continue}
  if(o.op==='layout'){if(!layouts.includes(o.kind))throw Error('Choose an available layout.');w.items=layout(o.kind,w);continue}
  if(o.op==='add'){
   const count=o.count??1;
   if(!Object.hasOwn(kinds,o.kind))throw Error('Choose an available furniture piece.');
   if(!Number.isInteger(count)||count<1||count>8)throw Error('Add up to 8 pieces at a time.');
   if(w.items.length+count>40)throw limit('Keep the room to 40 pieces or fewer.');
   for(let i=0;i<count;i++)addItem(w,o.kind,o);continue
  }
  const list=pick(w,o.target||o.kind);
  if(!list.length&&['remove','recolor'].includes(o.op)&&(o.target==='all'||Object.hasOwn(groups,o.target)))continue;
  if(!list.length)throw limit('There is no '+(kinds[o.target]?.label||o.target||o.kind||'piece').toLowerCase()+' in the room.');
  const ids=new Set(list.map(i=>i.id));
  if(o.op==='remove'){w.items=w.items.filter(i=>!ids.has(i.id));continue}
  if(o.op==='duplicate'){
   for(const it of list){
    if(w.items.length>=40)break;
    const c=findSpot(w,{...it,id:nextId(w.items),x:it.x+.35,z:it.z+.35},w.items);
    if(!c)throw limit('No free floor for another '+kinds[it.kind].label.toLowerCase()+'.');
    w.items=[...w.items,c]
   }
   continue
  }
  if(o.op==='replace'){
   if(!Object.hasOwn(kinds,o.kind))throw Error('Choose an available furniture piece.');
   for(const it of list){
    const rest=w.items.filter(i=>i.id!==it.id),n={...it,kind:o.kind,fabric:o.fabric||it.fabric,wood:o.wood||it.wood},spot=findSpot(w,clampItem(w,n),rest);
    if(!spot)throw limit('No free floor for the '+kinds[o.kind].label.toLowerCase()+'.');
    w.items=w.items.map(i=>i.id===it.id?spot:i)
   }
   continue
  }
  if(!['move','rotate','recolor'].includes(o.op))throw Error('Unsupported furniture change.');
  w.items=w.items.map(it=>{
   if(!ids.has(it.id))return it;
   const n={...it};
   if(o.op==='recolor'){if(o.fabric)n.fabric=o.fabric;if(o.wood)n.wood=o.wood;return n}
   if(o.op==='rotate')n.rot=o.rot!==undefined?norm(o.rot):o.facing?facingRot(o.facing,n.x,n.z):norm(n.rot+90);
   if(o.op==='move'){
    const b=bounds(w);
    if(o.zone==='opposite'){if(Math.abs(n.x)/b.W>Math.abs(n.z)/b.D){n.x=-n.x;n.rot=norm(-n.rot)}else{n.z=-n.z;n.rot=norm(180-n.rot)}}
    else if(o.zone){[n.x,n.z]=anchor(w,o.zone,n.kind);if(seating.includes(n.kind))n.rot=facingRot(o.facing||'center',n.x,n.z)}
    if(o.x!==undefined)n.x=round(o.x);if(o.z!==undefined)n.z=round(o.z);
    if(o.facing)n.rot=facingRot(o.facing,n.x,n.z);if(o.rot!==undefined)n.rot=norm(o.rot);
    Object.assign(n,clampItem(w,n));
   }
   return findSpot(w,n,w.items.filter(i=>i.id!==it.id))||it
  });
 }
 return {items:w.items}
}
export function measure(mm,u){
 if(u==='ft'){let i=Math.round(mm/25.4);return Math.floor(i/12)+'′ '+i%12+'″'}
 return +(mm/(u==='m'?1000:10)).toFixed(3)+' '+u
}
const num={a:1,an:1,one:1,single:1,two:2,pair:2,double:2,three:3,triple:3,four:4,five:5,six:6,seven:7,eight:8};
const fabricWords={beige:'Sand',sand:'Sand',tan:'Sand',cream:'Ivory',ivory:'Ivory',white:'Ivory',linen:'Linen',natural:'Linen',grey:'Mist',gray:'Mist',mist:'Mist',blue:'Navy',navy:'Navy',green:'Sage',sage:'Sage',terracotta:'Sienna',rust:'Sienna',orange:'Sienna',sienna:'Sienna',charcoal:'Charcoal',black:'Charcoal',dark:'Charcoal'};
const finishWords={black:'Graphite',graphite:'Graphite',charcoal:'Graphite',anthracite:'Anthracite',grey:'Anthracite',gray:'Anthracite',white:'Chalk',chalk:'Chalk',silver:'Silver',aluminum:'Silver',aluminium:'Silver',bronze:'Bronze',brown:'Bronze',clay:'Clay',olive:'Olive',green:'Olive'};
const woodWords={teak:'Teak',oak:'Oak',walnut:'Walnut'};
const kindWords=[['Corner',/l[- ]?shaped|sectional|corner (sofa|couch)/],['Modular',/modular|low (sofa|couch)/],['Sofa',/\b(sofas?|couch(es)?|settees?)\b/],['Club',/armchairs?|club chairs?/],
 ['Seat',/dining chairs?/],['Chair',/\b(lounge )?chairs?\b|loungers?/],['Dining8',/dining table for (8|eight)|large dining table/],['Dining',/dining table/],['Stone',/round (coffee )?table|stone table/],
 ['Side',/side tables?/],['Table',/\b(coffee )?tables?\b/],['Grass',/\bgrass(es)? planters?|\bgrasses\b/],['Planter',/olive trees?|\btrees?\b|\bplants?\b|planters?|greenery/],['Rug',/\brugs?\b|carpets?/],
 ['Lantern',/lanterns?|candles?/],['Kitchen',/kitchen|grill|bbq|barbecue/],['Heater',/heaters?\b/]];
const generic={Sofa:'sofa',Chair:'chair',Table:'table',Planter:'plant'};
const word=(part,map)=>Object.entries(map).find(([w])=>new RegExp('\\b'+w+'\\b').test(part))?.[1];
const where=part=>/opposite|other side/.test(part)?'opposite':/\bcorners?\b/.test(part)?'corner':/\b(left)\b/.test(part)?'left':/\b(right)\b/.test(part)?'right':/\b(front|garden)\b/.test(part)?'front':/\b(back|rear|wall|house)\b/.test(part)?'back':/\b(center|centre|middle)\b/.test(part)?'center':'';
// Offline parser for direct requests. Any part it cannot read returns {} so the caller can ask Claude or show examples.
export function localEdit(text,s){
 const out={},ops=[];let prevOff=false;
 for(const raw of text.toLowerCase().replace(/[.!?]/g,' ').split(/,|;|\band\b|\bthen\b|\bplus\b|\balso\b/)){
  const part=raw.trim();if(!part)continue;
  let handled=false;const put=(k,v)=>{out[k]=v;handled=true};
  // "remove the glass and curtains": a verbless part inherits the previous removal.
  const verb=/\b(add|put|place|include|want|give|lower|raise|open|close|make|set|turn|show|move|use|switch|change|keep)\b/.test(part);
  const on=!(/\b(no|without|off|remove|hide|delete|take out|turn off|clear|get rid of)\b/.test(part)||!verb&&prevOff);prevOff=!on;
  if(/don't|do not|except|instead|maybe|\b(not|bigger|smaller|longer|shorter|wider|narrower|pool|television|tv|ottoman|fire ?pit|bench)\b/.test(part))return {};
  const dining=part.match(/dining.*?\b(?:for|seats?|seating)\s+(\d+|two|three|four|five|six|seven|eight)\b/);
  if(dining){const n=+dining[1]||num[dining[1]];if(!n||n>maxSeats.dining)return {};ops.push({op:'clear'},{op:'dining',seats:n});continue}
  if(/\b(empty|clear) (the )?(room|furniture|deck)\b|remove (all|everything)( the)?( furniture)?$/.test(part)){ops.push({op:'layout',kind:'Empty'});continue}
  const lay=part.match(/\b(lounge|conversation|entertain(?:ing)?) (layout|setup|area)\b/);
  if(lay){ops.push({op:'layout',kind:{lounge:'Lounge',conversation:'Conversation'}[lay[1]]||'Entertain'});continue}
  const found=kindWords.find(([,re])=>re.test(part));
  if(found&&!/\b(cushions?|fabric|upholstery)\b.*\ball\b/.test(part)){
   const [kind]=found,m=part.match(found[1]),gen=generic[kind]&&!/l[- ]?shaped|lounge chair|coffee table|olive/.test(part);
   const target=gen?generic[kind]:kind,before=part.slice(0,m.index);
   const count=+(before.match(/\b(\d)\b/)?.[1])||num[before.match(/\b(a|an|one|two|pair|three|four|five|six|seven|eight)\b/)?.[1]]||1;
   const zone=where(part.replace(/facing.*$/,'')),face=part.match(/facing (?:the |each other|)?\s*(garden|front|back|house|wall|left|right|center|centre|middle|table|each other|view)/)?.[1];
   const facing=face?({garden:'front',view:'front',house:'back',wall:'back',centre:'center',middle:'center',table:'center','each other':'center'}[face]||face):'';
   const fabric=word(part,fabricWords)||'',wood=word(part,woodWords)||'';
   if(!on)ops.push({op:'remove',target});
   else if(/\b(move|put|place|shift|slide|push)\b/.test(part)&&!/\b(add|another|new)\b/.test(part))ops.push({op:'move',target,zone,facing});
   else if(/\b(rotate|turn|spin)\b/.test(part)||/^(make|have|let)\b.*\bface/.test(part))ops.push({op:'rotate',target,facing});
   else if(/\b(make|change|recolou?r|paint|switch)\b/.test(part)&&(fabric||wood))ops.push({op:'recolor',target,fabric,wood});
   else if(/\b(duplicate|copy)\b/.test(part))ops.push({op:'duplicate',target});
   else ops.push({op:'add',kind,count,zone:zone==='opposite'?'':zone,facing,fabric,wood});
   continue
  }
  if(/\b(night|dusk|evening)\b/.test(part))put('time',on?'Night':'Day');
  if(/\bsunset\b/.test(part))put('time','Sunset');
  if(/golden/.test(part))put('time','Golden');
  if(/daytime|daylight|morning|\bday\b|midday|noon/.test(part))put('time','Day');
  if(/\bleds?\b|\blights?\b|lighting|\blamps?\b/.test(part)){
   put('led',on);
   if(on&&/\bwarm/.test(part))put('warmth',2400);if(on&&/\b(cool|white|neutral)\b/.test(part))put('warmth',4000);
   if(on&&/\b(dim|soft|low|subtle)\b/.test(part))put('glow',35);if(on&&/\b(bright|full|max)/.test(part))put('glow',100);
  }
  const type=/screens?|blinds?|shades?|privacy/.test(part)?'Screen':/glass|glazing|windows?/.test(part)?'Glass':/curtains?|drapes?/.test(part)?'Curtain':'';
  if(type){
   const named=/left|right|back|front|\ball\b|every|each|around/.test(part);
   const list=sides.filter(k=>part.includes(k)||/\ball\b|every|each|around/.test(part)||(!on&&!named&&(out[k]??s[k])===type));
   if(!list.length&&on)return {};handled=true;
   list.forEach(k=>put(k,on&&!/raise|retract|open/.test(part)?type:'None'));
  }
  if(/louv|roof|slats?|blades?/.test(part)){
   const deg=part.match(/(\d{1,3})\s*(?:°|deg|%|$)/);
   if(deg)put('angle',part.includes('%')?Math.round(+deg[1]*1.15):+deg[1]);else if(/close|shut/.test(part))put('angle',0);else if(/half/.test(part))put('angle',58);else if(/open/.test(part))put('angle',/fully|all the way|max/.test(part)?115:90);
  }
  const fabricCtx=/\b(cushions?|fabric|upholstery|pillows?)\b/.test(part),woodCtx=/\b(wood|timber|furniture frames?)\b/.test(part)&&!/deck|floor/.test(part);
  if(fabricCtx&&word(part,fabricWords)){const f=word(part,fabricWords);put('fabric',f);ops.push({op:'recolor',target:'all',fabric:f})}
  else if(woodCtx&&word(part,woodWords)){const f=word(part,woodWords);put('wood',f);ops.push({op:'recolor',target:'all',wood:f})}
  else if(!/floor|deck|ground|paving/.test(part)){
   const f=word(part,finishWords);
   if(f)put(/roof|slats|louv|blades/.test(part)&&!/frame|posts?|beams?/.test(part)?'roof':'frame',f);
   if(f&&/\b(everything|all|both)\b/.test(part))put('roof',f);
  }
  if(/\b(floor|deck|decking|ground|paving|patio|tiles?)\b/.test(part)){
   const f=/lime|stone|tiles?/.test(part)?'Limestone':/concrete/.test(part)?'Concrete':/composite|grey|gray/.test(part)?'Grey composite':/lawn|grass/.test(part)?'Lawn':/teak|wood|timber/.test(part)?'Teak deck':'';
   if(f)put('floor',f);
  }
  if(/wall[- ]?mount|(attach|fix)(ed)? to (the )?(house|wall)|against (the )?(house|wall)/.test(part))put('mount',on?'Wall':'Freestanding');
  if(/free[- ]?standing/.test(part))put('mount','Freestanding');
  const mod=part.match(/\b(\d|one|two|three|single|double|triple) (modules?|bays?)\b/);if(mod)put('modules',+mod[1]||num[mod[1]]);
  const dim=part.match(/(\d+(?:\.\d+)?)\s*(mm|cm|m|meters?|metres?|ft|feet|foot|')\s*(?:\w+\s){0,2}?(wide|width|across|deep|depth|high|height|tall)/)||
   (m=>m&&[m[0],m[2],m[3],m[1]])(part.match(/(width|depth|height)\D{0,12}?(\d+(?:\.\d+)?)\s*(mm|cm|m|meters?|metres?|ft|feet|foot|')/));
  if(dim){
   const mm=Math.round(+dim[1]*({mm:1,cm:10,m:1000}[dim[2]]||(/^(ft|feet|foot|')$/.test(dim[2])?304.8:1000)));
   const k=/wide|width|across/.test(dim[3])?'span':/deep|depth/.test(dim[3])?'depth':'height';
   const mods=out.modules||s.modules;put(k,k==='span'?Math.round((mm+(mods-1)*136)/mods):mm);
  }
  if(!handled)return {};
 }
 if(ops.length)Object.assign(out,applyOps({...s,...out},ops));
 return validate(out,true)
}
// Short confirmation built from what actually changed, never from the assistant's own wording.
export function describe(before,after){
 const tally=items=>items.reduce((n,i)=>(n[i.kind]=(n[i.kind]||0)+1,n),{}),a=tally(before.items),b=tally(after.items),out=[];
 const diff=k=>(b[k]||0)-(a[k]||0),table=b.Dining||b.Dining8,dining=table&&b.Seat&&['Seat','Dining','Dining8'].some(diff);
 if(dining)out.push((a.Seat&&(a.Dining||a.Dining8)?'Your table now seats ':'Created a dining area for ')+spell(b.Seat)+'.');
 const list=sign=>Object.keys(kinds).filter(k=>diff(k)*sign>0&&!(dining&&groups.dining.includes(k))).map(k=>{const n=diff(k)*sign,l=kinds[k].label.toLowerCase().replace(/ for \d/,'');return n>1?spell(n)+' '+l+'s':(/^[aeio]/.test(l)?'an ':'a ')+l});
 const join=l=>l.length>1?l.slice(0,-1).join(', ')+' and '+l.at(-1):l[0];
 if(before.items.length&&!after.items.length)out.push('Removed all furniture.');
 else{
  const added=list(1),removed=list(-1);
  if(added.length)out.push('Added '+join(added)+'.');else if(removed.length&&!dining)out.push('Removed '+join(removed)+'.');
  const old=new Map(before.items.map(i=>[i.id,i])),same=after.items.map(i=>[old.get(i.id),i]).filter(([p,i])=>p&&p.kind===i.kind);
  if(!added.length&&!removed.length&&!dining&&same.some(([p,i])=>p.x!==i.x||p.z!==i.z||p.rot!==i.rot))out.push('Rearranged the furniture.');
  if(same.some(([p,i])=>p.fabric!==i.fabric||p.wood!==i.wood))out.push('Updated furniture finishes.');
 }
 const names={led:'lighting',glow:'lighting',warmth:'lighting',angle:'louvers',roof:'louvers',time:'time of day',span:'width',mount:'mounting',floor:'floor',frame:'frame',depth:'depth',height:'height',modules:'modules'};
 const changed=[...new Set(editable.filter(k=>k!=='items'&&before[k]!==after[k]).map(k=>names[k]||(sides.includes(k)?k+' side':'')).filter(Boolean))];
 if(changed.length)out.push('Updated '+join(changed)+'.');
 return out.join(' ')||'Nothing needed to change.'
}
export function summary(s){
 const n={};for(const i of s.items)n[kinds[i.kind].label]=(n[kinds[i.kind].label]||0)+1;
 return [
 ['Footprint',measure(width(s),s.unit)+' × '+measure(s.depth,s.unit)+(s.modules>1?' • '+s.modules+' modules':'')],
 ['Height',measure(s.height,s.unit)+' • '+(s.mount==='Wall'?'wall-mounted':'freestanding')],
 ['Frame & louvers',s.frame+' / '+s.roof+' • '+s.angle+'°'],
 ['Sides',sides.filter(k=>s[k]!=='None').map(k=>k[0].toUpperCase()+k.slice(1)+' '+s[k].toLowerCase()).join(', ')||'Open'],
 ['Lighting',s.led?'LED '+s.glow+'% • '+s.warmth+' K':'None'],
 ['Floor',s.floor],
 ['Furniture',Object.entries(n).map(([k,v])=>(v>1?v+' × ':'')+k).join(', ')||'Empty'],
 ['Cushions & wood',s.fabric+' / '+s.wood],
 ['Use & site',[s.use,s.site,s.surface].join(' / ')]
 ]
}
