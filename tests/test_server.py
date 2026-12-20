import http.client
import json
import sqlite3
import threading
import unittest

import server


def job(idx, start):
    return dict(id=str(idx)*32, title='Работа', address='Адрес '+str(idx), start=start, work=60,
                stage=0,presence=None,proposal=None,reply=None)


class DemoTest(unittest.TestCase):
    def setUp(self):
        srv=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        srv.db=sqlite3.connect(':memory:',check_same_thread=False)
        server.init_db(srv.db)
        self.port=srv.server_port
        self.addCleanup(srv.db.close)
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        self.day='/api/day/2026-12-20'
        self.visit='/api/visit/2026-12-20/'+'2'*32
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
        self.assertEqual(item,self.doc['jobs'][1])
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
            self.req(self.visit,data={'action':decision,'proposalId':token})
            self.req(self.visit,data={'action':'accept','proposalId':token},status=409)
        jobs=self.req(self.day,self.master)[0]['jobs']
        self.assertEqual([j['start'] for j in jobs],[540,645,840])
        self.assertEqual(jobs[1]['work'],60)

    def test_bad_edits_and_revocation(self):
        for field,value in [('start',645),('work',0),('work',1.2),('address','  ')]:
            doc=self.req(self.day,self.master)[0]
            doc['jobs'][1][field]=value
            self.req(self.day,self.master,doc,409)
        self.doc['jobs']=[]
        self.req(self.day,self.master,self.doc)
        self.req(self.visit,status=404)
