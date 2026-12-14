import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {interpret,estimate} from '../api.mjs';
import {defaults as d,editable,validate,measure,localEdit,migrate,normalize,applyOps,constrain,blocked,layout,layouts,kinds} from '../src/config.js';
import {makePdf} from '../src/pdf.js';
import {server} from '../server.mjs';
const state=Object.fromEntries(editable.map(k=>[k,d[k]]));
const count=(items,kind)=>items.filter(i=>i.kind===kind).length;
test('units preserve stored millimeters',()=>{
 assert.equal(measure(3048,'ft'),'10′ 0″');assert.equal(measure(3048,'cm'),'304.8 cm');assert.equal(measure(3048,'m'),'3.048 m')
});
test('local compound and reverse edits',()=>{
 const a=localEdit('Remove the couch and open the louvers and add two chairs',d);
 assert.equal(a.angle,90);assert.equal(count(a.items,'Sofa'),0);assert.equal(count(a.items,'Chair'),3);
 const b=localEdit('add a couch and show dusk and lower the left screen',d);
 assert.equal(b.time,'Night');assert.equal(b.left,'Screen');assert.equal(count(b.items,'Sofa'),2);
 assert.deepEqual(localEdit('raise the left screen and turn off the lights',d),{left:'None',led:false});
 assert.deepEqual(localEdit('Make the frame matte black, open the louvers halfway and add warm lighting',d),{frame:'Graphite',angle:58,led:true,warmth:2400});
 assert.deepEqual(localEdit('glass on the front and curtains on the left',d),{front:'Glass',left:'Curtain'});
 assert.deepEqual(localEdit('make it 5 m wide',d),{span:5000});
 const enclosed={...d,left:'Curtain',right:'Screen',front:'Glass'};
 assert.deepEqual(localEdit('remove the glass and curtains',enclosed),{front:'None',left:'None'});
 assert.deepEqual(localEdit('add a pool and table',d),{});
});
test('furniture requests place validated pieces',()=>{
 const l=localEdit('Add an L-shaped beige couch facing the garden',d).items.find(i=>i.kind==='Corner');
 assert.equal(l.fabric,'Sand');assert.equal(l.rot,0);assert.ok(!blocked(d,l,d.items));
 const dining=localEdit('Design an outdoor dining area for eight people',d).items;
 assert.equal(count(dining,'Seat'),8);assert.equal(count(dining,'Dining8'),1);
 const moved=localEdit('Move the couch to the opposite side and add two plants',d).items;
 assert.ok(moved.find(i=>i.kind==='Sofa').z>0);assert.equal(count(moved,'Planter'),3);
 for(const name of layouts){const items=layout(name,{...d,span:3600,depth:3200});assert.ok(items.every(i=>!blocked({...d,span:3600,depth:3200},i,items)),name)}
});
test('drag constraint keeps pieces on the floor and out of posts',()=>{
 const sofa=d.items.find(i=>i.kind==='Sofa');
 const far=constrain(d,sofa.id,40,40);assert.ok(far.x<3&&far.z<2.4);
 const post=constrain(d,sofa.id,2.55,-1.93);assert.ok(!blocked(d,{...sofa,...post}));
 const shrunk=normalize({...d,span:3600,depth:3200,items:[{...sofa,x:2.5}]});assert.ok(shrunk.items[0].x<2);
 assert.equal(normalize({...d,mount:'Wall',back:'Screen'}).back,'None');
});
test('version 1 designs still open',()=>{
 const v1={span:5250,depth:4000,frame:'Bronze',roof:'Graphite',angle:57,led:true,dusk:true,left:true,right:false,back:false,front:false,sofa:true,chairs:2,table:true,plant:false,rug:true,fabric:'Sage',unit:'ft',notes:'',site:'Unsure',use:'Relaxing',surface:'Unsure'};
 const m=validate(migrate(v1));
 assert.equal(m.time,'Night');assert.equal(m.left,'Screen');assert.equal(m.right,'None');
 assert.deepEqual(m.items.map(i=>i.kind).sort(),['Chair','Chair','Rug','Sofa','Table']);assert.ok(m.items.every(i=>i.fabric==='Sage'));
});
test('reject extra fields, bad ranges and unsafe input',()=>{
 for(let o of [{angle:116},{price:1},{span:3},{frame:'<tag>'},{modules:4},{notes:'x'.repeat(801)},{led:1},{left:true},JSON.parse('{"__proto__":{}}'),
  {items:[{id:'x',kind:'Pool',x:0,z:0,rot:0,fabric:'Linen',wood:'Teak'}]},{items:[{id:'x',kind:'Sofa',x:99,z:0,rot:0,fabric:'Linen',wood:'Teak'}]},{items:[{id:'x',kind:'Sofa',x:0,z:0,rot:0,fabric:'Linen',wood:'Teak',extra:1}]}])assert.throws(()=>validate(o));
 assert.throws(()=>applyOps(d,[{op:'add',kind:'Sofa',count:9}]));assert.throws(()=>applyOps(d,[{op:'move',target:'kitchen'}]));
});
const fixture=(edits,ops=[],question='')=>async(url,opts)=>{
 const req=JSON.parse(opts.body);assert.equal(url,'https://api.anthropic.com/v1/messages');
 assert.equal(req.output_config.format.type,'json_schema');
 const body=JSON.parse(req.messages[0].content);assert.equal(body.state.notes,undefined);assert.ok(Array.isArray(body.state.items));
 return {ok:true,json:async()=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({edits,ops,question})}]})}
};
const op=o=>({op:'',target:'',kind:'',zone:'',facing:'',fabric:'',wood:'',count:1,...o});
test('Claude stub converts typed fields, furniture ops and validates responses',async()=>{
 const answer=await interpret('a place to read',state,fixture([{key:'led',value:'true'},{key:'angle',value:'45'}]));
 assert.deepEqual(answer,{patch:{led:true,angle:45}});
 const sofa=await interpret('beige L sofa facing the garden',state,fixture([],[op({op:'add',kind:'Corner',facing:'front',fabric:'Sand'})]));
 assert.equal(sofa.patch.items.at(-1).kind,'Corner');assert.equal(sofa.patch.items.at(-1).fabric,'Sand');
 const dining=await interpret('dinner for eight',state,fixture([],[op({op:'layout',kind:'Dining 8'}),op({op:'add',kind:'Grass',count:2,zone:'corner'})]));
 assert.equal(count(dining.patch.items,'Seat'),8);assert.equal(count(dining.patch.items,'Grass'),2);
 assert.deepEqual(await interpret('shade',state,fixture([],[],'Which side?')),{question:'Which side?'});
 for(const [key,value] of [['angle','170'],['notes','no'],['led','yes'],['frame','Purple'],['modules','-1'],['left','true']])await assert.rejects(interpret('test',state,fixture([{key,value}])));
 await assert.rejects(interpret('test',state,fixture([],[op({op:'add',kind:'Pool'})])));
});
test('only exact complete price rows are eligible',()=>{
 const book={enabled:true,grossMargin:.2,quotes:[{span:d.span,depth:d.depth,roof:d.roof,frame:d.frame,base:[80,160],led:[8,16],left:[4,8],glass:[40,40],installation:[20,30]}]};
 assert.equal(estimate(d,{}),null);assert.deepEqual(estimate(d,book),[120,230]);assert.deepEqual(estimate({...d,led:true},book),[130,250]);
 assert.deepEqual(estimate({...d,left:'Screen'},book),[125,240]);assert.deepEqual(estimate({...d,front:'Glass'},book),[170,280]);
 assert.deepEqual(estimate({...d,modules:2},book),[220,430]);
 for(const p of [{span:4200},{frame:'Bronze'},{right:'Screen'},{mount:'Wall'},{height:2700},{left:'Curtain'}])assert.equal(estimate({...d,...p},book),null)
});
test('PDF summary has a valid cross-reference table',()=>{
 const jpeg=new Uint8Array([255,216,255,217]);
 const pdf=makePdf({title:'Room',subtitle:'Concept',image:{bytes:jpeg,width:2,height:1},rows:[['Footprint','17′ 3″ × 13′ 1″'],['Sides','Left screen']],notes:'Shade by 4 pm',footer:'Approximate.'});
 const text=Buffer.from(pdf).toString('latin1');
 assert.ok(text.startsWith('%PDF-1.4'));assert.ok(text.endsWith('%%EOF\n'));
 const xref=+text.match(/startxref\n(\d+)/)[1];assert.ok(text.slice(xref).startsWith('xref'));
 const offsets=[...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map(m=>+m[1]);
 offsets.forEach((o,i)=>assert.ok(text.slice(o).startsWith(i+1+' 0 obj')));
});
test('GLBs parse with geometry, named nodes and material references',async()=>{
 for(let k of ['NEOS-concept','Furnished-room',...Object.keys(kinds)]){
  const b=await readFile(new URL('../models/'+k+'.glb',import.meta.url));
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
  const data=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.ok(data.meshes.length&&data.materials.length&&data.nodes.some(n=>n.name),k);
  for(let m of data.meshes)for(let p of m.primitives)assert.ok(data.materials[p.material]&&data.accessors[p.attributes.POSITION]);
  if(k==='NEOS-concept')assert.equal(data.nodes.filter(n=>n.name?.startsWith('Louver_')).length,29)
 }
});
test('server exposes only allowlisted files and stores shares locally',async t=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const root='http://127.0.0.1:'+server.address().port;
 for(const p of ['/private/leads.jsonl','/pricing.private.json','/.env','/api.mjs','/reference/FlowAiPrompt.docx','/api/share?key=../../.env'])assert.equal((await fetch(root+p)).status,404);
 assert.equal((await fetch(root)).status,200);assert.equal((await fetch(root+'/?d=abc')).status,200);assert.equal((await fetch(root,{headers:{origin:'https://example.com'}})).status,403);
 const post=(path,body)=>fetch(root+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await post('/api/share',{design:{...d,frame:'Purple'}})).status,400);
 const {key}=await (await post('/api/share',{design:{...d,notes:'private'}})).json();
 const back=await (await fetch(root+'/api/share?key='+key)).json();
 assert.deepEqual(back.design.items,d.items);assert.equal(back.design.notes,'');
});
