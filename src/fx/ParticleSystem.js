import { rand } from '../utils/math.js';
import { star } from '../game/TextureFactory.js';

// Ekran uzayında hafif parçacıklar. Her alet kendi "imzasını" bırakır:
// su damlası, köpük baloncuğu, taşlama kıvılcımı, boya buğusu, cila pırıltısı.
export class ParticleSystem {
  constructor() { this.list = []; this.max = 700; }

  add(p) {
    if (this.list.length >= this.max) this.list.shift();
    p.max = p.life;
    this.list.push(p);
  }

  tool(tool, x, y, intensity, color) {
    const n = 1 + Math.round(intensity * 4);
    for (let i = 0; i < n; i++) {
      switch (tool) {
        case 'hose':
          this.add({ type: 'dot', x, y, vx: rand(-160, 160), vy: rand(-260, -60), g: 900, drag: 0.5, life: rand(0.35, 0.6), size: rand(1.5, 3.5), color: 'rgba(140,200,255,0.9)' });
          break;
        case 'foam':
          this.add({ type: 'bubble', x: x + rand(-14, 14), y: y + rand(-14, 14), vx: rand(-60, 60), vy: rand(-90, -20), g: -30, drag: 1, life: rand(0.6, 1), size: rand(3, 8) });
          break;
        case 'grinder':
          this.add({ type: 'spark', x, y, vx: rand(-380, 380), vy: rand(-420, -80), g: 1100, drag: 0.2, life: rand(0.2, 0.4), size: 2, color: Math.random() < 0.5 ? '#ffb347' : '#ffe08a' });
          break;
        case 'spray':
          this.add({ type: 'mist', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-70, 70), vy: rand(-40, 40), g: 0, drag: 2, life: rand(0.35, 0.6), size: rand(5, 11), grow: 14, color });
          break;
        case 'polish':
          this.add({ type: 'star', x: x + rand(-20, 20), y: y + rand(-20, 20), vx: rand(-40, 40), vy: rand(-60, -10), g: 0, drag: 1.5, life: rand(0.4, 0.7), size: rand(1.5, 3), color: '#fffbe0' });
          break;
      }
    }
  }

  /** Düşen çamur parçası / pas pulu. */
  debris(layer, x, y) {
    this.add({ type: 'dot', x, y, vx: rand(-80, 80), vy: rand(-60, 40), g: 1300, drag: 0.3, life: rand(0.5, 0.8), size: rand(2, 4.5), color: layer === 'rust' ? '#8a4a22' : '#6b4a2b' });
  }

  burstSparkles(x, y, n, spread) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(spread * 0.3, spread);
      this.add({ type: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 120, drag: 2, life: rand(0.5, 0.9), size: rand(2, 4), color: Math.random() < 0.5 ? '#fff' : '#ffe066' });
    }
  }

  floatText(text, x, y, color = '#fff') {
    this.add({ type: 'text', text, x, y, vx: 0, vy: -55, g: 0, drag: 0, life: 1.1, size: 20, color });
  }

  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) { L[i] = L[L.length - 1]; L.pop(); continue; }
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k; p.vy *= k;
      p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.grow) p.size += p.grow * dt;
    }
  }

  draw(c) {
    for (const p of this.list) {
      const a = Math.min(1, (p.life / p.max) * 1.4);
      c.globalAlpha = a;
      switch (p.type) {
        case 'dot':
          c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size, 0, Math.PI * 2); c.fill(); break;
        case 'bubble':
          c.fillStyle = 'rgba(255,255,255,0.85)'; c.strokeStyle = 'rgba(120,170,220,0.7)'; c.lineWidth = 1;
          c.beginPath(); c.arc(p.x, p.y, p.size, 0, Math.PI * 2); c.fill(); c.stroke(); break;
        case 'spark':
          c.strokeStyle = p.color; c.lineWidth = p.size;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.stroke(); break;
        case 'mist':
          c.globalAlpha = a * 0.35; c.fillStyle = p.color;
          c.beginPath(); c.arc(p.x, p.y, p.size, 0, Math.PI * 2); c.fill(); break;
        case 'star':
          c.fillStyle = p.color; star(c, p.x, p.y, p.size); break;
        case 'text':
          c.font = `900 ${p.size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.strokeText(p.text, p.x, p.y);
          c.fillStyle = p.color; c.fillText(p.text, p.x, p.y); break;
      }
    }
    c.globalAlpha = 1;
  }
}
