import { isNative } from './NativeBridge.js';
import { MockAdProvider } from './MockAdProvider.js';
import { MockIAPProvider } from './MockIAPProvider.js';
import { AdMobProvider } from './AdMobProvider.js';
import { RevenueCatProvider } from './RevenueCatProvider.js';
import { StoreKitProvider } from './StoreKitProvider.js';
import { NATIVE } from '../config/native.js';
import { platform } from './NativeBridge.js';
// Telefonda gerçek SDK'lar, tarayıcıda (prototip) test sağlayıcıları.
export const pickAdProvider = () => (isNative() ? new AdMobProvider() : new MockAdProvider());
// RevenueCat anahtarı henüz yoksa satın almalar doğrudan mağazadan yapılır (StoreKit / Play Billing).
const rcKey = () => (platform() === 'android' ? NATIVE.revenuecat.androidApiKey : NATIVE.revenuecat.iosApiKey) || '';
const rcReady = () => /^(appl|goog)_[A-Za-z0-9]{10,}$/.test(rcKey()) && !rcKey().includes('XXXX');
export const pickIAPProvider = () => (!isNative() ? new MockIAPProvider() : rcReady() ? new RevenueCatProvider() : new StoreKitProvider());
