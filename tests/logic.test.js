const {test}=require('node:test');
const assert=require('node:assert/strict');
const {hm,minutes,duration,newJob,ordered,sampleTime,exampleDay,stops,checkVisit,itinerary,clientResponse}=require('../src/core');
const car=(a,b)=>sampleTime(a,b,'car');
const bus=(a,b)=>sampleTime(a,b,'bus');
const day=exampleDay(), extra=newJob(755,60,stops[3][0],'Диагностика');
test('Сортировка и длительность',()=>{
  assert.equal(minutes('12:35'),755);
  assert.equal(hm(755),'12:35');
  assert.equal(duration(90),'1 ч 30 мин');
  assert.deepEqual(ordered([extra,...day]).map(j=>j.start),[540,630,755,840]);
});
test('Время до и после нового заказа',()=>{
  const r=checkVisit(day,extra,car);
  assert.equal(r.fits,true);
  assert.deepEqual(r.legs.map(l=>[l.travel,l.slack]),[[12,23],[18,7]]);
  const b=checkVisit(day,extra,bus);
  assert.equal(b.fits,false);
  assert.deepEqual(b.legs.map(l=>[l.travel,l.slack]),[[25,10],[33,-8]]);
  assert.equal(hm(b.latest),'12:27');
});
test('Точное попадание, нехватка одной минуты и пересечение',()=>{
  for(const [start,fits] of [[747,true],[748,false],[744,false],[645,false]]){
    assert.equal(checkVisit(day,{...extra,start},bus).fits,fits);
  }
  assert.equal(checkVisit(day,{...extra,start:730},car).fits,false);
  assert.equal(checkVisit(day,{...extra,start:1360},car).fits,true);
  assert.equal(checkVisit([],{...extra,start:1381},car).fits,false);
});
test('Неизвестный адрес не выдаёт ложного согласия',()=>{
  assert.equal(checkVisit(day,{...extra,address:'ул. Неизвестная, 1'},car).fits,null);
  assert.equal(checkVisit(day,{...extra,start:540,address:'ул. Неизвестная, 1'},car).fits,false);
  assert.equal(car('Красный проспект, 50','Новосибирск, ул. Ленина, 12'),12);
  for (const [a] of stops) for(const [b] of stops)assert.ok(Number.isInteger(car(a,b))&&Number.isInteger(bus(a,b)));
});
test('Ответ о присутствии и отклонение не двигают визит',()=>{
  const j={...day[1],proposal:{id:'current',time:645}};
  assert.equal(clientResponse(day[1],'yes').start,630);
  assert.equal(clientResponse(day[1],'no').presence,'no');
  assert.throws(()=>clientResponse(j,'yes'));
  assert.equal(clientResponse(j,'decline','current').start,630);
  assert.throws(()=>clientResponse(j,'accept','old'));
  const r=clientResponse(j,'accept','current');
  assert.equal(r.start,645);assert.equal(r.proposal,null);
  assert.throws(()=>clientResponse(r,'accept','current'));
  assert.deepEqual(itinerary([day[0],r,extra,day[2]],car).map(l=>l.slack),[30,8,7]);
  assert.equal(day[2].start,840);
});
test('Звонок вместо возврата на прежнее время. Повторное согласование',()=>{
  const {needsCall,guestView}=require('../src/core');
  const j={...day[1],presence:'yes',proposal:{id:'first',time:645}};
  const wait=clientResponse(j,'decline','first','  Могу после 16:00  ','+79991112233');
  assert.equal(wait.reply.comment,'Могу после 16:00');
  assert.equal(wait.phone,j.phone);
  assert.equal(wait.presence,null);
  assert.equal(wait.proposal,null);
  assert.ok(needsCall(wait));
  assert.equal(guestView(wait).phone,undefined);
  assert.throws(()=>clientResponse(wait,'yes'));
  const next={...wait,proposal:{id:'next',time:990}};
  assert.throws(()=>clientResponse(next,'accept','first'));
  const result=clientResponse(next,'accept','next');
  assert.equal(result.start,990);
  assert.ok(!needsCall(result));
});
test('Если нет номера, клиент указывает его сам',()=>{
  const j={...extra,proposal:{id:'a',time:645}};
  for(const number of ['','helloworld','123'])assert.throws(()=>clientResponse(j,'decline','a','',number));
  assert.throws(()=>clientResponse(j,'decline','a','а'.repeat(301),'89991234567'));
  assert.equal(clientResponse(j,'decline','a','','8 (999) 123-45-67').phone,'+79991234567');
});
