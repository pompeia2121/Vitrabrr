import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {resolve} from 'node:path';
import {createServer} from './index.mjs';
import {openStore} from './storage.mjs';

const directory=resolve(process.env.DATA_DIR||'.server-data');
const store=await openStore(directory);
const initialized=!!store.sqlite.prepare("SELECT value FROM app_meta WHERE key='owner'").get();store.close();
const config={...process.env,DATA_DIR:directory,PORT:process.env.PORT||'8090',HOST:'127.0.0.1'};
config.PUBLIC_URL='http://localhost:'+config.PORT;
if(!initialized){
 if(!process.stdin.isTTY){console.error('Execute npm run server:local em um terminal para criar a conta local.');process.exit(1);}
 let muted=false;const output=new Writable({write(chunk,encoding,done){if(!muted)process.stdout.write(chunk);done();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});
 try{
  console.log('Vitra Leads · prepare seu acesso local');
  config.VITRA_ADMIN_NAME=(await rl.question('Seu nome: ')).trim();
  config.VITRA_ADMIN_EMAIL=(await rl.question('Seu e-mail: ')).trim();
  process.stdout.write('Crie sua senha (mínimo 6 caracteres): ');muted=true;const password=await rl.question('');muted=false;process.stdout.write('\n');
  process.stdout.write('Repita sua senha: ');muted=true;const confirmation=await rl.question('');muted=false;process.stdout.write('\n');
  if(password!==confirmation)throw new Error('As senhas não coincidem.');config.VITRA_ADMIN_PASSWORD=password;
 }finally{muted=false;rl.close();}
}
try{
 const runtime=await createServer(config);delete config.VITRA_ADMIN_PASSWORD;
 runtime.server.listen(runtime.port,runtime.host,()=>console.log('Abra '+config.PUBLIC_URL+' · Ctrl+C para encerrar.'));
 let closing=false;const stop=async()=>{if(closing)return;closing=true;const timer=setTimeout(()=>process.exit(1),20000);timer.unref();await runtime.close();process.exit(0);};process.once('SIGINT',stop);process.once('SIGTERM',stop);
}catch(error){console.error('Não foi possível iniciar:',error.message);process.exit(1);}
