import re,json,sys,datetime
# Builds sam.json from a saved Smartsheet get_sheet_summary result.
# Reads both formats: JSON ({"rows":[{"cells":[{"columnIndex":..,"value":..}]}]}) and the older text format ("<column index>\t<value>").
f=sys.argv[1];out=sys.argv[2]
raw=open(f,encoding='utf-8').read()
def val(v):
  v=v.strip()
  if v.startswith('"') and v.endswith('"'):v=json.loads(v)
  return v
def cells():
  try:d=json.loads(raw)
  except ValueError:d=None
  if isinstance(d,dict) and isinstance(d.get('rows'),list):
    if d.get('metadata',{}).get('isSampled'):sys.exit('result is sampled: read the sheet in parts')
    for r in d['rows']:
      c={}
      for x in r.get('cells',[]):
        v=x.get('value');c[str(x.get('columnIndex'))]='' if v is None else (v if isinstance(v,str) else str(v))
      yield c
    return
  t=raw.split('\nrows[',1)[1]
  for r in t.split('  - row_id: ')[1:]:
    yield {k:val(v) for k,v in re.findall(r'\n      (\d+)\t(.*)',r)}
R=[]
for c in cells():
  p=re.sub(r'\.0$','',c.get('8','')).strip()
  if not p:continue
  q=re.sub(r'\.0$','',c.get('10',''))
  R.append({'p':p,'n':c.get('9',''),'q':q,'d':c.get('0',''),'st':c.get('13',''),'sam':c.get('15','').strip(),'od':c.get('16',''),'no':c.get('18','')})
R.sort(key=lambda x:x['d'],reverse=True)
json.dump({'at':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),'by':'Hisham Swelam','rows':R},open(out,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(len(R),sum(1 for x in R if x['sam']))
