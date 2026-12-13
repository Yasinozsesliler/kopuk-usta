// ─────────────────────────────────────────────────────────────
// NotificationProvider ARAYÜZÜ (yerel bildirim):
//   available(): boolean
//   requestPermission(): Promise<boolean>
//   schedule(list: [{ id:number, title, body, at: Date }]): Promise<void>
//   cancelAll(): Promise<void>
// Capacitor: @capacitor/local-notifications kuruluysa CapacitorNotificationProvider kendiliğinden kullanılır.
// Web/test: MockNotificationProvider planı hafızada tutar (window.__notif ile görülebilir).
// ─────────────────────────────────────────────────────────────
import { plugin } from './NativeBridge.js';
export class CapacitorNotificationProvider {
  get plugin() { return plugin('LocalNotifications'); }
  available() { return !!this.plugin; }
  async requestPermission() {
    try { const r = await this.plugin.requestPermissions(); return r.display === 'granted'; } catch { return false; }
  }
  async schedule(list) {
    if (!list.length) return;
    await this.plugin.schedule({ notifications: list.map((n) => ({ id: n.id, title: n.title, body: n.body, schedule: { at: n.at, allowWhileIdle: true }, smallIcon: 'ic_stat_icon' })) });
  }
  async cancelAll() {
    try { const p = await this.plugin.getPending(); if (p.notifications.length) await this.plugin.cancel({ notifications: p.notifications.map((n) => ({ id: n.id })) }); } catch { /* yoksay */ }
  }
}

export class MockNotificationProvider {
  constructor() { this.planned = []; this.granted = false; window.__notif = this; }
  available() { return true; }
  async requestPermission() { this.granted = true; return true; }
  async schedule(list) { this.planned = list.map((n) => ({ ...n, at: new Date(n.at).toISOString() })); }
  async cancelAll() { this.planned = []; }
}

export function pickNotificationProvider() {
  const cap = new CapacitorNotificationProvider();
  return cap.available() ? cap : new MockNotificationProvider();
}
