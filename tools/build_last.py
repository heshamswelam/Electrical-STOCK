import re,json,sys,datetime
# Builds last.json: the latest request of every part on the Smartsheet order sheet, by anyone.
# Usage: python3 tools/build_last.py last.json <saved get_sheet_summary result>... [--since YYYY-MM-DD]
#   Each result must be JSON with metadata.isSampled false and these columns:
#   0 Request Date, 1 Who, 3 Urgency Level, 5 Line, 8 Part No., 10 Qty, 13 Status, 15 SAM Comments, 18 Order No., 21 Notes
#   Without --since the results must hold the whole sheet and last.json is rebuilt from them.
#   With --since the results must hold every row requested on or after that date; they are merged into the existing last.json.
# last.json: {"at":UTC,"r":{"<part key>":[part no,request date,who,urgency,line,qty,status,sam,order no,notes]},
#   "x":{"<9-digit part no. written in the Notes of any request>":[part keys of those requests]}} (x lets the app find a part by a number in its Notes)
#   The key is the part no. as the app's norm() makes it: upper case, O read as 0, only letters and digits.
args=sys.argv[1:];since=None
if '--since' in args:i=args.index('--since');since=args[i+1];del args[i:i+2]
out,files=args[0],args[1:]
if not files:sys.exit('no result files')
key=lambda p:re.sub(r'[^A-Z0-9\u0621-\u064A]','',p.upper().replace('O','0'))
def s(v):
  if v is None:return ''
  if isinstance(v,float) and v.is_integer():v=int(v)
  return re.sub(r'\.0$','',str(v)).strip()
new={};X={};n=0
PN=re.compile(r'(?<!\d)[3-9]\d{8}(?!\d)')
for f in files:
  d=json.load(open(f,encoding='utf-8'))
  if d.get('metadata',{}).get('isSampled'):sys.exit(f+' is sampled: read that window in parts')
  for r in d.get('rows',[]):
    c={str(x.get('columnIndex')):s(x.get('value')) for x in r.get('cells',[])}
    p=c.get('8','');k=key(p);dt=c.get('0','')[:10]
    if not k or not dt:continue
    n+=1
    row=[p,dt,c.get('1',''),re.sub(r'^[A-Z]\.\s*','',c.get('3','')),c.get('5',''),c.get('10',''),c.get('13',''),c.get('15',''),c.get('18',''),c.get('21','')]
    for t in PN.findall(c.get('21','')):
      if t!=k:X.setdefault(t,set()).add(k)
    o=new.get(k);rn=r.get('rowNumber') or 0
    if not o or (dt,rn)>(o[0],o[1]):new[k]=(dt,rn,row)
new={k:v[2] for k,v in new.items()}
if since:
  try:j=json.load(open(out,encoding='utf-8'));old=j['r'];old_x=j.get('x',{})
  except Exception:sys.exit('--since needs the existing '+out)
  R=dict(old)
  for k,v in new.items():
    if k not in R or R[k][1]<since or v[1]>=R[k][1]:R[k]=v
  for t,v in old_x.items():X.setdefault(t,set()).update(v)
else:R=new
X={t:sorted(v) for t,v in sorted(X.items())}
R=dict(sorted(R.items()))
try:j=json.load(open(out,encoding='utf-8'));same=j['r']==R and j.get('x',{})==X
except Exception:same=False
if same:print('no change',n,len(R));sys.exit(0)
json.dump({'at':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),'r':R,'x':X},open(out,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('updated',n,len(R),len(X))
