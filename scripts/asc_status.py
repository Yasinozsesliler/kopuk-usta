import os, time, jwt, requests
KID=os.environ['ASC_KEY_ID']; ISS=os.environ['ASC_ISSUER_ID']; P8=os.environ['ASC_KEY_P8']
B='https://api.appstoreconnect.apple.com'
def tok(): return jwt.encode({'iss':ISS,'iat':int(time.time()),'exp':int(time.time())+1100,'aud':'appstoreconnect-v1'},P8,algorithm='ES256',headers={'kid':KID,'typ':'JWT'})
def get(p,**k): return requests.get(B+p,headers={'Authorization':'Bearer '+tok()},**k).json()
AID=get('/v1/apps',params={'filter[bundleId]':'com.ozsstudio.kopukusta'})['data'][0]['id']
for v in get(f'/v1/apps/{AID}/appStoreVersions',params={'filter[platform]':'IOS'})['data']: print('version',v['attributes']['versionString'],v['attributes']['appStoreState'])
for s in get('/v1/reviewSubmissions',params={'filter[app]':AID,'limit':5})['data']: print('submission',s['id'][:8],s['attributes']['state'],s['attributes'].get('submittedDate'))
for b in get('/v1/builds',params={'filter[app]':AID,'sort':'-uploadedDate','limit':6,'include':'preReleaseVersion'})['data']:
    print('build',b['attributes']['version'],b['attributes']['processingState'],b['relationships']['preReleaseVersion']['data']['id'][:8],b['attributes'].get('uploadedDate'))
for pv in get('/v1/preReleaseVersions',params={'filter[app]':AID,'limit':5})['data']: print('prerelease',pv['id'][:8],pv['attributes']['version'])
