import http from 'node:http';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import {Readable} from 'node:stream';
import {resolve} from 'node:path';
import {mkdir,chown,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import worker,{publicAddress} from '../worker/index.js';
import {openStore,initializeOwner} from './storage.mjs';

async function fetchPublic(target){
 const addresses=await lookup(target.hostname,{all:true});
 if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw new Error('Destino privado não permitido');
 const address=addresses[0];
 return new Promise((resolve,reject)=>{
  const transport=target.protocol==='https:'?https:http;
  const req=transport.get(target,{headers:{'user-agent':'VitraLeads/1.0 (public business contact discovery)',accept:'text/html'},lookup:(_,options,callback)=>options.all?callback(null,[address]):callback(null,address.address,address.family)},response=>resolve(new Response(Readable.toWeb(response),{status:response.statusCode,headers:response.headers})));
  req.setTimeout(7000,()=>req.destroy(new Error('Tempo de leitura excedido')));req.on('error',reject);
 });
}

export async function createServer(config=process.env){
 const publicURL=new URL(config.PUBLIC_URL||'http://localhost:8090');
 const local=['localhost','127.0.0.1'].includes(publicURL.hostname)&&publicURL.protocol==='http:';
 if(publicURL.pathname!=='/'||publicURL.search||publicURL.hash||publicURL.username||publicURL.password||(!local&&publicURL.protocol!=='https:'))throw new Error('PUBLIC_URL deve ser a origem HTTPS pública, sem caminho; HTTP somente em localhost.');
 if(local&&config.HOST&&!['127.0.0.1','localhost'].includes(config.HOST))throw new Error('O modo localhost só pode escutar em 127.0.0.1.');
 const port=Number(config.PORT??publicURL.port??8090)|| (local?8090:8080);
 const store=await openStore(resolve(config.DATA_DIR||'.server-data'));
 try{await initializeOwner(store,{email:config.VITRA_ADMIN_EMAIL,name:config.VITRA_ADMIN_NAME,password:config.VITRA_ADMIN_PASSWORD});}catch(error){store.close();throw error;}
 const env={DB:store.DB,SETTINGS_ENCRYPTION_KEY:store.key,MULTIUSER_ENABLED:'true',LOCAL_MODE:local,fetchPublic,GOOGLE_PLACES_API_KEY:config.GOOGLE_PLACES_API_KEY,GEOAPIFY_API_KEY:config.GEOAPIFY_API_KEY,RESEND_API_KEY:config.RESEND_API_KEY,MAIL_FROM:config.MAIL_FROM};
 const tasks=new Set();let closing=false;
 const server=http.createServer(async(req,res)=>{try{
  if(closing){res.writeHead(503);res.end();return;}
  const host=String(req.headers.host||'');
  const healthHost=['healthcheck.railway.app','127.0.0.1:'+port,'localhost:'+port].includes(host);
  if(req.url==='/healthz'&&req.method==='GET'&&(healthHost||host===publicURL.host)){
   store.sqlite.prepare('SELECT 1').get();res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end('{"ok":true}');return;
  }
  const allowed=local?['localhost:'+port,'127.0.0.1:'+port]:[publicURL.host];
  if(!allowed.includes(host)){res.writeHead(403);res.end('Host não permitido.');return;}
  // Fixed production origin: never infer HTTPS or hostname from forwarded headers.
  const origin=local?'http://'+host:publicURL.origin;
  if(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==origin){res.writeHead(403,{'content-type':'application/json'});res.end('{"error":"Origem inválida."}');return;}
  const parts=[];let length=0;for await(const part of req){length+=part.length;if(length>2100000){res.writeHead(413);res.end();return;}parts.push(part);}
  const headers=new Headers();for(const [key,value]of Object.entries(req.headers)){if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(', '):value);}
  // User-supplied Cloudflare identity/IP headers have no authority on this host.
  headers.delete('oai-authenticated-user-id');headers.delete('oai-authenticated-user-email');headers.delete('cf-connecting-ip');
  let ip=req.socket.remoteAddress||'';
  if(config.TRUST_PROXY==='true'&&(!publicAddress(ip)||ip==='::1')){
   const forwarded=String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim();if(isIP(forwarded))ip=forwarded;
  }
  headers.set('cf-connecting-ip',ip);
  const response=await worker.fetch(new Request(origin+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(parts)}),env,{waitUntil(promise){const task=Promise.resolve(promise).catch(()=>console.error('Uma tarefa de busca não foi concluída.'));tasks.add(task);task.finally(()=>tasks.delete(task));}});
  const outgoing=Object.fromEntries(response.headers);delete outgoing['content-length'];
  res.writeHead(response.status,outgoing);res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
 }catch{if(!res.headersSent)res.writeHead(500,{'content-type':'application/json'});res.end('{"error":"Não foi possível atender à solicitação."}');}});
 server.requestTimeout=30000;server.headersTimeout=15000;
 return {server,store,port,host:local?'127.0.0.1':config.HOST||'0.0.0.0',async close(){closing=true;await new Promise(resolve=>server.close(resolve));await Promise.allSettled([...tasks]);store.close();}};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  // Mounted volumes may arrive owned by root. Fix only our known data files,
  // then drop container privileges before handling configuration or requests.
  if(process.getuid?.()===0){
   const directory=resolve(process.env.DATA_DIR||'.server-data');await mkdir(directory,{recursive:true,mode:0o700});await chown(directory,1000,1000);
   for(const name of ['encryption-key','vitra-leads.sqlite','vitra-leads.sqlite-wal','vitra-leads.sqlite-shm']){const path=join(directory,name);const entry=await lstat(path).catch(()=>null);if(entry?.isFile())await chown(path,1000,1000);else if(entry)throw new Error('Arquivo de dados inválido.');}
   process.setgroups([]);process.setgid(1000);process.setuid(1000);
  }
  const runtime=await createServer();runtime.server.listen(runtime.port,runtime.host,()=>console.log('Vitra Leads iniciado em '+(process.env.PUBLIC_URL||'http://localhost:8090')));
  let stopping=false;const stop=async()=>{if(stopping)return;stopping=true;const timer=setTimeout(()=>process.exit(1),20000);timer.unref();await runtime.close();process.exit(0);};
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
 }catch(error){console.error('Não foi possível iniciar o Vitra Leads:',error.message);process.exit(1);}
}
