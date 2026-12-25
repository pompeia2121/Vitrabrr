import {DatabaseSync} from 'node:sqlite';
import {mkdir,readFile,readdir,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {accessPassword,accessValidatePassword} from '../src/access.js';

export async function openStore(directory){
 await mkdir(directory,{recursive:true,mode:0o700});
 const filename=join(directory,'vitra-leads.sqlite'),keyfile=join(directory,'encryption-key');
 let key;try{key=await readFile(keyfile,'utf8');}catch(error){
  if(error.code!=='ENOENT')throw error;
  // Never silently replace the key belonging to an existing database.
  const exists=await stat(filename).then(()=>true,()=>false);
  if(exists)throw new Error('A chave local está ausente. Restaure encryption-key junto com o banco.');
  key=randomBytes(32).toString('base64');await writeFile(keyfile,key,{mode:0o600,flag:'wx'});
 }
 if(!/^[A-Za-z0-9+/]{43}=$/.test(key))throw new Error('Chave de proteção local inválida.');
 const sqlite=new DatabaseSync(filename);
 sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY)');
 const migrations=new URL('../drizzle/',import.meta.url);
 for(const name of (await readdir(migrations)).filter(n=>n.endsWith('.sql')).sort()){
  if(sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(name))continue;
  if(sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(name.slice(0,4))){sqlite.prepare('INSERT INTO _migrations VALUES(?)').run(name);continue;}
  sqlite.exec('BEGIN');try{sqlite.exec(await readFile(new URL(name,migrations),'utf8'));sqlite.prepare('INSERT INTO _migrations VALUES(?)').run(name);sqlite.exec('COMMIT');}catch(error){sqlite.exec('ROLLBACK');sqlite.close();throw error;}
 }
 const prepare=sql=>({bind(...params){return {_sql:sql,_params:params,async first(){return sqlite.prepare(sql).get(...params)||null;},async all(){return {results:sqlite.prepare(sql).all(...params)};},async run(){return sqlite.prepare(sql).run(...params);}};}});
 const DB={prepare,async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(s=>sqlite.prepare(s._sql).run(...s._params));sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
 return {sqlite,DB,key,close(){sqlite.exec('PRAGMA wal_checkpoint(TRUNCATE)');sqlite.close();}};
}

export async function initializeOwner(store,{email,name='Administrador',password}={}){
 if(store.sqlite.prepare("SELECT value FROM app_meta WHERE key='owner'").get())return false;
 if(store.sqlite.prepare('SELECT COUNT(*) n FROM app_users').get().n)throw new Error('Banco sem administrador principal. Restaure um backup completo.');
 email=String(email||'').trim().toLowerCase();name=String(name||'Administrador').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||name.length<2||name.length>100)throw new Error('Defina VITRA_ADMIN_EMAIL e VITRA_ADMIN_NAME válidos no primeiro uso.');
 accessValidatePassword(password);
 const id=randomUUID(),salt=randomBytes(32).toString('hex');
 const hash=await accessPassword(password,salt,{SETTINGS_ENCRYPTION_KEY:store.key}),now=new Date().toISOString();
 store.sqlite.exec('BEGIN');try{
  store.sqlite.prepare("INSERT INTO app_users(id,email,name,preferred_name,role,status,salt,password_hash,created,decided_at) VALUES(?,?,?,?,'admin','active',?,?,?,?)").run(id,email,name,name,salt,hash,now,now);
  store.sqlite.prepare("INSERT INTO app_meta VALUES('owner',?)").run(id);
  store.sqlite.prepare("INSERT INTO app_meta VALUES('migrated','1')").run();store.sqlite.exec('COMMIT');
 }catch(error){store.sqlite.exec('ROLLBACK');throw error;}
 return true;
}
