'use strict';
// A single day is the unit of storage. All times are integer minutes in local time.
const pad = n => String(n).padStart(2, '0');
const hm = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
const minutes = v => {const [h,m] = v.split(':').map(Number); return h*60+m};
const stamp = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const duration = n => n >= 60 ? Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':'') : n+' мин';
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2,'0')).join('');
const end = v => v.start + v.work;
const ordered = xs => [...xs].sort((a,b) => a.start-b.start);
const stops = [
  ['ул. Челюскинцев, 14', 98, 115],
  ['Красный проспект, 50', 305, 155],
  ['ул. Кирова, 27', 402, 302],
  ['ул. Ленина, 12', 187, 190],
  ['ул. Советская, 36', 240, 132],
  ['ул. Гоголя, 32', 415, 79],
  ['ул. Вокзальная магистраль, 8', 137, 155],
  ['ул. Орджоникидзе, 37', 374, 180],
  ['ул. Максима Горького, 78', 315, 207],
  ['ул. Сибревкома, 9', 340, 263]
];
// Offline fixtures only. Indexes match stops. Each pair is [car, public transport].
const samples = [
  [],
  [[15,27]],
  [[29,46],[20,35]],
  [[10,21],[12,25],[18,33]],
  [[9,18],[6,14],[19,32],[8,17]],
  [[21,34],[13,26],[22,39],[19,32],[15,26]],
  [[6,13],[12,24],[24,41],[7,15],[9,18],[19,33]],
  [[18,31],[8,16],[15,24],[13,22],[10,21],[10,20],[15,29]],
  [[19,31],[9,19],[13,23],[11,19],[12,21],[16,28],[16,27],[8,17]],
  [[23,38],[15,29],[8,16],[13,26],[16,27],[19,36],[18,32],[10,21],[7,16]]
];
function canonical(s) {
  return s.toLowerCase().replace(/ё/g,'е').replace(/^(г\.?\s*)?новосибирск[\s,]*/, '')
    .replace(/улица|ул\.?\s|проспект|пр-т|пр-кт|пр\.|дом|д\./g,'').replace(/[^а-яa-z0-9]/g,'');
}
const stopIndex = address => stops.findIndex(([s])=>canonical(s)===canonical(address));
function sampleTime(a,b,mode) {
  if(canonical(a)===canonical(b)) return 0;
  let i=stopIndex(a),j=stopIndex(b);
  if(i<0||j<0) return null;
  return samples[Math.max(i,j)][Math.min(i,j)][mode==='car'?0:1];
}
function phoneNumber(value='') {
  const raw=value.trim();
  if(!raw)return '';
  if(!/^\+?[\d ()-]+$/.test(raw))return null;
  let digits=raw.replace(/\D/g,'');
  if(!raw.startsWith('+')){
    if(digits.length===10)digits='7'+digits;
    else if(digits.length===11&&digits[0]==='8')digits='7'+digits.slice(1);
    else if(digits.length!==11||digits[0]!=='7')return null;
  }
  if(digits[0]==='7'&&digits.length!==11)return null;
  return /^[1-9]\d{7,14}$/.test(digits)?'+'+digits:null;
}
const prettyPhone=n=>n.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/,'+7 ($1) $2-$3-$4');
const needsCall=j=>j.reply?.accepted===false;
function guestView(j) {
  const {phone,...visit}=j;
  return {...visit,hasPhone:!!phone};
}
function newJob(start,work,address,title,phone='') {
  return {id:uid(),start,work,address,title,phone,presence:null,proposal:null,reply:null,stage:0};
}
function exampleDay() {
  const jobs = [
    newJob(540,60,stops[0][0],'Замена смесителя','+70005550121'),
    newJob(630,90,stops[1][0],'Ремонт стиральной машины','+70005550132'),
    newJob(840,60,stops[2][0],'Установка фильтра для воды','+70005550143')
  ];
  jobs[0].presence='yes';
  jobs[2].presence='yes';
  return jobs;
}
function leg(a,b,route) {
  const travel=route(a.address,b.address);
  const gap=b.start-end(a);
  return {a,b,travel,gap,slack:travel==null?null:gap-travel};
}
function itinerary(jobs,route) {
  const rows=ordered(jobs);
  return rows.slice(1).map((b,i)=>leg(rows[i],b,route));
}
function checkVisit(jobs,job,route) {
  const rest=ordered(jobs.filter(j=>j.id!==job.id));
  const before=rest.filter(j=>j.start<=job.start).at(-1);
  const after=rest.find(j=>j.start>job.start);
  const incoming=before?leg(before,job,route):null;
  const outgoing=after?leg(job,after,route):null;
  const legs=[incoming,outgoing].filter(Boolean);
  const unknown=legs.some(l=>l.travel==null);
  const overlap=rest.some(j=>j.start<end(job)&&end(j)>job.start);
  const fits=overlap||end(job)>1440||legs.some(l=>l.slack<0)?false:unknown?null:true;
  const earliest=before?end(before)+(incoming.travel??0):0;
  const latest=(after?after.start-(outgoing.travel??0):1440)-job.work;
  return {fits,legs,overlap,earliest,latest,unknown};
}
function clientResponse(job,action,proposalId,comment='',contact='') {
  const j={...job};
  if(action==='yes'||action==='no') {
    if(j.proposal||needsCall(j)||j.stage===2)throw Error('Статус визита изменился. Обновите страницу.');
    j.presence=action;
  } else {
    if(!['accept','decline'].includes(action)||!j.proposal||j.proposal.id!==proposalId)
      throw Error('Предложение уже изменилось. Обновите страницу.');
    j.reply={...j.proposal,accepted:action==='accept',old:j.start};
    if(j.reply.accepted) { j.start=j.proposal.time; j.presence='yes'; }
    else {
      if(typeof comment!=='string'||comment.length>300)throw Error('Комментарий должен быть не длиннее 300 символов.');
      if(!j.phone)j.phone=phoneNumber(contact);
      if(!j.phone)throw Error('Укажите телефон для звонка.');
      j.reply.comment=comment.trim();
      j.presence=null;
    }
    j.proposal=null;
  }
  return j;
}
if(typeof module!=='undefined') module.exports={hm,minutes,duration,newJob,ordered,sampleTime,exampleDay,stops,checkVisit,itinerary,clientResponse,phoneNumber,prettyPhone,guestView,needsCall};
