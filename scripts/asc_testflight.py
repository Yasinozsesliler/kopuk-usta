# İç test grubu oluşturur, hesap sahibini ekler, son derlemeyi gruba verir (TestFlight'ta görünür).
import os, time, jwt, requests
KID=os.environ['ASC_KEY_ID']; ISS=os.environ['ASC_ISSUER_ID']; P8=os.environ['ASC_KEY_P8']
B='https://api.appstoreconnect.apple.com'
def tok(): return jwt.encode({'iss':ISS,'iat':int(time.time()),'exp':int(time.time())+1100,'aud':'appstoreconnect-v1'},P8,algorithm='ES256',headers={'kid':KID,'typ':'JWT'})
def req(m,p,ok=False,**k):
    r=requests.request(m,B+p,headers={'Authorization':'Bearer '+tok(),'Content-Type':'application/json'},**k)
    if r.status_code>=400:
        print('HTTP',r.status_code,m,p,r.text[:600],flush=True)
        if ok: return {}
        r.raise_for_status()
    return r.json() if r.text else {}
AID=req('GET','/v1/apps',params={'filter[bundleId]':'com.ozsstudio.kopukusta'})['data'][0]['id']
gs=[g for g in req('GET',f'/v1/apps/{AID}/betaGroups')['data'] if g['attributes'].get('isInternalGroup')]
if gs: GID=gs[0]['id']; print('grup var',GID)
else:
    GID=req('POST','/v1/betaGroups',json={'data':{'type':'betaGroups','attributes':{'name':'Ekip','isInternalGroup':True,'hasAccessToAllBuilds':True},'relationships':{'app':{'data':{'type':'apps','id':AID}}}}})['data']['id']; print('grup oluşturuldu',GID)
users=req('GET','/v1/users',params={'limit':50})['data']
for u in users:
    a=u['attributes']; print('user', a.get('firstName'), a.get('roles'))
    if 'ACCOUNT_HOLDER' in (a.get('roles') or []) or 'ADMIN' in (a.get('roles') or []):
        req('POST','/v1/betaTesters',ok=True,json={'data':{'type':'betaTesters','attributes':{'email':a['username'],'firstName':a.get('firstName',''),'lastName':a.get('lastName','')},'relationships':{'betaGroups':{'data':[{'type':'betaGroups','id':GID}]}}}})
        print('test kullanıcısı eklendi')
bs=req('GET','/v1/builds',params={'filter[app]':AID,'sort':'-uploadedDate','limit':3})['data']
for b in bs: print('build',b['attributes']['version'],b['attributes']['processingState'])
req('POST',f'/v1/betaGroups/{GID}/relationships/builds',ok=True,json={'data':[{'type':'builds','id':bs[0]['id']}]})
print('TAMAM: build',bs[0]['attributes']['version'],'iç test grubunda')
