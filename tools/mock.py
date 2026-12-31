"""Loopback API fixture only. Never calls a model or reads user configuration."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json,threading,time,sys,subprocess,os
from pathlib import Path
root=Path(__file__).resolve().parents[1]
os.chdir(root)
sys.path.insert(0,str(root/'bridge'))
from server import Handler
seen=[]
class Mock(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        kind={'/v1/messages':'anthropic','/v1/responses':'responses','/v1/chat/completions':'chat'}[self.path]
        data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert data['stream'] is False
        if kind=='anthropic':
            assert self.headers['x-api-key']=='fake-game-token' and not self.headers['Authorization']
            assert self.headers['anthropic-version']=='2023-06-01'
            assert data['system'] and data['max_tokens']>0 and len(data['messages'])==1 and data['messages'][0]['role']=='user'
            v=json.loads(data['messages'][0]['content'])
        else:
            assert self.headers['Authorization']=='Bearer fake-game-token' and not self.headers['x-api-key']
            if kind=='responses':
                assert data['store'] is False and data['instructions'] and 'messages' not in data
                v=json.loads(data['input'])
            else:
                assert data['messages'][0]['role']=='system' and data['messages'][1]['role']=='user'
                v=json.loads(data['messages'][1]['content'])
        assert set(v)=={'round','seat','rank','hand','ownDiscards','table','moves','last','glimpse','allowed'}
        assert not any('hand' in p or 'used' in p for p in v['table'])
        assert not v['last'] or set(v['last'])=={'seat','count'}
        assert all(set(m).issubset({'seat','count','move'}) for m in v['moves'])
        m=data['model']

        seat=v['seat']
        if m.startswith('seat'):assert m=='seat'+str(seat) and kind==['','chat','responses','anthropic'][seat]
        if m=='bad':act={'action':'play','cards':[100]}
        elif m=='slow':time.sleep(13);act={'action':'play','cards':[0]}
        elif v['last'] and m=='call':act={'action':'challenge','say':'给我揭开！'}
        else:act={'action':'play','cards':[0],'say':'潮来不等人。'}
        seen.append((m,seat,act['action'],bool(v['last']),kind))
        text=json.dumps(act,ensure_ascii=False)
        reply={'chat':{'choices':[{'message':{'content':text}}]},
               'anthropic':{'content':[{'type':'thinking','thinking':'ignore'},{'type':'text','text':text}]},
               'responses':{'status':'completed','output':[{'type':'reasoning'},{'type':'message','role':'assistant','content':[{'type':'output_text','text':text}]}]}}[kind]
        b=json.dumps(reply).encode()
        self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.end_headers()
        try:self.wfile.write(b)
        except BrokenPipeError:pass
def start(cls):
    srv=ThreadingHTTPServer(('127.0.0.1',0),cls);threading.Thread(target=srv.serve_forever,daemon=True).start();return srv
if __name__=='__main__':
    mock=start(Mock)
    env=dict(os.environ,FOG_TEST_PORT=str(mock.server_port),FOG_TEST_FRAME=str(root/'qa/mac.png'))
    if 'mac' in sys.argv:
        subprocess.run([root/'雾港夜局.app/Contents/MacOS/Harbour','--check'],env=env,check=True,timeout=40)
        assert [x[-1] for x in seen]==['chat','responses','anthropic']
    else:
        srv=start(Handler)
        env['URL']='http://127.0.0.1:%s/'%srv.server_port
        subprocess.run(['node','tools/live.cjs'],env=env,check=True,timeout=155)
        for a in [('seat1',1,'play',True),('seat2',2,'play',True),('seat3',3,'play',True),('call',1,'challenge',True),('bad',1,'play',True)]:
            assert a in [x[:4] for x in seen],(a,seen)
    print('Mock turns passed:',seen)
