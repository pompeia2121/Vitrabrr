import {crmAcquire,crmRelease} from './crm.js';
// One-credit requests only: geocoding, Places pages <=20 and details only.
export const GEOAPIFY_CATEGORIES={
 'clinicas odontologicas':'healthcare.dentist','clinicas de estetica':'service.beauty','academias':'sport.fitness.fitness_centre','escritorios de advocacia':'office.lawyer','escritorios de contabilidade':'office.accountant','imobiliarias':'office.estate_agent','pet shops':'pet.shop','saloes de beleza':'service.beauty.hairdresser','barbearias':'service.beauty.hairdresser','restaurantes':'catering.restaurant','oficinas mecanicas':'service.vehicle.repair.car','lojas de material de construcao':'commercial.houseware_and_hardware.building_materials','autoescolas':'education.driving_school','escolas de idiomas':'education.language_school','farmacias':'healthcare.pharmacy','oticas':'commercial.health_and_beauty.optician','clinicas veterinarias':'pet.veterinary','cafeterias':'catering.cafe','pizzarias':'catering.restaurant.pizza','padarias':'commercial.food_and_drink.bakery','lanchonetes':'catering.fast_food','hamburguerias':'catering.fast_food.burger','confeitarias':'commercial.food_and_drink.confectionery','lojas de roupas':'commercial.clothing','lojas de moveis':'commercial.furniture_and_interior','floriculturas':'commercial.florist','joalherias':'commercial.jewelry','lojas de eletronicos':'commercial.elektronics','empresas de limpeza':'service.cleaning','arquitetos':'office.architect','escolas particulares':'education.school','escolas de musica':'education.music_school','hoteis':'accommodation.hotel','pousadas':'accommodation.guest_house','agencias de turismo':'service.travel_agency','lava-rapidos':'service.vehicle.car_wash','estetica automotiva':'service.vehicle.car_wash','tatuadores':'service.beauty.tattoo','fotografos':'service.photographer'
};
const gaFold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function geoapifyCategory(term){return GEOAPIFY_CATEGORIES[gaFold(term)]||null;}
const gaStmt=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
const gaOne=(env,sql,...args)=>gaStmt(env,sql,...args).first();
const gaRun=(env,sql,...args)=>gaStmt(env,sql,...args).run();
const gaError=(message,status=400,code='GEOAPIFY_ERROR')=>Object.assign(new Error(message),{status,code});
const gaWait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function geoapifyUsage(env){const cutoff=Date.now()-86400000;const data=await gaOne(env,'SELECT COALESCE(SUM(credits),0) used,MIN(created) oldest,MAX(created) latest FROM geoapify_usage WHERE created>?',cutoff);const blocked=await gaOne(env,"SELECT value FROM settings WHERE key='geoapifyBlockedUntil'");return {used:Number(data.used),limit:3000,windowHours:24,available:Math.max(0,3000-Number(data.used)),nextReleaseAt:data.oldest?Number(data.oldest)+86400000:0,blockedUntil:Number(blocked?.value)||0};}
export async function geoapifyRequest(env,key,path,params={}){
 if(!key)throw gaError('Configure a chave do Geoapify em Configurações.',428,'GEOAPIFY_KEY_REQUIRED');
 let lease;for(let i=0;i<20&&!lease;i++){lease=await crmAcquire(env,'geoapify-request',30000);if(!lease)await gaWait(200);}if(!lease)throw gaError('Geoapify ocupado. Tente novamente em alguns segundos.',409,'GEOAPIFY_BUSY');
 try{
  const usage=await geoapifyUsage(env);if(usage.blockedUntil>Date.now())throw gaError('O Geoapify limitou as consultas. Aguarde e confira o consumo na sua conta.',429,'GEOAPIFY_RATE_LIMIT');
  if(!usage.available)throw gaError('Limite gratuito de 3.000 créditos nas últimas 24 horas atingido neste app. As consultas serão liberadas gradualmente.',429,'GEOAPIFY_BUDGET');
  const latest=await gaOne(env,'SELECT MAX(created) latest FROM geoapify_usage');const interval=env.LOCAL_MODE&&env.TEST_GEOAPIFY_INTERVAL_MS===0?0:1000;if(latest?.latest)await gaWait(Math.max(0,Number(latest.latest)+interval-Date.now()));
  if(env.GEOAPIFY_JOB_ID){const reserved=await gaOne(env,"UPDATE jobs SET api_calls=api_calls+1 WHERE id=? AND status='Rodando' AND api_calls<call_limit RETURNING id",env.GEOAPIFY_JOB_ID);if(!reserved)throw gaError('Limite de consultas desta busca atingido. Ajuste o limite para retomar.',409,'GEOAPIFY_JOB_LIMIT');}
  const reserved=await gaOne(env,'INSERT INTO geoapify_usage(id,created,credits) SELECT ?,?,1 WHERE (SELECT COALESCE(SUM(credits),0) FROM geoapify_usage WHERE created>?)<3000 RETURNING id',crypto.randomUUID(),Date.now(),Date.now()-86400000);if(!reserved)throw gaError('Limite gratuito deste app atingido.',429,'GEOAPIFY_BUDGET');
  // Never reflect provider URLs, keys or raw provider errors in responses/logs.
  const url=new URL('https://api.geoapify.com/'+path);for(const [k,v]of Object.entries(params))url.searchParams.set(k,String(v));url.searchParams.set('apiKey',key);
  let response;try{response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error'});}catch{throw gaError('Não foi possível conectar ao Geoapify. Tente novamente.',502,'GEOAPIFY_NETWORK');}
  if(response.status===429){const delay=Math.min(86400,Math.max(60,Number(response.headers.get('retry-after'))||3600));await gaRun(env,"INSERT INTO settings(key,value) VALUES('geoapifyBlockedUntil',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",String(Date.now()+delay*1000));throw gaError('O Geoapify atingiu um limite de uso. Confira sua conta e tente mais tarde.',429,'GEOAPIFY_RATE_LIMIT');}
  if(response.status===401||response.status===403)throw gaError('Chave Geoapify inválida ou sem permissão. Confira a chave e as restrições no painel do provedor.',400,'GEOAPIFY_AUTH');
  if(!response.ok)throw gaError('O Geoapify não concluiu a consulta (HTTP '+response.status+').',502);
  try{return await response.json();}catch{throw gaError('Resposta inválida do Geoapify.',502);}
 }finally{await crmRelease(env,'geoapify-request',lease);}
}
const gaText=(v,max=500)=>typeof v==='string'?v.trim().slice(0,max):'';
const gaUrl=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export function normalizeGeoapify(feature,previous={}){
 const p=feature?.properties||{},raw=p.datasource?.raw||{},contact=p.contact||{};
 const pick=(...values)=>values.map(v=>gaText(v)).find(Boolean)||'';
 const lat=Number(p.lat??feature?.geometry?.coordinates?.[1]),lon=Number(p.lon??feature?.geometry?.coordinates?.[0]);
 const addressComponents=[['country',p.country,String(p.country_code||'').toUpperCase()],['administrative_area_level_1',p.state,p.state_code],['locality',p.city||p.town||p.village],['sublocality_level_1',p.suburb||p.district]].filter(x=>x[1]).map(([type,name,code])=>({types:[type],longText:gaText(name),shortText:gaText(code||name)}));
 const result={...previous,_provider:'geoapify',id:'geoapify:'+gaText(p.place_id||previous.providerId,1000),providerId:gaText(p.place_id||previous.providerId,1000)};
 const text=pick(p.name,raw.name,previous.displayName?.text);if(text)result.displayName={text};
 const address=pick(p.formatted,previous.formattedAddress);if(address)result.formattedAddress=address;
 const phone=pick(contact.phone,p.phone,raw['contact:phone'],raw.phone,previous.nationalPhoneNumber);if(phone){result.nationalPhoneNumber=phone;result.internationalPhoneNumber=phone;}
 const website=gaUrl(pick(p.website,raw['contact:website'],raw.website,previous.websiteUri));if(website)result.websiteUri=website;
 if(addressComponents.length)result.addressComponents=addressComponents;
 if(Number.isFinite(lat)&&Number.isFinite(lon)){result.location={latitude:lat,longitude:lon};result.openStreetMapUri='https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=18/'+lat+'/'+lon;}
 const contacts={};const email=pick(contact.email,raw['contact:email'],raw.email);if(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))contacts.email=email;
 for(const kind of ['instagram','facebook','linkedin','whatsapp']){let url=pick(contact[kind],raw['contact:'+kind],raw[kind]);if(kind==='whatsapp'&&/^[+\d\s()-]{8,25}$/.test(url))url='https://wa.me/'+url.replace(/\D/g,'');if(url&&gaUrl(url))contacts[kind]=gaUrl(url);}
 return {place:result,contacts};
}
export async function geoapifyArea(env,key,geo,neighborhood=''){
 const country=String(geo.country||'BR').toLowerCase();const city=['city','radius'].includes(geo.scope)?geo.city:'';const state=geo.scope!=='country'?geo.stateLabel||geo.state:'';const text=[geo.scope==='city'?neighborhood:'',city,state,geo.countryLabel||geo.country].filter(Boolean).join(', ');
 const type=geo.scope==='country'?'country':city?(neighborhood&&geo.scope==='city'?'locality':'city'):'state';
 const data=await geoapifyRequest(env,key,'v1/geocode/search',{text,type,filter:'countrycode:'+country,format:'json',limit:5,lang:'pt'});
 const matches=(data.results||[]).filter(p=>String(p.country_code||'').toLowerCase()===country);
 const target=matches.find(p=>(!state||gaFold(p.state)===gaFold(state)||gaFold(p.state_code)===gaFold(geo.state))&&(!city||[p.city,p.town,p.village,p.name].some(v=>gaFold(v)===gaFold(city))));
 if(!target?.place_id)throw gaError('Localização não confirmada no Geoapify. Confira país, estado e cidade ou tente sem bairro.');
 if(geo.scope==='radius'){if(!Number.isFinite(Number(target.lon))||!Number.isFinite(Number(target.lat)))throw gaError('Centro do raio não disponível.');return 'circle:'+target.lon+','+target.lat+','+(geo.radiusKm*1000);}
 return 'place:'+target.place_id;
}
