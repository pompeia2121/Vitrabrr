import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@libsql/client';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {initializeDatabase,databaseAdapter} from '../hosting/vercel/database.mjs';
import {createVercelHandler} from '../hosting/vercel/runtime.mjs';
const origin='https://vitra-tests.vercel.app';
const base={PUBLIC_URL:origin,SETTINGS_ENCRYPTION_KEY:Buffer.alloc(32,41).toString('base64'),VITRA_ADMIN_EMAIL:'admin@example.com',VITRA_ADMIN_NAME:'Administrador Vitra',VITRA_ADMIN_PASSWORD:'abc123'};
const request=(path,data,cookie,options={})=>new Request(origin+path,{method:data?'POST':'GET',headers:{origin,'content-type':'application/json','x-vercel-forwarded-for':'192.0.2.10',...(cookie?{cookie}:{}),...options.headers},body:data?JSON.stringify(data):undefined});

test('Vercel/Turso adapter preserves accounts and leads across cold starts with separate friend workspace',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'vitra-vercel-')),file='file:'+join(directory,'remote-fixture.sqlite');const clients=[];
 const make=config=>createVercelHandler({configuration:()=>config,connect:async values=>{const client=createClient({url:file,intMode:'number'});clients.push(client);return initializeDatabase(client,values);}});
 try{
  let handler=make(base);
  for(const path of ['/','/login','/registrar','/aguardando','/termos','/privacidade'])assert.equal((await handler(request(path))).status,200,path);
  assert.equal((await handler(request('/api/bootstrap'))).status,401);
  const first=await handler(request('/api/auth/login',{email:base.VITRA_ADMIN_EMAIL,password:'abc123'}));assert.equal(first.status,200,await first.clone().text());
  assert.match(first.headers.get('set-cookie'),/Secure/);assert.match(first.headers.get('set-cookie'),/HttpOnly/);const cookie=first.headers.get('set-cookie').split(';')[0];
  assert.equal((await handler(request('/painel',null,cookie))).status,200);
  const imported=await handler(request('/api/backup/restore',{format:'prospecta-crm',version:1,leads:[{id:'owner-only',category:'Barbearias',city:'Canoas',notes:'Dados persistentes do administrador'}]},cookie));assert.equal(imported.status,200);
  const registered=await handler(request('/api/auth/register',{name:'Meu amigo',email:'friend@example.com',password:'xyz789',consent:true}));assert.equal(registered.status,200,await registered.clone().text());const friend=await registered.json(),friendCookie=registered.headers.get('set-cookie').split(';')[0];
  assert.equal((await handler(request('/api/bootstrap',null,friendCookie))).status,403);
  const approved=await handler(request('/api/admin/users/'+friend.user.id+'/decision',{action:'approve'},cookie));assert.equal(approved.status,200,await approved.clone().text());
  assert.equal((await (await handler(request('/api/bootstrap',null,friendCookie))).json()).leads.length,0);
  assert.equal((await handler(request('/api/admin/users',null,friendCookie))).status,403);
  // New function instance and connection; initial password env is no longer needed.
  clients.forEach(c=>c.close());handler=make({...base,VITRA_ADMIN_PASSWORD:undefined});
  const again=await handler(request('/api/auth/login',{email:base.VITRA_ADMIN_EMAIL,password:'abc123'}));assert.equal(again.status,200);
  const restoredCookie=again.headers.get('set-cookie').split(';')[0];const state=await (await handler(request('/api/bootstrap',null,restoredCookie))).json();assert.equal(state.leads[0].notes,'Dados persistentes do administrador');
  const users=await (await handler(request('/api/admin/users',null,restoredCookie))).json();assert.equal(users.users.find(u=>u.email==='friend@example.com').status,'active');
  const mail=await clients.at(-1).execute("SELECT * FROM app_mail WHERE kind='registration'");assert.equal(mail.rows[0].status,'pending');assert.ok(!mail.rows[0].body.includes('xyz789'));
  // A changed protection key must fail visibly instead of replacing credentials.
  const changed=make({...base,SETTINGS_ENCRYPTION_KEY:Buffer.alloc(32,99).toString('base64')});const failure=await changed(request('/api/auth/status'));assert.equal(failure.status,503);assert.equal((await failure.json()).code,'CONFIGURATION_REQUIRED');
 }finally{clients.forEach(c=>c.close());await rm(directory,{recursive:true,force:true});}
});

