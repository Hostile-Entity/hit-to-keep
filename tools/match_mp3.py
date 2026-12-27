"""Match each top-10 song 1960-2000 to its MP3 in songs/Old/<year>. Writes game/tools/mp3.json; prints the least certain pairs."""
import csv,glob,json,os,re,difflib,itertools,pathlib
R=pathlib.Path(__file__).resolve().parents[2]; S=R/'songs'
L=dict(zip('абвгдеёжзийклмнопрстуфхцчшщъыьэюя',['a','b','v','g','d','e','e','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya']))
def n(s):
    s=''.join(L.get(c,c) for c in s.lower()); return re.sub(r'[^a-z0-9]+',' ',s).strip()
def sim(t,f):  # how much of title t is found in file name f
    m=difflib.SequenceMatcher(None,t,f,autojunk=False); return sum(b.size for b in m.get_matching_blocks() if b.size>2)/max(1,len(t))
rows=[r for r in csv.DictReader(open(S/'top15.csv',encoding='utf-8-sig')) if int(r['Year'])<=2000 and int(r['Rank'])<=10]
out={};weak=[]
for y in range(1960,2001):
    s=[r for r in rows if r['Year']==str(y)]; F=sorted(glob.glob(str(S/f'Old/{y}/*.mp3'))); assert len(s)==len(F)==10
    def sc(r,f):
        g=n(os.path.basename(f)[:-4]); alt=[re.sub(r'\(.*?\)','',r['Song'])]+re.findall(r'\((.*?)\)',r['Song'])
        return max(sim(n(a),g) for a in alt)+.45*max(sim(n(a),g) for a in r['Artist'].split(','))
    M=[[sc(r,f) for f in F] for r in s]
    best={0:(0,())}  # best one-to-one assignment
    for i in range(10):
        nb={}
        for m,(v,p) in best.items():
            for j in range(10):
                if not m>>j&1:
                    k=m|1<<j; w=v+M[i][j]
                    if k not in nb or w>nb[k][0]: nb[k]=(w,p+(j,))
        best=nb
    for i,j in enumerate(best[1023][1]):
        k=f"{y}-{i+1:02d}"; out[k]=os.path.relpath(F[j],S); weak.append((round(M[i][j],2),k,s[i]['Song'],s[i]['Artist'],os.path.basename(F[j])))
json.dump(out,open(R/'game/tools/mp3.json','w'),ensure_ascii=False,indent=0)
weak.sort()
old=json.load(open(S/'raw/covers/mp3_src.json')); d=[(k,v[0],out[k]) for k,v in old.items() if v and v[0]!=os.path.basename(out[k])]
print(len(out),'matched; differs from the cover project:',d)
for w in weak[:75]: print(*w,sep=' | ')
