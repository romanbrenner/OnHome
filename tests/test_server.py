import http.client
import json
import sqlite3
import threading
import unittest
import os
from unittest.mock import patch, Mock
from urllib.parse import parse_qs

import server


def job(idx, start):
    return dict(id=str(idx)*32, title='Работа', address='Адрес '+str(idx), start=start, work=60,
                stage=0,presence=None,proposal=None,reply=None)


class DemoTest(unittest.TestCase):
    def setUp(self):
        srv=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        self.srv=srv
        srv.db=sqlite3.connect(':memory:',check_same_thread=False)
        server.init_db(srv.db)
        self.port=srv.server_port
        self.addCleanup(srv.db.close)
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        self.day='/api/day/2026-12-20'
        self.visit='/api/visit/2026-12-20/'+'2'*32
        self.send=self.visit.replace('/visit/','/send/')
        self.master=self.req('/api/config')[1]
        data={'version':0,'jobs':[job(1,540),job(2,630),job(3,840)]}
        self.doc=self.req(self.day,self.master,data)[0]

    def req(self,path,session='',data=None,status=200):
        c=http.client.HTTPConnection('127.0.0.1',self.port,timeout=3)
        c.request('POST' if data is not None else 'GET',path,json.dumps(data).encode() if data is not None else None,
                  {'Content-Type':'application/json','Cookie':session})
        r=c.getresponse()
        body=json.loads(r.read())
        c.close()
        self.assertEqual(status,r.status,body)
        return body,r.getheader('Set-Cookie','').split(';')[0]

    def test_scope_and_presence(self):
        item=self.req(self.visit)[0]
        self.assertEqual(item,{**self.doc['jobs'][1],'hasPhone':False})
        self.assertNotIn('jobs',item)
        self.req(self.day,status=403)
        other=self.req('/api/config')[1]
        self.assertEqual(self.req(self.day,other)[0]['jobs'],[])
        self.req(self.visit,data={'action':'no'})
        self.assertEqual(self.req(self.day,self.master)[0]['jobs'][1]['presence'],'no')
        self.req(self.day,self.master,self.doc,409)
        self.req(self.visit,data={'action':'yes'})
        self.assertEqual(self.req(self.visit)[0]['presence'],'yes')

    def test_consent(self):
        for decision in ['decline','accept']:
            token=('a' if decision=='decline' else 'b')*32
            doc=self.req(self.day,self.master)[0]
            doc['jobs'][1]['proposal']={'id':token,'time':645}
            self.req(self.day,self.master,doc)
            self.assertEqual(self.req(self.visit)[0]['start'],630)
            self.req(self.visit,data={'action':'accept','proposalId':'obsolete'},status=409)
            self.req(self.visit,data={'action':decision,'proposalId':token,'contact':'+70005550132'})
            self.req(self.visit,data={'action':'accept','proposalId':token},status=409)
        jobs=self.req(self.day,self.master)[0]['jobs']
        self.assertEqual([j['start'] for j in jobs],[540,645,840])
        self.assertEqual(jobs[1]['work'],60)

    def test_request_callback(self):
        j=self.doc['jobs'][1]
        j['proposal']={'id':'e'*32,'time':645}
        self.req(self.day,self.master,self.doc)
        reply={'action':'decline','proposalId':'e'*32,'comment':' После 16:00 '}
        self.req(self.visit,data=reply,status=409)
        result=self.req(self.visit,data={**reply,'contact':'+70005550132'})[0]
        self.assertNotIn('phone',result)
        self.assertTrue(result['hasPhone'])
        self.assertNotIn('comment',result['reply'])
        self.assertEqual(result['start'],630)
        self.assertIsNone(result['presence'])
        self.req(self.visit,data={'action':'yes'},status=409)
        doc=self.req(self.day,self.master)[0]
        self.assertEqual(doc['jobs'][1]['phone'],'+70005550132')
        doc['jobs'][1]['proposal']={'id':'d'*32,'time':990}
        self.req(self.day,self.master,doc)
        self.req(self.visit,data={'action':'accept','proposalId':'e'*32},status=409)
        self.req(self.visit,data={'action':'accept','proposalId':'d'*32})
        self.assertEqual(self.req(self.visit)[0]['start'],990)
        self.assertNotIn('phone',self.req(self.visit)[0])

    def test_existing_phone_stays_private_and_callback_blocks_departure(self):
        j=self.doc['jobs'][1]
        j['phone']='+70005550132'
        j['proposal']={'id':'e'*32,'time':645}
        self.req(self.day,self.master,self.doc)
        guest=self.req(self.visit)[0]
        self.assertTrue(guest['hasPhone'])
        self.assertNotIn('phone',guest)
        reply={'action':'decline','proposalId':'e'*32,'contact':'+70005550121'}
        self.req(self.visit,data=reply)
        doc=self.req(self.day,self.master)[0]
        self.assertEqual(doc['jobs'][1]['phone'],'+70005550132')
        doc['jobs'][1]['stage']=1
        self.req(self.day,self.master,doc,409)
        doc['jobs'][1].update(stage=0,phone='+123')
        self.req(self.day,self.master,doc,409)

    def test_inbox(self):
        body={'version':1,'mode':'demo'}
        self.req(self.send,data=body,status=403)
        self.req(self.send,self.master,body,409)
        self.doc['jobs'][1]['phone']='+70005550132'
        self.req(self.day,self.master,self.doc)
        self.req(self.send,self.master,body,409)
        body['version']=2
        other=self.req('/api/config')[1]
        self.req(self.send,other,body,404)
        self.assertEqual(self.req(self.send,self.master,body)[0],{'mode':'demo'})
        visit=self.req(self.visit)[0]
        self.assertIn('10:30',visit['message'])
        self.assertNotIn('phone',visit)
        self.assertNotIn('message',self.req(self.visit.replace('2'*32,'1'*32))[0])
        doc=self.req(self.day,self.master)[0]
        doc['jobs'][1]['proposal']={'id':'a'*32,'time':645}
        self.req(self.day,self.master,doc)
        self.req(self.send,self.master,{**body,'version':3})
        self.assertIn('10:45',self.req(self.visit)[0]['message'])
        doc=self.req(self.day,self.master)[0]
        doc['jobs'][1]['phone']=''
        self.req(self.day,self.master,doc)
        self.assertNotIn('message',self.req(self.visit)[0])

    @patch.dict(os.environ,ONHOME_SMS_API_ID='dummy',ONHOME_MASTER_CODE='local-code-for-test',ONHOME_PUBLIC_URL='https://onhome.example')
    @patch('delivery.http.client.HTTPSConnection')
    def test_sms(self,conn):
        self.srv.gateway=server.SmsGateway()
        config=self.req('/api/config',self.master)[0]
        self.assertTrue(config['smsEnabled'])
        self.assertNotIn('dummy',str(config))
        self.doc['jobs'][1]['phone']='+79990000001'
        self.req(self.day,self.master,self.doc)
        payload={'mode':'sms','version':2,'secret':'local-code-for-test','phone':'+79990000002','text':'ignored'}
        self.req(self.send,self.master,{**payload,'secret':'wrong'},409)
        self.req(self.send,self.master,{**payload,'mode':'demo'},409)
        conn.assert_not_called()
        conn.return_value.getresponse.return_value=Mock(status=200,read=lambda _: b'{"status":"OK","sms":{"79990000001":{"status":"OK","sms_id":"123"}}}')
        self.assertEqual(self.req(self.send,self.master,payload)[0],{'mode':'sms'})
        method,path,body,_=conn.return_value.request.call_args.args
        self.assertEqual((method,path),('POST','/sms/send'))
        fields=parse_qs(body)
        self.assertEqual(fields['to'],['79990000001'])
        self.assertIn('https://onhome.example/visit/2026-12-20/'+'2'*32,fields['msg'][0])
        self.assertNotIn('ignored',body)
        self.req(self.send,self.master,payload,409)
        self.assertEqual(conn.call_count,1)
        self.assertNotIn('message',self.req(self.visit)[0])
        conn.return_value.getresponse.return_value=Mock(status=200,read=lambda _:b'{"status":"OK","sms":{"79990000001":{"status":"ERROR"}}}')
        self.srv.gateway=server.SmsGateway()
        self.req(self.send,self.master,payload,409)

    def test_bad_edits_and_revocation(self):
        for field,value in [('start',645),('work',0),('work',1.2),('address','  ')]:
            doc=self.req(self.day,self.master)[0]
            doc['jobs'][1][field]=value
            self.req(self.day,self.master,doc,409)
        self.doc['jobs']=[]
        self.req(self.day,self.master,self.doc)
        self.req(self.visit,status=404)
