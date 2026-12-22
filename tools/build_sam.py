import re,json,sys,datetime
f=sys.argv[1];out=sys.argv[2]
t=open(f).read().split('\nrows[',1)[1]
rows=t.split('  - row_id: ')[1:]
def val(v):
  v=v.strip()
  if v.startswith('"') and v.endswith('"'):v=json.loads(v)
  return v
R=[]
for r in rows:
  c={k:val(v) for k,v in re.findall(r'\n      (\d+)\t(.*)',r)}
  p=re.sub(r'\.0$','',c.get('8','')).strip()
  if not p:continue
  q=re.sub(r'\.0$','',c.get('10',''))
  R.append({'p':p,'n':c.get('9',''),'q':q,'d':c.get('0',''),'st':c.get('13',''),'sam':c.get('15','').strip(),'od':c.get('16',''),'no':c.get('18','')})
R.sort(key=lambda x:x['d'],reverse=True)
json.dump({'at':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),'by':'Hisham Swelam','rows':R},open(out,'w'),ensure_ascii=False,separators=(',',':'))
print(len(R),sum(1 for x in R if x['sam']))
