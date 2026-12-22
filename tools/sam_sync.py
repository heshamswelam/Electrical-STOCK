# Reads the Smartsheet order sheet with the API token kept as a GitHub secret (never in the app)
# and writes sam.json: Hisham Swelam's orders with status and SAM Comments. Exits 0 with no change if nothing is new.
import json,os,re,sys,urllib.request,datetime
TOKEN=os.environ.get('SMARTSHEET_TOKEN','').strip()
if not TOKEN:sys.exit('SMARTSHEET_TOKEN secret is missing')
BASE=os.environ.get('SMARTSHEET_API','https://api.smartsheet.com/2.0').rstrip('/')
SHEET=1714940714215300;WHO='Hisham Swelam'
COL={'d':81113940027268,'who':8239705973122948,'p':3458813660555140,'n':7962413287925636,'q':644063893448580,'st':7399463334504324,'sam':3902639541905284,'od':1769963800291204,'no':4021763613976452}
req=urllib.request.Request(f"{BASE}/sheets/{SHEET}?columnIds={','.join(map(str,COL.values()))}",headers={'Authorization':'Bearer '+TOKEN})
data=json.load(urllib.request.urlopen(req,timeout=120))
inv={v:k for k,v in COL.items()}
def txt(c):
  v=c.get('value',c.get('displayValue',''))
  if isinstance(v,float) and v.is_integer():v=int(v)
  return re.sub(r'\.0$','',str(v)).strip() if v is not None else ''
R=[]
for row in data.get('rows',[]):
  c={inv[x['columnId']]:txt(x) for x in row.get('cells',[]) if x.get('columnId') in inv}
  if c.get('who')!=WHO or not c.get('p'):continue
  R.append({'p':c['p'],'n':c.get('n',''),'q':c.get('q',''),'d':c.get('d','')[:10],'st':c.get('st',''),'sam':c.get('sam',''),'od':c.get('od','')[:10],'no':c.get('no','')})
R.sort(key=lambda x:x['d'],reverse=True)
if not R:sys.exit('no rows read: check the token and the sheet')
try:old=json.load(open('sam.json')).get('rows')
except Exception:old=None
if old==R:print('no change');sys.exit(0)
json.dump({'at':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),'by':WHO,'rows':R},open('sam.json','w'),ensure_ascii=False,separators=(',',':'))
print('updated',len(R))
