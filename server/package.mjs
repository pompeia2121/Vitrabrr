import {mkdir,rm,cp,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=resolve(process.argv[2]||join(root,'.server-package'));
if(output===root||root.startsWith(output+'/'))throw new Error('Use uma pasta de saída separada.');
await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
for(const name of ['worker','drizzle','server'])await cp(join(root,name),join(output,name),{recursive:true,filter:path=>!path.endsWith('/package.mjs')});
await mkdir(join(output,'src'),{recursive:true});await cp(join(root,'src','access.js'),join(output,'src','access.js'));
for(const name of ['compose.yml','.dockerignore'])await cp(join(root,name),join(output,name));
await cp(join(root,'server','README.md'),join(output,'LEIA-ME.md'));
await writeFile(join(output,'package.json'),JSON.stringify({name:'vitra-leads-server',version:'1.0.0',private:true,type:'module',engines:{node:'>=24'},scripts:{start:'node --no-warnings server/index.mjs','server:start':'node --no-warnings server/index.mjs','server:local':'node --no-warnings server/local.mjs'}},null,2)+'\n');
await writeFile(join(output,'Dockerfile'),`FROM node:24.24.0-bookworm-slim
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
WORKDIR /app
COPY worker/ worker/
COPY src/access.js src/access.js
COPY server/ server/
COPY drizzle/ drizzle/
COPY package.json ./
RUN mkdir /data && chown node:node /data
EXPOSE 8080
STOPSIGNAL SIGTERM
CMD ["node", "--no-warnings", "server/index.mjs"]
`);
console.log(output);
