const el=s=>document.querySelector(s);
const app=el('#app'),modal=el('#modal');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(act,body,cls='',attrs='')=>`<button type="button" class="${cls}" data-act="${act}" ${attrs}>${body}</button>`;
const ib=(act,symbol,label,attrs='')=>button(act,icon(symbol),'ib',`aria-label="${label}" title="${label}" ${attrs}`);
const dateText=(d,full=false)=>new Date(d+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',...(full?{weekday:'long'}:{})});
const dateName=d=>(d===today()?'Сегодня, ':'')+dateText(d);
const getJob=id=>state.jobs.find(j=>j.id===id);
const options=['car','bus'];
const timeOf=(a,b)=>travel(a,b,mode);
let date=today(),state=emptyDay(),selected=null,mode='car',client=null;
let toastTimer,busy=false,polling=false, draft=null,formVersion=0,dialogState='';
function toast(msg) {
  const box=el('#notice');
  (modal.open?modal:document.body).append(box);
  box.textContent=msg;
  box.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>box.classList.remove('visible'),3600);
}
function show(title,html,kind='',wide=false) {
  if(modal.contains(el('#notice')))document.body.append(el('#notice'));
  dialogState=kind;
  modal.className=wide?'wide':'';
  modal.innerHTML=`<div class="modal-head"><h2 id="modal-heading">${title}</h2>${ib('close','close','Закрыть')}</div>${html}`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function closeModal(){if(modal.contains(el('#notice')))document.body.append(el('#notice'));modal.close();dialogState='';draft=null}
function transport() {
  return `<div class="switch" aria-label="Способ передвижения">${options.map(m=>button('mode',icon(m,18)+(m==='car'?'Авто':'Транспорт'),mode===m?'active':'',`data-value="${m}" aria-pressed="${mode===m}" title="${m==='car'?'Автомобиль':'Общественный транспорт'}"`)).join('')}</div>`;
}
const status=j=>j.presence==='yes'?['green','check','Будет на месте']:j.presence==='no'?['red','close','Клиента не будет']:['orange','clock','Ждём ответа'];
function pill([color,i,text]) {return `<span class="pill ${color}">${icon(i,14)}${text}</span>`}
function replyTag(j) {
  if(j.proposal)return pill(['purple','clock','Перенос на '+hm(j.proposal.time)+' · ждём']);
  if(j.reply?.accepted)return pill(['green','check','Перенос согласован']);
  if(j.reply)return pill(['red','close','Перенос отклонён']);
  return '';
}
function visitCard(j,i,legToNext) {
  const active=selected===j.id,id=`data-id="${j.id}"`;
  const link=button('share',icon('link',17)+'Ссылка клиенту','bare link',id+' title="Ссылка клиенту"');
  const stage=j.stage===1?pill(['purple','nav','В пути']):j.stage===2?pill(['green','check','Завершён']):'';
  const actions=active?`<div class="card-actions">
    ${j.stage<2?button('stage',icon(j.stage?'check':'nav',17)+(j.stage?'Завершить':'Выехать'),'dark small',id):''}
    ${legToNext&&j.stage<2?button('delay',icon('delay',18)+'Задерживаюсь','light small',id):''}
    ${link}</div>`:'';
  return `<div class="entry ${active?'chosen':''}" data-id="${j.id}">
    <div class="time"><b>${hm(j.start)}</b><span>${hm(end(j))}</span></div>
    <div class="rail"><span>${i+1}</span></div>
    <article class="card" data-act="select" ${id}>
      <div class="job-title">${button('select',esc(j.title),'name',id+' aria-expanded="'+active+'"')}${ib('more','dots','Действия с выездом',id)}</div>
      <div class="address">${icon('pin',17)}${esc(j.address)}</div>
      <div class="tags">${stage}${pill(status(j))}${replyTag(j)}${!active?link:''}</div>${actions}
    </article>
    ${legToNext?travelLine(legToNext):''}
  </div>`;
}
function travelLine(l) {
  const slack=l.slack==null&&l.gap<0?l.gap:l.slack;
  return `<div class="journey">${icon(mode,18)}${l.travel==null?'Путь не посчитан':duration(l.travel)+' в пути'}${slack==null?'':`<i></i><span class="${slack<0?'negative':''}">${slack<0?'Не хватает '+duration(-slack):slack===0?'Без запаса':'Запас '+duration(slack)}</span>`}</div>`;
}
function routePanel(rows,legs) {
  const work=rows.reduce((n,j)=>n+j.work,0);
  const total=legs.some(l=>l.travel==null)?'—':duration(legs.reduce((n,l)=>n+l.travel,0));
  const stats=[[rows.length,'Выезды'],[duration(work),'В работе'],[total,'В пути']];
  const missing=rows.some(j=>stopIndex(j.address)<0);
  return `<aside>
    <section class="panel">
      <div class="route-head"><h2>Маршрут дня</h2>${transport()}</div>
      <div class="drawing">
        ${routeDiagram(rows,selected,mode)}
        <div class="map-tools">${ib('zoomIn','add','Приблизить')}${ib('zoomOut','minus','Отдалить')}${ib('center','focus','Весь маршрут')}</div>
        <span class="map-caption">${missing?'На схеме только адреса из примеров':'Демосхема · Новосибирск'}</span>
      </div>
      <div class="metrics">${stats.map(([value,label])=>`<div><b>${value}</b><span>${label}</span></div>`).join('')}</div>
    </section>
    <div class="map-note">${icon('alert',16)}${routingKey?'Время в пути по данным Яндекс Карт. Схема условная.':'Время в пути рассчитано по демоданным.'}</div>
  </aside>`;
}
function render() {
  const rows=ordered(state.jobs), legs=itinerary(rows,timeOf);
  if(!getJob(selected))selected=rows[0]?.id;
  app.innerHTML=`<header><div class="wrap bar">
    ${brand}<div class="city">${icon('pin',17)}Новосибирск</div>
    <div class="account">
      ${button('demo','<i></i>Демо-режим','demo')}
      ${ib('help','help','Как пользоваться')}
      <div class="profile">${avatar}<div><b>Алексей Орлов</b><span>Мастер</span></div></div>
    </div>
  </div></header>
  <main class="wrap">
    <div class="heading">
      <h1>Мой день</h1>
      <div class="dates">${ib('prev','prev','Предыдущий день')}
        ${button('date',icon('calendar',19)+dateName(date),'bare')}
        ${ib('next','next','Следующий день')}</div>
      ${button('new',icon('add',22)+'Новый выезд','primary')}
    </div>
    <div class="dashboard">
      <section class="agenda" aria-label="Выезды мастера">
        ${rows.length?rows.map((j,i)=>visitCard(j,i,legs[i])).join(''):`<div class="empty">${icon('calendar',40)}<h2>На этот день выездов нет</h2><p>Проверьте, когда можно взять первый заказ.</p>${button('new','Добавить выезд','primary')}</div>`}
      </section>
      ${routePanel(rows,legs)}
    </div>
  </main>`;
}
async function setDate(d) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||isNaN(Date.parse(d)))return;
  let doc=await loadDay(d);
  if(doc.version===0&&d===today())doc=await writeDay(d,0,exampleDay());
  date=d;state=doc;selected=null;zoom=1;
  closeModal();
  render();
  if(routingKey){await fetchDay(doc.jobs,mode);render()}
}
async function save(jobs,id,msg,version=state.version) {
  state=await writeDay(date,version,ordered(jobs));
  selected=id;
  closeModal();
  render();
  if(msg)toast(msg);
}
function showDate() {
  show('Выбрать день',`<label>Дата<input id="date-input" type="date" required value="${date}" min="2000-01-01" max="2099-12-31"></label>
    <div class="buttons">${button('today','Сегодня','light')}${button('apply-date','Показать','primary')}</div>`);
}
function demoDialog(){
  show('Демо-режим',`<p>Расписание на ${dateText(date)} можно заполнить тремя примерами или начать с чистого листа. Другие дни сохранятся.</p>
    <div class="option-list">${button('reset',icon('reset')+'Вернуть три примера','light')}
    ${button('clear',icon('calendar')+'Очистить этот день','light')}
    ${button('help',icon('help')+'Сценарий показа','light')}</div>
    <p class="hint">${online?'Кабинет привязан к этому браузеру. Страница визита доступна по отдельной ссылке на этом сервере.':'Данные хранятся в этом браузере. Открывайте ссылку клиента здесь же, в другой вкладке.'}</p>`);
}
function help() {
  show('Как показать OnHome',`<div class="guide">
    <p><b>1. Проверьте новый выезд</b>Нажмите «Новый выезд» и выберите «Подставить пример». Сравните авто и транспорт. Сохраните запись для авто.</p>
    <p><b>2. Спросите клиента</b>Откройте ссылку клиента для ремонта стиральной машины и нажмите «Буду на месте». Вернитесь к расписанию.</p>
    <p><b>3. Согласуйте перенос</b>Выберите первый выезд, нажмите «Задерживаюсь» и предложите 15 минут. Откройте страницу следующего клиента и примите новое время.</p>
    <p class="hint">Вернуть исходное расписание можно через «Демо-режим». Для примера используйте вымышленные данные.</p>
    </div>${button('close','Понятно','primary full')}`);
}
function openForm(job=null) {
  formVersion=state.version;
  draft=job?{...job}:newJob(0,0,'','');
  show(job?'Изменить выезд':'Новый выезд',`<form id="job-form">
    <div class="form-strip">${dateName(date)}${job?'':button('sample','Подставить пример','bare link')}</div>
    <div class="fields">
    <label>Начало<input required type="time" name="start" value="${job?hm(job.start):''}" ${job?'readonly':''}></label>
    <label>Длительность, мин<input name="work" type="number" step="1" inputmode="numeric" min="1" max="1440" placeholder="60" required value="${job?job.work:''}"></label>
    </div>
    <label>Адрес в Новосибирске<input name="address" list="addresses" autocomplete="off" maxlength="160" placeholder="Улица и номер дома" required value="${esc(job?.address??'')}"></label>
    <datalist id="addresses">${stops.map(([s])=>`<option value="${s}"></option>`).join('')}</datalist>
    <label>Описание работы<input name="title" required maxlength="100" placeholder="Например, ремонт крана" value="${esc(job?.title??'')}"></label>
    <div class="form-strip bottom"><b>Как доберётесь?</b><div id="form-mode">${transport()}</div></div>
    ${job?'<p class="hint">Для изменения времени согласуйте перенос с клиентом через меню выезда.</p>':''}
    <div id="result" aria-live="polite"></div>
    <div class="buttons">${button('close','Отмена','light')}<button class="primary" type="submit">Проверить маршрут</button></div>
  </form>`,'form',true);
  if(!job) el('[name=start]').focus();
}
function invalidate() {
  const form=el('#job-form');
  if(!form)return;
  form.dataset.checked='';
  el('#result').innerHTML='';
  el('#job-form [type=submit]').textContent='Проверить маршрут';
}
async function checkForm() {
  const form=el('#job-form');
  if(!form)return;
  const e=form.elements;
  for(const name of ['address','title']) {
    e[name].setCustomValidity(e[name].value.trim()?'':name==='address'?'Введите адрес':'Укажите, что нужно сделать');
  }
  e.work.setCustomValidity(minutes(e.start.value)+Number(e.work.value)>1440?'Работа должна закончиться до конца дня.':'');
  if(!form.reportValidity())return;
  const job={...draft,start:minutes(e.start.value),work:Number(e.work.value),address:e.address.value.trim(),title:e.title.value.trim()};
  const old=getJob(job.id);
  if(formVersion!==state.version&&old){closeModal();throw Error(conflict)}
  if(old&&old.address!==job.address)job.presence=null;
  if(job.proposal&&job.proposal.time+job.work>1440) {
    e.work.setCustomValidity('После переноса работа выйдет за пределы дня. Сначала отзовите предложение.');
    e.work.reportValidity();return;
  }
  const jobs=[...state.jobs.filter(j=>j.id!==job.id),job];
  if(form.dataset.checked===JSON.stringify([job,mode,state.version])){
    await save(jobs,job.id,old?'Выезд обновлён':'Выезд добавлен',formVersion);
    return;
  }
  const inputStamp=JSON.stringify([job,mode,state.version]);
  el('#result').innerHTML='<p class="hint">Проверяем дорогу…</p>';
  await fetchDay(jobs,mode,job.id);
  if(form!==el('#job-form')||job.start!==minutes(e.start.value)||job.work!==Number(e.work.value)||job.address!==e.address.value.trim()||job.title!==e.title.value.trim()||inputStamp!==JSON.stringify([job,mode,state.version]))return;
  formVersion=state.version;
  const result=checkVisit(state.jobs,job,timeOf);
  const title=result.fits===null?'Путь не посчитан':result.fits?'Влезает':'Не влезает';
  let details=result.legs.map(l=>{
    const inbound=l.b.id===job.id;
    const arrow=' '+icon('arrow',14)+' ';
    const label=inbound?esc(l.a.address)+arrow+'заказ':'Заказ'+arrow+esc(l.b.address);
    return `<div class="detail">${icon(mode,17)}<span>${label}</span><b>${l.travel==null?'—':duration(l.travel)}</b></div>`;
  }).join('');
  if(!result.legs.length)details='Это первый выезд на выбранный день.';
  if(result.unknown)details+=`<p>${routingKey?'Сервис не вернул маршрут.':'Для этого адреса нет демоданных. Выберите адрес из списка или сохраните без проверки.'}</p>`;
  if(result.fits===false) {
    const short=Math.max(0,...result.legs.map(l=>-(l.slack??l.gap)));
    details+=`<p>${result.overlap?'Заказы пересекаются. ':''}${short?'Не хватает '+duration(short)+'. ':''}${result.earliest<=result.latest&&!result.unknown?'Можно начать в '+hm(Math.max(result.earliest,Math.min(job.start,result.latest)))+'.':''}</p>`;
  } else if(result.fits&&result.legs.length) {
    details+=`<p>Минимальный запас — ${duration(Math.min(...result.legs.map(l=>l.slack)))}.${routingKey?'':' Демо-расчёт.'}</p>`;
  }
  el('#result').innerHTML=`<div class="check-box ${result.fits===true?'green':result.fits===false?'red':'orange'}"><b>${icon(result.fits?'check':'alert',19)}${title}</b>${details}</div>`;
  el('#job-form [type=submit]').textContent=result.fits?(old?'Сохранить':'Добавить выезд'):result.fits===false?'Всё равно сохранить':'Сохранить без проверки';
  form.dataset.checked=inputStamp;
  el('#job-form [type=submit]').scrollIntoView({block:'nearest'});
}
function actionsMenu(j) {
  const id=`data-id="${j.id}"`;
  const opt=(act,symbol,label,cls='')=>button(act,icon(symbol)+label,'bare '+cls,id);
  const next=ordered(state.jobs).findIndex(v=>v.id===j.id)<state.jobs.length-1;
  show(hm(j.start)+' · '+esc(j.title),`<p class="address">${icon('pin',17)}${esc(j.address)}</p>
    <div class="option-list menu">
      ${opt('share','link','Ссылка клиенту')}
      ${j.stage!==2&&next?opt('delay','delay','Задерживаюсь на этом выезде'):''}
      ${j.stage===0?opt('propose','clock',j.proposal?'Изменить предложение':'Предложить новое время'):''}
      ${j.proposal?opt('withdraw','close','Отозвать предложение'):''}
      ${opt('edit','edit','Изменить выезд')}
      ${j.stage?opt('undo-stage','reset','Вернуть в план'):''}
      ${opt('delete','trash','Удалить выезд','negative')}
    </div>`);
}
function proposalForm(from,direct=false) {
  const rows=ordered(state.jobs);
  const to=direct?from:rows[rows.indexOf(from)+1];
  if(!to||to.stage!==0)throw Error('Следующий выезд уже начат или завершён.');
  formVersion=state.version;
  draft={from,to,direct};
  show(direct?'Предложить перенос':'Задерживаюсь',`
    <div class="target"><span>${direct?'Выезд':'Следующий выезд'} · ${hm(to.start)}</span><b>${esc(to.title)}</b>${esc(to.address)}</div>
    <form id="delay-form">
      ${direct?`<label>Предложить время<input type="time" required id="new-time" value="${hm(to.proposal?.time??to.start)}"></label>`:`<label>На сколько минут задержитесь?<input id="delay" type="number" inputmode="numeric" value="15" min="1" max="1439" required></label>
        <div class="presets">${[10,15,20,30,60].map(n=>button('preset','+'+n,'light small',`data-value="${n}"`)).join('')}</div>`}
      <div id="preview"></div>
      <p class="hint">После вашего предложения клиент увидит новое время по ссылке. В расписании оно изменится только с его согласия.</p>
      <button class="primary full" type="submit">Предложить перенос</button>
    </form>`,'delay');
  previewDelay();
}
function messageFor(j,t) {
  const intro=t>j.start?'Немного задерживаюсь. ':'';
  return `Здравствуйте! ${intro}Можно перенести мой визит ${dateText(date)} с ${hm(j.start)} на ${hm(t)}? Подтвердите, пожалуйста, по ссылке.`;
}
function previewDelay(){
  const {to,direct}=draft;
  const t=direct?minutes(el('#new-time').value):to.start+Number(el('#delay').value);
  const valid=Number.isInteger(t)&&t>=0&&t!==to.start&&t+to.work<=1440;
  draft.time=valid?t:null;
  const check=valid?checkVisit(state.jobs,{...to,start:t},timeOf):null;
  el('#preview').innerHTML=valid?`<div class="preview"><b>${hm(to.start)} ${icon('arrow',17)} ${hm(t)}</b><p>${messageFor(to,t)}</p></div>${check.fits===false?'<p class="negative">Возможна накладка. Проверьте соседние выезды.</p>':''}`:'<p class="hint">Выберите другое время в пределах этого дня.</p>';
  el('#delay-form [type=submit]').disabled=!valid;
}
async function submitDelay() {
  const {to,time}=draft;
  if(time==null)return;
  const updated={...to,proposal:{id:uid(),time},reply:null};
  await save(state.jobs.map(j=>j.id===to.id?updated:j),to.id,null,formVersion);
  share(updated);
}
function share(j) {
  const url=clientUrl(date,j.id);
  const msg=j.proposal?messageFor(j,j.proposal.time):`Здравствуйте! Подтвердите, пожалуйста, что будете на месте ${dateText(date)} в ${hm(j.start)}.`;
  show(j.proposal?'Предложение готово':'Ссылка клиенту',`<p>${esc(j.address)} · ${hm(j.start)}</p>
    <div class="preview" id="message">${msg}</div>
    <div class="url-line"><input readonly aria-label="Ссылка на визит" value="${esc(url)}">${ib('copy-url','copy','Скопировать ссылку')}</div>
    <p class="hint">${online?location.hostname==='localhost'||location.hostname==='127.0.0.1'?'Локальный показ на этом компьютере. Откройте ссылку в соседней вкладке.':'Ссылка открывает один визит. Передайте её клиенту вручную.':'В автономном режиме ссылка работает в этом же браузере. Для показа откройте её в новой вкладке.'}</p>
    <div class="option-list">
      <a class="primary" href="${esc(url)}" target="_blank" rel="noopener">Открыть как клиент ${icon('open',18)}</a>
      ${button('copy-all',icon('copy',17)+'Скопировать текст со ссылкой','light')}
    </div>`,'share');
}
async function copyText(value) {
  try {await navigator.clipboard.writeText(value)}
  catch {
    const text=document.createElement('textarea');
    text.value=value;modal.append(text);text.select();
    const copied=document.execCommand('copy');text.remove();
    if(!copied){toast('Выделите ссылку и нажмите Ctrl+C');return}
  }
  toast('Скопировано');
}
function confirmChoice(title,text,act,label,id='') {
  formVersion=state.version;
  show(title,`<p>${text}</p><div class="buttons">${button('close','Отмена','light')}${button(act,label,'primary',`data-id="${id}"`)}</div>`);
}
function renderClient(error='') {
  document.title='OnHome · Ваш визит';
  const j=client;
  app.innerHTML=`<main class="guest"><div>${brand}</div><section>
    ${error?`<h2>Визит недоступен</h2><p>${esc(error)}</p>`:`
    <div class="guest-top">${avatar}<div><b>Алексей Орлов</b><span>Ваш мастер</span></div></div>
    <h1>Ваш визит</h1>
    <div class="guest-date">${dateName(date)}</div>
    <strong class="big-time">${hm(j.start)} – ${hm(end(j))}</strong>
    <div class="guest-info">${icon('work')}${esc(j.title)}</div>
    <div class="guest-info">${icon('pin')}Новосибирск, ${esc(j.address)}</div>
    <div class="guest-answer">
    ${j.proposal?`<div class="preview"><b>Мастер предлагает перенос</b><strong>${hm(j.start)} ${icon('arrow',21)} ${hm(j.proposal.time)}</strong><p>${messageFor(j,j.proposal.time)}</p></div>
      ${button('accept','Согласен на '+hm(j.proposal.time),'primary full')}
      ${button('decline','Оставить '+hm(j.start),'light full')}`:`
      ${j.reply?`<div class="answer-note">${j.reply.accepted?'Вы согласовали перенос с '+hm(j.reply.old)+' на '+hm(j.start)+'.':'Вы отклонили перенос. Время визита сохранилось.'}</div>`:''}
      ${j.stage===2?'<h2>Визит завершён</h2>':`
      ${j.stage===1?'<p>Мастер уже в пути.</p>':''}
      ${j.presence?`<div class="answer-note ${j.presence==='yes'?'green':'orange'}">${icon('check')}${j.presence==='yes'?'Вы подтвердили визит':'Вы сообщили, что вас не будет'}</div><p class="hint">Мастер видит ваш ответ.</p>`:'<h2>Вы будете на месте?</h2>'}
      ${j.presence!=='yes'?button('yes',icon('check')+'Буду на месте','primary full'):''}
      ${j.presence!=='no'?button('no','Меня не будет','light full'):''}`}`}
    </div>`}
    </section><div class="hint">OnHome · Страница одного визита</div>
  </main>`;
}
async function refresh() {
  if(busy||polling||document.hidden)return;
  polling=true;
  const d=date;
  try {
    const path=visitPath();
    if(path) {
      const current=await loadVisit(path[1],path[2]);
      if(!busy&&JSON.stringify(current)!==JSON.stringify(client)){client=current;renderClient()}
      return;
    }
    const updated=await loadDay(d);
    if(busy||d!==date||updated.version===state.version)return;
    const changed=updated.jobs.find(j=>getJob(j.id)&&JSON.stringify(j)!==JSON.stringify(getJob(j.id)));
    const replyChanged=changed?.reply&&getJob(changed.id)?.reply?.id!==changed.reply.id;
    state=updated;
    if(dialogState==='share')closeModal();
    if(dialogState==='form')invalidate();
    if(changed)selected=changed.id;
    render();
    toast(changed?`${hm(changed.start)} · ${replyChanged?(changed.reply.accepted?'Перенос согласован':'Перенос отклонён'):status(changed)[2]}`:'Расписание обновлено');
    if(routingKey){await fetchDay(state.jobs,mode);render()}
  }catch(err){
    if(visitPath()&&client&&err.message!=='Failed to fetch'){client=null;renderClient(err.message)}
  } finally {polling=false}
}
async function run(action) {
  if(busy)return;
  busy=true;
  try {await action()}
  catch(err) {
    if(err.message===conflict)closeModal();
    const message=err.message==='Failed to fetch'?'Сервер недоступен. Проверьте подключение.':err.message;
    toast(message);
  } finally {busy=false}
}
async function dispatch(target) {
  const {act,id,value}=target.dataset;
  const j=getJob(id);
  if(visitPath()){
    if(!client)return;
    client=await respond(date,client.id,act,client.proposal?.id);
    renderClient();return;
  }
  switch(act){
    case 'close': return closeModal();
    case 'help': return help();
    case 'demo': return demoDialog();
    case 'reset':return confirmChoice('Вернуть примеры?','Текущие записи за '+dateText(date)+' заменятся тремя выездами. Старые ссылки перестанут работать.','do-reset','Вернуть примеры');
    case 'clear':return confirmChoice('Очистить день?','Все выезды за '+dateText(date)+' будут удалены.','do-clear','Очистить');
    case 'do-reset':case 'do-clear':
      if(act==='do-reset') mode='car';
      zoom=1;
      await save(act==='do-reset'?exampleDay():[],null,act==='do-reset'?'Примеры восстановлены':'День очищен',formVersion);
      if(routingKey){await fetchDay(state.jobs,mode);render()}
      return;
    case 'prev':case 'next':{
      const day=new Date(date+'T12:00');
      day.setDate(day.getDate()+(act==='prev'?-1:1));
      return setDate(stamp(day));
    }
    case 'today':return setDate(today());
    case 'date':return showDate();
    case 'apply-date':if(el('#date-input').reportValidity())return setDate(el('#date-input').value);return;
    case 'mode':{
      const compare=el('#job-form')?.dataset.checked;
      mode=value;render();
      if(el('#form-mode')){el('#form-mode').innerHTML=transport();invalidate();if(compare)await checkForm()}
      if(routingKey){await fetchDay(state.jobs,mode);render()}
      return;
    }
    case 'zoomIn':zoom=Math.min(2.5,zoom+.5);break;
    case 'zoomOut':zoom=Math.max(1,zoom-.5);break;
    case 'center':zoom=1;break;
    case 'select':
      selected=id;render();
      if(target.classList.contains('marker'))el('.chosen').scrollIntoView({block:'nearest',behavior:'smooth'});
      return;
    case 'new':return openForm();
    case 'sample':{
      const e=el('#job-form').elements;
      e.start.value='12:35';e.work.value=60;e.address.value=stops[3][0];e.title.value='Диагностика водонагревателя';
      Array.from(e).forEach(n=>n.setCustomValidity(''));invalidate();return;
    }
    case 'copy-url':case 'copy-all':return copyText((act==='copy-all'?el('#message').textContent+'\n':'')+el('.url-line input').value);
    case 'preset':el('#delay').value=value;return previewDelay();
    case 'more':return actionsMenu(j);
    case 'share':return share(j);
    case 'edit':return openForm(j);
    case 'delay':case 'propose':return proposalForm(j,act==='propose');
    case 'withdraw':return save(state.jobs.map(v=>v.id===id?{...v,proposal:null}:v),id,'Предложение отозвано');
    case 'delete':return confirmChoice('Удалить выезд?',esc(j.title)+' в '+hm(j.start)+'. Ссылка клиента перестанет работать.','do-delete','Удалить',id);
    case 'do-delete':return save(state.jobs.filter(v=>v.id!==id),null,'Выезд удалён',formVersion);
    case 'stage':case 'undo-stage':case 'do-stage':{
      if(act==='stage'&&!j.stage&&(j.presence!=='yes'||j.proposal)){
        return confirmChoice('Отметить выезд?',j.proposal?'Перенос ещё не согласован. Предложение будет отозвано.':j.presence==='no'?'Клиент сообщил, что его не будет.':'Клиент ещё не подтвердил присутствие.','do-stage','Всё равно выехать',id);
      }
      const stage=act==='undo-stage'?0:j.stage+1;
      return save(state.jobs.map(v=>v.id===id?{...v,stage,proposal:null}:v),id,['Выезд в плане','Вы в пути','Выезд завершён'][stage],act==='do-stage'?formVersion:state.version);
    }
    default:return;
  }
  render();
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-act]');
  if(target)run(()=>dispatch(target));
  else if(e.target===modal&&e.clientX){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}
});
document.addEventListener('keydown',e=>{if(e.target.matches('.marker')&&['Enter',' '].includes(e.key)){e.preventDefault();run(()=>dispatch(e.target))}});
modal.addEventListener('input',e=>{
  if(e.target.form?.id==='job-form'){e.target.setCustomValidity('');el('[name=work]').setCustomValidity('');invalidate()}
  if(e.target.form?.id==='delay-form')previewDelay();
});
modal.addEventListener('submit',e=>{e.preventDefault();run(e.target.id==='job-form'?checkForm:submitDelay)});
modal.addEventListener('cancel',()=>{dialogState='';draft=null});
window.addEventListener('storage',refresh);
window.addEventListener('focus',refresh);
window.addEventListener('hashchange',()=>location.reload());
document.addEventListener('visibilitychange',refresh);
async function start(){
  const path=visitPath();
  try{
    if(path){
      date=path[1];client=await loadVisit(date,path[2]);renderClient();
    }else if(location.hash.startsWith('#visit')||location.pathname.startsWith('/visit/')){
      renderClient('Проверьте ссылку на визит.');return;
    }else{
      if(online)routingKey=(await request('config')).routingKey;
      await setDate(date);
    }
    setInterval(refresh,online?1800:3500);
  }catch(e){
    if(path)renderClient(e.message);
    else app.innerHTML=`<main class="guest">${brand}<section><h2>Не удалось открыть расписание</h2><p>Разрешите хранение данных в браузере или проверьте, запущен ли сервер.</p><p>${esc(e.message)}</p></section></main>`;
  }
}
start();
