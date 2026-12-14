import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {finishes,fabrics,woods,width,bounds} from './config.js';

// Local +Z faces the buyer, +X runs along the front fascia, Y is up. All geometry is in metres.
const web=typeof document!=='undefined',P=.136;
const group=(parent,name,x=0,y=0,z=0)=>{const g=new T.Group();g.name=name;g.position.set(x,y,z);parent?.add(g);return g};
function mesh(g,name,geo,m,x,y,z){const o=new T.Mesh(geo,m);o.name=name;o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o}
const shape=(w,h,d,r)=>r?new RoundedBoxGeometry(w,h,d,r>.02?3:1,r):new T.BoxGeometry(w,h,d);
const box=(g,name,m,w,h,d,x,y,z,r=0)=>mesh(g,name,shape(w,h,d,r),m,x,y,z);
// Furniture reuses geometry and materials between pieces. Shared resources are never disposed.
const geos=new Map(),mats=new Map();
const shared=(map,key,make)=>{if(!map.has(key)){const v=make();v.userData.shared=true;if(v.isMaterial)v.name=key;map.set(key,v)}return map.get(key)};
const B=(g,name,m,w,h,d,x,y,z,r=0)=>mesh(g,name,shared(geos,[w,h,d,r]+'',()=>shape(w,h,d,r)),m,x,y,z);
const C=(g,name,m,rt,rb,h,x,y,z,n=32)=>mesh(g,name,shared(geos,['c',rt,rb,h,n]+'',()=>new T.CylinderGeometry(rt,rb,h,n)),m,x,y,z);

function rng(seed){return()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// Procedural detail maps keep the studio offline and small. Browser only: Node builds export flat colours.
const textures={};
function paint(key,w,h,draw,repeat=1,srgb=true){
 if(!web)return null;
 if(!textures[key]){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h,rng(w*7+h));
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.repeat.set(repeat,repeat);if(srgb)t.colorSpace=T.SRGBColorSpace;t.userData.shared=true;textures[key]=t
 }
 return textures[key]
}
const noise=(g,w,h,r,lo,hi)=>{const d=g.getImageData(0,0,w,h);for(let i=0;i<d.data.length;i+=4){const v=lo+r()*(hi-lo);d.data[i]*=v;d.data[i+1]*=v;d.data[i+2]*=v}g.putImageData(d,0,0)};
const grain=()=>paint('grain',1024,128,(g,w,h,r)=>{
 g.fillStyle='#ece9e4';g.fillRect(0,0,w,h);
 for(let i=0;i<70;i++){
  const y=r()*h,a=.05+r()*.16,f=50+r()*120;g.strokeStyle=`rgba(${70+r()*30|0},${48+r()*20|0},${30+r()*15|0},${a})`;g.lineWidth=.6+r()*2.4;
  g.beginPath();for(let x=-8;x<=w+8;x+=16)g.lineTo(x,y+Math.sin(x/f+i)*3+Math.sin(x/17+i*3)*.6);g.stroke()
 }
 for(let k=0;k<3;k++){const x=r()*w,y=r()*h;g.fillStyle='rgba(70,45,28,.18)';g.beginPath();g.ellipse(x,y,9+r()*8,3+r()*2,0,0,7);g.fill()}
 noise(g,w,h,r,.94,1);
});
const powder=()=>paint('powder',256,256,(g,w,h,r)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);noise(g,w,h,r,.86,1)},5,false);
const weave=()=>paint('weave',64,64,(g,w,h,r)=>{
 g.fillStyle='#fff';g.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){g.fillStyle=`rgba(0,0,0,${((x+y)/4)%2?.07:.15})`;g.fillRect(x,y,4,(x/4+y/4)%2?4:2)}
 noise(g,w,h,r,.92,1);
},14);
const stone=()=>paint('stone',512,512,(g,w,h,r)=>{
 g.fillStyle='#fff';g.fillRect(0,0,w,h);
 for(const [x,y] of [[0,0],[256,0],[0,256],[256,256]]){g.fillStyle=`rgba(${120+r()*40|0},110,95,${.03+r()*.06})`;g.fillRect(x,y,256,256)}
 for(let i=0;i<500;i++){g.fillStyle=`rgba(90,80,70,${r()*.05})`;g.beginPath();g.arc(r()*w,r()*h,1+r()*9,0,7);g.fill()}
 g.fillStyle='rgba(60,55,50,.45)';g.fillRect(0,0,w,3);g.fillRect(0,0,3,h);g.fillRect(0,255,w,3);g.fillRect(255,0,3,h);noise(g,w,h,r,.93,1);
});
const concrete=()=>paint('concrete',512,512,(g,w,h,r)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle=`rgba(70,70,70,${r()*.04})`;g.beginPath();g.arc(r()*w,r()*h,2+r()*30,0,7);g.fill()}noise(g,w,h,r,.9,1)});
const lawn=()=>paint('lawn',256,256,(g,w,h,r)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);for(let i=0;i<5000;i++){g.strokeStyle=`rgba(${20+r()*40|0},${50+r()*50|0},10,${.1+r()*.2})`;g.beginPath();const x=r()*w,y=r()*h;g.moveTo(x,y);g.lineTo(x+r()*2-1,y-3-r()*5);g.stroke()}},40);

