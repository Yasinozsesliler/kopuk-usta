# Köpük Usta: TestFlight derlemesini 1.0 sürümüne bağlar, satın almaları hazırlar ve App Store incelemesine gönderir.
import os, time, sys, hashlib, jwt, requests
KID=os.environ['ASC_KEY_ID']; ISS=os.environ['ASC_ISSUER_ID']; P8=os.environ['ASC_KEY_P8']
BUNDLE='com.ozsstudio.kopukusta'; VER=os.environ.get('VER','1.0'); BUILD=os.environ.get('BUILD','')
SHOT='store/iap-review.jpg'; DRY=os.environ.get('DRY')=='1'
B='https://api.appstoreconnect.apple.com'
def tok(): return jwt.encode({'iss':ISS,'iat':int(time.time()),'exp':int(time.time())+1100,'aud':'appstoreconnect-v1'},P8,algorithm='ES256',headers={'kid':KID,'typ':'JWT'})
def req(m,p,ok=False,**k):
    r=requests.request(m,B+p,headers={'Authorization':'Bearer '+tok(),'Content-Type':'application/json'},**k)
    if r.status_code>=400:
        print('HTTP',r.status_code,m,p,r.text[:1500],flush=True)
        if ok: return None
        r.raise_for_status()
    return r.json() if r.text else {}
AID=req('GET','/v1/apps',params={'filter[bundleId]':BUNDLE})['data'][0]['id']; print('app',AID)
if os.environ.get('CANCEL')=='1':
    for sb in req('GET','/v1/reviewSubmissions',params={'filter[app]':AID,'filter[platform]':'IOS','filter[state]':'WAITING_FOR_REVIEW,IN_REVIEW'})['data']:
        req('PATCH','/v1/reviewSubmissions/'+sb['id'],json={'data':{'type':'reviewSubmissions','id':sb['id'],'attributes':{'canceled':True}}}); print('canceled',sb['id'])
    sys.exit(0)
# 1) derleme
bid=None
for i in range(80):
    pr={'filter[app]':AID,'filter[preReleaseVersion.version]':VER,'sort':'-uploadedDate','limit':5}
    if BUILD: pr['filter[version]']=BUILD
    d=req('GET','/v1/builds',params=pr)['data']
    if d:
        st=d[0]['attributes']['processingState']; print('build',d[0]['attributes']['version'],st,flush=True)
        if st=='VALID': bid=d[0]['id']; b=d[0]; break
        if st in('FAILED','INVALID'): sys.exit('build invalid')
    else: print('build yok, bekleniyor',flush=True)
    time.sleep(30)
if not bid: sys.exit('build hazır değil')
if b['attributes'].get('usesNonExemptEncryption') is None:
    req('PATCH','/v1/builds/'+bid,json={'data':{'type':'builds','id':bid,'attributes':{'usesNonExemptEncryption':False}}}); print('encryption set')
# 2) sürüm
vs=req('GET',f'/v1/apps/{AID}/appStoreVersions',params={'filter[platform]':'IOS','limit':10})['data']
v=next((x for x in vs if x['attributes']['versionString']==VER),None)
if not v:
    v=req('POST','/v1/appStoreVersions',json={'data':{'type':'appStoreVersions','attributes':{'platform':'IOS','versionString':VER,'releaseType':'AFTER_APPROVAL'},'relationships':{'app':{'data':{'type':'apps','id':AID}}}}})['data']; print('version created',VER)
VID=v['id']; print('version',VID,v['attributes']['appStoreState'])
WN=os.environ.get('WHATS_NEW','')
if WN:
    for lo in req('GET',f'/v1/appStoreVersions/{VID}/appStoreVersionLocalizations')['data']:
        req('PATCH','/v1/appStoreVersionLocalizations/'+lo['id'],json={'data':{'type':'appStoreVersionLocalizations','id':lo['id'],'attributes':{'whatsNew':WN}}}); print('whatsNew',lo['attributes']['locale'])
