"""tools/clips.tsv -> tools/check-clips.html, the page for listening to and moving clip starts (plays the full MP3s in songs/Old)."""
import csv,json,pathlib,urllib.parse
H=pathlib.Path(__file__).resolve().parent; S=H.parents[1]/'songs'; M=json.load(open(H/'mp3.json'))
rows={f"{r['Year']}-{int(r['Rank']):02d}":r for r in csv.DictReader(open(S/'top15.csv',encoding='utf-8-sig'))}
D=[]
for c in csv.DictReader(open(H/'clips.tsv',encoding='utf-8'),delimiter='\t'):
    r=rows[c['key']]; D.append(dict(k=c['key'],t=r['Song'],a=r['Artist'],s=float(c['start']),h=c['how'],g=[float(x) for x in c['guesses'].split()],m='../../songs/'+urllib.parse.quote(M[c['key']])))
t=(H/'check-clips.template.html').read_text(encoding='utf-8'); assert t.count('/*DATA*/null')==1
(H/'check-clips.html').write_text(t.replace('/*DATA*/null',json.dumps(D,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')),encoding='utf-8'); print(len(D),'songs on the page')
