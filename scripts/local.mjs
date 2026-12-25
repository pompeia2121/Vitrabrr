import http from 'node:http';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {Readable} from 'node:stream';
import {publicAddress} from '../src/api.js';
import {DatabaseSync} from 'node:sqlite';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
const root=new URL('../',import.meta.url);process.chdir(root.pathname);
try{process.loadEnvFile('.env');}catch{}
execFileSync(process.execPath,['scripts/assemble.mjs']);
await mkdir('.local',{recursive:true});
const sqlite=new DatabaseSync('.local/prospecta.sqlite');
sqlite.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY)');
for(const file of (await readdir('drizzle')).filter(n=>n.endsWith('.sql')).sort()){const id=file.slice(0,4);if(!sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(id)){sqlite.exec('BEGIN');try{sqlite.exec(await readFile('drizzle/'+file,'utf8'));sqlite.prepare('INSERT INTO _migrations(name) VALUES(?)').run(id);sqlite.exec('COMMIT');}catch(error){sqlite.exec('ROLLBACK');throw error;}}}
const prepare=sql=>({bind(...params){return {async all(){return {results:sqlite.prepare(sql).all(...params)}},async first(){return sqlite.prepare(sql).get(...params)||null},async run(){return sqlite.prepare(sql).run(...params)},_sql:sql,_params:params}},async first(){return sqlite.prepare(sql).get()||null},async all(){return {results:sqlite.prepare(sql).all()}}});
let key;try{key=await readFile('.local/encryption-key','utf8');}catch{key=randomBytes(32).toString('base64');await writeFile('.local/encryption-key',key,{mode:0o600});}
async function fetchPublic(target){const addresses=await lookup(target.hostname,{all:true});if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw new Error('Destino privado não permitido');const resolved=addresses[0];return new Promise((resolve,reject)=>{const transport=target.protocol==='https:'?https:http;const req=transport.get(target,{headers:{'User-Agent':'VitraProspecta/1.0 (public business contact discovery)',Accept:'text/html'},lookup:(hostname,opts,done)=>done(null,resolved.address,resolved.family)},response=>{resolve(new Response(Readable.toWeb(response),{status:response.statusCode,headers:response.headers}));});req.setTimeout(7000,()=>req.destroy(new Error('Tempo de leitura excedido')));req.on('error',reject);});}
const env={fetchPublic,LOCAL_MODE:true,MULTIUSER_ENABLED:process.env.MULTIUSER_ENABLED,SETTINGS_ENCRYPTION_KEY:key,GOOGLE_PLACES_API_KEY:process.env.GOOGLE_PLACES_API_KEY,GEOAPIFY_API_KEY:process.env.GEOAPIFY_API_KEY,DB:{prepare,async batch(items){sqlite.exec('BEGIN');try{const results=items.map(i=>sqlite.prepare(i._sql).run(...i._params));sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}}};
const {default:worker}=await import('../worker/index.js');
const portArg=process.argv.indexOf('--port');
const port=Number(portArg>=0?process.argv[portArg+1]:process.env.PORT||8090);
http.createServer(async(req,res)=>{try{if(! /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'')){res.writeHead(403);res.end('Host não permitido');return;}const chunks=[];let length=0;for await(const chunk of req){length+=chunk.length;if(length>(req.url==='/api/backup/restore'?2100000:35000)){res.writeHead(413);res.end();return;}chunks.push(chunk);}const request=new Request(`http://${req.headers.host}${req.url}`,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});const response=await worker.fetch(request,env,{waitUntil:promise=>promise.catch(()=>{})});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch(error){console.error('Falha na solicitação:',error.message);res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Erro interno do servidor.'}));}}).listen(port,'127.0.0.1',()=>console.log(`Vitra Prospecta: http://localhost:${port}`));
