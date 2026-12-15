# Apple'a yüklemeden önce bilinen ret sebeplerini kontrol eder. Bir sorun varsa derleme durur.
import plistlib, sys, glob, re, json
from pathlib import Path
err = []
def chk(c, m):
    if not c: err.append(m)
info = plistlib.load(open('ios/App/App/Info.plist', 'rb'))
for f in sorted(set(glob.glob('ios/App/**/PrivacyInfo.xcprivacy', recursive=True))):
    try: p = plistlib.load(open(f, 'rb'))
    except Exception as e: err.append(f'{f}: okunamadı ({e})'); continue
    tr, dom = p.get('NSPrivacyTracking', False), p.get('NSPrivacyTrackingDomains', [])
    chk(not (tr and not dom), f'{f}: NSPrivacyTracking true ama NSPrivacyTrackingDomains boş (ITMS-91064)')
    chk(not (dom and not tr), f'{f}: tracking domain var ama NSPrivacyTracking false (ITMS-91064)')
    for t in p.get('NSPrivacyAccessedAPITypes', []):
        chk(t.get('NSPrivacyAccessedAPIType') and t.get('NSPrivacyAccessedAPITypeReasons'), f'{f}: API türü/sebebi eksik')
    for t in p.get('NSPrivacyCollectedDataTypes', []):
        for k in ('NSPrivacyCollectedDataType', 'NSPrivacyCollectedDataTypeLinked', 'NSPrivacyCollectedDataTypeTracking', 'NSPrivacyCollectedDataTypePurposes'):
            chk(k in t, f'{f}: veri türünde {k} eksik')
chk(info.get('GADApplicationIdentifier', '').startswith('ca-app-pub-'), 'Info.plist: GADApplicationIdentifier yok')
chk(len(info.get('NSUserTrackingUsageDescription', '')) > 20, 'Info.plist: ATT açıklaması (NSUserTrackingUsageDescription) yok')
chk(info.get('ITSAppUsesNonExemptEncryption') is False, 'Info.plist: ITSAppUsesNonExemptEncryption false değil')
chk(len(info.get('SKAdNetworkItems', [])) > 0, 'Info.plist: SKAdNetworkItems boş')
from PIL import Image
icon = Image.open('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
chk(icon.size == (1024, 1024) and icon.mode == 'RGB', f'App simgesi 1024x1024 ve şeffaflıksız olmalı ({icon.size} {icon.mode})')
pbx = open('ios/App/App.xcodeproj/project.pbxproj').read()
chk('PrivacyInfo.xcprivacy in Resources' in pbx, 'PrivacyInfo projeye eklenmemiş')
chk(re.search(r'PRODUCT_BUNDLE_IDENTIFIER = com\.ozsstudio\.kopukusta;', pbx), 'Bundle ID yanlış')
gsp = plistlib.load(open('ios/App/App/GoogleService-Info.plist', 'rb'))
chk(gsp.get('BUNDLE_ID') == 'com.ozsstudio.kopukusta' and gsp.get('GOOGLE_APP_ID', '').startswith('1:'), 'GoogleService-Info.plist bu uygulamaya ait değil')
chk('GoogleService-Info.plist in Resources' in pbx, 'GoogleService-Info.plist projeye eklenmemiş')
mine = {t['NSPrivacyCollectedDataType'] for t in plistlib.load(open('ios/App/App/PrivacyInfo.xcprivacy', 'rb')).get('NSPrivacyCollectedDataTypes', [])}
chk({'NSPrivacyCollectedDataTypeCrashData', 'NSPrivacyCollectedDataTypeProductInteraction'} <= mine, 'Firebase var ama gizlilik bildiriminde çökme/etkileşim verisi yok')
nat = open('src/config/native.js').read()
chk(not re.search(r"iosApiKey:\s*'appl_X", nat), 'native.js: RevenueCat anahtarı yer tutucu')
chk(re.search(r'testing:\s*false', nat), 'native.js: AdMob test modu açık')
if err:
    print('ÖN KONTROL BAŞARISIZ:'); [print(' -', e) for e in err]; sys.exit(1)
print('Ön kontrol tamam ✓')
