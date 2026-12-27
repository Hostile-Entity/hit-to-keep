"""Try the game on this computer: python3 serve.py   (only this computer can reach it; stop with Ctrl+C)"""
import http.server,os,pathlib,re
ROOT=pathlib.Path(__file__).resolve().parents[2]; PORT=8790
class H(http.server.SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def __init__(s,*a,**k): super().__init__(*a,directory=str(ROOT),**k)
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Cache-Control','no-cache'); s.send_header('Accept-Ranges','bytes'); super().end_headers()
    def do_GET(s):
        m=re.fullmatch(r'bytes=(\d+)-(\d*)',s.headers.get('Range','')); p=s.translate_path(s.path)
        if not m or not os.path.isfile(p): return super().do_GET()
        n=os.path.getsize(p); a=int(m[1]); b=min(int(m[2] or n-1),n-1)   # seeking inside songs needs partial answers
        if a>b: s.send_response(416); s.send_header('Content-Range',f'bytes */{n}'); s.send_header('Content-Length','0'); return s.end_headers()
        s.send_response(206); s.send_header('Content-Type',s.guess_type(p)); s.send_header('Content-Range',f'bytes {a}-{b}/{n}'); s.send_header('Content-Length',str(b-a+1)); s.end_headers()
        with open(p,'rb') as f:
            f.seek(a); left=b-a+1
            while left>0 and (d:=f.read(min(65536,left))): s.wfile.write(d); left-=len(d)
    def handle(s):
        try: super().handle()
        except (ConnectionError,BrokenPipeError): pass
if __name__=='__main__':
    print(f'Game:              http://127.0.0.1:{PORT}/game/site/\nCheck clip starts: http://127.0.0.1:{PORT}/game/tools/check-clips.html',flush=True)
    try: http.server.ThreadingHTTPServer(('127.0.0.1',PORT),H).serve_forever()
    except KeyboardInterrupt: pass
