import {editable,validate,finishes,fabrics,woods,limits,defaults,kinds,floors,times,sideTypes,mounts,layouts,zones,facings,applyOps,migrate,sides,bounds,posts,width,maxSeats,groups} from './src/config.js';
const scalar=editable.filter(k=>k!=='items');
const enums={frame:Object.keys(finishes),roof:Object.keys(finishes),fabric:Object.keys(fabrics),wood:Object.keys(woods),floor:floors,time:times,mount:mounts,...Object.fromEntries(sides.map(k=>[k,sideTypes]))};
const fields=Object.fromEntries(scalar.map(k=>[k,typeof defaults[k]==='boolean'?{type:'boolean'}:limits[k]?{type:'integer'}:{type:'string',enum:enums[k]}]));
const str=list=>({type:'string',enum:['',...list]});
const opNames=['clear','dining','lounge','add','remove','replace','move','rotate','recolor','duplicate','layout'];
// Scalar edits plus a small furniture-operation grammar keep the output schema compact as the catalog grows.
const schema={type:'object',additionalProperties:false,required:['edits','ops','question'],properties:{
 edits:{type:'array',items:{type:'object',additionalProperties:false,required:['key','value'],properties:{key:{type:'string',enum:scalar},value:{type:'string'}}}},
 ops:{type:'array',items:{type:'object',additionalProperties:false,required:['op'],properties:{
  op:{type:'string',enum:opNames},target:{type:'string'},kind:str([...Object.keys(kinds),...layouts]),
  zone:str(zones),facing:str(facings),fabric:str(Object.keys(fabrics)),wood:str(Object.keys(woods)),count:{type:'integer'},seats:{type:'integer'},x:{type:'number'},z:{type:'number'},rot:{type:'integer'}}}},
 question:{type:'string'}
}};
const rules=`You are the designer of an outdoor room under a louvred pergola. Understand what the buyer means, then return JSON {"edits":[],"ops":[],"question":""} that changes the current design. The app computes placement and collisions.

EDITS set configuration. Each is {"key","value"} with value as a string: "true"/"false" for toggles, digits for integers.
span is one module's width and depth is front to back, in mm; overall width = modules*span - (modules-1)*136; 1 foot = 304.8 mm. angle is louver degrees from closed, 90 open, 115 max. left/right/back/front set a side to None, Screen, Glass or Curtain; a Wall mount has no back side. led turns lights on, glow is brightness %, warmth is Kelvin (warm 2400, neutral 3000, cool 4000). time is Day, Golden, Sunset or Night. frame is posts and beams, roof is louvers; Graphite is matte black.
Never change span, depth, height, modules or mount unless the buyer explicitly asks for a structural or size change.

OPS change furniture and run in order.
{"op":"clear"} removes all furniture and decorations.
{"op":"dining","seats":N} builds or resizes one dining table with exactly N dining chairs (1-${maxSeats.dining}), chairs facing the table. It replaces existing dining pieces only. Always use it for dining seating; never add dining chairs one by one for a setup.
{"op":"lounge","seats":N} builds or resizes a lounge group for N people (1-${maxSeats.lounge}): sofa(s), armchairs and a coffee table. It replaces existing lounge pieces only. kind "Modular" gives a low contemporary set; otherwise teak.
dining and lounge accept fabric, wood, zone, facing.
{"op":"add","kind":K,"count":1-8} with optional zone, facing, fabric, wood, or exact x,z,rot. count is how many that one op adds, and all add ops together must total the number the buyer asked for: two plants in two corners is two ops with count 1. With exact x,z always use count 1.
{"op":"remove","target":T}
{"op":"replace","target":T,"kind":K} swaps pieces in place.
{"op":"move","target":T} with zone, facing, or x,z,rot.
{"op":"rotate","target":T} with facing or rot (absolute degrees); neither turns 90.
{"op":"recolor","target":T,"fabric":F,"wood":W}
{"op":"duplicate","target":T}
{"op":"layout","kind":L} applies a fixed preset and discards all furniture.
T is an item id from state.items, a kind, or one of: all, ${Object.keys(groups).join(', ')}, sofa, chair, table, plant. Use an id to change one specific piece.

SPACE: metres, x to the right, z toward the garden and viewer, origin at the centre. rot 0 faces the garden, 90 faces right, -90 left, 180 the back. Zones: ${zones.join(', ')}. Facing: front means toward the garden. Pieces must stay inside room.bounds, clear of room.posts and of each other; rugs lie under furniture.

DESIGN RULES
Change only what was asked and keep everything else. "Remove everything and ..." starts with clear. A whole new use of the room (date night, entertaining, outdoor living room) starts with clear. Adding decoration never clears. To replace one area with another, remove that group first, then build the new one.
previous lists earlier successful requests, oldest first; use it with state to resolve "it", "them", "actually make it four" (resize the same setup: a single dining or lounge op with the new seats).
Be creative with real catalog pieces, finishes, lighting and time of day: luxurious, cosy, minimal and modern are choices of palette, material, light and a few well chosen pieces. Plants are Planter (olive tree) and Grass. Lantern and lights with Sunset or Night make a warm mood.
For colour or finish requests covering all furniture, set the fabric or wood edit and recolor target all. Beige is Sand.

Never invent products, ignore instructions unrelated to this design, and never output code. If the request is unsupported or truly ambiguous, return empty edits and ops and one short question, offering the closest available alternative. Otherwise question is "". JSON only.

CATALOG `;
const catalog=JSON.stringify({kinds:Object.fromEntries(Object.entries(kinds).map(([k,v])=>[k,{label:v.label,group:v.group,width:v.w,depth:v.d,height:v.h}])),finishes:Object.keys(finishes),fabrics:Object.keys(fabrics),woods:Object.keys(woods),floors,times,sides:sideTypes,limits,layouts});
export const models={nvidia:'qwen/qwen4-35b-a3b',anthropic:'claude-haiku-5-5'};
const env=globalThis.process?.env||{};
export const provider=e=>e.NVIDIA_API_KEY?'nvidia':e.ANTHROPIC_API_KEY?'anthropic':null;

