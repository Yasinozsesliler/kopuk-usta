// Telefon Mesajlar uygulaması (v0.7, GLOBAL). Müdavimler, olaylar, alıcılar ve sistem bildirimleri buraya düşer.
const MAX = 40;
export class InboxManager {
  constructor(game) { this.g = game; this.list = []; }
  /** from: görünen ad · avatar: emoji · text: mesaj · tag: 'regular'|'event'|'project'|'system' */
  push(from, avatar, text, tag = 'system', act = null) {
    this.list.unshift({ from: String(from).slice(0, 40), avatar: String(avatar).slice(0, 8), text: String(text).slice(0, 240), tag, at: Date.now(), read: false, act, reply: null });
    this.list.length = Math.min(this.list.length, MAX);
    this.g.bus.emit('inbox:new', { msg: this.list[0] });
  }
  /** Cevaplanan randevu mesajı: düğmeler kalkar, cevap baloncuğu görünür (reply null → süresi doldu) */
  resolve(apptId, reply) {
    const m = this.list.find((x) => x.act?.type === 'appt' && x.act.id === apptId);
    if (m) { m.act = { ...m.act, done: true }; m.reply = reply; }
  }
  get pendingActions() { return this.list.filter((m) => m.act && !m.act.done).length; }
  get unread() { return this.list.filter((m) => !m.read).length; }
  markAll() { for (const m of this.list) m.read = true; }
  serialize() { return this.list; }
  apply(d) {
    this.list = (Array.isArray(d) ? d : []).filter((m) => m && typeof m.text === 'string').slice(0, MAX)
      .map((m) => ({ from: String(m.from || ''), avatar: String(m.avatar || '💬'), text: m.text, tag: String(m.tag || 'system'), at: Number(m.at) || 0, read: !!m.read,
        act: m.act ? { type: 'appt', id: 0, done: true } : null, reply: typeof m.reply === 'string' ? m.reply : null }));   // randevular oturuma özel: yüklemede kapanır
  }
}
