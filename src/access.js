// Additional workspace password. The existing Sites identity/access boundary stays required.
const ACCESS_TTL=8*60*60*1000;
const accessJson=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}});
function accessIdentity(request,env){return env.LOCAL_MODE?{id:'local-owner',email:env.DESKTOP_MODE?'':'local@prospecta.test'}:{id:request.headers.get('oai-authenticated-user-id')||'',email:(request.headers.get('oai-authenticated-user-email')||'').toLowerCase()};}
const accessStmt=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
const accessFirst=(env,sql,...args)=>accessStmt(env,sql,...args).first();
const accessRun=(env,sql,...args)=>accessStmt(env,sql,...args).run();
const accessHex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const accessBytes=hex=>Uint8Array.from(hex.match(/.{2}/g)||[],v=>parseInt(v,16));
const accessDigest=async value=>accessHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const accessRandom=()=>accessHex(crypto.getRandomValues(new Uint8Array(32)));
async function accessPassword(password,salt,env){if(!env.SETTINGS_ENCRYPTION_KEY)throw new Error('Servidor sem chave de proteção.');const pepper=await crypto.subtle.importKey('raw',Uint8Array.from(atob(env.SETTINGS_ENCRYPTION_KEY),c=>c.charCodeAt(0)),{name:'HMAC',hash:'SHA-256'},false,['sign']);const material=await crypto.subtle.sign('HMAC',pepper,new TextEncoder().encode(password));const key=await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveBits']);return accessHex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:accessBytes(salt),iterations:100000,hash:'SHA-256'},key,256));}
function accessEqual(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
function accessCookie(env,value,remember=false,clear=false){return (env.LOCAL_MODE?'prospecta-local':'__Host-prospecta')+'='+value+'; Path=/; HttpOnly; SameSite=Strict'+(env.LOCAL_MODE?'':'; Secure')+(clear?'; Max-Age=0':remember?'; Max-Age=28800':'');}
async function accessAccount(env){return accessFirst(env,'SELECT * FROM workspace_access WHERE id=1');}
export async function accessSession(request,env){const identity=accessIdentity(request,env);if(!identity.id||!env.DB)return null;const key=env.LOCAL_MODE?'prospecta-local':'__Host-prospecta';const token=(request.headers.get('cookie')||'').split(';').map(p=>p.trim()).find(p=>p.startsWith(key+'='))?.slice(key.length+1);if(!token||!/^[a-f0-9]{64}$/.test(token))return null;return accessFirst(env,'SELECT owner_id,expires FROM workspace_sessions WHERE token_hash=? AND owner_id=? AND expires>?',await accessDigest(token),identity.id,Date.now());}
async function accessIssue(request,env,remember){const identity=accessIdentity(request,env),token=accessRandom();await accessRun(env,'DELETE FROM workspace_sessions WHERE expires<=?',Date.now());await accessRun(env,'INSERT INTO workspace_sessions(token_hash,owner_id,expires) VALUES(?,?,?)',await accessDigest(token),identity.id,Date.now()+ACCESS_TTL);return accessJson({ok:true,next:'/painel'},200,{'Set-Cookie':accessCookie(env,token,remember)});}
function accessValidatePassword(value){if(typeof value!=='string'||value.length<6||value.length>128)throw Object.assign(new Error('Use uma senha de 6 a 128 caracteres.'),{status:400});return value;}
export async function handleAccess(request,env){
 const identity=accessIdentity(request,env),path=new URL(request.url).pathname;
 if(!identity.id)return accessJson({error:'Entre com sua conta autorizada para continuar.'},401);
 if(!env.DB)return accessJson({error:'Banco de dados indisponível.'},503);
 if(request.method==='POST'&&request.headers.get('origin')!==new URL(request.url).origin)return accessJson({error:'Origem inválida.'},403);
 try{
 const account=await accessAccount(env);
 if(path==='/api/auth/status'&&request.method==='GET')return accessJson({configured:!!account,email:identity.email||'',authenticated:!!await accessSession(request,env)});
 if(request.method!=='POST')return accessJson({error:'Método não permitido.'},405);
 if(Number(request.headers.get('content-length')||0)>4096)return accessJson({error:'Solicitação muito grande.'},413);
 const raw=await request.text();if(raw.length>4096)return accessJson({error:'Solicitação muito grande.'},413);let data;try{data=JSON.parse(raw||'{}');}catch{return accessJson({error:'Dados inválidos.'},400);}
 if(path==='/api/auth/logout'){
  const key=env.LOCAL_MODE?'prospecta-local':'__Host-prospecta',token=(request.headers.get('cookie')||'').split(';').map(p=>p.trim()).find(p=>p.startsWith(key+'='))?.slice(key.length+1);
  if(token&&/^[a-f0-9]{64}$/.test(token))await accessRun(env,'DELETE FROM workspace_sessions WHERE token_hash=? AND owner_id=?',await accessDigest(token),identity.id);
  return accessJson({ok:true},200,{'Set-Cookie':accessCookie(env,'',false,true)});
 }
 if(path==='/api/auth/recovery-code'){
  if(!account||account.owner_id!==identity.id||!await accessSession(request,env))return accessJson({error:'Entre no workspace para gerar um código.'},401);
  const code=accessRandom();await accessRun(env,'UPDATE workspace_access SET recovery_hash=? WHERE id=1 AND owner_id=?',await accessDigest(code),identity.id);return accessJson({code});
 }
 if(path==='/api/auth/recover'){
  if(!account||account.owner_id!==identity.id)return accessJson({error:'Código inválido.'},401);
  await accessRun(env,'DELETE FROM workspace_attempts WHERE window_start<=?',Date.now()-900000);
  const attempts=await accessFirst(env,'INSERT INTO workspace_attempts(owner_id,window_start,attempts) VALUES(?,?,1) ON CONFLICT(owner_id) DO UPDATE SET attempts=attempts+1 RETURNING attempts',identity.id,Date.now());
  if(attempts.attempts>8)return accessJson({error:'Muitas tentativas. Aguarde 15 minutos.'},429,{'Retry-After':'900'});
  const code=typeof data.code==='string'?data.code.trim():'';if(!/^[a-f0-9]{64}$/.test(code)||!account.recovery_hash||!accessEqual(await accessDigest(code),account.recovery_hash))return accessJson({error:'Código inválido ou já utilizado.'},401);
  const next=accessValidatePassword(data.newPassword),salt=accessRandom(),hash=await accessPassword(next,salt,env);
  const updated=await accessFirst(env,"UPDATE workspace_access SET salt=?,password_hash=?,recovery_hash='' WHERE id=1 AND owner_id=? AND recovery_hash=? RETURNING id",salt,hash,identity.id,account.recovery_hash);if(!updated)return accessJson({error:'Código já utilizado.'},409);
  await accessRun(env,'DELETE FROM workspace_sessions WHERE owner_id=?',identity.id);await accessRun(env,'DELETE FROM workspace_attempts WHERE owner_id=?',identity.id);return accessIssue(request,env,data.remember===true);
 }
 if(!['/api/auth/setup','/api/auth/login','/api/auth/password'].includes(path))return accessJson({error:'Não encontrado.'},404);
 if(path==='/api/auth/setup'){
  if(account)return accessJson({error:'O acesso já está configurado. Entre com sua senha.'},409);
  const email=String(data.email||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||identity.email&&email!==identity.email)return accessJson({error:'Use o e-mail da sua conta autorizada.'},400);
  const password=accessValidatePassword(data.password),salt=accessRandom(),hash=await accessPassword(password,salt,env);
  const inserted=await accessFirst(env,'INSERT INTO workspace_access(id,owner_id,email,salt,password_hash) VALUES(1,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING id',identity.id,email,salt,hash);
  if(!inserted)return accessJson({error:'O acesso já está configurado.'},409);
  return accessIssue(request,env,data.remember===true);
 }
 if(!account||account.owner_id!==identity.id)return accessJson({error:'E-mail ou senha incorretos.'},401);
 if(path==='/api/auth/password'&&!await accessSession(request,env))return accessJson({error:'Entre novamente para alterar sua senha.'},401);
 // Persistent, identity-scoped attempts survive Worker restarts and run atomically.
 await accessRun(env,'DELETE FROM workspace_attempts WHERE window_start<=?',Date.now()-900000);
 const attempts=await accessFirst(env,'INSERT INTO workspace_attempts(owner_id,window_start,attempts) VALUES(?,?,1) ON CONFLICT(owner_id) DO UPDATE SET attempts=attempts+1 RETURNING attempts',identity.id,Date.now());
 if(attempts.attempts>8)return accessJson({error:'Muitas tentativas. Aguarde 15 minutos e tente novamente.'},429,{'Retry-After':'900'});
 const password=path==='/api/auth/password'?data.currentPassword:data.password;
 const candidate=await accessPassword(typeof password==='string'&&password.length<=128?password:'',account.salt,env);
 if(!accessEqual(candidate,account.password_hash)||path==='/api/auth/login'&&String(data.email||'').trim().toLowerCase()!==account.email)return accessJson({error:'E-mail ou senha incorretos.'},401);
 if(path==='/api/auth/password'){
  const next=accessValidatePassword(data.newPassword),salt=accessRandom();await accessRun(env,'UPDATE workspace_access SET salt=?,password_hash=? WHERE id=1 AND owner_id=?',salt,await accessPassword(next,salt,env),identity.id);await accessRun(env,'DELETE FROM workspace_sessions WHERE owner_id=?',identity.id);
 }
 await accessRun(env,'DELETE FROM workspace_attempts WHERE owner_id=?',identity.id);
 return accessIssue(request,env,data.remember===true);
 }catch(error){return accessJson({error:error.status?error.message:'Não foi possível concluir o acesso. Tente novamente.'},error.status||500);}
}

export {accessPassword,accessEqual,accessDigest,accessRandom,accessValidatePassword,accessCookie};
