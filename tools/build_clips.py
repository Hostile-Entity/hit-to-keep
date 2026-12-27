"""tools/clips.tsv + songs/Old MP3s -> site/audio/*.mp3 (30 s from the famous moment) and site/songs.js. Only recuts clips whose start changed.
Corrections from check-clips.html: python3 build_clips.py corrections.txt   (lines: 1991-03 127.4)"""
import array,audioop,csv,hashlib,json,os,pathlib,re,subprocess,sys,tempfile,warnings
from multiprocessing import Pool
H=pathlib.Path(__file__).resolve().parent; R=H.parents[1]; S=R/'songs'; O=H.parent/'site'; SR=44100; LEN=30; KBPS=96; RMS=4100
LOUD,QUIET=-15.45,3   # every song's loudness (LUFS) without its quiet moments, those over 3 dB below its own level: the average of all 410
NEW=(H/'volume.txt').exists() and (H/'volume.txt').read_text().strip()=='new'   # set by volume.py
if NEW: KBPS=192; SETUP=f'{LEN}-{KBPS}-ear{LOUD}-{QUIET}'
else: SETUP=f'{LEN}-{KBPS}-{RMS}-2'
SAME={'Михаил Боярский и солисты «Коробейников»':['Михаил Боярский'],'Татьяна и Сергей Никитины':['Татьяна Никитина','Сергей Никитин'],'Цветы':['Группа Стаса Намина'],'хор':[],'Из мультфильма «Весёлая карусель» № 3':['«Весёлая карусель»']}
def who(a):
    if a=='Лейся, песня': return [a]
    out=[]
    for x in re.split(r',\s*',a): x=re.sub(r'^«([^«»]*)»$',r'\1',x.strip()); out+=[y for y in SAME.get(x,[x]) if y not in out]
    return out
def version(start,mp3): f=S/mp3; return hashlib.md5(f'{SETUP}|{start:.2f}|{mp3}|{f.stat().st_size}'.encode()).hexdigest()[:6]
def cut(job):
    k,start,mp3=job
    with tempfile.TemporaryDirectory() as d:
        raw=d+'/a'; q=lambda *a: subprocess.run(['gst-launch-1.0','-q',*a],check=True,stdout=subprocess.DEVNULL)
        q('filesrc',f'location={S/mp3}','!','decodebin','!','audioconvert','!','audioresample','!',f'audio/x-raw,format=S16LE,rate={SR},channels=2,layout=interleaved','!','filesink','location='+raw)
        with open(raw,'rb') as f: f.seek(int(start*SR)*4); b=f.read(LEN*SR*4)
        b=b[:len(b)//4*4]; assert len(b)>=20*SR*4,(k,'only',len(b)/SR/4,'s left')
        if NEW: b=subprocess.run(['node',H/'level.js',str(LOUD),str(QUIET)],input=b,stdout=subprocess.PIPE,check=True).stdout
        else: b=audioop.mul(b,2,min(RMS/max(1,audioop.rms(b,2)),32000/max(1,audioop.max(b,2))))
        a=array.array('h',b)
        for n,at in((int(.03*SR),0),(int(.5*SR),1)):   # short fade in, half-second fade out
            for i in range(n):
                for c in(0,1): j=(2*i+c) if not at else len(a)-1-(2*i+c); a[j]=int(a[j]*i/n)
        open(raw,'wb').write(a.tobytes()); out=O/f'audio/{k}.mp3'
        q('filesrc','location='+raw,'!','rawaudioparse','format=pcm','pcm-format=s16le',f'sample-rate={SR}','num-channels=2','!','audioconvert','!','lamemp3enc','target=bitrate',f'bitrate={KBPS}','cbr=true','!',*(['audio/mpeg,rate=44100','!'] if NEW else []),'xingmux','!','filesink',f'location={out}.part')
        os.replace(f'{out}.part',out)
    return k
if __name__=='__main__':
    warnings.simplefilter('ignore'); M=json.load(open(H/'mp3.json')); C=list(csv.DictReader(open(H/'clips.tsv',encoding='utf-8'),delimiter='\t')); by={c['key']:c for c in C}
    if len(sys.argv)>1:
        n=0
        for l in open(sys.argv[1],encoding='utf-8'):
            m=re.match(r'\s*(\d{4}-\d\d)\s+([\d.]+)',l)
            if m: by[m[1]]['start']=f'{float(m[2]):.2f}'; by[m[1]]['how']='you'; n+=1
        with open(H/'clips.tsv','w',encoding='utf-8',newline='') as f: w=csv.DictWriter(f,C[0].keys(),delimiter='\t',lineterminator='\n'); w.writeheader(); w.writerows(C)
        print(n,'corrections saved')
    assert set(by)==set(M) and len(by)==410; (O/'audio').mkdir(parents=True,exist_ok=True)
    V={k:version(float(by[k]['start']),M[k]) for k in M}; bf=H/'clips-built.json'; B=json.load(open(bf)) if bf.exists() else {}
    J=[(k,float(by[k]['start']),M[k]) for k in M if B.get(k)!=V[k] or not (O/f'audio/{k}.mp3').exists()]
    with Pool(9) as p:
        for k in p.imap_unordered(cut,J): B[k]=V[k]
    json.dump(B,open(bf,'w')); rows=[r for r in csv.DictReader(open(S/'top15.csv',encoding='utf-8-sig')) if int(r['Year'])<=2000 and int(r['Rank'])<=10]
    D=[[int(r['Year']),int(r['Rank']),r['Song'],r['Artist'],who(r['Artist']),V[f"{r['Year']}-{int(r['Rank']):02d}"]] for r in rows]
    (O/'songs.js').write_text('window.SONGS=[\n'+',\n'.join(json.dumps(d,ensure_ascii=False,separators=(',',':')) for d in D)+'\n];\n',encoding='utf-8')
    F=list((O/'audio').glob('*.mp3')); print('cut',len(J),'clips;',len(F),'files',round(sum(f.stat().st_size for f in F)/1e6),'MB')
