"""Local-only host for the Nova Web export. No third-party packages or stored keys."""
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit
import json,http.client,sys,webbrowser,ssl,pathlib,os,threading

ROOT=pathlib.Path(__file__).resolve().parents[1]/'game'
files={'/social.js':'text/javascript','/badge.png':'image/png','/index.html':'text/html; charset=utf-8','/game.css':'text/css; charset=utf-8','/runtime.js':'text/javascript','/port.js':'text/javascript','/protocol.js':'text/javascript','/game.js':'text/javascript'}
for name in ('faces.png','plates.png','settings.png','portraits.png','logbook.png','insignia.png'):files['/'+name]='image/png'
for file in ROOT.glob('asset*.jpg'):files['/'+file.name]='image/jpeg'
def forward(call):
    kind=call['protocol']
    path={'anthropic':'/messages','chat':'/chat/completions','responses':'/responses'}.get(kind)
    if not path:return dict(status=400)
    u=urlsplit(call['url'])
    local=u.hostname in ('localhost','127.0.0.1','::1')
    if not ((u.scheme=='http' and local) or u.scheme=='https') or not u.hostname or u.username is not None or u.password is not None or u.query or u.fragment or not u.path.endswith(path):
        return dict(status=400)
    body=call['body']
    if not isinstance(body.get('model'),str) or body.get('stream') is not False:
        return dict(status=400)
    conn=(http.client.HTTPSConnection if u.scheme=='https' else http.client.HTTPConnection)(u.hostname,u.port,timeout=11)
    try:
        headers={'Content-Type':'application/json','Accept':'application/json'}
        if kind=='anthropic':
            headers['anthropic-version']='2023-06-01'
            if call.get('key'): headers['x-api-key']=call['key']
        elif call.get('key'): headers['Authorization']='Bearer '+call['key']
        fields={'chat':['messages'],'responses':['instructions','input','store'],'anthropic':['messages','system','max_tokens']}[kind]
        msg=dict(model=body['model'],stream=False,**{k:body[k] for k in fields})
        conn.request('POST',u.path,body=json.dumps(msg,ensure_ascii=False).encode('utf8'),headers=headers)
        res=conn.getresponse()
        if res.status!=200:return dict(status=res.status)
        data=res.read(262145)
        return dict(status=200,raw=data.decode('utf-8')) if len(data)<=262144 else dict(status=413)
    finally:conn.close()
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reply(self,status,b=b'',typ='text/plain'):
        self.send_response(status)
        self.send_header('Content-Type',typ)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        try:self.wfile.write(b)
        except (BrokenPipeError,ConnectionResetError):pass
    @property
    def host(self):return '127.0.0.1:'+str(self.server.server_port)
    def do_GET(self):
        if self.headers.get('Host')!=self.host:return self.reply(403)
        path=self.path if self.path!='/' else '/index.html'
        if path not in files:return self.reply(404)
        self.reply(200,(ROOT/path[1:]).read_bytes(),files[path])
    def do_POST(self):
        if self.path!='/turn' or self.headers.get('Host')!=self.host or self.headers.get('Origin')!='http://'+self.host or self.headers.get('X-Fog-Game')!='v1' or self.headers.get_content_type()!='application/json':
            return self.reply(403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=32768:return self.reply(413)
            payload=json.loads(self.rfile.read(n))
            result=forward(payload)
        except Exception:result={'status':0}
        self.reply(200,json.dumps(result).encode(),'application/json')

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as httpd:
        url='http://127.0.0.1:%d/'%httpd.server_port
        print('雾港夜局  '+url,flush=True)
        if '--no-browser' not in sys.argv:webbrowser.open(url)
        try:httpd.serve_forever()
        except KeyboardInterrupt:pass
