// Yöneticiler birbirini doğrudan çağırmak yerine olay yayınlar.
// Örn. Station 'vehicle:serviced' yayınlar; ses, para, öğretici ve reklam bunu dinler.
//
// Olay listesi:
//  cash:changed {delta}            station:started {station}
//  stage:complete {station,stage}  vehicle:serviced {station,vehicle,reward}
//  station:freed {station}         station:unlocked {station}
//  zone:unlocked {zone}            worker:hired {station}
//  customer:lost {vehicle}         upgrade:bought {id,level}
//  coin:collected {value}          iap:granted {productId}
export class EventBus {
  constructor() { this.map = new Map(); }

  on(evt, fn) {
    if (!this.map.has(evt)) this.map.set(evt, new Set());
    this.map.get(evt).add(fn);
    return () => this.off(evt, fn);
  }

  off(evt, fn) { this.map.get(evt)?.delete(fn); }

  emit(evt, payload) {
    const set = this.map.get(evt);
    if (!set) return;
    for (const fn of [...set]) fn(payload);
  }
}
