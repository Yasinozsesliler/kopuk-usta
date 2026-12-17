# Tüm uygulama içi satın almaları satıştan kaldırır (uygulamayı silebilmek için gerekli)
import os, time, jwt, requests
KID=os.environ['ASC_KEY_ID']; ISS=os.environ['ASC_ISSUER_ID']; P8=os.environ['ASC_KEY_P8']
B='https://api.appstoreconnect.apple.com'
def tok(): return jwt.encode({'iss':ISS,'iat':int(time.time()),'exp':int(time.time())+1100,'aud':'appstoreconnect-v1'},P8,algorithm='ES256',headers={'kid':KID,'typ':'JWT'})
def req(m,p,**k):
    r=requests.request(m,B+p,headers={'Authorization':'Bearer '+tok()},**k)
    if r.status_code>=400: print('HTTP',r.status_code,m,p,r.text[:600])
    return r
AID=req('GET','/v1/apps',params={'filter[bundleId]':'com.ozsstudio.kopukusta'}).json()['data'][0]['id']
iaps=req('GET',f'/v1/apps/{AID}/inAppPurchasesV2',params={'limit':50}).json()['data']
for i in iaps:
    pid=i['attributes']['productId']
    r=req('POST','/v1/inAppPurchaseAvailabilities',json={'data':{'type':'inAppPurchaseAvailabilities','attributes':{'availableInNewTerritories':False},
        'relationships':{'inAppPurchase':{'data':{'type':'inAppPurchases','id':i['id']}},'availableTerritories':{'data':[]}}}})
    print(pid, 'satıştan kaldırıldı' if r.ok else 'HATA')
for i in req('GET',f'/v1/apps/{AID}/inAppPurchasesV2',params={'limit':50}).json()['data']: print('durum',i['attributes']['productId'],i['attributes']['state'])