const phys=(o)=>new T.MeshPhysicalMaterial(o);
const std=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const fabricMat=f=>shared(mats,'Fabric '+f,()=>phys({color:fabrics[f],roughness:.94,sheen:.8,sheenRoughness:.7,sheenColor:new T.Color(fabrics[f]).lerp(new T.Color('#ffffff'),.4),map:weave(),bumpMap:weave(),bumpScale:.6}));
const rugMat=f=>shared(mats,'Rug '+f,()=>phys({color:new T.Color(fabrics[f]).multiplyScalar(.55),roughness:1,sheen:.5,sheenColor:new T.Color(fabrics[f]),map:weave(),bumpMap:weave(),bumpScale:1}));
const woodMat=w=>shared(mats,'Wood '+w,()=>phys({color:woods[w],roughness:.56,map:grain(),bumpMap:grain(),bumpScale:.5,clearcoat:.12,clearcoatRoughness:.6}));
const M=(key,make)=>shared(mats,key,make);
const steel=()=>M('Powder-coated steel',()=>phys({color:'#2f2e2c',roughness:.45,metalness:.55,clearcoat:.2,bumpMap:powder(),bumpScale:.3}));
const ceramic=()=>M('Stoneware',()=>phys({color:'#eee6d6',roughness:.32,clearcoat:.4}));
const stoneMat=()=>M('Travertine',()=>phys({color:'#d8cfbf',roughness:.5,map:concrete(),bumpMap:concrete(),bumpScale:.4}));
const chrome=()=>M('Brushed steel',()=>phys({color:'#b9b9b6',roughness:.28,metalness:1}));
const cord=()=>M('Rope weave',()=>phys({color:'#5d554a',roughness:.95,map:weave(),bumpMap:weave(),bumpScale:1.2}));
export const glow={heat:null,candle:null};
const heatMat=()=>glow.heat=M('Heater element',()=>Object.assign(std('#3a2a22',.4),{emissive:new T.Color('#ff5a1f'),emissiveIntensity:1.2}));
const candleMat=()=>glow.candle=M('Candle',()=>Object.assign(std('#f6ead2',.6),{emissive:new T.Color('#ffb35c'),emissiveIntensity:1.5}));
const glassMat=()=>M('Clear glass',()=>phys({color:'#e9f1f1',roughness:.03,metalness:0,transparent:true,opacity:.18,ior:1.5,specularIntensity:1,envMapIntensity:1.6,depthWrite:false,side:T.DoubleSide}));

