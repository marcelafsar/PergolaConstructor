import {createServer} from 'node:http';
import {readFile,appendFile,mkdir,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {validate,migrate} from './src/config.js';
import {interpret,estimate,provider} from './api.mjs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const base=new URL('./',import.meta.url);
const files={'/':'index.html','/index.html':'index.html','/studio.js':'studio.js','/style.css':'style.css'};
const types={html:'text/html',js:'text/javascript',css:'text/css'};
const ai=!!provider(process.env);
const leads=process.env.LOCAL_LEADS==='1';
let book={};try{book=JSON.parse(await readFile(new URL('pricing.private.json',base),'utf8'))}catch(e){if(e.code!=='ENOENT')console.warn('Pricing file unreadable. Estimates disabled.')}
const log=async(file,data)=>{
 const dir=new URL('./private/',base);await mkdir(dir,{recursive:true,mode:0o700});
 await appendFile(new URL(file+'.jsonl',dir),JSON.stringify({time:new Date().toISOString(),...data})+'\n',{mode:0o600});
};
const seen=new Set();let calls=[];
export const server=createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
 const send=(obj,status=200)=>{res.statusCode=status;res.end(JSON.stringify(obj))};
 const host=req.headers.host,url=new URL(req.url,'http://local'),path=url.pathname;
 if(!['localhost:'+server.address().port,'127.0.0.1:'+server.address().port].includes(host)||req.headers.origin&&req.headers.origin!=='http://'+host)return send({},403);
 try{
  if(req.method==='GET'){
   if(path==='/api/status')return send({ai,leads,share:true});
   if(path==='/api/share'){
    const key=url.searchParams.get('key')||'';if(!/^[a-z0-9]{12}$/.test(key))return send({},404);
    try{return send({design:validate(migrate(JSON.parse(await readFile(new URL('private/shares/'+key+'.json',base),'utf8'))))})}catch{return send({},404)}
   }
   if(!Object.hasOwn(files,path))return send({},404);
   const name=files[path];res.setHeader('Content-Type',types[name.split('.').pop()]+'; charset=utf-8');return res.end(await readFile(new URL(name,base)))
  }
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send({},415);
  let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;if(raw.length>24000)return send({},413)}
  const data=JSON.parse(raw);
  if(path==='/api/edit'&&ai){
   calls=calls.filter(t=>Date.now()-t<60000);
   if(calls.length>=20)return send({question:'Please wait a minute before another AI edit.'},429);
   calls.push(Date.now());
   try{return send(await interpret(data.text,data.state,fetch,data.previous||[]))}catch(e){
    // Status and message only: never log the key, the request or the design.
    console.warn('AI edit failed: '+e.message.slice(0,120));
    return send({question:e.status?'The design assistant is unavailable (HTTP '+e.status+'). Nothing changed.':'Could not apply that edit. Nothing changed; try rephrasing.'},422)
   }
  }
  if(path==='/api/estimate')return send({range:estimate(data.design,book)});
  if(path==='/api/share'){
   // Local share storage only. A public deployment needs protected storage and retention rules.
   const design=validate(migrate(data.design)),key=randomBytes(9).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g,'').padEnd(12,'0').slice(0,12);
   const dir=new URL('./private/shares/',base);await mkdir(dir,{recursive:true,mode:0o700});
   await writeFile(new URL(key+'.json',dir),JSON.stringify({...design,notes:''}),{mode:0o600});return send({key})
  }
  const id=data.id;
  if(typeof id!=='string'||!/^[-a-z0-9]{6,45}$/i.test(id))return send({},400);
  if(path==='/api/event'&&['start','review'].includes(data.event)){
   const key=id+'-'+data.event;if(!seen.has(key)){seen.add(key);await log('events',{id,event:data.event})}
   return send({ok:true})
  }
  if(path==='/api/lead'&&leads){
   const {name,email}=data.contact;
   if(typeof name!=='string'||!name.trim()||name.length>100||typeof email!=='string'||email.length>180||!/^\S+@\S+\.\S+$/.test(email)||!validate(migrate(data.design)))return send({},400);
   await log('leads',{id,name,email,design:data.design});await log('events',{id,event:'lead'});return send({ok:true})
  }
  send({},404)
 }catch{send({},400)}
});
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||4173);
 server.listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+server.address().port+' • AI '+(ai?provider(process.env)+' configured':'off')+' • Local leads '+(leads?'on':'off')))
}
