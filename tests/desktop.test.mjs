import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import http from 'node:http';
import {once} from 'node:events';

test('desktop first use, local access and persistent profile survive a full server restart', {timeout:30000}, async()=>{
 const data=await mkdtemp(join(tmpdir(),'vitra-desktop-'));let child,runtime,origin,output='';
 const start=async()=>{
  child=spawn(process.execPath,['--no-warnings',new URL('../desktop/server.mjs',import.meta.url).pathname,'--data',data],{stdio:['ignore','pipe','pipe']});
  child.stderr.on('data',b=>output+=b);child.stdout.on('data',b=>output+=b);
  for(let i=0;i<100;i++){
   if(child.exitCode!==null)throw new Error(output||'Local server exited');
   try{runtime=JSON.parse(await readFile(join(data,'runtime.json'),'utf8'));origin='http://127.0.0.1:'+runtime.port;const health=await fetch(origin+'/__desktop/health').then(r=>r.json());if(health.instance===runtime.instance)return;}catch{}
   await new Promise(r=>setTimeout(r,50));
  }
  throw new Error('Local server did not start: '+output);
 };
 const call=(path,body,cookie)=>fetch(origin+path,{method:body?'POST':'GET',redirect:'manual',headers:{origin,'content-type':'application/json',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
 const stop=async()=>{const exit=once(child,'exit');assert.equal((await fetch(origin+'/__desktop/stop',{method:'POST',headers:{'x-vitra-control':runtime.controlToken}})).status,202);await exit;};
 try{
  await start();
  const health=await (await call('/__desktop/health')).json();assert.equal(health.app,'Vitra Leads');assert.equal(health.controlToken,undefined);
  assert.equal((await call('/api/bootstrap')).status,401);
  assert.equal((await call('/registrar')).headers.get('location'),'/login');
  assert.equal((await (await call('/api/auth/status')).json()).configured,false);
  const loginPage=await (await call('/login')).text();assert.match(loginPage,/__desktop\/client.js/);assert.match(loginPage,/nonce="/);
  assert.equal((await call('/api/auth/setup',{email:'local@example.com',password:'12345'})).status,400);
  assert.equal((await fetch(origin+'/api/auth/setup',{method:'POST',headers:{origin:'https://another.test','content-type':'application/json'},body:JSON.stringify({email:'local@example.com',password:'abc123'})})).status,403);
  const setup=await call('/api/auth/setup',{email:'local@example.com',password:'abc123',remember:true});assert.equal(setup.status,200,await setup.clone().text());
  const cookie=setup.headers.get('set-cookie').split(';')[0];assert.match(cookie,/^prospecta-local=/);assert.match(setup.headers.get('set-cookie'),/HttpOnly/);
  assert.equal((await call('/painel',undefined,cookie)).status,200);
  const me=await (await call('/api/account/me',undefined,cookie)).json();assert.equal(me.user.role,'admin');assert.equal(me.user.email,'local@example.com');
  const saved=await fetch(origin+'/api/account/profile',{method:'PATCH',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({name:'Minha conta local',preferred_name:'Vitra local',phone:'51999990000',job:'Vendas',timezone:'America/Sao_Paulo'})});assert.equal(saved.status,200,await saved.clone().text());
  assert.equal((await (await call('/api/bootstrap',undefined,cookie)).json()).leads.length,0);
  const backup={format:'prospecta-crm',version:1,leads:[{id:'desktop-test-lead',category:'Barbearias',city:'Canoas',country:'BR',notes:'Contato salvo no computador',created:'2026-12-25T12:00:00.000Z'}]};
  const restored=await call('/api/backup/restore',backup,cookie);assert.equal(restored.status,200,await restored.clone().text());
  assert.equal((await fetch(origin+'/__desktop/stop',{method:'POST'})).status,403);
  const forbidden=await new Promise((resolve,reject)=>{http.get(origin+'/__desktop/health',{headers:{host:'attacker.test'}},r=>{r.resume();resolve(r.statusCode);}).on('error',reject);});assert.equal(forbidden,403);
  const key=await readFile(join(data,'data','encryption-key'),'utf8'),firstInstance=runtime.instance;
  await stop();await start();assert.notEqual(runtime.instance,firstInstance);
  assert.equal(await readFile(join(data,'data','encryption-key'),'utf8'),key);
  const login=await call('/api/auth/login',{email:'local@example.com',password:'abc123'});assert.equal(login.status,200,await login.clone().text());
  const secondCookie=login.headers.get('set-cookie').split(';')[0];const persisted=await (await call('/api/account/me',undefined,secondCookie)).json();assert.equal(persisted.user.name,'Minha conta local');assert.equal(persisted.user.profile.job,'Vendas');
  const leads=(await (await call('/api/bootstrap',undefined,secondCookie)).json()).leads;assert.equal(leads.length,1);assert.equal(leads[0].notes,'Contato salvo no computador');
  assert.equal((await call('/api/auth/setup',{email:'second@example.com',password:'abc123'})).status,401);
  await stop();child=null;
 }finally{if(child&&child.exitCode===null){const exit=once(child,'exit');child.kill();await exit;}await rm(data,{recursive:true,force:true});}
});
