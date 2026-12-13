// Basit, yeniden kullanılabilir durum makinesi.
// states: { ad: { enter(from, data), update(dt, timeInState), exit(to) } }
// Callback'ler "owner" bağlamında çalışır (this = owner).
export class StateMachine {
  constructor(owner, states, initial = null) {
    this.owner = owner;
    this.states = states;
    this.name = null;
    this.time = 0;
    if (initial) this.change(initial);
  }

  change(name, data) {
    if (this.name === name) return;
    const next = this.states[name];
    if (!next) throw new Error(`Bilinmeyen durum: ${name}`);
    const from = this.name;
    this.states[from]?.exit?.call(this.owner, name);
    this.name = name;
    this.time = 0;
    next.enter?.call(this.owner, from, data);
  }

  update(dt) {
    this.time += dt;
    this.states[this.name]?.update?.call(this.owner, dt, this.time);
  }

  is(name) { return this.name === name; }
}
