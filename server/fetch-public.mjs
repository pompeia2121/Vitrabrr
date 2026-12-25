import http from 'node:http';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {Readable} from 'node:stream';
import {publicAddress} from '../worker/index.js';
export async function fetchPublic(target){
 const addresses=await lookup(target.hostname,{all:true});
 if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw new Error('Destino privado não permitido');
 const address=addresses[0];
 return new Promise((resolve,reject)=>{
  const transport=target.protocol==='https:'?https:http;
  const req=transport.get(target,{headers:{'user-agent':'VitraLeads/1.0 (public business contact discovery)',accept:'text/html'},lookup:(_,options,callback)=>options.all?callback(null,[address]):callback(null,address.address,address.family)},response=>resolve(new Response(Readable.toWeb(response),{status:response.statusCode,headers:response.headers})));
  req.setTimeout(7000,()=>req.destroy(new Error('Tempo de leitura excedido')));req.on('error',reject);
 });
}
