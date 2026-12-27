"""songs/covers -> game/site/covers (640 px) and game/site/thumbs (180 px). Only redoes covers that changed."""
import csv,pathlib
from multiprocessing import Pool
from PIL import Image
R=pathlib.Path(__file__).resolve().parents[2]; S=R/'songs/covers'; O=R/'game/site'
def one(r):
    k=f"{r['Year']}-{int(r['Rank']):02d}"; f=S/r['Image']; done=0
    for d,px,q in(('covers',640,78),('thumbs',180,74)):
        o=O/d/f'{k}.webp'
        if o.exists() and o.stat().st_mtime>=f.stat().st_mtime: continue
        m=Image.open(f).convert('RGB'); m.thumbnail((px,px),Image.LANCZOS); m.save(o,'WEBP',quality=q,method=4); done+=1
    return done
if __name__=='__main__':
    for d in('covers','thumbs'): (O/d).mkdir(parents=True,exist_ok=True)
    rows=list(csv.DictReader(open(S/'covers.csv',encoding='utf-8-sig')))
    with Pool(8) as p: n=sum(p.map(one,rows))
    for d in('covers','thumbs'):
        F=list((O/d).glob('*.webp')); assert len(F)==len(rows)==410; print(d,len(F),'files',round(sum(f.stat().st_size for f in F)/1e6,1),'MB, largest',max(f.stat().st_size for f in F)//1024,'KB')
    print('rebuilt',n)