# Çin anakarası mağazasından çıkar (yeni uygulamalar için Çin uyumluluk formları istenmesin)
try:
    av=req('GET',f'/v1/apps/{AID}/appAvailabilityV2')['data']; tas=req('GET',f"/v2/appAvailabilities/{av['id']}/territoryAvailabilities",params={'limit':200,'include':'territory'})
    for t in tas['data']:
        if t['relationships']['territory']['data']['id']=='CHN' and t['attributes'].get('available'):
            req('PATCH','/v1/territoryAvailabilities/'+t['id'],json={'data':{'type':'territoryAvailabilities','id':t['id'],'attributes':{'available':False}}}); print('CHN kaldırıldı')
        elif t['relationships']['territory']['data']['id']=='CHN': print('CHN zaten kapalı')
except Exception as e: print('CHN hata',e)
req('PATCH',f'/v1/appStoreVersions/{VID}/relationships/build',json={'data':{'type':'builds','id':bid}}); print('build attached')
# 3) satın almalar: inceleme görüntüsü + incelemeye ekle
blob=open(SHOT,'rb').read()
iaps=req('GET',f'/v1/apps/{AID}/inAppPurchasesV2',params={'limit':50})['data']
for ia in iaps:
    iid=ia['id']; a=ia['attributes']; print('iap',a['productId'],a.get('state'),flush=True)
    cur=req('GET',f'/v2/inAppPurchases/{iid}/appStoreReviewScreenshot',ok=True)
    if not (cur and cur.get('data')):
        d=req('POST','/v1/inAppPurchaseAppStoreReviewScreenshots',json={'data':{'type':'inAppPurchaseAppStoreReviewScreenshots','attributes':{'fileName':'magaza.jpg','fileSize':len(blob)},'relationships':{'inAppPurchaseV2':{'data':{'type':'inAppPurchases','id':iid}}}}})['data']
        for op in d['attributes']['uploadOperations']:
            h={x['name']:x['value'] for x in op.get('requestHeaders',[])}
            requests.request(op['method'],op['url'],headers=h,data=blob[op['offset']:op['offset']+op['length']]).raise_for_status()
        req('PATCH','/v1/inAppPurchaseAppStoreReviewScreenshots/'+d['id'],json={'data':{'type':'inAppPurchaseAppStoreReviewScreenshots','id':d['id'],'attributes':{'uploaded':True,'sourceFileChecksum':hashlib.md5(blob).hexdigest()}}})
        print('  screenshot uploaded',flush=True)
if DRY: sys.exit('DRY: gönderim yapılmadı')
# 4) inceleme gönderimi
subs=req('GET','/v1/reviewSubmissions',params={'filter[app]':AID,'filter[platform]':'IOS','filter[state]':'READY_FOR_REVIEW,UNRESOLVED_ISSUES'})['data']
sid=subs[0]['id'] if subs else req('POST','/v1/reviewSubmissions',json={'data':{'type':'reviewSubmissions','attributes':{'platform':'IOS'},'relationships':{'app':{'data':{'type':'apps','id':AID}}}}})['data']['id']
print('submission',sid)
items=req('GET',f'/v1/reviewSubmissions/{sid}/items')['data']
if not any(True for _ in items):
    req('POST','/v1/reviewSubmissionItems',json={'data':{'type':'reviewSubmissionItems','relationships':{'reviewSubmission':{'data':{'type':'reviewSubmissions','id':sid}},'appStoreVersion':{'data':{'type':'appStoreVersions','id':VID}}}}}); print('version added')
time.sleep(20)
for ia in req('GET',f'/v1/apps/{AID}/inAppPurchasesV2',params={'limit':50})['data']:
    st=ia['attributes'].get('state'); print('iap state',ia['attributes']['productId'],st,flush=True)
    if st=='READY_TO_SUBMIT' and not DRY:
        req('POST','/v1/inAppPurchaseSubmissions',ok=True,json={'data':{'type':'inAppPurchaseSubmissions','relationships':{'inAppPurchaseV2':{'data':{'type':'inAppPurchases','id':ia['id']}}}}}); print('  iap added for review')
time.sleep(5)
r=req('PATCH','/v1/reviewSubmissions/'+sid,json={'data':{'type':'reviewSubmissions','id':sid,'attributes':{'submitted':True}}})
print('SUBMITTED',r['data']['attributes'].get('state'))
