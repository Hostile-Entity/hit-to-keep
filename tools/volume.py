"""Switch between the two sets of clips. The one not in use waits in volume-backup/.
python3 volume.py new    192 kbps, every song as loud as the average song, as the ear hears it, quiet moments not counted
python3 volume.py old    roll back to the clips before 2026-12-27 (96 kbps, plain average)
python3 volume.py        say which one is in use"""
import os,pathlib,subprocess,sys
H=pathlib.Path(__file__).resolve().parent; G=H.parent; F=H/'volume.txt'; now=F.read_text().strip() if F.exists() else 'old'
if len(sys.argv)<2: sys.exit('in use: '+now)
want=sys.argv[1]; assert want in('old','new'),__doc__
if want==now: sys.exit('already in use: '+now)
B=G/'volume-backup'; assert len(list((B/'audio').glob('*.mp3')))==410,'the other set is not complete'
for a,b in((G/'site/audio',B/'audio'),(H/'clips-built.json',B/'clips-built.json')):
    t=b.with_name(b.name+'.swap'); os.rename(a,t); os.rename(b,a); os.rename(t,b)
F.write_text(want+'\n'); subprocess.run([sys.executable,H/'build_clips.py'],check=True); print('now in use:',want)   # also recuts clips whose start was corrected since
