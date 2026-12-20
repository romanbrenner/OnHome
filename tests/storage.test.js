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
  return vm.runInContext(snippets+'\n;({loadDay,writeDay,respond,loadVisit,visitPath,clientUrl,exampleDay})',ctx);
}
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
  const result=await c.respond(date,j.id,'decline','first','После 16');
  assert.equal(result.phone,undefined);
  const doc=await master.loadDay(date);
  assert.equal(doc.jobs[1].reply.comment,'После 16');
  doc.jobs[1].proposal={id:'new',time:990};
  await master.writeDay(date,doc.version,doc.jobs);
  await c.respond(date,j.id,'accept','new');
  assert.equal((await master.loadDay(date)).jobs[1].start,990);
});
