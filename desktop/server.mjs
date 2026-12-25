import http from 'node:http';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {mkdir,readFile,writeFile,readdir,rename,unlink,appendFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import worker,{publicAddress} from '../worker/index.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const argument=name=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:undefined;};
const dataRoot=resolve(argument('--data')||join(process.env.LOCALAPPDATA||join(homedir(),'.local','share'),'VitraLeads'));
const databasePath=join(dataRoot,'data','vitra-leads.sqlite');
await mkdir(join(dataRoot,'data'),{recursive:true});await mkdir(join(dataRoot,'logs'),{recursive:true});
const log=message=>appendFile(join(dataRoot,'logs','app.log'),new Date().toISOString()+' '+message+'\n').catch(()=>{});
const sqlite=new DatabaseSync(databasePath);sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY)');
for(const file of (await readdir(join(root,'drizzle'))).filter(f=>f.endsWith('.sql')).sort()){if(!sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(file)){// Reuse databases produced by the older local development format.
 const oldId=file.slice(0,4);if(sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(oldId)){sqlite.prepare('INSERT INTO _migrations VALUES(?)').run(file);continue;}
 sqlite.exec('BEGIN');try{sqlite.exec(await readFile(join(root,'drizzle',file),'utf8'));sqlite.prepare('INSERT INTO _migrations VALUES(?)').run(file);sqlite.exec('COMMIT');}catch(error){sqlite.exec('ROLLBACK');throw error;}}}
const prepare=sql=>({bind(...params){return {_sql:sql,_params:params,async first(){return sqlite.prepare(sql).get(...params)||null;},async all(){return {results:sqlite.prepare(sql).all(...params)};},async run(){return sqlite.prepare(sql).run(...params);}};}});
let encryptionKey;const keyPath=join(dataRoot,'data','encryption-key');try{encryptionKey=await readFile(keyPath,'utf8');if(!/^[A-Za-z0-9+/]{43}=$/.test(encryptionKey))throw new Error('Invalid local encryption key');}catch(error){if(error.code!=='ENOENT')throw error;encryptionKey=randomBytes(32).toString('base64');await writeFile(keyPath,encryptionKey,{mode:0o600,flag:'wx'});}
async function fetchPublic(target){const addresses=await lookup(target.hostname,{all:true});if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw new Error('Destino privado não permitido');const selected=addresses[0];return new Promise((resolve,reject)=>{const transport=target.protocol==='https:'?https:http;const request=transport.get(target,{headers:{'user-agent':'VitraLeadsDesktop/1.0 (public business contact discovery)',accept:'text/html'},lookup:(_,opts,done)=>opts.all?done(null,[selected]):done(null,selected.address,selected.family)},response=>resolve(new Response(Readable.toWeb(response),{status:response.statusCode,headers:response.headers})));request.setTimeout(7000,()=>request.destroy(new Error('Tempo de leitura excedido')));request.on('error',reject);});}
const env={LOCAL_MODE:true,DESKTOP_MODE:true,MULTIUSER_ENABLED:'true',SETTINGS_ENCRYPTION_KEY:encryptionKey,fetchPublic,DB:{prepare,async batch(items){sqlite.exec('BEGIN');try{const result=items.map(i=>sqlite.prepare(i._sql).run(...i._params));sqlite.exec('COMMIT');return result;}catch(error){sqlite.exec('ROLLBACK');throw error;}}}};
const controlToken=randomBytes(32).toString('hex'),instance=randomBytes(16).toString('hex');
const runtimeFile=join(dataRoot,'runtime.json');let port=0,stopping=false,lastActivity=Date.now();
const pulseScript="(()=>{const pulse=()=>fetch('/__desktop/pulse',{method:'POST',headers:{'X-Vitra-Desktop':'1'},body:'{}'}).catch(()=>{});pulse();setInterval(pulse,25000);})();";
const server=http.createServer(async(req,res)=>{try{
 if(stopping){res.writeHead(503);res.end();return;}
 if(!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host||'')){res.writeHead(403);res.end('Acesso local apenas.');return;}
 const origin='http://'+req.headers.host,url=new URL(req.url,origin);
 if(url.pathname==='/__desktop/health'&&req.method==='GET'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({app:'Vitra Leads',instance,version:'1.0.0'}));return;}
 if(url.pathname==='/__desktop/stop'&&req.method==='POST'){const received=Buffer.from(String(req.headers['x-vitra-control']||''));if(received.length!==controlToken.length||!timingSafeEqual(received,Buffer.from(controlToken))){res.writeHead(403);res.end();return;}res.writeHead(202);res.end('OK');setTimeout(shutdown,50);return;}
 if(url.pathname==='/__desktop/pulse'&&req.method==='POST'){if(req.headers.origin!==origin||req.headers['x-vitra-desktop']!=='1'){res.writeHead(403);res.end();return;}lastActivity=Date.now();res.writeHead(204);res.end();return;}
 if(url.pathname==='/__desktop/client.js'&&req.method==='GET'){res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(pulseScript);return;}
 if(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==origin){res.writeHead(403,{'content-type':'application/json'});res.end(JSON.stringify({error:'Origem inválida.'}));return;}
 const chunks=[];let length=0;for await(const chunk of req){length+=chunk.length;if(length>2100000){res.writeHead(413);res.end();return;}chunks.push(chunk);}lastActivity=Date.now();
 const request=new Request(url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
 const response=await worker.fetch(request,env,{waitUntil:promise=>promise.catch(()=>log('Falha em tarefa de busca em segundo plano.'))});
 let payload=Buffer.from(await response.arrayBuffer());if(response.headers.get('content-type')?.includes('text/html')&&req.method!=='HEAD'){let html=payload.toString('utf8'),nonce=html.match(/nonce="([A-Za-z0-9]+)"/)?.[1];if(nonce)html=html.replace('</body>','<script nonce="'+nonce+'" src="/__desktop/client.js"></script></body>');payload=Buffer.from(html);}
 const headers=Object.fromEntries(response.headers);delete headers['content-length'];res.writeHead(response.status,headers);res.end(req.method==='HEAD'?undefined:payload);
 }catch{await log('Falha ao atender solicitação local.');if(!res.headersSent)res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({error:'Não foi possível atender esta solicitação.'}));}});
async function shutdown(){if(stopping)return;stopping=true;clearInterval(idleTimer);try{const current=JSON.parse(await readFile(runtimeFile,'utf8'));if(current.instance===instance)await unlink(runtimeFile);}catch{}server.close(()=>{try{sqlite.exec('PRAGMA wal_checkpoint(TRUNCATE)');sqlite.close();}catch{}process.exit(0);});setTimeout(()=>{server.closeAllConnections();},1500).unref();}
const idleTimer=setInterval(()=>{if(Date.now()-lastActivity>180000)shutdown();},30000);idleTimer.unref();
server.on('error',async()=>{await log('Não foi possível iniciar o serviço local.');process.exit(1);});
server.listen(Number(argument('--port')||0),'127.0.0.1',async()=>{port=server.address().port;const temp=runtimeFile+'.'+process.pid+'.tmp';await writeFile(temp,JSON.stringify({app:'Vitra Leads',pid:process.pid,port,instance,controlToken}),{mode:0o600});await rename(temp,runtimeFile);await log('Aplicativo local iniciado.');});
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
