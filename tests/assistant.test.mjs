// Mocked assistant responses only: no network and no quota.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {interpret} from '../api.mjs';
import {defaults as d,editable,applyOps,blocked,describe,extent,bounds,finishes} from '../src/config.js';
const state=s=>Object.fromEntries(editable.map(k=>[k,s[k]]));
const count=(items,kind)=>items.filter(i=>i.kind===kind).length;
const table=items=>items.find(i=>i.kind.startsWith('Dining'));
function sound(s){
 const b=bounds(s);
 for(const it of s.items){
  assert.ok(!blocked(s,it),it.kind+' overlaps at '+it.x+','+it.z);
  const [hx,hz]=extent(it);assert.ok(it.x-hx>=b.x0-.001&&it.x+hx<=b.x1+.001&&it.z-hz>=b.z0-.001&&it.z+hz<=b.z1+.001,it.kind+' leaves the deck')
 }
}
function facesTable(items){
 const t=table(items);
 for(const c of items.filter(i=>i.kind==='Seat')){
  const a=c.rot*Math.PI/180;assert.ok(Math.sin(a)*(t.x-c.x)+Math.cos(a)*(t.z-c.z)>.3,'chair '+c.id+' faces away')
 }
}
const reply=(ops=[],edits=[],question='')=>async(url,opts)=>{
 const req=JSON.parse(opts.body);
 assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');assert.equal(opts.headers.authorization,'Bearer test-key');
 assert.equal(req.model,'qwen/qwen4-35b-a3b');assert.equal(req.temperature,.2);assert.equal(req.stream,false);assert.equal(req.chat_template_kwargs.enable_thinking,false);
 const input=JSON.parse(req.messages[1].content);assert.equal(input.state.notes,undefined);assert.equal(input.room.posts.length,4);assert.ok(Array.isArray(input.previous));
 assert.ok(req.messages[0].content.includes('"Seat":{"label":"Dining chair"'));
 return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({edits,ops,question})}}]})}
};
const ask=(s,text,ops,edits,previous=[])=>interpret(text,state(s),reply(ops,edits),previous,{name:'nvidia',key:'test-key'});
const apply=(s,r)=>({...s,...r.patch});

