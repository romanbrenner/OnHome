"""Small optional OnHome demo server, Python 3.10+ standard library only."""
import argparse
import datetime
import json
import os
import re
import secrets
import sqlite3
import threading
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from delivery import SmsGateway, notice

ROOT = Path(__file__).resolve().parent
TOKEN = re.compile('[a-f0-9]{32}')
VISIT = re.compile(r'/visit/(\d{4}-\d\d-\d\d)/([a-f0-9]{32})')
SEND = re.compile(r'/api/send/(\d{4}-\d\d-\d\d)/([a-f0-9]{32})')
CONFLICT = 'Расписание изменилось. Проверьте обновлённые данные.'
LOCK = threading.Lock()


def valid_phone(value):
    return (isinstance(value,str) and re.fullmatch(r'\+[1-9][0-9]{7,14}',value)
            and (not value.startswith('+7') or len(value)==12))


def valid_job(j):
    if not isinstance(j, dict) or set(j)-{'phone'} != {'id','title','address','start','work','presence','stage','proposal','reply'}:
        return False
    if j.get('phone','')!='' and not valid_phone(j['phone']):
        return False
    if not (isinstance(j['id'], str) and TOKEN.fullmatch(j['id'])):
        return False
    if not all(isinstance(j[k],str) and 0 < len(j[k].strip()) <= n for k,n in [('address',160),('title',100)]):
        return False
    if not all(type(j[k]) is int for k in ('start','work','stage')):
        return False
    if not (j['start'] >= 0 and j['work'] > 0 and j['start']+j['work'] <= 1440 and j['stage'] in (0,1,2) and j['presence'] in ('yes','no',None)):
        return False
    p = j['proposal']
    return p is None or (isinstance(p,dict) and set(p)=={'id','time'} and
        isinstance(p['id'],str) and TOKEN.fullmatch(p['id']) and type(p['time']) is int
        and 0<=p['time']<=1440-j['work'] and p['time']!=j['start'])


def master_update(doc, data):
    if data.get('version') != doc['version']:
        raise ValueError(CONFLICT)
    old = {j['id']:j for j in doc['jobs']}
    jobs = data.get('jobs')
    if not isinstance(jobs,list) or len(jobs)>500 or not all(valid_job(j) for j in jobs):
        raise ValueError('Проверьте поля и время визита.')
    if len({j['id'] for j in jobs})!=len(jobs):
        raise ValueError('Повторяющийся выезд.')
    for j in jobs:
        before = old.get(j['id'])
        if before and j['start'] != before['start']:
            raise ValueError('Нужно согласие клиента.')
        if before and before['address']==j['address']:
            j['presence']=before['presence']
        elif before:
            j['presence']=None
        if before and 'phone' in before and 'phone' not in j:
            j['phone']=before['phone']
        prior=before and before['reply']
        pending_call=prior and not prior['accepted']
        if pending_call and j['stage']!=0 and before['stage']==0:
            raise ValueError('Сначала согласуйте время с клиентом.')
        j['reply']=prior if pending_call or not j['proposal'] else None
    if 'messages' in doc:
        doc['messages']={j['id']:doc['messages'][j['id']] for j in jobs
                         if j['id'] in doc['messages'] and j.get('phone')==old[j['id']].get('phone')}
    doc['jobs']=jobs


def answer(j, data):
    action = data.get('action')
    if action in ('yes','no'):
        if j['proposal'] or (j['reply'] and not j['reply']['accepted']) or j['stage']==2:
            raise ValueError('Статус визита изменился. Обновите страницу.')
        j['presence']=action
        return
    proposal = j['proposal']
    if not proposal or proposal['id']!=data.get('proposalId') or action not in ('accept','decline'):
        raise ValueError('Предложение изменилось. Обновите страницу.')
    reply={**proposal,'old':j['start'],'accepted':action=='accept'}
    if action=='accept':
        j.update(start=proposal['time'],presence='yes')
    else:
        if not j.get('phone'):
            contact=data.get('contact','')
            if not valid_phone(contact):
                raise ValueError('Укажите телефон для звонка.')
            j['phone']=contact
        j['presence']=None
    j['reply']=reply
    j['proposal']=None


def init_db(db):
    db.executescript('''
    CREATE TABLE IF NOT EXISTS days (
        owner TEXT, date TEXT, content TEXT, PRIMARY KEY(owner,date));
    CREATE TABLE IF NOT EXISTS visits (
        id TEXT PRIMARY KEY, owner TEXT, date TEXT);
    ''')


def load_day(db,owner,date):
    row=db.execute('SELECT content FROM days WHERE owner=? AND date=?',(owner,date)).fetchone()
    doc=json.loads(row[0]) if row else {'jobs':[],'version':0}
    for j in doc['jobs']:
        if j.get('reply'):
            j['reply'].pop('comment',None)
    return doc


def send_message(db,owner,date,token,data,gateway):
    # Snapshot the saved job under the DB lock. Only the provider call can block on the network.
    with LOCK, db:
        doc=load_day(db,owner,date)
        job=next((j for j in doc['jobs'] if j['id']==token),None)
        if not job:
            raise LookupError
        if data.get('version')!=doc['version']:
            raise ValueError(CONFLICT)
        number=job.get('phone')
        if not valid_phone(number):
            raise ValueError('Добавьте телефон клиента.')
        live=gateway is not None and not number.startswith('+7000')
        if data.get('mode')!=('sms' if live else 'demo'):
            raise ValueError('Способ отправки изменился. Обновите страницу.')
        text=notice(date,job)
        if not live:
            doc.setdefault('messages',{})[token]=text
            db.execute('UPDATE days SET content=? WHERE owner=? AND date=?',(json.dumps(doc),owner,date))
            return {'mode':'demo'}
    gateway.send(data.get('secret'),number,text+'\n'+gateway.origin+'/visit/'+date+'/'+token)
    return {'mode':'sms'}


