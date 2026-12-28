// Hosted assistant for the static site. The key is a Worker secret and never reaches the browser.
import {interpret} from '../api.mjs';
export default {
 async fetch(req,env){
  const origin=req.headers.get('origin'),allowed=!!origin&&origin===env.ALLOWED_ORIGIN;
  const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store',vary:'origin',
   ...(allowed&&{'access-control-allow-origin':origin,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'content-type'})};
  const send=(body,status=200)=>new Response(status===204?null:JSON.stringify(body),{status,headers});
  // Origin checks stop other websites, not scripts: the rate limit is what protects quota.
  if(!allowed)return send({},403);
  if(req.method==='OPTIONS')return send(null,204);
  const path=new URL(req.url).pathname;
  if(req.method==='GET'&&path==='/api/status')return send({ai:!!env.NVIDIA_API_KEY});
  if(req.method!=='POST'||path!=='/api/edit'||!env.NVIDIA_API_KEY)return send({},404);
  if(!(await env.LIMIT.limit({key:req.headers.get('cf-connecting-ip')||'unknown'})).success)return send({question:'Please wait a minute before another AI edit.'},429);
  try{
   const raw=await req.text();if(raw.length>24000)return send({},413);
   const data=JSON.parse(raw);
   return send(await interpret(data.text,data.state,(url,init)=>fetch(url,init),data.previous||[],{name:'nvidia',key:env.NVIDIA_API_KEY,model:env.NVIDIA_MODEL}))
  }catch(e){
   console.warn('AI edit failed: '+e.message.slice(0,120));
   return send({question:e.status?'The design assistant is unavailable (HTTP '+e.status+'). Nothing changed.':'Could not apply that edit. Nothing changed; try rephrasing.'},422)
  }
 }
};
