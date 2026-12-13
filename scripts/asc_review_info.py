# İnceleme notlarını günceller ve ekran kaydını App Review ekine yükler.
import os, time, hashlib, jwt, requests
KID=os.environ['ASC_KEY_ID']; ISS=os.environ['ASC_ISSUER_ID']; P8=os.environ['ASC_KEY_P8']
B='https://api.appstoreconnect.apple.com'
def tok(): return jwt.encode({'iss':ISS,'iat':int(time.time()),'exp':int(time.time())+1100,'aud':'appstoreconnect-v1'},P8,algorithm='ES256',headers={'kid':KID,'typ':'JWT'})
def req(m,p,**k):
    r=requests.request(m,B+p,headers={'Authorization':'Bearer '+tok(),'Content-Type':'application/json'},**k)
    if r.status_code>=400: print('HTTP',r.status_code,m,p,r.text[:800],flush=True); r.raise_for_status()
    return r.json() if r.text else {}
AID=req('GET','/v1/apps',params={'filter[bundleId]':'com.ozsstudio.kopukusta'})['data'][0]['id']
v=[x for x in req('GET',f'/v1/apps/{AID}/appStoreVersions',params={'filter[platform]':'IOS'})['data'] if x['attributes']['versionString']=='1.0'][0]
print('version state',v['attributes']['appStoreState'])
rd=req('GET',f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail")['data']; RID=rd['id']
notes=open('store/review-notes.txt').read()
req('PATCH','/v1/appStoreReviewDetails/'+RID,json={'data':{'type':'appStoreReviewDetails','id':RID,'attributes':{'notes':notes}}}); print('notes updated',len(notes))
blob=open('store/review-demo.mp4','rb').read()
d=req('POST','/v1/appStoreReviewAttachments',json={'data':{'type':'appStoreReviewAttachments','attributes':{'fileName':'review-demo.mp4','fileSize':len(blob)},'relationships':{'appStoreReviewDetail':{'data':{'type':'appStoreReviewDetails','id':RID}}}}})['data']
for op in d['attributes']['uploadOperations']:
    h={x['name']:x['value'] for x in op.get('requestHeaders',[])}
    requests.request(op['method'],op['url'],headers=h,data=blob[op['offset']:op['offset']+op['length']]).raise_for_status()
req('PATCH','/v1/appStoreReviewAttachments/'+d['id'],json={'data':{'type':'appStoreReviewAttachments','id':d['id'],'attributes':{'uploaded':True,'sourceFileChecksum':hashlib.md5(blob).hexdigest()}}})
time.sleep(10)
a=req('GET','/v1/appStoreReviewAttachments/'+d['id'])['data']['attributes']; print('attachment', a.get('fileName'), a.get('assetDeliveryState'))