// Frame materials belong to the scene so finishes can blend without rebuilding geometry.
export function materials(s){
 const coat=(name,c)=>{const m=phys({name,color:finishes[c],roughness:.5,metalness:.22,clearcoat:.22,clearcoatRoughness:.5,bumpMap:powder(),bumpScale:.35});m.userData.shared=true;return m};
 const out={metal:coat('Frame powder coat',s.frame),blade:coat('Louver powder coat',s.roof),trim:coat('Trim',s.frame),
  seal:std('#18191b',.7),led:Object.assign(std('#efe7d4',.35),{name:'LED diffuser',emissive:new T.Color('#ffd9a0'),emissiveIntensity:0}),
  glass:glassMat(),
  mesh:Object.assign(phys({name:'Screen mesh',color:'#47443f',roughness:.9,transparent:true,opacity:.8,side:T.DoubleSide,map:weave(),sheen:.3}),{}),
  curtain:phys({name:'Curtain',color:'#efe9dd',roughness:.95,sheen:1,sheenRoughness:.6,sheenColor:new T.Color('#ffffff'),transparent:true,opacity:.9,side:T.DoubleSide,map:weave()}),
  plaster:phys({name:'Rendered wall',color:'#e6e0d5',roughness:.95,map:concrete(),bumpMap:concrete(),bumpScale:.6})};
 out.trim.color.multiplyScalar(.78);
 for(const m of Object.values(out))m.userData.shared=true;
 return out
}
function bladeGeometry(pitch,run){
 const pts=[[-.5,-.07],[.45,-.07],[.49,.065],[.5,.105],[.43,.105],[.405,.056],[-.42,.094],[-.43,.126],[-.49,.126]];
 const profile=new T.Shape();pts.forEach(([x,y],i)=>profile[i?'lineTo':'moveTo'](x*pitch,y*pitch));profile.closePath();
 const body=new T.ExtrudeGeometry(profile,{depth:run,bevelEnabled:false,curveSegments:1});body.translate(0,0,-run/2);body.clearGroups();
 const cap=z=>new T.BoxGeometry(pitch*.97,pitch*.2,.012).translate(0,pitch*.03,z).toNonIndexed();
 const pin=z=>new T.CylinderGeometry(.008,.008,.03,10).rotateX(Math.PI/2).translate(0,0,z).toNonIndexed();
 return mergeGeometries([body,cap(-run/2-.006),cap(run/2+.006),pin(-run/2-.02),pin(run/2+.02)])
}
export function buildFrame(s,m=materials(s)){
 const g=group(null,'Pergola frame'),W=width(s)/1000,D=s.depth/1000,S=s.span/1000,h=s.height/1000,b=.206,u=h-b,wall=s.mount==='Wall';
 const xs=Array.from({length:s.modules+1},(_,i)=>-W/2+P/2+i*(S-P)),zf=D/2-P/2,colliders=[],blades=[],leds=[];
 const solid=(x0,y0,z0,x1,y1,z1)=>colliders.push(new T.Box3(new T.Vector3(x0,y0,z0),new T.Vector3(x1,y1,z1)));
 const bolt=new T.CylinderGeometry(.01,.01,.01,10);
 for(const x of xs)for(const z of wall?[zf]:[zf,-zf]){
  const post=group(g,'Post',x,0,z),out=Math.sign(z);
  box(post,'Column',m.metal,P,u,P,0,u/2,0,.004);
  box(post,'Base plate',m.trim,.19,.012,.19,0,.006,0,.002);
  for(const a of [-1,1])for(const c of [-1,1])mesh(post,'Anchor bolt',bolt,m.seal,a*.075,.017,c*.075);
  box(post,'Foot cover',m.trim,P+.012,.075,P+.012,0,.05,0,.004);
  for(const a of [-1,1])box(post,'Reveal',m.seal,.006,u-.22,.004,a*.036,u/2+.05,out*(P/2+.0006));
  box(post,'Drain outlet',m.seal,.05,.014,.004,0,.13,out*(P/2+.0012));
  solid(x-P/2,0,z-P/2,x+P/2,u,z+P/2);
 }
 const beam=(name,x,z,lx,lz)=>{
  const o=group(g,name,x,u,z);
  box(o,'Perimeter beam',m.metal,lx,b,lz,0,b/2,0,.003);
  box(o,'Cover cap',m.metal,lx+.006,.1,lz+.006,0,b-.05,0,.003);
  box(o,'Shadow line',m.seal,lx+.007,.005,lz+.007,0,b-.102,0);
  return o
 };
 for(const z of [zf,-zf])beam(z>0?'Front beam':'Back beam',0,z,W,P);
 xs.forEach((x,i)=>beam(i===0?'Left beam':i===s.modules?'Right beam':'Centre beam',x,0,P,D-2*P));
 const count=Math.round((S-.18)/.175),pitch=(S-2*P)/count,run=D-2*P-.02,geo=bladeGeometry(pitch,run),angle=s.angle*Math.PI/180;
 for(let i=0;i<s.modules;i++){
  const cx=(xs[i]+xs[i+1])/2,L=S-2*P;
  for(const z of [zf,-zf]){
   const inward=-Math.sign(z);
   box(g,'Gutter',m.trim,L,.046,.06,cx,u+.03,z+inward*(P/2+.03));
   box(g,'Gutter lip',m.metal,L,.064,.01,cx,u+.07,z+inward*(P/2+.056));
   leds.push(box(g,'LED strip',m.led,L-.04,.012,.02,cx,u+.002,z+inward*(P/2+.045)));
  }
  for(const x of [xs[i]+P/2+.012,xs[i+1]-P/2-.012])leds.push(box(g,'LED strip',m.led,.02,.012,run-.12,x,u+.002,0));
  box(g,'Motor housing',m.trim,.07,.08,.42,xs[i]+P/2+.04,u+.07,-zf+P/2+.36,.006);
  for(let j=0;j<count;j++){
   const pivot=group(g,'Louver_'+(i?i+1+'_':'')+String(j+1).padStart(2,'0'),cx+(j-(count-1)/2)*pitch,h-.067,0);
   mesh(pivot,'Blade',geo,m.blade,0,0,0);pivot.rotation.z=angle;blades.push(pivot)
  }
 }
 if(wall){
  box(g,'House wall',m.plaster,W+2.4,h+.7,.22,0,(h+.7)/2-.13,-D/2-.11);
  for(const x of xs)box(g,'Wall bracket',m.trim,.16,.26,.05,x,u+.1,-D/2+.025,.004);
  solid(-W/2-1.2,-.2,-D/2-.22,W/2+1.2,h+.6,-D/2);
 }
 solid(-W/2,u-.02,-D/2,W/2,h+.03,D/2);
 const segs={front:[],back:[],left:[[xs[0],0,-Math.PI/2,D-2*P]],right:[[xs.at(-1),0,Math.PI/2,D-2*P]]};
 for(let i=0;i<s.modules;i++){const cx=(xs[i]+xs[i+1])/2,L=xs[i+1]-xs[i]-P;segs.front.push([cx,zf,0,L]);segs.back.push([cx,-zf,Math.PI,L])}
 return {group:g,blades,leds,colliders,segs,u,h,xs}
}
// Each enclosure has a fixed part and a moving part: screens and curtains drop or draw, glass slides.
export function buildSide(key,type,f,m){
 const out=group(null,key+' side'),moving=[];let axis='y';
 if(type==='None')return {group:out,moving,axis};
 for(const [x,z,rot,L] of f.segs[key]){
  const seg=group(out,key+' '+type.toLowerCase(),x,f.u,z);seg.rotation.y=rot;
  if(type==='Screen'){
   box(seg,'Cassette',m.trim,L,.11,.11,0,-.055,0,.004);
   for(const a of [-1,1])box(seg,'Guide channel',m.trim,.034,f.u-.11,.05,a*(L/2-.017),-(f.u+.11)/2,0,.003);
   const drop=group(seg,'Screen drop',0,-.11,0),H=f.u-.15;moving.push(drop);
   box(drop,'Screen fabric',m.mesh,L-.068,H,.004,0,-H/2,0);
   box(drop,'Bottom bar',m.trim,L-.07,.04,.034,0,-H-.02,0,.004);
  }else if(type==='Glass'){
   axis='x';
   box(seg,'Head track',m.trim,L,.05,.1,0,-.025,0,.003);
   box(seg,'Floor track',m.trim,L,.018,.1,0,-f.u+.009,0,.003);
   const slide=group(seg,'Sliding panels',-L/2,0,0),n=Math.max(2,Math.ceil(L/1.25)),pw=L/n+.03,H=f.u-.07;moving.push(slide);
   for(let i=0;i<n;i++){
    const pane=group(slide,'Glass panel',(i+.5)*L/n,-.05-H/2+.018,i%2?-.022:.022);
    box(pane,'Glass',m.glass,pw-.03,H-.05,.01,0,0,0).castShadow=false;
    for(const a of [-1,1]){box(pane,'Stile',m.trim,.024,H,.028,a*(pw/2-.012),0,0);box(pane,'Rail',m.trim,pw,.03,.028,0,a*(H/2-.015),0)}
   }
  }else{
   axis='x';
   const rod=box(seg,'Curtain rail',m.trim,L,.03,.03,0,-.03,.04,.006);rod.castShadow=false;
   const H=f.u-.07,geo=new T.PlaneGeometry(L,H,Math.ceil(L*16),1),p=geo.attributes.position;
   for(let i=0;i<p.count;i++)p.setZ(i,.035*Math.sin((p.getX(i)+L/2)*Math.PI*8));
   geo.translate(L/2,-H/2-.05,.04);geo.computeVertexNormals();
   const draw=group(seg,'Curtain draw',-L/2,0,0);moving.push(draw);mesh(draw,'Curtain',geo,m.curtain,0,0,0);
  }
 }
 return {group:out,moving,axis}
}
export function buildDeck(s){
 const g=group(null,'Floor'),b=bounds(s),w=b.x1-b.x0,d=b.z1-b.z0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2;
 if(s.floor==='Lawn'){box(g,'Lawn',M('Lawn',()=>phys({color:'#7d8f52',roughness:1,map:lawn(),bumpMap:lawn(),bumpScale:2})),18,.04,18,0,-.02,0).castShadow=false;return g}
 if(s.floor==='Teak deck'||s.floor==='Grey composite'){
  const teak=s.floor==='Teak deck',pal=teak?['#b0855d','#a67c56','#b88f69','#ad8763','#a07752']:['#8f8d88','#83817c','#999792','#8a8883','#7f7d79'];
  const tone=pal.map((c,i)=>M('Board '+s.floor+i,()=>{const t=grain()?.clone()??null;t?.offset.set(i*.37,i*.23);if(t)t.userData.shared=true;return phys({color:c,roughness:teak?.62:.8,map:t,bumpMap:t,bumpScale:.8,clearcoat:teak?.08:0})}));
  box(g,'Deck frame',M('Deck edge',()=>phys({color:teak?'#6f533c':'#6d6c68',roughness:.8,map:grain()})),w,.086,d,cx,-.086,cz,.004);
  const n=Math.ceil(d/.154),step=d/n;
  for(let i=0;i<n;i++)box(g,'Deck board',tone[(i*7+(i/5|0))%5],w,.044,step-.005,cx,-.022,b.z0+(i+.5)*step,.003);
  return g
 }
 const lime=s.floor==='Limestone',t=(lime?stone():concrete())?.clone()??null;
 t?.repeat.set(w/(lime?1.2:3),d/(lime?1.2:3));
 box(g,lime?'Limestone paving':'Concrete slab',phys({name:s.floor,color:lime?'#ddd5c6':'#b9b6b0',roughness:lime?.55:.85,map:t,bumpMap:t,bumpScale:.6}),w,.13,d,cx,-.065,cz,.006);
 return g
}

