import {mkdir,rm,cp} from 'node:fs/promises';
const root=new URL('../',import.meta.url),dist=new URL('dist/',root);
await rm(dist,{recursive:true,force:true});await mkdir(new URL('server/',dist),{recursive:true});await mkdir(new URL('.openai/drizzle/',dist),{recursive:true});
await cp(new URL('worker/index.js',root),new URL('server/index.js',dist));await cp(new URL('.openai/hosting.json',root),new URL('.openai/hosting.json',dist));await cp(new URL('drizzle/',root),new URL('.openai/drizzle/',dist),{recursive:true});
console.log('Build Sites concluído.');
