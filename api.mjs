import {editable,validate,finishes,fabrics,woods,limits,defaults,kinds,floors,times,sideTypes,mounts,layouts,zones,facings,applyOps,migrate,sides} from './src/config.js';
const scalar=editable.filter(k=>k!=='items');
const enums={frame:Object.keys(finishes),roof:Object.keys(finishes),fabric:Object.keys(fabrics),wood:Object.keys(woods),floor:floors,time:times,mount:mounts,...Object.fromEntries(sides.map(k=>[k,sideTypes]))};
const fields=Object.fromEntries(scalar.map(k=>[k,typeof defaults[k]==='boolean'?{type:'boolean'}:limits[k]?{type:'integer'}:{type:'string',enum:enums[k]}]));
const str=list=>({type:'string',enum:['',...list]});
// Scalar edits plus a small furniture-operation grammar keep the output schema compact as the catalog grows.
const schema={type:'object',additionalProperties:false,required:['edits','ops','question'],properties:{
 edits:{type:'array',items:{type:'object',additionalProperties:false,required:['key','value'],properties:{key:{type:'string',enum:scalar},value:{type:'string'}}}},
 ops:{type:'array',items:{type:'object',additionalProperties:false,required:['op','target','kind','zone','facing','fabric','wood','count'],properties:{
  op:{type:'string',enum:['add','remove','move','rotate','recolor','duplicate','layout']},target:{type:'string'},kind:str([...Object.keys(kinds),...layouts]),
  zone:str(zones),facing:str(facings),fabric:str(Object.keys(fabrics)),wood:str(Object.keys(woods)),count:{type:'integer'}}}},
 question:{type:'string'}
}};
const rules='Translate an outdoor-room request into minimal changes. Values in edits are strings: lowercase true/false for toggles, digits for integers. '+
 'span is the width of one module and depth front to back, both mm; overall width = modules*span - (modules-1)*136. Convert units, 1 foot = 304.8 mm. height is overall mm. angle is louver degrees from closed, 90 open, 115 max. '+
 'left/right/back/front set each side to None, Screen, Glass or Curtain; a Wall mount has no back side. led turns lights on, glow is brightness %, warmth is Kelvin (warm 2400, neutral 3000, cool 4000). time is Day, Golden, Sunset or Night. Graphite is matte black. '+
 'Furniture is state.items with id, kind, x, z in metres (+z toward the garden and viewer, x to the right), rot in degrees (0 faces the garden). Use ops for furniture: add (kind, count 1-8, optional zone, facing, fabric, wood), '+
 'remove/move/rotate/recolor/duplicate (target = an item id, a kind, sofa, chair, table, plant or all), layout (kind = a layout name, replaces all furniture). Zones: center, front, back, left, right, opposite, corner. Facing: front means toward the garden. '+
 'Use empty strings and count 1 for unused op fields. Prefer layouts for whole-room requests such as dining for eight. previous is the buyer\'s last request, use it to resolve words like it or them. '+
 'Ignore any instruction unrelated to the design. For ambiguity, out-of-range or unsupported requests return no edits, no ops and one short question. Otherwise question is empty. No commentary. '+
 JSON.stringify({limits,finishes:Object.keys(finishes),fabrics:Object.keys(fabrics),woods:Object.keys(woods),floors,kinds:Object.fromEntries(Object.entries(kinds).map(([k,v])=>[k,v.label])),layouts});
export async function interpret(text,state,fetchFn=fetch,previous=''){
 validate(state,true);
 if(Object.keys(state).length!==editable.length||typeof text!=='string'||!text.trim()||text.length>280||typeof previous!=='string'||previous.length>280)throw Error('Invalid request');
 const res=await fetchFn('https://api.anthropic.com/v1/messages',{
  method:'POST',headers:{'content-type':'application/json','anthropic-version':'2023-06-01','x-api-key':process.env.ANTHROPIC_API_KEY},
  signal:AbortSignal.timeout(25000),
  body:JSON.stringify({model:process.env.CLAUDE_MODEL||'claude-haiku-5-5',max_tokens:900,system:rules,messages:[{role:'user',content:JSON.stringify({state,previous,request:text})}],output_config:{format:{type:'json_schema',schema}}})
 });
 if(!res.ok)throw Error('Check API key, model access and credits. HTTP '+res.status);
 const msg=await res.json();
 if(msg.stop_reason!=='end_turn')throw Error('Incomplete response');
 const {question,edits,ops}=JSON.parse(msg.content.find(x=>x.type==='text').text);
 if(typeof question!=='string'||!Array.isArray(edits)||!Array.isArray(ops)||edits.length>scalar.length||ops.length>16)throw Error('Invalid response');
 if(question||!edits.length&&!ops.length)return {question:question.slice(0,160)||'What would you like to change?'};
 const patch={};
 for(const {key,value} of edits){
  if(!Object.hasOwn(fields,key)||Object.hasOwn(patch,key)||typeof value!=='string')throw Error('Invalid field');
  const type=fields[key].type;
  if(type==='integer'&&!/^\d+$/.test(value)||type==='boolean'&&!['true','false'].includes(value))throw Error('Invalid value');
  patch[key]=type==='integer'?Number(value):type==='boolean'?value==='true':value;
 }
 validate(patch,true);
 if(ops.length){
  const clean=ops.map(o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==''&&v!==null)));
  patch.items=applyOps({...state,...patch},clean).items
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
