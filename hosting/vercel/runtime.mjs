import {isIP} from 'node:net';
import worker from '../../worker/index.js';
import {connectDatabase} from './database.mjs';
import {fetchPublic} from '../../server/fetch-public.mjs';

const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
export function createVercelHandler({configuration=()=>process.env,connect=connectDatabase,waitUntil=()=>{},site=worker}={}){
 let ready;
 const getStore=config=>ready||(ready=connect(config).catch(error=>{ready=undefined;throw error;}));
 return async request=>{
  const config=configuration(),url=new URL(request.url),hosts=new Set();
  try{
   for(const configured of [config.PUBLIC_URL,config.VERCEL_PROJECT_PRODUCTION_URL&&'https://'+config.VERCEL_PROJECT_PRODUCTION_URL,config.VERCEL_URL&&'https://'+config.VERCEL_URL]){
    if(!configured)continue;const allowed=new URL(configured);if(allowed.protocol!=='https:'||allowed.pathname!=='/'||allowed.username||allowed.password||allowed.search||allowed.hash)throw new Error('Invalid origin');hosts.add(allowed.host);
   }
  }catch{return json({error:'Configure PUBLIC_URL com a origem HTTPS do site, sem caminho.',code:'CONFIGURATION_REQUIRED'},503);}
  if(!hosts.size)return json({error:'Configure PUBLIC_URL com a URL HTTPS do seu projeto na Vercel.',code:'CONFIGURATION_REQUIRED'},503);
  if(url.protocol!=='https:'||!hosts.has(url.host))return json({error:'Endereço não autorizado.'},403);
  if(!['GET','HEAD'].includes(request.method)&&request.headers.get('origin')!==url.origin)return json({error:'Origem inválida.'},403);
  if(url.pathname.startsWith('/__desktop/'))return json({error:'Página não encontrada.'},404);
  const headers=new Headers(request.headers);headers.delete('oai-authenticated-user-id');headers.delete('oai-authenticated-user-email');headers.delete('cf-connecting-ip');
  const ip=(headers.get('x-vercel-forwarded-for')||headers.get('x-forwarded-for')||'').split(',')[0].trim();headers.set('cf-connecting-ip',isIP(ip)?ip:'unknown');
  let body;if(!['GET','HEAD'].includes(request.method)){
   if(Number(headers.get('content-length')||0)>2100000)return json({error:'Solicitação muito grande.'},413);
   const reader=request.body?.getReader(),chunks=[];let size=0;
   if(reader){for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>2100000){await reader.cancel();return json({error:'Solicitação muito grande.'},413);}chunks.push(part.value);}}
   body=Buffer.concat(chunks);headers.delete('content-length');
  }
  const publicPage=['/','/login','/entrar','/registrar','/aguardando','/termos','/privacidade'].includes(url.pathname)&&['GET','HEAD'].includes(request.method)&&!/(?:^|;\s*)(?:__Host-prospecta|prospecta-local)=/.test(headers.get('cookie')||'');
  let store;try{if(!publicPage)store=await getStore(config);}catch(error){return json({error:error.code==='CONFIGURATION_REQUIRED'?error.message:'Não foi possível conectar ao banco. Confira a conexão e tente novamente.',code:error.code==='CONFIGURATION_REQUIRED'?'CONFIGURATION_REQUIRED':'DATABASE_UNAVAILABLE'},503);}
  if(url.pathname==='/healthz')return json({ok:true});
  const env={DB:store?.DB,SETTINGS_ENCRYPTION_KEY:store?.key,MULTIUSER_ENABLED:'true',fetchPublic,RESEND_API_KEY:config.RESEND_API_KEY,MAIL_FROM:config.MAIL_FROM,GOOGLE_PLACES_API_KEY:config.GOOGLE_PLACES_API_KEY,GEOAPIFY_API_KEY:config.GEOAPIFY_API_KEY};
  try{
   const response=await site.fetch(new Request(url,{method:request.method,headers,body}),env,{waitUntil:promise=>waitUntil(Promise.resolve(promise).catch(()=>{}))});
   const outgoing=new Headers(response.headers);outgoing.set('cache-control','private, no-store');outgoing.set('x-content-type-options','nosniff');
   return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers:outgoing});
  }catch{return json({error:'Não foi possível atender à solicitação. Tente novamente.'},500);}
 };
}