def process(db, owner, path, data):
    guest = VISIT.fullmatch(path)
    if guest:
        date, token=guest.groups()
        record=db.execute('SELECT owner FROM visits WHERE id=? AND date=?',(token,date)).fetchone()
        if not record:
            raise LookupError
        owner=record[0]
    elif re.fullmatch(r'/day/\d{4}-\d\d-\d\d',path):
        date=path[5:]
        datetime.date.fromisoformat(date)
    else:
        raise LookupError
    doc=load_day(db,owner,date)
    if guest:
        result=next((j for j in doc['jobs'] if j['id']==token),None)
        if result is None:
            raise LookupError
        if data is not None:
            answer(result,data)
        # A visit link never exposes the master's saved contact number.
        result={**result,'hasPhone':bool(result.get('phone'))}
        result.pop('phone',None)
        if token in doc.get('messages',{}):
            result['message']=doc['messages'][token]
    else:
        result=doc
        if data is not None:
            master_update(doc,data)
            db.execute('DELETE FROM visits WHERE owner=? AND date=?',(owner,date))
            db.executemany('INSERT INTO visits VALUES (?,?,?)',((j['id'],owner,date) for j in doc['jobs']))
    if data is not None:
        doc['version']+=1
        db.execute('INSERT OR REPLACE INTO days VALUES (?,?,?)',(owner,date,json.dumps(doc)))
    return result


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass  # Keep private visit URLs out of terminal logs.

    def output(self,status,body,cookie=None):
        html=isinstance(body,bytes)
        if not html:
            body=json.dumps(body,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-type',('text/html' if html else 'application/json')+'; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        if cookie:
            self.send_header('Set-Cookie',f'oh_master={cookie}; HttpOnly; SameSite=Strict; Path=/api/; Max-Age=2592000')
        self.end_headers()
        self.wfile.write(body)

    def serve(self,post):
        path=urlsplit(self.path).path
        if not post and (path=='/' or VISIT.fullmatch(path)):
            return self.output(200,(ROOT/'OnHome.html').read_bytes())
        if not path.startswith('/api/'):
            return self.output(404,{'error':'Страница не найдена.'})
        cookies=SimpleCookie(self.headers.get('Cookie',''))
        token=cookies.get('oh_master')
        owner=token.value if token and TOKEN.fullmatch(token.value) else None
        local=self.client_address[0]=='127.0.0.1' and self.headers.get('Host','').split(':')[0] in ('localhost','127.0.0.1')
        gateway=getattr(self.server,'gateway',None) if local else None
        if not post and path=='/api/config':
            return self.output(200,{'routingKey':os.getenv('ONHOME_MAPS_KEY',''),'smsEnabled':bool(gateway),
                                    'publicOrigin':gateway.origin if gateway else ''},owner or secrets.token_hex(16))
        if path.startswith(('/api/day/','/api/send/')) and not owner:
            return self.output(403,{'error':'Откройте кабинет в браузере с включёнными cookie.'})
        data=None
        try:
            if post:
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<=512000 or self.headers.get_content_type()!='application/json':
                    return self.output(400,{'error':'Недопустимый формат запроса.'})
                data=json.loads(self.rfile.read(size))
                if not isinstance(data,dict):
                    raise ValueError('Ожидается объект.')
                send=SEND.fullmatch(path)
                if send:
                    return self.output(200,send_message(self.server.db,owner,*send.groups(),data,gateway))
            with LOCK, self.server.db as db:
                result=process(db,owner,path[4:],data)
            self.output(200,result)
        except LookupError:
            self.output(404,{'error':'Визит не найден. Попросите мастера проверить ссылку.'})
        except (ValueError,TypeError,sqlite3.IntegrityError) as err:
            self.output(409,{'error':str(err) if isinstance(err,ValueError) else 'Не удалось сохранить запись.'})

    def do_GET(self):
        self.serve(False)

    def do_POST(self):
        self.serve(True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--host',default='127.0.0.1')
    parser.add_argument('--port',type=int,default=8790)
    parser.add_argument('--memory',action='store_true')
    parser.add_argument('--sms',action='store_true',help='Enable SMS.ru for the local master')
    args=parser.parse_args()
    if args.sms and args.host!='127.0.0.1':
        parser.error('Для SMS оставьте кабинет мастера на 127.0.0.1.')
    try:
        gateway=SmsGateway() if args.sms else None
    except ValueError as exc:
        parser.error(str(exc))
    with ThreadingHTTPServer((args.host,args.port),Handler) as server:
        server.gateway=gateway
        server.db=sqlite3.connect(':memory:' if args.memory else ROOT/'OnHome.sqlite3',check_same_thread=False)
        init_db(server.db)
        print(f'OnHome   http://{args.host}:{args.port}/    Ctrl+C to stop',flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            server.db.close()


if __name__=='__main__':
    main()
