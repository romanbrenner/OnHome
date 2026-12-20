const online=location.protocol!=='file:';
const today=()=>stamp(new Date());
// Chrome can share file: storage between documents. Keep each portable copy separate.
const key=d=>'onhome:day:2:'+location.pathname+':'+d;
const clientUrl=(date,id)=>location.href.split('#')[0].replace(/\/$/,'')+(online?'/':'#')+'visit/'+date+'/'+id;
const visitPath=()=> (online?location.pathname:location.hash).match(/^[#/]+visit\/(\d{4}-\d{2}-\d{2})\/([a-f0-9]{32})$/);
const emptyDay=()=>({version:0,jobs:[]});
function localDay(date) {
  return JSON.parse(localStorage.getItem(key(date))||'null')||emptyDay();
}
function localWrite(date,doc) {
  localStorage.setItem(key(date),JSON.stringify(doc));
  return doc;
}
async function request(path,data) {
  const resp=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});
  const value=await resp.json();
  if(!resp.ok)throw Error(value.error||'Не удалось сохранить данные.');
  return value;
}
const conflict='Расписание изменилось. Проверьте обновлённые данные.';
async function loadDay(date) {
  return online ? request('day/'+date) : localDay(date);
}
async function writeDay(date,version,jobs) {
  if(online)return request('day/'+date,{version,jobs});
  if(localDay(date).version!==version)throw Error(conflict);
  return localWrite(date,{version:version+1,jobs});
}
async function loadVisit(date,id) {
  if(online)return request('visit/'+date+'/'+id);
  const job=localDay(date).jobs.find(j=>j.id===id);
  if(!job)throw Error('Ссылка устарела или открыта в другом браузере. Попросите мастера проверить ссылку.');
  return guestView(job);
}
async function respond(date,id,action,proposalId,comment='',contact='') {
  if(online)return request('visit/'+date+'/'+id,{action,proposalId,comment,contact});
  const doc=localDay(date), i=doc.jobs.findIndex(j=>j.id===id);
  if(i<0)throw Error('Визит не найден.');
  const result=clientResponse(doc.jobs[i],action,proposalId,comment,contact);
  doc.jobs[i]=result;
  doc.version++;
  localWrite(date,doc);
  return guestView(result);
}

// Optional Yandex Maps adapter, enabled only by a configured server.
// The portable build does not load external scripts or send addresses.
let routingKey='', mapsReady;
const routes=new Map();
const routeKey=(a,b,m)=>JSON.stringify([a,b,m]);
function travel(a,b,m) {
  if(!routingKey)return sampleTime(a,b,m);
  if(canonical(a)===canonical(b))return 0;
  return routes.get(routeKey(a,b,m))??null;
}
function provider() {
  if(!mapsReady)mapsReady=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://api-maps.yandex.ru/2.1/?lang=ru_RU&apikey='+encodeURIComponent(routingKey);
    script.onload=()=>window.ymaps?.ready(()=>resolve(window.ymaps),reject);
    script.onerror=reject;
    document.head.append(script);
  });
  return mapsReady;
}
async function fetchLeg(a,b,m) {
  if(!routingKey||travel(a,b,m)!=null)return;
  const estimate=async()=>{
    const api=await provider();
    const result=await api.route([a,b].map(x=>'Новосибирск, '+x),{multiRoute:true,routingMode:m==='car'?'auto':'masstransit',results:1});
    const seconds=result.getActiveRoute()?.properties.get('duration')?.value;
    if(Number.isFinite(seconds))routes.set(routeKey(a,b,m),Math.ceil(seconds/60));
  };
  await Promise.race([estimate().catch(()=>{mapsReady=null}),new Promise(resolve=>setTimeout(resolve,4500))]);
}
async function fetchDay(jobs,m,onlyId) {
  if(!routingKey)return;
  const sorted=ordered(jobs);
  await Promise.all(sorted.slice(1).map((b,i)=>{
    const a=sorted[i];
    if(!onlyId||[a.id,b.id].includes(onlyId))return fetchLeg(a.address,b.address,m);
  }));
}
