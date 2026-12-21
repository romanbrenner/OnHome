const online=location.protocol!=='file:';
const today=()=>stamp(new Date());
// Chrome can share file: storage between documents. Keep each portable copy separate.
const key=d=>'onhome:day:2:'+location.pathname+':'+d;
const clientUrl=(date,id)=>(online?location.origin+'/':location.href.split('#')[0]+'#')+'visit/'+date+'/'+id;
const visitPath=()=> (online?location.pathname:location.hash).match(/^[#/]+visit\/(\d{4}-\d{2}-\d{2})\/([a-f0-9]{32})(?:\/message)?$/);
const inboxUrl=(date,id)=>clientUrl(date,id)+(online?'#message':'/message');
const inInbox=()=>online?location.hash==='#message':location.hash.endsWith('/message');
let smsEnabled=false,publicOrigin='',operatorKey='';
const useSms=job=>smsEnabled&&!!job.phone&&!job.phone.startsWith('+7000');
const sendUrl=(d,j)=>useSms(j)?publicOrigin+'/visit/'+d+'/'+j.id:clientUrl(d,j.id);
function noticeText(d,j) {
  const day=d.slice(8)+'.'+d.slice(5,7);
  if(j.proposal)return `OnHome. Мастер предлагает перенести визит ${day} на ${hm(j.proposal.time)}. Подтвердите время или попросите перезвонить.`;
  if(needsCall(j))return 'OnHome. Мастер получил вашу просьбу перезвонить. Время визита уточняется.';
  return `OnHome. Подтвердите, пожалуйста, что будете на месте ${day} в ${hm(j.start)}.`;
}
const emptyDay=()=>({version:0,jobs:[]});
function localDay(date) {
  const doc=JSON.parse(localStorage.getItem(key(date))||'null')||emptyDay();
  for(const j of doc.jobs)if(j.reply)delete j.reply.comment;
  return doc;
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
  const previous=localDay(date);
  if(previous.version!==version)throw Error(conflict);
  const messages={};
  for(const j of jobs)if(previous.messages?.[j.id]&&previous.jobs.some(v=>v.id===j.id&&v.phone===j.phone))messages[j.id]=previous.messages[j.id];
  return localWrite(date,{version:version+1,jobs,messages});
}
async function deliver(date,j,version,secret='') {
  if(!j.phone)throw Error('Добавьте телефон клиента.');
  if(online)return request('send/'+date+'/'+j.id,{version,mode:useSms(j)?'sms':'demo',secret});
  const doc=localDay(date),job=doc.jobs.find(v=>v.id===j.id);
  if(!job||job.phone!==j.phone||version!==doc.version)throw Error(conflict);
  doc.messages={...doc.messages,[j.id]:noticeText(date,job)};
  localWrite(date,doc);
  return {mode:'demo'};
}
async function loadVisit(date,id) {
  if(online)return request('visit/'+date+'/'+id);
  const doc=localDay(date), job=doc.jobs.find(j=>j.id===id);
  if(!job)throw Error('Ссылка устарела или открыта в другом браузере. Попросите мастера проверить ссылку.');
  return {...guestView(job),message:doc.messages?.[id]};
}
async function respond(date,id,action,proposalId,contact='') {
  if(online)return request('visit/'+date+'/'+id,{action,proposalId,contact});
  const doc=localDay(date), i=doc.jobs.findIndex(j=>j.id===id);
  if(i<0)throw Error('Визит не найден.');
  const result=clientResponse(doc.jobs[i],action,proposalId,contact);
  doc.jobs[i]=result;
  doc.version++;
  localWrite(date,doc);
  return {...guestView(result),message:doc.messages?.[id]};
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
