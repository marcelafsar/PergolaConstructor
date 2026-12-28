import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {buildFrame,buildDeck,buildSide,makePiece,materials,glow} from './model.js';
import {kinds,bounds,extent,constrain,finishes,sides} from './config.js';

const lens=32,human=58,ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,settle=t=>1-Math.pow(1-t,3),lerp=T.MathUtils.lerp;
// Sky, sun and ambient per time of day. Colours are sRGB, sun direction points from the room to the sun.
const presets={
 Day:{top:'#bfd0dc',mid:'#eef0ec',ground:'#dedad1',sun:[3.2,8,3.6],sunC:'#fff4e4',sunI:3.2,sky:'#f6f7ff',gnd:'#d9d1c4',hemi:1.15,env:.6,exp:1,heat:1.1},
 Golden:{top:'#b4c0cc',mid:'#eedfcc',ground:'#d8d1c6',sun:[7,2.6,4.6],sunC:'#ffd2a4',sunI:2.8,sky:'#ffe2c2',gnd:'#b39c86',hemi:.75,env:.42,exp:1.02,heat:1.6},
 Sunset:{top:'#4f5a7a',mid:'#ee9e7c',ground:'#9c877b',sun:[-7.5,1.1,5.2],sunC:'#ff8452',sunI:2.1,sky:'#f2ac9a',gnd:'#5d4c4e',hemi:.5,env:.26,exp:1.08,heat:2.6},
 Night:{top:'#0b111b',mid:'#1f2a3b',ground:'#161c26',sun:[-3,8,-2.5],sunC:'#9db4ff',sunI:.32,sky:'#4a5d84',gnd:'#10151c',hemi:.2,env:.07,exp:1.12,heat:4}
};
function kelvin(k){
 const t=k/100,r=t<=66?255:329.7*Math.pow(t-60,-.1332),g=t<=66?99.47*Math.log(t)-161.1:288.1*Math.pow(t-60,-.0755),b=t>=66?255:t<=19?0:138.5*Math.log(t-10)-305;
 return new T.Color().setRGB(...[r,g,b].map(v=>Math.min(255,Math.max(0,v))/255),T.SRGBColorSpace)
}
export function setup(canvas,state,hooks={}){
 const coarse=matchMedia('(pointer: coarse)').matches,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 const ratio=Math.min(devicePixelRatio,coarse?1.6:2);r.setPixelRatio(ratio);
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NeutralToneMapping;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.05,260);
 const pmrem=new T.PMREMGenerator(r);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;
 const skyCanvas=Object.assign(document.createElement('canvas'),{width:2,height:256}),skyTex=new T.CanvasTexture(skyCanvas);
 skyTex.colorSpace=T.SRGBColorSpace;scene.background=skyTex;scene.fog=new T.Fog('#eeeeee',30,95);
 const ground=new T.Mesh(new T.CircleGeometry(95,72),new T.MeshStandardMaterial({color:'#dedad1',roughness:1}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.131;ground.receiveShadow=true;scene.add(ground);
 const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight(),fill=new T.DirectionalLight('#dfe7ff',.35);
 fill.position.set(-6,4,-7);sun.castShadow=true;sun.shadow.mapSize.setScalar(coarse?1536:2048);sun.shadow.bias=-.00025;sun.shadow.normalBias=.025;
 scene.add(hemi,sun,sun.target,fill);
 const lamps=[0,1,2].map(()=>{const l=new T.PointLight('#ffd9a0',0,8,2);scene.add(l);return l});
 // Soft contact shadow texture shared by the deck and every piece. Helpers stay out of exports.
 const blobCanvas=Object.assign(document.createElement('canvas'),{width:128,height:128}),bc=blobCanvas.getContext('2d');
 bc.filter='blur(10px)';bc.fillStyle='#000';bc.fillRect(20,20,88,88);
 const blobTex=new T.CanvasTexture(blobCanvas),blobMat=new T.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false,opacity:.32,color:'#000'});
 const blobGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const blob=(parent,w,d,y,opacity)=>{const m=new T.Mesh(blobGeo,opacity?blobMat.clone():blobMat);if(opacity)m.material.opacity=opacity;m.scale.set(w,1,d);m.position.y=y;m.userData.helper=true;m.renderOrder=-1;parent.add(m);return m};
 const ringCanvas=Object.assign(document.createElement('canvas'),{width:128,height:128}),rc=ringCanvas.getContext('2d');
 rc.strokeStyle='#fff';rc.lineWidth=5;rc.setLineDash([14,9]);rc.beginPath();rc.roundRect(5,5,118,118,16);rc.stroke();
 const ring=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(ringCanvas),color:'#e08a3c',transparent:true,depthWrite:false,toneMapped:false}));
 ring.visible=false;ring.renderOrder=5;scene.add(ring);

 const controls=new OrbitControls(cam,canvas);
 Object.assign(controls,{enableDamping:true,dampingFactor:.085,screenSpacePanning:true,zoomToCursor:true,rotateSpeed:.75,panSpeed:.9,zoomSpeed:1,minDistance:.4,maxDistance:42,maxPolarAngle:Math.PI*.9});
 // A soft band of warm light over the deck while a design is being prepared.
 const sweepCanvas=Object.assign(document.createElement('canvas'),{width:256,height:256}),sc=sweepCanvas.getContext('2d'),band=sc.createLinearGradient(0,0,256,64);
 for(const [at,a] of [[0,0],[.3,0],[.4,.25],[.5,1],[.6,.25],[.7,0],[1,0]])band.addColorStop(at,'rgba(255,255,255,'+a+')');
 sc.fillStyle=band;sc.fillRect(0,0,256,256);
 const sweepTex=new T.CanvasTexture(sweepCanvas);sweepTex.repeat.x=2.4;
 const sweep=new T.Mesh(blobGeo,new T.MeshBasicMaterial({map:sweepTex,color:'#ffe0ad',transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0,toneMapped:false}));
 sweep.visible=false;sweep.userData.helper=true;scene.add(sweep);
 let sweeping=false,sweepLevel=0,sweepTime=0;
 function thinking(on){
  sweeping=on&&!reduced;
  if(sweeping&&!sweep.visible){
   const b=bounds(cur);sweep.scale.set(b.x1-b.x0,1,b.z1-b.z0);sweep.position.set((b.x0+b.x1)/2,.027,(b.z0+b.z1)/2);sweep.visible=true;sweepTime=0
  }
  dirty=true
 }
 function stepSweep(dt){
  if(!sweep.visible)return false;
  sweepTime+=dt;sweepLevel=Math.max(0,Math.min(1,sweepLevel+(sweeping?dt:-dt)/.45));
  sweep.material.opacity=sweepLevel*({Day:.3,Golden:.22}[cur.time]??.13);
  sweepTex.offset.x=.5-(-.35+1.7*(sweepTime/2.4%1))*2.4;
  if(!sweeping&&!sweepLevel)sweep.visible=false;
  return true
 }

 controls.touches={ONE:T.TOUCH.ROTATE,TWO:T.TOUCH.DOLLY_PAN};

 const room=new T.Group(),stage=new T.Group();room.name='Outdoor room';stage.name='Staging';room.add(stage);scene.add(room);
 const mats=materials(state),pieces=new Map(),tweens=new Set(),reveals=new Set(),waiting=[];
 let cur=null,frame=null,deck=null,side={},colliders=[],composer=null,dirty=true,angleNow=state.angle*Math.PI/180,light=null,lightTween=null,fly=null;
 let arrange=false,selected=null,drag=null,walk={on:false,yaw:0,pitch:0,keys:new Set(),look:null},last=performance.now();

 const render=(notify=true)=>{composer?composer.render():r.render(scene,cam);if(notify)hooks.render?.()};
 function tween(ms,fn,done,delay=0,curve=ease){
  const tw={age:-delay,ms:reduced?0:ms,fn,done,curve};
  if(tw.ms<=0){fn(1);done?.();dirty=true;return tw}
  tweens.add(tw);return tw
 }
 // Tweens advance by capped frame time, so a stalled frame pauses an animation instead of skipping it.
 function runTweens(step){
  for(const tw of tweens){tw.age+=step;const t=Math.max(0,Math.min(1,tw.age/tw.ms));tw.fn(tw.curve(t));if(t>=1){tweens.delete(tw);tw.done?.()}}
  return tweens.size>0
 }
 const finishTweens=()=>{for(const tw of tweens){tw.fn(1);tw.done?.()}tweens.clear()};
 // Furniture transitions are tracked apart so a new edit can settle them before it starts.
 function reveal(ms,fn,done,delay,curve){
  let tw;fn(0);tw=tween(ms,fn,()=>{reveals.delete(tw);done?.()},delay,curve);if(tweens.has(tw))reveals.add(tw)
 }
 const finishReveals=()=>{for(const tw of [...reveals])if(tweens.delete(tw)){tw.fn(1);tw.done()}};
 function dispose(o){
  o.traverse(n=>{
   if(n.geometry&&!n.geometry.userData.shared&&n.geometry!==blobGeo)n.geometry.dispose();
   for(const m of [n.material].flat())if(m&&!m.userData.shared&&m!==blobMat){if(m.map&&!m.map.userData.shared)m.map.dispose();m.dispose()}
  });
  o.removeFromParent()
 }
 // Light snapshots blend smoothly between presets, LEDs and heater glow.
 function target(s){
  const p=presets[s.time],c=x=>new T.Color(x);
  return {top:c(p.top),mid:c(p.mid),ground:c(p.ground),sun:new T.Vector3(...p.sun).normalize(),sunC:c(p.sunC),sunI:p.sunI,sky:c(p.sky),gnd:c(p.gnd),hemi:p.hemi,env:p.env,exp:p.exp,heat:p.heat,
   led:s.led?s.glow/100:0,ledC:kelvin(s.warmth)}
 }
 function mix(a,b,t){
  const o={};for(const k in b)o[k]=typeof b[k]==='number'?lerp(a[k],b[k],t):b[k].clone().lerp(a[k],1-t);
  return o
 }
 function applyLight(v){
  light=v;
  const g=skyCanvas.getContext('2d'),grad=g.createLinearGradient(0,0,0,256);
  grad.addColorStop(0,'#'+v.top.getHexString());grad.addColorStop(.58,'#'+v.mid.getHexString());grad.addColorStop(1,'#'+v.ground.getHexString());
  g.fillStyle=grad;g.fillRect(0,0,2,256);skyTex.needsUpdate=true;
  scene.fog.color.copy(v.mid);ground.material.color.copy(v.ground);
  hemi.color.copy(v.sky);hemi.groundColor.copy(v.gnd);hemi.intensity=v.hemi;
  sun.color.copy(v.sunC);sun.intensity=v.sunI;sun.position.copy(v.sun).multiplyScalar(20);
  scene.environmentIntensity=v.env;r.toneMappingExposure=v.exp;
  mats.led.emissive.copy(v.ledC);mats.led.emissiveIntensity=v.led*5;
  lamps.forEach((l,i)=>{l.color.copy(v.ledC);l.intensity=i<(cur?.modules||1)?v.led*20:0});
  if(glow.heat)glow.heat.emissiveIntensity=v.heat;if(glow.candle)glow.candle.emissiveIntensity=v.heat*1.2;
  canvas.parentElement.dataset.time=cur?.time||'Day';
 }
 function fitShadow(){
  const b=bounds(cur),e=Math.max(b.x1-b.x0,b.z1-b.z0)/2+2.2;
  Object.assign(sun.shadow.camera,{left:-e,right:e,top:e,bottom:-e,near:1,far:45});sun.shadow.camera.updateProjectionMatrix();
  frame.xs.slice(0,-1).forEach((x,i)=>lamps[i].position.set((x+frame.xs[i+1])/2,frame.h-.5,0));
 }
 function rebuildDeck(){
  if(deck)dispose(deck);deck=buildDeck(cur);stage.add(deck);
  const b=bounds(cur);if(cur.floor!=='Lawn')blob(deck,(b.x1-b.x0)*1.35,(b.z1-b.z0)*1.35,-.128,.34);
 }
 function swapSide(k,quick){
  const old=side[k],next=buildSide(k,cur[k],frame,mats);frame.group.add(next.group);side[k]=next;
  const set=(o,v)=>o?.moving.forEach(m=>m.scale[o.axis]=Math.max(.001,v));
  set(next,0);tween(quick?0:800,t=>{set(next,t);set(old,1-t);dirty=true},()=>old&&dispose(old.group))
 }
 const onRug=it=>!kinds[it.kind].flat&&cur.items.some(o=>o.kind==='Rug'&&(([hx,hz])=>Math.abs(it.x-o.x)<hx&&Math.abs(it.z-o.z)<hz)(extent(o)));
 // Temporary per-object materials, so a fade never touches the shared ones.
 function fader(o){
  const clones=new Map(),meshes=[];
  o.traverse(n=>{if(!n.isMesh)return;let c=clones.get(n.material);if(!c){c=n.material.clone();c.transparent=true;clones.set(n.material,c)}meshes.push([n,n.material,n.castShadow]);n.material=c});
  return {
   set(a){for(const [m,c] of clones)c.opacity=m.opacity*a;for(const [n,,cast] of meshes)n.castShadow=cast&&a>.5},
   restore(){for(const [n,m,cast] of meshes){n.material=m;n.castShadow=cast}for(const c of clones.values())c.dispose()}
  }
 }
 // New finish on the same object: blend colours, then hand the meshes back to the shared materials.
 function repaint(o,it,quick){
  const next=makePiece(it.kind,it),from=[],to=[];
  o.traverse(n=>{if(n.isMesh&&!n.userData.helper)from.push(n)});next.traverse(n=>{if(n.isMesh)to.push(n)});
  const changed=from.map((n,i)=>[n,n.material,to[i]?.material]).filter(([,a,b])=>b&&a!==b);
  next.traverse(n=>{if(n.geometry&&!n.geometry.userData.shared)n.geometry.dispose()});
  if(quick){for(const [n,,b] of changed)n.material=b;return}
  const temp=changed.map(([n,a,b])=>{const m=a.clone();n.material=m;return [n,m,a,b]});
  reveal(620,t=>{for(const [,m,a,b] of temp){m.color.lerpColors(a.color,b.color,t);if(m.sheenColor)m.sheenColor.lerpColors(a.sheenColor,b.sheenColor,t)}dirty=true},
   ()=>{for(const [n,m,,b] of temp){n.material=b;m.dispose()}})
 }
 function leave(o){
  const f=fader(o),y=o.position.y,size=o.scale.x,drop=kinds[o.userData.spec.kind].flat?0:.07;
  o.userData.item=null;
  reveal(360,t=>{f.set(1-t);o.position.y=y-drop*t;o.scale.setScalar(size*(1-.06*t));dirty=true},()=>{f.restore();dispose(o)})
 }
 function enter(o,y,delay){
  const f=fader(o),lift=kinds[o.userData.spec.kind].flat?.05:.14;
  reveal(520,t=>{o.visible=t>0;f.set(Math.min(1,t*1.35));o.position.y=y+lift*(1-t);o.scale.setScalar(.92+.08*t);dirty=true},()=>f.restore(),delay,settle)
 }
 // Objects are matched by identity first, then by kind and distance, so repositioned pieces travel instead of reappearing.
 function syncItems(prev,quick){
  finishReveals();
  const spare=new Map(pieces),plan=cur.items.map(it=>{const o=spare.get(it.id);if(o?.userData.spec.kind!==it.kind)return [it,null];spare.delete(it.id);return [it,o]});
  for(const pair of plan){
   if(pair[1])continue;let best=null,near=Infinity;
   for(const [id,o] of spare){const d=Math.hypot(o.position.x-pair[0].x,o.position.z-pair[0].z);if(o.userData.spec.kind===pair[0].kind&&d<near){best=id;near=d}}
   if(best!==null){pair[1]=spare.get(best);spare.delete(best)}
  }
  for(const o of spare.values())quick?dispose(o):leave(o);
  pieces.clear();const fresh=[];
  for(let [it,o] of plan){
   const y=onRug(it)?.013:0,rot=it.rot*Math.PI/180;
   if(!o){
    o=makePiece(it.kind,it);const k=kinds[it.kind];if(!k.flat)blob(o,k.w*1.3,k.d*1.3,.004);
    o.position.set(it.x,y,it.z);o.rotation.y=rot;stage.add(o);fresh.push({o,it,y})
   }else{
    const sp=o.userData.spec;if(sp.fabric!==it.fabric||sp.wood!==it.wood)repaint(o,it,quick);
    if(!quick&&drag?.id!==it.id&&(Math.abs(o.position.x-it.x)>1e-4||Math.abs(o.position.z-it.z)>1e-4||Math.abs(o.rotation.y-rot)>1e-4||Math.abs(o.position.y-y)>1e-4)){
     const p0=o.position.clone(),r0=o.rotation.y,dr=Math.atan2(Math.sin(rot-r0),Math.cos(rot-r0));
     reveal(520,t=>{o.position.set(lerp(p0.x,it.x,t),lerp(p0.y,y,t),lerp(p0.z,it.z,t));o.rotation.y=r0+dr*t;syncRing();dirty=true},()=>o.rotation.y=rot)
    }else{o.position.set(it.x,y,it.z);o.rotation.y=rot}
   }
   o.userData.item=it.id;o.userData.spec={kind:it.kind,fabric:it.fabric,wood:it.wood};pieces.set(it.id,o)
  }
  if(!quick){
   // Rug, then the main table or sofa, chairs around it, small tables, equipment and greenery.
   const rank=k=>k==='Rug'?0:['Dining','Dining8','Sofa','Modular','Corner'].includes(k)?1:['Seat','Chair','Club'].includes(k)?2:['Table','Stone','Side'].includes(k)?3:['Kitchen','Heater'].includes(k)?4:5;
   const hub=cur.items.find(i=>rank(i.kind)===1)||{x:0,z:0},angle=i=>Math.atan2(i.x-hub.x,i.z-hub.z);
   fresh.sort((a,b)=>rank(a.it.kind)-rank(b.it.kind)||angle(a.it)-angle(b.it));
   const start=spare.size?220:0,step=Math.min(80,520/fresh.length),ranks=[...new Set(fresh.map(f=>rank(f.it.kind)))];
   fresh.forEach((f,i)=>enter(f.o,f.y,start+ranks.indexOf(rank(f.it.kind))*100+i*step))
  }
  if(selected&&!pieces.has(selected))select(null);
  syncRing()
 }
 function collidersFor(s){
  colliders=[...frame.colliders];
  for(const it of s.items){
   const k=kinds[it.kind];if(k.flat)continue;const [hx,hz]=extent(it);
   colliders.push(new T.Box3(new T.Vector3(it.x-hx,0,it.z-hz),new T.Vector3(it.x+hx,k.h,it.z+hz)))
  }
 }
 // Incremental updates: geometry rebuilds only for what changed, everything continuous is tweened.
 function update(s,instant=false){
  const prev=cur,quick=instant||!prev;cur=s;
  const structural=!prev||['span','depth','height','modules','mount'].some(k=>s[k]!==prev[k]);
  if(structural){
   if(frame)dispose(frame.group);
   frame=buildFrame({...s,angle:angleNow*180/Math.PI},mats);room.add(frame.group);
   for(const k of sides){side[k]=buildSide(k,s[k],frame,mats);frame.group.add(side[k].group)}
   rebuildDeck();fitShadow()
  }else{
   if(s.floor!==prev.floor)rebuildDeck();
   for(const k of sides)if(s[k]!==prev[k])swapSide(k,quick);
  }
  if(!prev||JSON.stringify(prev.items)!==JSON.stringify(s.items))syncItems(prev,quick);
  collidersFor(s);
  const a0=angleNow,a1=s.angle*Math.PI/180,c0=mats.metal.color.clone(),c1=new T.Color(finishes[s.frame]),r0=mats.blade.color.clone(),r1=new T.Color(finishes[s.roof]);
  const l0=light||target(s),l1=target(s);
  if(lightTween)tweens.delete(lightTween);
  lightTween=tween(quick?0:Math.abs(a1-a0)>.6?900:650,t=>{
   angleNow=lerp(a0,a1,t);frame.blades.forEach(b=>b.rotation.z=angleNow);
   mats.metal.color.lerpColors(c0,c1,t);mats.trim.color.copy(mats.metal.color).multiplyScalar(.78);mats.blade.color.lerpColors(r0,r1,t);
   applyLight(mix(l0,l1,t));dirty=true
  });
  dirty=true
 }
 // Camera: presets fly smoothly, never triggered by design edits.
 function center(){const b=bounds(cur);return new T.Vector3((b.x0+b.x1)/2,cur.height/1000*.42,(b.z0+b.z1)/2)}
 function fitDistance(){
  const b=bounds(cur),radius=Math.hypot(b.x1-b.x0,b.z1-b.z0,cur.height/1000)/2,v=lens*Math.PI/360,hz=Math.atan(Math.tan(v)*cam.aspect);
  return radius*1.06/Math.sin(Math.min(v,hz))
 }
 function preset(name){
  const c=center(),d=fitDistance(),b=bounds(cur),h=cur.height/1000,sph=(az,pol,k=1)=>[new T.Vector3().setFromSphericalCoords(d*k,pol,az).add(c),c];
  if(name==='front')return sph(0,1.5,.92);
  if(name==='side')return sph(Math.PI/2,1.44,.92);
  if(name==='back')return sph(Math.PI*.8,1.18);
  if(name==='above'){const v=Math.tan(lens*Math.PI/360);return [new T.Vector3(c.x,Math.max((b.x1-b.x0)/cam.aspect,b.z1-b.z0)*.56/v+h,c.z+.01),new T.Vector3(c.x,0,c.z)]}
  if(name==='inside')return [new T.Vector3(b.W*.36,1.6,b.D/2+.2),new T.Vector3(-b.W*.1,1.0,-b.D*.2),human];
  if(name==='roof')return [new T.Vector3(b.W*.1,1.15,b.D*.42),new T.Vector3(-b.W*.05,h-.3,-b.D*.18),human];
  return sph(.42,1.16)
 }
 function flyTo(pos,look,ms=900,quat,fov=lens){
  const p0=cam.position.clone(),t0=controls.target.clone(),q0=cam.quaternion.clone(),f0=cam.fov;
  const q1=quat||new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(pos,look,cam.up));
  if(fly)tweens.delete(fly);
  fly=tween(ms,t=>{cam.position.lerpVectors(p0,pos,t);cam.fov=lerp(f0,fov,t);cam.updateProjectionMatrix();if(look)controls.target.lerpVectors(t0,look,t);cam.quaternion.slerpQuaternions(q0,q1,t);dirty=true},()=>{fly=null;if(!walk.on)controls.update()})
 }
 function go(name){if(walk.on)setWalk(false);const [p,l,f]=preset(name);flyTo(p,l,900,null,f);hooks.view?.(name)}
 function zoom(k){const p=controls.target.clone().add(cam.position.clone().sub(controls.target).multiplyScalar(k));flyTo(p,controls.target.clone(),260)}
 controls.addEventListener('start',()=>{if(fly){tweens.delete(fly);fly=null}hooks.view?.('free')});
 const pad=.14;
 function keepOut(p,r=pad){
  let moved=false;
  if(p.y<.12){p.y=.12;moved=true}
  for(const b of colliders){
   if(p.x<b.min.x-r||p.x>b.max.x+r||p.y<b.min.y-r||p.y>b.max.y+r||p.z<b.min.z-r||p.z>b.max.z+r)continue;
   const d=[p.x-b.min.x+r,b.max.x+r-p.x,p.y-b.min.y+r,b.max.y+r-p.y,p.z-b.min.z+r,b.max.z+r-p.z],i=d.indexOf(Math.min(...d));
   if(i===2&&b.min.y-r<.12){d[2]=1e9}
   const j=d.indexOf(Math.min(...d));
   p.setComponent(j>>1,j%2?b.max.getComponent(j>>1)+r:b.min.getComponent(j>>1)-r);moved=true
  }
  return moved
 }
 // First-person walk: WASD or arrows move, drag looks, Shift runs, walls and furniture block.
 function setWalk(on){
  if(on===walk.on)return;walk.on=on;controls.enabled=!on;walk.keys.clear();
  if(on){
   select(null);
   const b=bounds(cur),inside=Math.abs(cam.position.x)<b.W/2&&Math.abs(cam.position.z)<b.D/2&&cam.position.y<3;
   const start=inside?cam.position.clone().setY(1.62):new T.Vector3(b.W*.15,1.62,b.z1+1.4),look=new T.Vector3(0,1.3,-b.D*.15).sub(start);
   walk.yaw=Math.atan2(-look.x,-look.z);walk.pitch=-.06;
   flyTo(start,null,900,new T.Quaternion().setFromEuler(new T.Euler(walk.pitch,walk.yaw,0,'YXZ')),human)
  }else{
   const f=new T.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
   controls.target.copy(cam.position).add(f.multiplyScalar(2.5));controls.update()
  }
  hooks.mode?.({walk:on,arrange});dirty=true
 }
 function stepWalk(dt){
  const k=walk.keys,has=(...a)=>a.some(x=>k.has(x));
  const f=(has('w','arrowup')?1:0)-(has('s','arrowdown')?1:0),sd=(has('d')?1:0)-(has('a')?1:0),turn=(has('arrowleft','q')?1:0)-(has('arrowright','e')?1:0);
  if(!f&&!sd&&!turn&&!walk.dirty)return false;
  walk.dirty=false;walk.yaw+=turn*1.7*dt;
  const sp=(k.has('shift')?3.2:1.5)*dt,p=cam.position,sy=Math.sin(walk.yaw),cy=Math.cos(walk.yaw);
  p.x+=(-sy*f+cy*sd)*sp;p.z+=(-cy*f-sy*sd)*sp;
  walkCollide(p);
  cam.quaternion.setFromEuler(new T.Euler(walk.pitch,walk.yaw,0,'YXZ'));return true
 }
 function walkCollide(p){
  const b=bounds(cur),lim=Math.max(b.W,b.D)+9;p.x=T.MathUtils.clamp(p.x,-lim,lim);p.z=T.MathUtils.clamp(p.z,-lim,lim);p.y=1.62;
  for(const c of colliders){
   if(c.min.y>1.7||c.max.y<.3)continue;
   const r=.24;if(p.x<c.min.x-r||p.x>c.max.x+r||p.z<c.min.z-r||p.z>c.max.z+r)continue;
   const d=[p.x-c.min.x+r,c.max.x+r-p.x,p.z-c.min.z+r,c.max.z+r-p.z],i=d.indexOf(Math.min(...d));
   if(i===0)p.x=c.min.x-r;else if(i===1)p.x=c.max.x+r;else if(i===2)p.z=c.min.z-r;else p.z=c.max.z+r
  }
 }
 // Arrange mode: drag a piece across the floor, orbit everywhere else.
 const ray=new T.Raycaster(),ndc=new T.Vector2(),floor=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();
 function aim(e){const b=canvas.getBoundingClientRect();ndc.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(ndc,cam)}
 const visible=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
 function pickPiece(e){
  aim(e);
  const h=ray.intersectObjects([...pieces.values()],true).find(x=>!x.object.userData.helper&&visible(x.object));
  let o=h?.object;while(o&&!o.userData.item)o=o.parent;
  // Rugs are only picked when nothing stands on them at that point.
  return o?o.userData.item:null
 }
 function syncRing(){
  const o=selected&&pieces.get(selected),it=cur?.items.find(i=>i.id===selected);
  ring.visible=!!(o&&it&&arrange);if(!ring.visible)return;
  const k=kinds[it.kind];ring.position.set(o.position.x,o.position.y+.02,o.position.z);ring.rotation.y=o.rotation.y;ring.scale.set(k.w+.2,1,k.d+.2)
 }
 function select(id,notify=false){selected=id;syncRing();dirty=true;if(notify)hooks.select?.(id)}
 function setArrange(on){arrange=on;if(on&&walk.on)setWalk(false);if(!on)select(null,true);canvas.classList.toggle('arrange',on);syncRing();dirty=true;hooks.mode?.({walk:walk.on,arrange})}
 const host=canvas.parentElement;
 host.addEventListener('pointerdown',e=>{
  if(e.target!==canvas)return;
  if(walk.on){walk.look={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId);return}
  if(!arrange||e.button!==0)return;
  const id=pickPiece(e);
  if(!id){drag={tap:true,x:e.clientX,y:e.clientY};return}
  e.stopPropagation();finishReveals();
  if(fly){tweens.delete(fly);fly=null}
  const o=pieces.get(id);ray.ray.intersectPlane(floor,hit);
  drag={id,dx:o.position.x-hit.x,dz:o.position.z-hit.z,moved:false,pointer:e.pointerId};
  canvas.setPointerCapture(e.pointerId);select(id,true)
 },true);
 canvas.addEventListener('pointermove',e=>{
  if(walk.look&&e.pointerId===walk.look.id){
   walk.yaw-=(e.clientX-walk.look.x)*.0042;walk.pitch=T.MathUtils.clamp(walk.pitch-(e.clientY-walk.look.y)*.0042,-1.3,1.3);
   walk.look.x=e.clientX;walk.look.y=e.clientY;walk.dirty=true;return
  }
  if(drag?.id&&e.pointerId===drag.pointer){
   aim(e);if(!ray.ray.intersectPlane(floor,hit))return;
   const p=constrain(cur,drag.id,hit.x+drag.dx,hit.z+drag.dz),o=pieces.get(drag.id),it=cur.items.find(i=>i.id===drag.id);
   if(!p)return;
   o.position.x=p.x;o.position.z=p.z;o.position.y=onRug({...it,...p})?.013:0;drag.at=p;drag.moved=true;syncRing();dirty=true;return
  }
  if(arrange&&!e.buttons&&e.pointerType==='mouse')canvas.style.cursor=pickPiece(e)?'move':'';
 });
 const end=e=>{
  if(walk.look&&e.pointerId===walk.look.id)walk.look=null;
  if(drag?.tap){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)select(null,true);drag=null;return}
  if(drag?.id&&e.pointerId===drag.pointer){const d=drag;drag=null;if(d.moved)hooks.commit?.(d.id,d.at)}
 };
 canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 canvas.addEventListener('wheel',e=>{if(!walk.on)return;e.preventDefault();const f=new T.Vector3(-Math.sin(walk.yaw),0,-Math.cos(walk.yaw));cam.position.addScaledVector(f,-Math.sign(e.deltaY)*.35);walkCollide(cam.position);dirty=true},{passive:false});
 // Double-click focuses whatever is under the pointer.
 canvas.addEventListener('dblclick',e=>{
  if(walk.on)return;aim(e);
  const h=ray.intersectObject(room,true).find(x=>!x.object.userData.helper&&visible(x.object));if(!h)return;
  let o=h.object;while(o.parent&&o.parent!==stage&&o.parent!==frame.group&&o.parent!==room&&!o.userData.item)o=o.parent;
  const sphere=new T.Box3().setFromObject(o).getBoundingSphere(new T.Sphere()),dir=cam.position.clone().sub(controls.target).normalize();
  const c=sphere.radius>2.5?h.point:sphere.center,dist=sphere.radius>2.5?Math.min(cam.position.distanceTo(controls.target),4):Math.max(sphere.radius*3,1.1);
  const p=c.clone().addScaledVector(dir,dist);keepOut(p);flyTo(p,c.clone(),750);hooks.view?.('free')
 });
 canvas.addEventListener('keydown',e=>{
  if(walk.on||!e.key.startsWith('Arrow'))return;e.preventDefault();if(fly){tweens.delete(fly);fly=null}
  const o=cam.position.clone().sub(controls.target),s=new T.Spherical().setFromVector3(o);
  s.theta+=({ArrowLeft:-.13,ArrowRight:.13}[e.key]||0);s.phi=T.MathUtils.clamp(s.phi+({ArrowDown:.1,ArrowUp:-.1}[e.key]||0),.01,controls.maxPolarAngle);
  cam.position.setFromSpherical(s).add(controls.target);controls.update();hooks.view?.('free')
 });
 const typing=e=>e.target.closest?.('input,textarea,select,[contenteditable]');
 addEventListener('keydown',e=>{if(!walk.on||typing(e)||e.ctrlKey||e.metaKey)return;const k=e.key.toLowerCase();if(['w','a','s','d','q','e','shift','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){walk.keys.add(k);e.preventDefault()}});
 addEventListener('keyup',e=>walk.keys.delete(e.key.toLowerCase()));
 addEventListener('blur',()=>walk.keys.clear());

 // Compile the see-through shader variants ahead of the first reveal. The clones stay alive so the programs do too.
 const warmed=new Map();
 function warm(){
  const group=new T.Group();
  for(const kind of Object.keys(kinds)){
   const o=makePiece(kind,{fabric:cur.fabric,wood:cur.wood});if(!kinds[kind].flat)blob(o,1,1,0);
   o.traverse(n=>{
    if(!n.isMesh||warmed.has(n.material))return;
    const m=n.material.clone();m.transparent=true;warmed.set(n.material,m);
    const probe=new T.Mesh(n.geometry,m);probe.receiveShadow=n.receiveShadow;group.add(probe)
   })
  }
  if(!group.children.length)return;
  r.setRenderTarget(composer?composer.readBuffer:null);
  r.compileAsync(group,cam,scene).catch(()=>{});
  r.setRenderTarget(null)
 }
 function setQuality(q){
  composer?.dispose();composer=null;
  if(q==='High'){
   const {width:w,height:h}=r.getDrawingBufferSize(new T.Vector2());
   composer=new EffectComposer(r,new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4}));
   composer.addPass(new RenderPass(scene,cam));
   const ao=new GTAOPass(scene,cam,w,h);ao.blendIntensity=.85;
   ao.updateGtaoMaterial({radius:.45,distanceExponent:1.4,thickness:1.4,scale:1,samples:12});
   ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,rings:2,samples:12});
   composer.addPass(ao);composer.addPass(new OutputPass());
   composer.setPixelRatio(r.getPixelRatio());composer.setSize(canvas.clientWidth,canvas.clientHeight)
  }
  if(cur){warmed.clear();setTimeout(warm,300)}
  dirty=true
 }
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;if(!w||!h)return;
  r.setSize(w,h,false);composer?.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true
 }
 function loop(now){
  requestAnimationFrame(loop);
  const gap=Math.max(0,now-last),dt=Math.min(.05,gap/1000);last=now;
  let moved=runTweens(Math.min(gap,64));
  if(stepSweep(dt))moved=true;
  if(!reveals.size&&waiting.length)for(const done of waiting.splice(0))done();
  if(walk.on){if(!fly&&stepWalk(dt))moved=true}
  else if(!fly&&controls.update())moved=true;
  if(moved||dirty){if(!walk.on&&!fly&&keepOut(cam.position))controls.update();render();dirty=false}
 }
 // Snapshots render at any width, hide helpers and restore the live view.
 function snapshot({width,type='image/png',quality=.92}={}){
  finishTweens();ring.visible=false;const swept=sweep.visible;sweep.visible=false;
  const w=canvas.clientWidth,h=canvas.clientHeight,pr=r.getPixelRatio(),max=Math.min(r.capabilities.maxTextureSize,8192);
  const W=Math.min(Math.round(width||w*pr),max),H=Math.round(W*h/w);
  r.setPixelRatio(1);r.setSize(W,H,false);composer?.setPixelRatio(1);composer?.setSize(W,H);
  render(false);const url=canvas.toDataURL(type,quality);
  r.setPixelRatio(pr);r.setSize(w,h,false);composer?.setPixelRatio(pr);composer?.setSize(w,h);
  sweep.visible=swept;syncRing();render();return {url,width:W,height:H}
 }
 async function thumbs(list){
  const tr=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});tr.setSize(168,126);tr.toneMapping=T.NeutralToneMapping;
  const sc=new T.Scene(),pm=new T.PMREMGenerator(tr),dl=new T.DirectionalLight('#fff',2.4);
  sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;dl.position.set(2,5,3);sc.add(dl,new T.HemisphereLight('#fff','#bbb',.9));
  const c=new T.PerspectiveCamera(26,4/3,.05,60),out={};
  for(const [kind,it] of list){
   const o=makePiece(kind,it);sc.add(o);
   const sp=new T.Box3().setFromObject(o).getBoundingSphere(new T.Sphere());
   c.position.setFromSphericalCoords(sp.radius/Math.sin(.21),kind==='Rug'?.7:1.12,.6).add(sp.center);c.lookAt(sp.center);
   tr.render(sc,c);out[kind]=tr.domElement.toDataURL('image/webp',.85);sc.remove(o);
   await new Promise(r=>setTimeout(r));
  }
  pm.dispose();tr.dispose();tr.forceContextLoss();return out
 }
 update(state,true);resize();
 {const [p,l]=preset('home');cam.position.copy(p);controls.target.copy(l);controls.update()}
 new ResizeObserver(resize).observe(canvas);requestAnimationFrame(loop);setTimeout(warm,300);
 return {
  update,thinking,
  // Resolves once furniture has finished moving; the timeout covers a backgrounded tab.
  settled:()=>new Promise(done=>{waiting.push(done);setTimeout(done,2500)}),
  go,zoom,setWalk,setArrange,setQuality,select,snapshot,thumbs,
  walkKey:(k,on)=>on?walk.keys.add(k):walk.keys.delete(k),
  setZoomSpeed:v=>controls.zoomSpeed=v,
  get mode(){return {walk:walk.on,arrange}},
  project(id){
   const o=pieces.get(id);if(!o)return null;
   const v=o.position.clone();v.y+=kinds[o.userData.spec.kind].h+.12;v.project(cam);
   return v.z>1?null:{x:(v.x+1)/2*canvas.clientWidth,y:(1-v.y)/2*canvas.clientHeight}
  },
  async glb(){
   finishTweens();const hidden=[];room.traverse(o=>{if(o.userData.helper&&o.visible){o.visible=false;hidden.push(o)}});
   try{return await new GLTFExporter().parseAsync(room,{binary:true,onlyVisible:true})}finally{hidden.forEach(o=>o.visible=true)}
  }
 }
}