test('Turso batch rolls back fully and concurrent migrations cannot duplicate schema or owner',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'vitra-turso-')),file='file:'+join(directory,'db.sqlite');const a=createClient({url:file}),b=createClient({url:file});
 try{
  await a.execute('PRAGMA journal_mode=WAL');
  await Promise.all([initializeDatabase(a,base),initializeDatabase(b,base)]);
  assert.equal(Number((await a.execute('SELECT COUNT(*) n FROM app_users')).rows[0].n),1);
  const DB=databaseAdapter(a);
  await assert.rejects(DB.batch([DB.prepare('INSERT INTO settings VALUES(?,?)').bind('rollback-me','test'),DB.prepare('INSERT INTO table_that_does_not_exist VALUES(?)').bind('bad')]));
  assert.equal(await DB.prepare('SELECT * FROM settings WHERE key=?').bind('rollback-me').first(),null);
  assert.equal(Number((await a.execute('SELECT COUNT(*) n FROM _migrations')).rows[0].n),7);
 }finally{a.close();b.close();await rm(directory,{recursive:true,force:true});}
});

test('Vercel boundary rejects unexpected host, cross-origin writes, oversized bodies and forged identity',async()=>{
 const client=createClient({url:'file::memory:'});const store=await initializeDatabase(client,base);let tasks=[];
 const handler=createVercelHandler({configuration:()=>base,connect:async()=>store,waitUntil:task=>tasks.push(task)});
 try{
  assert.equal((await handler(new Request('https://attacker.example/api/auth/status'))).status,403);
  assert.equal((await handler(request('/api/auth/login',{email:'x'},{},{headers:{origin:'https://attacker.example'}}))).status,403);
  assert.equal((await handler(request('/api/backup/restore',{data:'x'.repeat(2100000)}))).status,413);
  assert.equal((await handler(request('/api/admin/users',null,null,{headers:{'oai-authenticated-user-id':'admin','oai-authenticated-user-email':base.VITRA_ADMIN_EMAIL}}))).status,401);
  assert.equal((await handler(request('/api/auth/setup',{email:base.VITRA_ADMIN_EMAIL,password:'abc123'}))).status,401);
  assert.equal((await handler(request('/__desktop/stop',{}))).status,404);
  const health=await handler(request('/healthz'));assert.equal(health.status,200);assert.match(health.headers.get('cache-control'),/no-store/);
  // The runtime passes background work to Vercel's lifetime helper.
  const background=createVercelHandler({configuration:()=>base,connect:async()=>store,waitUntil:task=>tasks.push(task),site:{async fetch(_request,_env,context){context.waitUntil(Promise.resolve('done'));return Response.json({ok:true});}}});
  assert.equal((await background(request('/api/test'))).status,200);assert.equal(tasks.length,1);await Promise.all(tasks);
 }finally{client.close();}
});

test('public pages stay available before database setup while private endpoints report missing configuration',async()=>{
 let connections=0;const handler=createVercelHandler({configuration:()=>({PUBLIC_URL:origin}),connect:async()=>{connections++;throw Object.assign(new Error('Configure TURSO_DATABASE_URL e TURSO_AUTH_TOKEN.'),{code:'CONFIGURATION_REQUIRED'});}});
 assert.equal((await handler(request('/'))).status,200);assert.equal(connections,0);
 const response=await handler(request('/api/auth/status'));assert.equal(response.status,503);assert.equal((await response.json()).code,'CONFIGURATION_REQUIRED');
 assert.equal((await handler(request('/login'))).status,200);
});
