const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const snippets=['core','storage'].map(name=>fs.readFileSync(__dirname+'/../src/'+name+'.js','utf8')).join('\n');
const map=new Map();
const localStorage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
const date='2026-12-20';
function open(href) {
  const ctx=vm.createContext({location:new URL(href),localStorage,crypto});
  return vm.runInContext(snippets+'\n;({loadDay,writeDay,respond,loadVisit,visitPath,clientUrl,exampleDay,deliver,inboxUrl,inInbox})',ctx);
}
test('Ссылка из входящих ведёт прямо к визиту в серверной и автономной версиях',()=>{
  const id='b'.repeat(32);
  for(const base of ['http://127.0.0.1:8790/','file:///C:/demo/OnHome.html']){
    const master=open(base),inbox=open(master.inboxUrl(date,id));
    assert.ok(inbox.inInbox());
    const url=inbox.clientUrl(date,id);
    assert.equal(url,master.clientUrl(date,id));
    const guest=open(url);
    assert.ok(!guest.inInbox());
    assert.equal(guest.visitPath()[2],id);
  }
});
test('Две копии имеют независимые расписания, клиент и мастер одного файла синхронизируются',async()=>{
  const a=open('file:///C:/test/OnHome.html'),b=open('file:///C:/demo/OnHome.html');
  const first=await a.writeDay(date,0,a.exampleDay());
  const second=await b.writeDay(date,0,b.exampleDay());
  const id=first.jobs[1].id;
  const guest=open(a.clientUrl(date,id));
  const [,day,token]=guest.visitPath();
  await guest.respond(day,token,'yes');
  assert.equal((await a.loadDay(date)).jobs[1].presence,'yes');
  assert.equal((await b.loadDay(date)).jobs[1].presence,null);
  await assert.rejects(b.loadVisit(date,id));
  const jobs=second.jobs;
  jobs[1].proposal={id:'change',time:645};
  await b.writeDay(date,1,jobs);
  const c=open(b.clientUrl(date,jobs[1].id));
  await c.respond(date,jobs[1].id,'accept','change');
  assert.deepEqual(Array.from((await b.loadDay(date)).jobs,j=>j.start),[540,645,840]);
  assert.equal((await a.loadDay(date)).jobs[1].start,630);
  await assert.rejects(b.writeDay(date,2,jobs));
});
test('По прежней ссылке клиент может запросить звонок и согласовать второе предложение',async()=>{
  const master=open('file:///C:/callback/OnHome.html'), jobs=master.exampleDay(), j=jobs[1];
  j.proposal={id:'first',time:645};
  await master.writeDay(date,0,jobs);
  const c=open(master.clientUrl(date,j.id));
  assert.equal((await c.loadVisit(date,j.id)).phone,undefined);
  const result=await c.respond(date,j.id,'decline','first');
  assert.equal(result.phone,undefined);
  const doc=await master.loadDay(date);
  assert.ok(!('comment' in doc.jobs[1].reply));
  doc.jobs[1].proposal={id:'new',time:990};
  await master.writeDay(date,doc.version,doc.jobs);
  await c.respond(date,j.id,'accept','new');
  assert.equal((await master.loadDay(date)).jobs[1].start,990);
});
test('Отправка приглашения и переноса во входящие только одного визита',async()=>{
  const master=open('file:///C:/send/OnHome.html'),jobs=master.exampleDay(),j=jobs[1];
  const c=open(master.inboxUrl(date,j.id));
  assert.ok(c.inInbox());
  assert.equal(c.visitPath()[2],j.id);
  await master.writeDay(date,0,jobs);
  assert.equal((await master.deliver(date,j,1)).mode,'demo');
  const invite=await c.loadVisit(date,j.id);
  assert.ok(invite.message.includes('10:30'));
  assert.ok(!invite.message.includes(j.phone));
  assert.ok(!(await c.loadVisit(date,jobs[0].id)).message);
  j.proposal={time:645,id:'abc'};
  await master.writeDay(date,1,jobs);
  await assert.rejects(master.deliver(date,j,1));
  await master.deliver(date,j,2);
  assert.ok((await c.loadVisit(date,j.id)).message.includes('10:45'));
  j.phone='';
  await master.writeDay(date,2,jobs);
  await assert.rejects(master.deliver(date,j,3));
  assert.ok(!(await c.loadVisit(date,j.id)).message);
});
