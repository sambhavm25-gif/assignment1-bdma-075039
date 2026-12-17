"""Build the offline file or serve reconciled MongoDB output from a local Redis cache."""
import json,sys,socket,subprocess
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
p=Path(__file__).resolve().parent
subprocess.run([sys.executable,str(p/'validate.py')],check=True)
def read(n):return (p/n).read_text(encoding='utf-8-sig')
data=json.loads(read('mongo.json'))
reference=json.loads(read('reference.json'))
for k,v in data.items():
 if k=='pairs':
  assert [x['_id'] for x in v]==[x['_id'] for x in reference[k]]
 else:
  assert v==reference[k], 'Snapshot changed. Review the narrative before publishing.'
assert set(reference)==set(data)
blob=json.dumps(data)
html=read('template.html').replace('__DATA__',blob).replace('__MODEL__',read('dashboard_model.json'))
(p/'Dashboard.html').write_text(html,encoding='utf8')
if '--redis' not in sys.argv:sys.exit()
def redis(*args):
 with socket.create_connection(('127.0.0.1',6379),timeout=5) as s:
  s.sendall(('*%d\r\n'%len(args)+''.join('$%d\r\n%s\r\n'%(len(a),a) for a in args)).encode('ascii'))
  f=s.makefile('rb');h=f.readline()
  if h==b'+OK\r\n':return
  if h.startswith(b'$') and int(h[1:])>=0:return f.read(int(h[1:]))
  raise RuntimeError(h)
key='bdma:075025:team:2025:v1'
redis('SET',key,blob,'EX','86400')
assert json.loads(redis('GET',key))==data
class App(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path not in ['/','/snapshot']:return self.send_error(404)
  body=html.encode() if self.path=='/' else redis('GET',key)
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8' if self.path=='/' else 'application/json');self.end_headers();self.wfile.write(body)
print('Open http://127.0.0.1:8075')
ThreadingHTTPServer(('127.0.0.1',8075),App).serve_forever()
