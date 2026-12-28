import json,sys
from PIL import Image,ImageDraw
d=json.load(open(sys.argv[1])); S=6; ox=0; oy=14
W,H=100*S,(int(d['depth'])+18)*S
im=Image.new('RGB',(W,H),(95,55,40)); g=ImageDraw.Draw(im)
P=lambda p:(p[0]*S,(p[1]+oy)*S)
for o in d['open']: g.polygon([P(p) for p in o],fill=(30,22,30))
for x,y in d['g']: g.ellipse([(x-.46)*S,(y+oy-.46)*S,(x+.46)*S,(y+oy+.46)*S],fill=(225,180,110))
B=lambda x,y,w,h,c:g.rectangle([(x-w/2)*S,(y+oy)*S,(x+w/2)*S,(y+oy+h)*S],fill=c)
for b in d['b']: B(b['x'],b['y'],b['w'],b['h'],(150,140,130))
for s in d['s']:
  if s['on']: B(s['x'],s['y']-s['h']/2,s['w'],s['h'],(190,40,40) if s['wax'] else (120,90,200))
  g.text(((s['x'])*S,(s['y']+oy)*S),str(s['id']),fill=(255,255,255))
for p in d['p']: g.line([P(q) for q in p],fill=(255,250,190))
for m in d['m']: g.line([P(m[:2]),P(m[2:])],fill=(90,230,230),width=3)
q=d['goal']; g.ellipse([(q['x']-q['r'])*S,(q['y']+oy-q['r'])*S,(q['x']+q['r'])*S,(q['y']+oy+q['r'])*S],outline=(255,220,0),width=3)
for t in d['t']: g.text((t['x']*S,(t['y']+oy)*S),str(t['n']),fill=(255,255,0))
im.save(sys.argv[2])