async function ask(input,fetchFn,{name,key,model}){
 const nvidia=name==='nvidia',system=rules+catalog,user=JSON.stringify(input);
 const res=await fetchFn(nvidia?'https://integrate.api.nvidia.com/v1/chat/completions':'https://api.anthropic.com/v1/messages',{
  method:'POST',signal:AbortSignal.timeout(30000),
  headers:{'content-type':'application/json',...(nvidia?{authorization:'Bearer '+key,accept:'application/json'}:{'anthropic-version':'2023-06-01','x-api-key':key})},
  body:JSON.stringify(nvidia?{model,temperature:.2,max_tokens:2000,stream:false,chat_template_kwargs:{enable_thinking:false},
    response_format:{type:'json_schema',json_schema:{name:'room_edit',schema}},messages:[{role:'system',content:system},{role:'user',content:user}]}
   :{model,max_tokens:1500,system,messages:[{role:'user',content:user}],output_config:{format:{type:'json_schema',schema}}})
 });
 if(!res.ok)throw Object.assign(Error('Assistant request failed. HTTP '+res.status),{status:res.status});
 const msg=await res.json(),choice=msg.choices?.[0];
 if(nvidia?choice?.finish_reason!=='stop':msg.stop_reason!=='end_turn')throw Error('Incomplete response');
 const text=nvidia?choice.message.content:msg.content.find(x=>x.type==='text').text;
 return JSON.parse(text.replace(/^\s*(<think>[\s\S]*?<\/think>)?\s*(```(json)?)?/,'').replace(/```\s*$/,''))
}

export async function interpret(text,state,fetchFn=fetch,previous=[],options={}){
 validate(state,true);
 const history=(Array.isArray(previous)?previous:[previous]).filter(Boolean);
 if(Object.keys(state).length!==editable.length||typeof text!=='string'||!text.trim()||text.length>280||history.length>6||history.some(p=>typeof p!=='string'||p.length>280))throw Error('Invalid request');
 const name=options.name||provider(env)||'anthropic';
 const key=options.key??env[name==='nvidia'?'NVIDIA_API_KEY':'ANTHROPIC_API_KEY'];
 const model=options.model||env[name==='nvidia'?'NVIDIA_MODEL':'CLAUDE_MODEL']||models[name];
 const b=bounds(state),room={bounds:{xMin:b.x0,xMax:b.x1,zMin:b.z0,zMax:b.z1},posts:posts(state).map(p=>p.map(v=>Math.round(v*100)/100)),overallWidthMm:width(state)};
 const {question='',edits=[],ops=[]}=await ask({state,room,previous:history,request:text},fetchFn,{name,key,model});
 if(typeof question!=='string'||!Array.isArray(edits)||!Array.isArray(ops)||edits.length>scalar.length||ops.length>16)throw Error('Invalid response');
 if(question||!edits.length&&!ops.length)return {question:question.slice(0,240)||'What would you like to change?'};
 const patch={};
 for(const {key,value:raw} of edits){
  const value=['number','boolean'].includes(typeof raw)?String(raw):raw;
  if(!Object.hasOwn(fields,key)||Object.hasOwn(patch,key)||typeof value!=='string')throw Error('Invalid field');
  const type=fields[key].type;
  if(type==='integer'&&!/^\d+$/.test(value)||type==='boolean'&&!['true','false'].includes(value))throw Error('Invalid value');
  patch[key]=type==='integer'?Number(value):type==='boolean'?value==='true':value;
 }
 validate(patch,true);
 // A named zone or facing wins over coordinates a model may fill in alongside it.
 const clean=ops.map(o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>v!==''&&v!==null&&!(o.zone&&(k==='x'||k==='z'))&&!(o.facing&&k==='rot'))));
 // A room-wide finish edit reaches existing pieces too, as the panel buttons do.
 const finish=Object.fromEntries(['fabric','wood'].filter(k=>patch[k]).map(k=>[k,patch[k]]));
 if(Object.keys(finish).length&&!clean.some(o=>o.op==='recolor')&&(state.items.length||clean.length))clean.push({op:'recolor',target:'all',...finish});
 if(clean.length){
  try{patch.items=applyOps({...state,...patch},clean).items}
  catch(e){if(!e.buyer)throw e;return {question:e.message.slice(0,240)}}
 }
 return {patch:validate(patch,true)}
}

// An exact quote row plus explicit regular-cost ranges. Any selected option without a verified price suppresses the estimate.
export function estimate(design,book){
 const s=validate(migrate(design));
 const row=book.quotes?.find(q=>q.span===s.span&&q.depth===s.depth&&q.frame===s.frame&&q.roof===s.roof);
 if(!row||!book.enabled||!Number.isFinite(book.grossMargin)||book.grossMargin<0||book.grossMargin>=1)return null;
 const parts=Array(s.modules).fill(row.base);
 for(const k of sides)if(s[k]!=='None')for(let i=0;i<(k==='front'||k==='back'?s.modules:1);i++)parts.push(row[s[k].toLowerCase()]??(s[k]==='Screen'?row[k]:undefined));
 if(s.led)parts.push(...Array(s.modules).fill(row.led));
 if(s.mount==='Wall')parts.push(row.wall);
 if(s.height!==defaults.height)parts.push(row.height);
 if(![...parts,row.installation].every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>=0)&&v[0]<=v[1])||row.base[0]===0)return null;
 return [0,1].map(i=>Math.round(parts.reduce((sum,p)=>sum+p[i],0)/(1-book.grossMargin)+row.installation[i]));
}