test('dining seats exactly the requested number for every size and footprint',()=>{
 for(const size of [{},{span:3600,depth:3200},{span:6000,depth:4500}])for(let n=1;n<=10;n++){
  const s={...d,...size,items:[]};let items;
  try{items=applyOps(s,[{op:'dining',seats:n}]).items}catch(e){assert.ok(e.buyer&&n>8&&size.span===3600,n+' seats: '+e.message);continue}
  assert.equal(count(items,'Seat'),n);assert.equal(items.length,n+1);sound({...s,items});facesTable(items)
 }
});
test('five seats: two per long side and one at an end',()=>{
 const items=applyOps(d,[{op:'clear'},{op:'dining',seats:5}]).items,t=table(items),chairs=items.filter(i=>i.kind==='Seat');
 assert.equal(items.length,6);assert.equal(chairs.filter(c=>c.z>t.z+.5).length,2);assert.equal(chairs.filter(c=>c.z<t.z-.5).length,2);
 assert.equal(chairs.filter(c=>Math.abs(c.z-t.z)<.1&&Math.abs(c.x-t.x)>1).length,1)
});
test('a conversation builds on itself and preserves the rest',async()=>{
 let s=d,before=s;
 s=apply(s,await ask(s,'Remove everything and create a setup for a 5 person dinner table',[{op:'clear'},{op:'dining',seats:5}]));
 assert.equal(s.items.length,6);assert.equal(s.span,d.span);assert.equal(describe(before,s),'Created a dining area for five.');
 before=s;s=apply(s,await ask(s,'Actually make it four',[{op:'dining',seats:4}],[],['dinner for five']));
 assert.equal(count(s.items,'Seat'),4);assert.equal(count(s.items,'Dining'),1);assert.equal(describe(before,s),'Your table now seats four.');
 const set=s.items;
 before=s;s=apply(s,await ask(s,'Add some plants in the corners',[{op:'add',kind:'Planter',count:4,zone:'corner'}]));
 assert.equal(count(s.items,'Planter'),4);assert.deepEqual(s.items.slice(0,5),set);sound(s);assert.equal(describe(before,s),'Added four olive trees.');
 before=s;s=apply(s,await ask(s,'Make the furniture beige and turn on the lights',[],[{key:'fabric',value:'Sand'},{key:'led',value:'true'}]));
 assert.ok(s.items.every(i=>i.fabric==='Sand'));assert.equal(s.led,true);assert.equal(describe(before,s),'Updated furniture finishes. Updated lighting.');
 s=apply(s,await ask(s,'Replace the dining area with a comfortable lounge for four',[{op:'remove',target:'dining'},{op:'lounge',seats:4}]));
 assert.equal(count(s.items,'Seat'),0);assert.equal(table(s.items),undefined);assert.equal(count(s.items,'Sofa'),1);assert.equal(count(s.items,'Chair'),2);
 assert.equal(count(s.items,'Planter'),4);assert.ok(s.items.every(i=>i.fabric==='Sand'));sound(s)
});
test('individual edits and groups stay legal',()=>{
 const chair=d.items.find(i=>i.kind==='Chair');
 const moved=applyOps(d,[{op:'recolor',target:chair.id,fabric:'Navy'},{op:'replace',target:chair.id,kind:'Club'}]).items.find(i=>i.id===chair.id);
 assert.equal(moved.kind,'Club');assert.equal(moved.fabric,'Navy');
 for(let n=1;n<=8;n++){const items=applyOps(d,[{op:'clear'},{op:'lounge',seats:n}]).items;sound({...d,items})}
 assert.doesNotThrow(()=>applyOps({...d,items:[]},[{op:'remove',target:'all'},{op:'recolor',target:'all',fabric:'Sand'}]))
});
test('limits are explained and failures leave the design alone',async()=>{
 const before=JSON.stringify(d);
 assert.match((await ask(d,'dinner for twenty',[{op:'clear'},{op:'dining',seats:20}])).question,/seats 10/);
 assert.match((await ask(d,'add dining for ten',[{op:'dining',seats:10}])).question,/does not fit/);
 await assert.rejects(ask(d,'x',[{op:'clear'},{op:'add',kind:'Pool'}]));
 await assert.rejects(ask(d,'x',[],[{key:'frame',value:Object.keys(finishes)[0]+'x'}]));
 await assert.rejects(interpret('x',state(d),async()=>({ok:false,status:500}),[],{name:'nvidia',key:'k'}),{status:500});
 assert.equal(JSON.stringify(d),before)
});
test('hosted worker allows only the site, keeps the key server side and limits calls',async t=>{
 const {default:worker}=await import('../worker/index.js'),origin='https://example.github.io';
 let allow=true;const env={ALLOWED_ORIGIN:origin,NVIDIA_API_KEY:'test-key',LIMIT:{limit:async()=>({success:allow})}};
 const call=(method,path,from=origin,body)=>worker.fetch(new Request('https://w.test'+path,{method,headers:{origin:from},body}),env);
 const real=globalThis.fetch;t.after(()=>globalThis.fetch=real);
 globalThis.fetch=reply([{op:'clear'},{op:'dining',seats:5}]);
 assert.equal((await call('GET','/api/status','https://evil.test')).status,403);
 assert.equal((await call('OPTIONS','/api/edit')).headers.get('access-control-allow-origin'),origin);
 assert.deepEqual(await (await call('GET','/api/status')).json(),{ai:true});
 const body=JSON.stringify({text:'dinner for five',state:state(d)});
 const out=await (await call('POST','/api/edit',origin,body)).text();
 assert.equal(count(JSON.parse(out).patch.items,'Seat'),5);assert.ok(!out.includes('test-key'));
 allow=false;assert.equal((await call('POST','/api/edit',origin,body)).status,429)
});
