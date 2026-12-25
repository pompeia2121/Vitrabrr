import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from '../server/index.mjs';
import http from 'node:http';

test('self-hosted deployment protects the owner, isolates members and preserves data on redeploy',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'vitra-hosted-'));let runtime,address;
 const config={PUBLIC_URL:'https://appvitraleads.example',DATA_DIR:directory,PORT:'8080',VITRA_ADMIN_EMAIL:'admin@example.com',VITRA_ADMIN_NAME:'Meu administrador',VITRA_ADMIN_PASSWORD:'abc123'};
 const start=async values=>{runtime=await createServer(values);await new Promise(resolve=>runtime.server.listen(0,'127.0.0.1',resolve));address='http://127.0.0.1:'+runtime.server.address().port;};
 const call=(path,{data,cookie,host='appvitraleads.example',origin='https://appvitraleads.example',headers={}}={})=>new Promise((resolve,reject)=>{
  const request=http.request(address+path,{method:data?'POST':'GET',headers:{host,origin,'content-type':'application/json',...(cookie?{cookie}:{}),...headers}},response=>{const chunks=[];response.on('data',part=>chunks.push(part));response.on('end',()=>resolve(new Response(Buffer.concat(chunks),{status:response.statusCode,headers:Object.fromEntries(Object.entries(response.headers).map(([k,v])=>[k,Array.isArray(v)?v.join(', '):v]))})));});request.on('error',reject);request.end(data?JSON.stringify(data):undefined);
 });
 try{
  await start(config);
  assert.equal((await call('/healthz',{host:'healthcheck.railway.app'})).status,200);
  assert.equal((await call('/api/bootstrap')).status,401);
  assert.equal((await call('/api/auth/setup',{data:{email:'hijack@example.com',password:'abcdef'}})).status,401);
  assert.equal((await call('/login',{host:'attacker.example'})).status,403);
  assert.equal((await call('/api/auth/login',{origin:'https://attacker.example',data:{email:config.VITRA_ADMIN_EMAIL,password:'abc123'}})).status,403);
  const login=await call('/api/auth/login',{data:{email:config.VITRA_ADMIN_EMAIL,password:'abc123',remember:true}});assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];assert.match(cookie,/^__Host-prospecta=/);assert.match(login.headers.get('set-cookie'),/Secure/);assert.match(login.headers.get('set-cookie'),/HttpOnly/);
  const account=await (await call('/api/account/me',{cookie})).json();assert.equal(account.user.name,'Meu administrador');
  assert.equal((await call('/api/admin/users',{headers:{'oai-authenticated-user-id':account.user.id,'oai-authenticated-user-email':config.VITRA_ADMIN_EMAIL}})).status,401);
  const backup={format:'prospecta-crm',version:1,leads:[{id:'private-owner-lead',category:'Barbearias',city:'Canoas',notes:'Minha base no servidor'}]};
  assert.equal((await call('/api/backup/restore',{cookie,data:backup})).status,200);
  const register=await call('/api/auth/register',{data:{name:'Novo usuário',email:'member@example.com',password:'xyz789',consent:true}});assert.equal(register.status,200,await register.clone().text());const member=await register.json(),memberCookie=register.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/api/bootstrap',{cookie:memberCookie})).status,403);
  assert.equal((await call('/api/admin/users/'+member.user.id+'/decision',{cookie,data:{action:'approve'}})).status,200);
  assert.equal((await (await call('/api/bootstrap',{cookie:memberCookie})).json()).leads.length,0);
  assert.equal((await call('/api/admin/users',{cookie:memberCookie})).status,403);
  const key=await readFile(join(directory,'encryption-key'),'utf8');await runtime.close();runtime=null;
  await start({...config,VITRA_ADMIN_PASSWORD:undefined});assert.equal(await readFile(join(directory,'encryption-key'),'utf8'),key);
  const again=await call('/api/auth/login',{data:{email:config.VITRA_ADMIN_EMAIL,password:'abc123'}});assert.equal(again.status,200);
  const persisted=await (await call('/api/bootstrap',{cookie:again.headers.get('set-cookie').split(';')[0]})).json();assert.equal(persisted.leads[0].notes,'Minha base no servidor');
 }finally{if(runtime)await runtime.close();await rm(directory,{recursive:true,force:true});}
});

test('self-hosted startup refuses insecure public URLs and missing owner credentials',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'vitra-invalid-'));
 try{
  await assert.rejects(createServer({PUBLIC_URL:'http://public.example',DATA_DIR:directory}),/HTTPS/);
  await assert.rejects(createServer({PUBLIC_URL:'https://public.example/path',DATA_DIR:directory}),/HTTPS/);
  await assert.rejects(createServer({PUBLIC_URL:'http://localhost:8090',HOST:'0.0.0.0',DATA_DIR:directory}),/127.0.0.1/);
  await assert.rejects(createServer({PUBLIC_URL:'https://public.example',DATA_DIR:directory}),/VITRA_ADMIN_EMAIL/);
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('a lost encryption key never silently resets an existing server database',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'vitra-key-'));
 try{
  const runtime=await createServer({PUBLIC_URL:'https://public.example',DATA_DIR:directory,VITRA_ADMIN_EMAIL:'admin@example.com',VITRA_ADMIN_PASSWORD:'abc123'});runtime.store.close();
  await unlink(join(directory,'encryption-key'));
  await assert.rejects(createServer({PUBLIC_URL:'https://public.example',DATA_DIR:directory}),/encryption-key/);
 }finally{await rm(directory,{recursive:true,force:true});}
});
