"""site/ -> web/, the copy for GitHub Pages: songs, covers and the song list are encrypted (AES-256-GCM), the game code is not.
python3 publish.py          build web/ and check it
python3 publish.py --push   the same, then replace the gh-pages branch with it
The key is made once and kept in private-link.txt next to the game folder, outside git. Delete that file to get a new key (old links stop working after --push)."""
import argparse,base64,json,os,pathlib,re,shutil,subprocess
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
G=pathlib.Path(__file__).resolve().parents[1]; S=G/'site'; URL='https://hostile-entity.github.io/hit-to-keep/'
KINDS=(('audio','.mp3'),('covers','.webp'),('thumbs','.webp')); OPEN={'index.html','app.js','style.css','.nojekyll'}
def key(f):
    if not f.exists():
        k=base64.urlsafe_b64encode(os.urandom(32)).decode().rstrip('=')
        with open(os.open(f,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'w') as o: o.write(f'{URL}#{k}\n')
    k=re.search(r'#([\w-]{43})\s*$',f.read_text())[1]; return base64.urlsafe_b64decode(k+'=')
def build(k,W):
    box=AESGCM(k); shutil.rmtree(W,ignore_errors=True); W.mkdir(parents=True); n=0
    def seal(name,data):   # file: 12 random bytes, then the encrypted data; the name is sealed in too, so files cannot be swapped
        nonlocal n
        f=W/(name+'.bin'); f.parent.mkdir(exist_ok=True); iv=os.urandom(12); f.write_bytes(iv+box.encrypt(iv,data,name.encode())); b=f.read_bytes()
        assert box.decrypt(b[:12],b[12:],name.encode())==data and data[:64] not in b; n+=1
    songs=json.loads((S/'songs.js').read_text(encoding='utf-8').strip().removeprefix('window.SONGS=').removesuffix(';'))
    ids=[f'{s[0]}-{s[1]:02d}' for s in songs]; assert len(set(ids))==410
    seal('songs',json.dumps(songs,ensure_ascii=False,separators=(',',':')).encode())
    for d,ext in KINDS:
        for i in ids: seal(f'{d}/{i}',(S/d/(i+ext)).read_bytes())
    h=(S/'index.html').read_text(encoding='utf-8'); tag='<script src="songs.js"></script>\n'; assert h.count(tag)==1
    (W/'index.html').write_text(h.replace(tag,''),encoding='utf-8'); (W/'.nojekyll').touch()
    for f in('app.js','style.css'): shutil.copyfile(S/f,W/f)
    check(W); print(n,'files encrypted,',round(sum(f.stat().st_size for f in W.rglob('*') if f.is_file())/1e6),'MB in',W)
def check(W):
    for f in W.rglob('*'):
        if f.is_file(): assert f.suffix=='.bin' or str(f.relative_to(W)) in OPEN,('not encrypted',f)
def push(W):
    idx=G/'.git/publish-index'; idx.unlink(missing_ok=True); env={**os.environ,'GIT_INDEX_FILE':str(idx)}
    git=lambda *a,**k: subprocess.run(['git','-C',str(G),*a],check=True,capture_output=True,text=True,env=env,**k).stdout.strip()
    git(f'--work-tree={W}','add','-A','-f','.'); tree=git('write-tree'); idx.unlink()
    bad=[p for p in git('ls-tree','-r','--name-only',tree).split('\n') if not p.endswith('.bin') and p not in OPEN]; assert not bad,bad
    c=git('commit-tree',tree,'-m','Publish A Hit to Keep («Хит на память»)\n\nSongs, covers and the song list are encrypted. Replaced as a whole on each update.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>')
    git('-c','credential.helper=','-c','credential.helper=!gh auth git-credential','push','--force','origin',f'{c}:refs/heads/gh-pages'); print('pushed',c[:7])
if __name__=='__main__':
    a=argparse.ArgumentParser(); a.add_argument('--push',action='store_true'); a.add_argument('--key-file',type=pathlib.Path,default=G.parent/'private-link.txt'); a.add_argument('--out',type=pathlib.Path,default=G/'web'); a=a.parse_args()
    build(key(a.key_file),a.out.resolve())
    if a.push: push(a.out.resolve())
