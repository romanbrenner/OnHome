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
  if(needsCall(j))return pill(['orange','phone','Просит перезвонить']);
  return '';
}
function contactRow(j,id) {
  const phone=phoneNumber(j.phone);
  if(!phone)return button('contact',icon('phone',15)+'Добавить телефон','add-phone bare',id);
  return `<span class="phone-row">
    <a data-act="tel" href="tel:${phone}" title="Позвонить клиенту">${icon('phone',15)}${prettyPhone(phone)}</a>
    ${ib('copy-phone','copy','Скопировать номер',id)}
  </span>`;
}
function phoneField(phone='',required=false,title='Телефон для звонка') {
  return `<label>${required?title:'Телефон клиента <span class="optional">· необязательно</span>'}
    <input type="tel" maxlength="24" autocomplete="off" name="phone" ${required?'required':''} placeholder="+7 (___) ___-__-__" value="${esc(phone?prettyPhone(phone):'')}"></label>`;
}
function readPhone(input) {
  const phone=phoneNumber(input.value);
  input.setCustomValidity(phone===null||(!phone&&input.required)?'Введите номер с кодом страны, например +7 (000) 555-01-32.':'');
  return phone;
}
function editContact(j) {
  formVersion=state.version;
  draft=j;
  show(j.phone?'Телефон клиента':'Добавить телефон',`<form id="contact-form">${phoneField(j.phone)}
    <p class="hint">Номер виден в кабинете мастера. На странице клиента он скрыт.</p>
    <div class="buttons">${button('close','Отмена','light')}<button class="primary" type="submit">Сохранить</button></div></form>`,'contact');
  el('#contact-form input').focus();
}
async function saveContact() {
  const input=el('#contact-form input'),phone=readPhone(input);
  if(!input.reportValidity())return;
  await save(state.jobs.map(j=>j.id===draft.id?{...j,phone}:j),draft.id,'Контакт обновлён',formVersion);
}
function visitCard(j,i,legToNext) {
  const active=selected===j.id,id=`data-id="${j.id}"`;
  const link=button('share',icon('send',17)+'Сообщение','bare link',id+' title="Сообщение клиенту" aria-label="Сообщение клиенту"');
  const stage=j.stage===1?pill(['purple','nav','В пути']):j.stage===2?pill(['green','check','Завершён']):'';
  const waiting=needsCall(j),contact=phoneNumber(j.phone);
  const callback=waiting?`<div class="callback-note"><b>${j.proposal?'Ждём подтверждения нового времени':'Время уточняется'}</b>
    <p>${j.proposal?'Клиент видит предложение на странице визита.':'Позвоните клиенту, чтобы выбрать другое время.'}</p></div>`:'';
  const actions=active?`<div class="card-actions">
    ${waiting?(contact?`<a class="dark small" data-act="tel" href="tel:${contact}">${icon('phone',16)}Позвонить</a>`:'')
      +button('propose',j.proposal?'Изменить время':'Предложить время','light small',id):
      (j.stage<2?button('stage',icon(j.stage?'check':'nav',17)+(j.stage?'Завершить':'Выехать'),'dark small',id):'')
      +(legToNext&&j.stage<2?button('delay',icon('delay',18)+'Задерживаюсь','light small',id):'')}
    ${link}</div>`:'';
  return `<div class="entry ${active?'chosen':''}" data-id="${j.id}">
    <div class="time ${waiting?'unsettled':''}">${waiting?'<small>Было</small>':''}<b>${hm(j.start)}</b><span>${hm(end(j))}</span></div>
    <div class="rail"><span>${i+1}</span></div>
    <article class="card" data-act="select" ${id}>
      <div class="job-title">${button('select',esc(j.title),'name',id+' aria-expanded="'+active+'"')}${ib('more','dots','Действия с выездом',id)}</div>
      <div class="contact-line"><div class="address">${icon('pin',17)}${esc(j.address)}</div>${contactRow(j,id)}</div>
      <div class="tags">${stage}${!waiting&&!j.proposal?pill(status(j)):''}${replyTag(j)}${!active?link:''}</div>${callback}${actions}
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
    <p><b>2. Отправьте приглашение</b>В заявке на 10:30 выберите «Сообщение» → «Отправить клиенту». В деморежиме перейдите во «Входящие клиента», откройте визит и нажмите «Буду на месте».</p>
    <p><b>3. Запросите звонок</b>У первого выезда выберите «Задерживаюсь» и отправьте предложение на 10:45. На странице клиента нажмите «Попросить мастера перезвонить».</p>
    <p><b>4. Согласуйте время</b>В кабинете мастера появится просьба позвонить. После разговора предложите 16:30 и подтвердите новое время на прежней странице клиента.</p>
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
    ${phoneField(job?.phone)}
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
  const phone=readPhone(e.phone);
  if(!form.reportValidity())return;
  const job={...draft,start:minutes(e.start.value),work:Number(e.work.value),address:e.address.value.trim(),title:e.title.value.trim(),phone};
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
  if(form!==el('#job-form')||job.start!==minutes(e.start.value)||job.work!==Number(e.work.value)||job.address!==e.address.value.trim()||job.title!==e.title.value.trim()||phone!==phoneNumber(e.phone.value)||inputStamp!==JSON.stringify([job,mode,state.version]))return;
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
      ${opt('share','send','Сообщение клиенту')}
      ${opt('contact','phone',j.phone?'Изменить телефон':'Добавить телефон')}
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
      ${direct?`<label>Предложить время<input type="time" required id="new-time" value="${to.proposal?hm(to.proposal.time):needsCall(to)?'':hm(to.start)}"></label>`:`<label>На сколько минут задержитесь?<input id="delay" type="number" inputmode="numeric" value="15" min="1" max="1439" required></label>
        <div class="presets">${[10,15,20,30,60].map(n=>button('preset','+'+n,'light small',`data-value="${n}"`)).join('')}</div>`}
      <div id="preview"></div>
      ${recipient(to)}
      <p class="hint">Время в расписании изменится после согласия клиента.</p>
      ${sendButton()}
    </form>`,'delay');
  previewDelay();
}
function messageFor(j,t) {
  return noticeText(date,{...j,proposal:{time:t}});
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
function recipient(j) {
  const live=useSms(j);
  return `<div class="recipient">${j.phone?`<b>${icon('phone',16)} ${esc(prettyPhone(j.phone))}</b>`:phoneField('',true,'Телефон клиента')}
    <div class="hint">${live?'SMS на номер клиента · по тарифу оператора':!j.phone&&smsEnabled?'После сохранения номера проверьте способ отправки.':'Демо · Сообщение появится во входящих клиента в OnHome. SMS не отправляется.'}</div>
    ${live&&!operatorKey?'<label>Код мастера<input type="password" name="operator" required autocomplete="off"></label>':''}</div>`;
}
const sendButton=()=>`<button type="submit" class="primary full">${icon('send',19)}Отправить клиенту</button>`;
function share(j) {
  formVersion=state.version;
  draft=j;
  const url=sendUrl(date,j),msg=noticeText(date,j);
  show('Сообщение клиенту',`<p>${esc(j.title)} · ${hm(j.start)}</p>
    <form id="send-form">
      ${recipient(j)}
      <div class="preview" id="message">${esc(msg)}</div>
      <p class="hint">Ссылка на визит добавится автоматически.</p>
      ${sendButton()}
      <details class="manual"><summary>Скопировать ссылку вручную</summary>
      <div class="url-line"><input readonly aria-label="Ссылка на визит" value="${esc(url)}">${ib('copy-url','copy','Скопировать ссылку')}</div>
      ${button('copy-all',icon('copy',17)+'Скопировать текст со ссылкой','light full')}</details>
    </form>`,'share');
}
async function submitDelay() {
  const {to,time}=draft;
  if(time==null)return;
  return sendVisit(to,el('#delay-form'),time);
}
async function sendVisit(j,form,time=null) {
  const phone=form.elements.phone?readPhone(form.elements.phone):j.phone;
  if(!form.reportValidity())return;
  if(formVersion!==state.version)throw Error(conflict);
  const updated={...j,phone};
  if(time!=null) {
    updated.proposal={id:uid(),time};
    updated.reply=needsCall(j)?j.reply:null;
  }
  const secret=useSms(j)?form.elements.operator?.value||operatorKey:'';
  const btn=form.querySelector('[type=submit]');
  btn.disabled=true;
  btn.textContent='Отправляем…';
  try {
    if(time!=null||j.phone!==phone) {
      await save(state.jobs.map(v=>v.id===j.id?updated:v),j.id,null,formVersion);
      if(useSms(updated)&&!useSms(j)){share(updated);return}
    }
    const result=await deliver(date,updated,state.version,secret);
    const live=result.mode==='sms';
    if(live)operatorKey=secret;
    show(live?'SMS принято к отправке':'Сообщение отправлено',`
      <div class="answer-note green">${icon('check')}${esc(prettyPhone(phone))}</div>
      <p>${live?'Сервис принял SMS со ссылкой на визит. Доставка ещё не подтверждена.':'Демо · Сообщение со ссылкой появилось во входящих клиента в OnHome. Настоящее SMS не отправлялось.'}</p>
      <div class="option-list">${button('close','Готово','primary')}
        ${live?'':`<a class="light" href="${esc(inboxUrl(date,j.id))}" target="_blank" rel="noopener">Входящие клиента ${icon('open',17)}</a>`}
      </div>`,'share');
  } catch(err) {
    operatorKey='';
    if(err.message!==conflict&&getJob(j.id)){
      share(getJob(j.id));
      const warning=document.createElement('p');
      warning.className='negative';
      warning.textContent=(time!=null&&getJob(j.id).proposal?.id===updated.proposal.id?'Новое время видно на странице визита. ':'')+err.message;
      el('#send-form').prepend(warning);
    }
    throw err;
  }
}
async function copyText(value,notice='Скопировано') {
  try {await navigator.clipboard.writeText(value)}
  catch {
    const text=document.createElement('textarea');
    text.value=value;(modal.open?modal:document.body).append(text);text.select();
    const copied=document.execCommand('copy');text.remove();
    if(!copied){toast('Не удалось скопировать. Выделите текст вручную.');return false}
  }
  toast(notice);return true;
}
function confirmChoice(title,text,act,label,id='') {
  formVersion=state.version;
  show(title,`<p>${text}</p><div class="buttons">${button('close','Отмена','light')}${button(act,label,'primary',`data-id="${id}"`)}</div>`);
}
function guestActions(j) {
  if(j.stage===2)return '<h2>Визит завершён</h2>';
  if(j.proposal){
    const time=hm(j.proposal.time);
    return `<div class="preview"><b>${needsCall(j)?'Мастер предлагает другое время':'Мастер предлагает перенос'}</b>
      <strong>${needsCall(j)?'':hm(j.start)+' '+icon('arrow',21)+' '}${time}</strong>
      <p>${needsCall(j)?'Подтвердите время, если оно вам подходит.':j.proposal.time>j.start?'Мастер задерживается. Получится встретиться позже?':'Получится встретиться раньше?'}</p></div>
      ${button('accept','Подтвердить '+time,'primary full')}
      <form id="callback-form">
        <p>Нет возможности перенести визит?</p>
        ${j.hasPhone?'':phoneField('',true)}
        <button class="light full" type="submit">${icon('phone',18)}Попросить мастера перезвонить</button>
      </form>`;
  }
  if(needsCall(j))return `<div class="answer-note green">${icon('check')}Мастер видит просьбу перезвонить</div>
    <p class="hint">Дождитесь звонка. Новое время появится на этой странице, когда мастер его предложит.</p>`;
  return `${j.reply?.accepted?`<div class="answer-note">Вы согласовали перенос с ${hm(j.reply.old)} на ${hm(j.start)}.</div>`:''}
    ${j.stage===1?'<p>Мастер уже в пути.</p>':''}
    ${j.presence?`<div class="answer-note ${j.presence==='yes'?'green':'orange'}">${icon('check')}${j.presence==='yes'?'Вы подтвердили визит':'Вы сообщили, что вас не будет'}</div><p class="hint">Мастер видит ваш ответ.</p>`:'<h2>Вы будете на месте?</h2>'}
    ${j.presence!=='yes'?button('yes',icon('check')+'Буду на месте','primary full'):''}
    ${j.presence!=='no'?button('no','Меня не будет','light full'):''}`;
}
async function requestCallback(form) {
  const phone=form.elements.phone;
  const contact=phone?readPhone(phone):'';
  if(!form.reportValidity())return;
  client=await respond(date,client.id,'decline',client.proposal.id,contact);
  renderClient();
}
function renderInbox(j) {
  document.title='OnHome · Входящие';
  app.innerHTML=`<main class="guest inbox"><div>${brand}</div><section>
    <div class="guest-date">Демо · Сообщения клиента</div>
    <h1>Входящие</h1>
    ${j.message?`<div class="bubble"><b>${icon('send',17)} Сообщение от мастера</b><p>${esc(j.message)}</p>
      <a class="primary full" href="${esc(clientUrl(date,j.id))}">Открыть визит ${icon('arrow',18)}</a></div>`:'<p>Пока нет сообщений.</p>'}
    </section><div class="hint">OnHome · Демонстрация отправки</div></main>`;
}
function renderClient(error='') {
  if(!error&&inInbox())return renderInbox(client);
  document.title='OnHome · Ваш визит';
  const j=client;
  app.innerHTML=`<main class="guest"><div>${brand}</div><section>
    ${error?`<h2>Визит недоступен</h2><p>${esc(error)}</p>`:`
    <div class="guest-top">${avatar}<div><b>Алексей Орлов</b><span>Ваш мастер</span></div></div>
    <h1>Ваш визит</h1>
    <div class="guest-date">${dateName(date)}</div>
    ${j.proposal||needsCall(j)?`<strong class="to-confirm">Время уточняется</strong>`:`<strong class="big-time">${hm(j.start)} – ${hm(end(j))}</strong>`}
    <div class="guest-info">${icon('work')}${esc(j.title)}</div>
    <div class="guest-info">${icon('pin')}Новосибирск, ${esc(j.address)}</div>
    <div class="guest-answer">${guestActions(j)}</div>`}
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
    toast(changed?`${hm(changed.start)} · ${replyChanged?(changed.reply.accepted?'Перенос согласован':'Клиент просит перезвонить'):status(changed)[2]}`:'Расписание обновлено');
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
      e.phone.value='+7 (000) 555-01-54';
      Array.from(e).forEach(n=>n.setCustomValidity(''));invalidate();return;
    }
    case 'contact':return editContact(j);
    case 'copy-phone':{
      if(await copyText(j.phone,'Номер скопирован')) {
        target.innerHTML=icon('check',18);target.classList.add('copied');
        setTimeout(()=>{target.innerHTML=icon('copy');target.classList.remove('copied')},1800);
      }
      return;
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
      if(needsCall(j)&&j.stage===0)throw Error('Сначала согласуйте время с клиентом.');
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
document.addEventListener('input',e=>{if(e.target.name==='phone')e.target.setCustomValidity('')});
modal.addEventListener('submit',e=>{e.preventDefault();run(e.target.id==='job-form'?checkForm:e.target.id==='contact-form'?saveContact:e.target.id==='send-form'?()=>sendVisit(draft,e.target):submitDelay)});
app.addEventListener('submit',e=>{if(e.target.id==='callback-form'){e.preventDefault();run(()=>requestCallback(e.target))}});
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
      if(online){
        const config=await request('config');
        routingKey=config.routingKey;
        smsEnabled=config.smsEnabled;
        publicOrigin=config.publicOrigin;
      }
      await setDate(date);
    }
    setInterval(refresh,online?1800:3500);
  }catch(e){
    if(path)renderClient(e.message);
    else app.innerHTML=`<main class="guest">${brand}<section><h2>Не удалось открыть расписание</h2><p>Разрешите хранение данных в браузере или проверьте, запущен ли сервер.</p><p>${esc(e.message)}</p></section></main>`;
  }
}
start();