export function makePiece(kind,it={}){
 const g=group(null,kind),wood=woodMat(it.wood||'Teak'),cloth=fabricMat(it.fabric||'Linen'),accent=fabricMat(it.fabric==='Sienna'?'Ivory':'Sienna'),ivory=ceramic(),iron=steel();
 const olive=M('Leaf',()=>std('#55652e',.7)),fern=M('Leaf tips',()=>std('#84915a',.7));
 const pillows=(xs,y,z)=>xs.forEach((x,i)=>B(g,'Throw pillow',i%2?fabricMat('Ivory'):accent,.42,.4,.15,x,y,z,.07).rotation.set(-.24,-Math.sign(x)*.27,Math.sign(x)*.15));
 if(kind==='Sofa'||kind==='Chair'){
  const sofa=kind==='Sofa',n=sofa?3:1,w=sofa?2.38:.86;
  for(const a of [-1,1])for(const b of [-1,1])B(g,'Foot',iron,.048,.17,.05,a*(w/2-.084),.085,b*.322,.007);
  B(g,'Timber plinth',wood,w,.082,.84,0,.196,0,.02);
  B(g,'Back rail',wood,w,.055,.05,0,.657,-.38,.012);
  for(let j=0;j<n*9;j++)B(g,'Back slat',wood,.036,.44,.026,(w-.09)*(j/(n*9-1)-.5),.435,-.38,.005);
  for(const side of [-1,1]){
   const x=side*(w/2-.04);
   B(g,'Arm',wood,.082,.05,.8,x,.539,0,.016);
   B(g,'Arm support',wood,.05,.33,.046,x,.38,.35,.009);
   for(let i=0;i<12;i++)B(g,'Cord',cord(),.016,.29,.012,x,.38,i*.055-.32);
  }
  const unit=(w-.16)/n;
  for(let i=0;i<n;i++){
   const x=(i-(n-1)/2)*unit;
   B(g,'Seat',cloth,unit-.009,.191,.755,x,.331,.038,.058);
   B(g,'Back cushion',cloth,unit-.006,.44,.183,x,.604,-.235,.071).rotation.x=-.19;
  }
  if(sofa)pillows([-.822,.822],.58,-.03);
 }else if(kind==='Modular'||kind==='Corner'){
  const w=kind==='Modular'?2.7:2.9,d=kind==='Modular'?1.02:1.9,dd=kind==='Modular'?d:.95,z0=-d/2+dd/2,u=w/3;
  const platform=(pw,pd,x,z)=>{B(g,'Recessed base',iron,pw-.1,.06,pd-.1,x,.03,z);B(g,'Platform',wood,pw,.09,pd,x,.105,z,.01)};
  platform(w,dd,0,z0);
  for(let i=0;i<3;i++){
   const x=(i-1)*u;
   B(g,'Seat cushion',cloth,u-.014,.2,dd-.2,x,.25,z0+.09,.06);
   B(g,'Back cushion',cloth,u-.04,.46,.22,x,.47,-d/2+.15,.08).rotation.x=-.14;
  }
  if(kind==='Corner'){
   const cd=d-dd,cz=-d/2+dd+cd/2,cx=-w/2+u/2;
   platform(u,cd,cx,cz);
   B(g,'Chaise cushion',cloth,u-.014,.2,cd-.02,cx,.25,cz,.06);
   B(g,'Side back cushion',cloth,dd-.32,.46,.22,-w/2+.15,.47,z0+.1,.08).rotation.set(0,Math.PI/2,.14);
   pillows([-1.1,1.15],.55,-.68);
  }else pillows([-1.05,1.05],.55,-.2);
 }else if(kind==='Club'){
  for(const a of [-1,1])for(const b of [-1,1])B(g,'Leg',wood,.045,.11,.045,a*.39,.055,b*.38,.006);
  B(g,'Base',cloth,.9,.24,.88,0,.23,0,.05);
  for(const a of [-1,1])B(g,'Arm',cloth,.16,.32,.88,a*.37,.5,0,.06);
  B(g,'Back',cloth,.9,.4,.18,0,.55,-.35,.07);
  B(g,'Seat cushion',cloth,.58,.13,.66,0,.415,.07,.05);
  B(g,'Back pillow',cloth,.56,.34,.14,0,.6,-.2,.06).rotation.x=-.18;
 }else if(kind==='Seat'){
  for(const a of [-1,1])for(const b of [-1,1])B(g,'Leg',wood,.035,.45,.035,a*.22,.225,b*.24,.004);
  B(g,'Seat frame',wood,.52,.04,.52,0,.45,0,.006);
  B(g,'Seat pad',cloth,.47,.05,.46,0,.495,.01,.02);
  for(const a of [-1,1])B(g,'Back post',wood,.035,.42,.035,a*.22,.66,-.255,.004);
  B(g,'Back rail',wood,.48,.05,.03,0,.855,-.255,.008);
  B(g,'Woven back',cord(),.44,.24,.014,0,.68,-.255,.004);
 }else if(kind==='Table'){
  for(const x of [-.51,.51])for(const z of [-.222,.222])B(g,'Leg',iron,.031,.27,.031,x,.135,z);
  for(let j=0;j<6;j++)B(g,'Slat',wood,1.22,.04,.097,0,.303,(j-2.5)*.109,.006);
  for(const x of [-.51,.51])B(g,'Brace',iron,.044,.044,.61,x,.262,0);
  C(g,'Bowl',ivory,.136,.078,.055,.246,.354,0);
  B(g,'Book',olive,.19,.03,.262,-.278,.342,.023,.003).rotation.y=.14;
  B(g,'Book pages',ivory,.174,.022,.24,-.258,.369,.02,.003).rotation.y=-.08;
 }else if(kind==='Stone'){
  C(g,'Top',stoneMat(),.45,.45,.05,0,.335,0,48);
  C(g,'Pedestal',wood,.24,.3,.31,0,.155,0,40);
  C(g,'Vase',ivory,.07,.05,.18,.12,.45,-.08);
 }else if(kind==='Side'){
  C(g,'Top',wood,.225,.225,.03,0,.485,0,40);
  C(g,'Stem',iron,.022,.022,.45,0,.245,0,12);
  C(g,'Foot',iron,.17,.17,.02,0,.01,0,40);
 }else if(kind==='Dining'||kind==='Dining8'){
  const [w,d]=kind==='Dining'?[2,1]:[2.6,1.05];
  B(g,'Top',wood,w,.045,d,0,.7375,0,.01);
  for(const a of [-1,1]){for(const b of [-1,1])B(g,'Leg',iron,.06,.715,.06,a*(w/2-.12),.3575,b*(d/2-.1),.004);B(g,'Apron',iron,w-.3,.06,.04,0,.685,a*(d/2-.1))}
  C(g,'Vase',ivory,.08,.06,.26,0,.89,0);
  C(g,'Platter',stoneMat(),.18,.16,.02,-.45,.77,.05);
 }else if(kind==='Planter'){
  C(g,'Pot',ivory,.203,.143,.4,0,.2,0);
  C(g,'Soil',iron,.19,.19,.01,0,.4,0);
  for(let i=0;i<4;i++){
   const stem=group(g,'Branch',0,.4,0);stem.rotation.y=i*2.4;stem.rotation.z=.15+.08*i;
   const h=1.03-i*.133;
   C(stem,'Stem',wood,.005,.016,h,0,h/2,0,8);
   for(let j=0;j<14;j++){
    const twig=group(stem,'Sprig',0,h*(.34+j*.049),0);twig.rotation.y=j*2.4;
    const leaf=mesh(twig,'Leaf',shared(geos,'leaf',()=>new T.SphereGeometry(1,9,5)),j%2?olive:fern,.092,.044,0);
    leaf.scale.set(.14,.016,.047);leaf.rotation.z=.48;
   }
  }
 }else if(kind==='Grass'){
  C(g,'Pot',M('Fibre clay',()=>phys({color:'#3d3b38',roughness:.85,map:concrete()})),.25,.2,.5,0,.25,0,40);
  C(g,'Soil',iron,.235,.235,.01,0,.5,0);
  const r=rng(9),blade=shared(geos,'grass',()=>new T.ConeGeometry(.012,1,3).translate(0,.5,0));
  for(let i=0;i<46;i++){const o=mesh(g,'Grass blade',blade,i%3?fern:olive,(r()-.5)*.3,.5,(r()-.5)*.3);o.scale.y=.35+r()*.55;o.rotation.set((r()-.5)*.7,r()*6,(r()-.5)*.7)}
 }else if(kind==='Rug'){
  B(g,'Rug',rugMat(it.fabric||'Linen'),3.02,.013,2.58,0,.0065,0,.005);
  for(let j=0;j<3;j++)for(const side of [-1,1])B(g,'Selvedge',ivory,.012,.002,2.57,side*(1.38+j*.036),.014,0);
 }else if(kind==='Lantern'){
  B(g,'Base',iron,.27,.03,.27,0,.015,0,.004);B(g,'Cap',iron,.28,.03,.28,0,.455,0,.004);B(g,'Handle',iron,.14,.014,.014,0,.49,0);
  for(const a of [-1,1])for(const b of [-1,1])B(g,'Post',iron,.018,.41,.018,a*.115,.235,b*.115);
  B(g,'Glass',glassMat(),.22,.4,.22,0,.235,0).castShadow=false;
  C(g,'Candle',candleMat(),.04,.04,.14,0,.1,0,16);
 }else if(kind==='Kitchen'){
  const body=M('Kitchen carcass',()=>phys({color:'#353432',roughness:.6,clearcoat:.2,bumpMap:powder(),bumpScale:.3}));
  B(g,'Plinth',iron,2.16,.08,.62,0,.04,-.02);
  B(g,'Carcass',body,2.18,.8,.66,0,.48,-.01,.004);
  for(let i=0;i<4;i++)B(g,'Door',wood,.525,.72,.02,(i-1.5)*.54,.48,.33,.004);
  B(g,'Worktop',stoneMat(),2.2,.04,.7,0,.9,0,.004);
  B(g,'Grill',iron,.62,.016,.46,-.48,.926,0,.004);
  for(let i=0;i<8;i++)B(g,'Grate',chrome(),.6,.01,.01,-.48,.938,(i-3.5)*.052);
  B(g,'Sink',chrome(),.42,.012,.36,.55,.922,0,.004);
  C(g,'Tap',chrome(),.012,.012,.3,.55,1.07,-.25,12);B(g,'Spout',chrome(),.022,.022,.16,.55,1.21,-.18,.008);
  for(let i=0;i<3;i++)C(g,'Knob',chrome(),.02,.02,.03,-.66+i*.18,.82,.345,16).rotation.x=Math.PI/2;
 }else if(kind==='Heater'){
  B(g,'Base',iron,.5,.06,.5,0,.03,0,.012);
  C(g,'Column',iron,.045,.05,1.6,0,.86,0,20);
  C(g,'Element',heatMat(),.075,.075,.3,0,1.81,0,24);
  C(g,'Reflector',iron,.07,.3,.13,0,2.03,0,40);
  C(g,'Finial',iron,.02,.05,.07,0,2.13,0,16);
 }
 return g
}
// A full room for GLB generation and tests. The live scene composes the same builders incrementally.
export function createRoom(s){
 const room=group(null,'Outdoor room'),m=materials(s),frame=buildFrame(s,m),stage=group(room,'Staging');
 frame.group.name='NEOS concept';room.add(frame.group);stage.add(buildDeck(s));
 for(const k of ['left','back','right','front'])frame.group.add(buildSide(k,s[k],frame,m).group);
 for(const it of s.items){const o=makePiece(it.kind,it);o.position.set(it.x,0,it.z);o.rotation.y=it.rot*Math.PI/180;stage.add(o)}
 return {room,frame:frame.group,stage,blades:frame.blades}
}
