import {createClient} from '@libsql/client/web';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {accessPassword,accessValidatePassword} from '../../src/access.js';
import migrations from './migrations.json' with {type:'json'};

const plain=row=>row?Object.fromEntries(Object.entries(row).map(([key,value])=>[key,typeof value==='bigint'?Number(value):value])):null;
export function databaseAdapter(client){
 const prepare=sql=>({bind(...args){return {_sql:sql,_args:args,
  async first(){return plain((await client.execute({sql,args})).rows[0]);},
  async all(){return {results:(await client.execute({sql,args})).rows.map(plain)};},
  async run(){const result=await client.execute({sql,args});return {changes:result.rowsAffected};}
 };}});
 return {prepare,async batch(items){if(!items.length)return [];return (await client.batch(items.map(item=>({sql:item._sql,args:item._args})),'write')).map(result=>({changes:result.rowsAffected}));}};
}
async function withWrite(client,operation){
 for(let attempt=0;;attempt++){
  let transaction;try{transaction=await client.transaction('write');const value=await operation(transaction);if(value===false)await transaction.rollback();else await transaction.commit();return value;}
  catch(error){if(transaction&&!transaction.closed)await transaction.rollback().catch(()=>{});if(attempt>=4||!/SQLITE_BUSY|TXN_BUSY/.test(String(error.code||'')))throw error;await new Promise(resolve=>setTimeout(resolve,50*2**attempt));}
  finally{transaction?.close();}
 }
}
export async function initializeDatabase(client,config){
 const key=config.SETTINGS_ENCRYPTION_KEY;
 if(!/^[A-Za-z0-9+/]{43}=$/.test(key||''))throw Object.assign(new Error('Configure SETTINGS_ENCRYPTION_KEY com 32 bytes em base64.'),{code:'CONFIGURATION_REQUIRED'});
 await client.execute('CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY)');
 const applied=new Set((await client.execute('SELECT name FROM _migrations')).rows.map(row=>row.name));
 for(const migration of migrations.filter(m=>!applied.has(m.name)))await withWrite(client,async tx=>{
  if((await tx.execute({sql:'SELECT name FROM _migrations WHERE name=?',args:[migration.name]})).rows.length)return false;
  if(!(await tx.execute({sql:'SELECT name FROM _migrations WHERE name=?',args:[migration.name.slice(0,4)]})).rows.length)await tx.executeMultiple(migration.sql);
  await tx.execute({sql:'INSERT INTO _migrations VALUES(?)',args:[migration.name]});
 });
 const fingerprint=createHash('sha256').update(key).digest('hex');
 const knownFingerprint=(await client.execute("SELECT value FROM app_meta WHERE key='encryption_fingerprint'")).rows[0]?.value;
 if(knownFingerprint&&knownFingerprint!==fingerprint)throw Object.assign(new Error('A chave de proteção difere da chave usada para criar este banco. Restaure a variável original.'),{code:'CONFIGURATION_REQUIRED'});
 if(!knownFingerprint)await withWrite(client,async tx=>{
  const stored=(await tx.execute("SELECT value FROM app_meta WHERE key='encryption_fingerprint'")).rows[0]?.value;
  if(stored&&stored!==fingerprint)throw Object.assign(new Error('A chave de proteção difere da chave usada para criar este banco. Restaure a variável original.'),{code:'CONFIGURATION_REQUIRED'});
  if(stored)return false;await tx.execute({sql:"INSERT INTO app_meta VALUES('encryption_fingerprint',?)",args:[fingerprint]});
 });
 if(!(await client.execute("SELECT value FROM app_meta WHERE key='owner'")).rows.length){
  const email=String(config.VITRA_ADMIN_EMAIL||'').trim().toLowerCase(),name=String(config.VITRA_ADMIN_NAME||'Administrador').trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||name.length<2||name.length>100)throw Object.assign(new Error('Configure VITRA_ADMIN_EMAIL e VITRA_ADMIN_NAME para criar seu administrador.'),{code:'CONFIGURATION_REQUIRED'});
  let password;try{password=accessValidatePassword(config.VITRA_ADMIN_PASSWORD);}catch{throw Object.assign(new Error('Configure VITRA_ADMIN_PASSWORD com 6 a 128 caracteres para o primeiro acesso.'),{code:'CONFIGURATION_REQUIRED'});}
  const salt=randomBytes(32).toString('hex'),hash=await accessPassword(password,salt,{SETTINGS_ENCRYPTION_KEY:key}),id=randomUUID(),now=new Date().toISOString();
  await withWrite(client,async tx=>{
   if((await tx.execute("SELECT value FROM app_meta WHERE key='owner'")).rows.length)return false;
   if(Number((await tx.execute('SELECT COUNT(*) n FROM app_users')).rows[0].n)>0||(await tx.execute('SELECT id FROM workspace_access LIMIT 1')).rows.length)throw Object.assign(new Error('Banco existente sem administrador principal. Use um banco novo ou restaure um backup completo.'),{code:'CONFIGURATION_REQUIRED'});
   await tx.execute({sql:"INSERT INTO app_users(id,email,name,preferred_name,role,status,salt,password_hash,created,decided_at) VALUES(?,?,?,?,'admin','active',?,?,?,?)",args:[id,email,name,name,salt,hash,now,now]});
   await tx.execute({sql:"INSERT INTO app_meta VALUES('owner',?)",args:[id]});await tx.execute("INSERT INTO app_meta VALUES('migrated','1')");
  });
 }
 return {client,DB:databaseAdapter(client),key};
}
export async function connectDatabase(config){
 const url=config.TURSO_DATABASE_URL,authToken=config.TURSO_AUTH_TOKEN;
 if(!url||!authToken||!/^libsql:\/\/|^https:\/\//.test(url))throw Object.assign(new Error('Configure TURSO_DATABASE_URL e TURSO_AUTH_TOKEN nas variáveis da Vercel.'),{code:'CONFIGURATION_REQUIRED'});
 const client=createClient({url,authToken,intMode:'number'});
 try{return await initializeDatabase(client,config);}catch(error){client.close();throw error;}
}
