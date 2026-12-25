// Photo stands in the 3D world: every place with memories gets an easel beside its door that shows
// our own photos (or the first lines of the journal) and turns to the next one while we stand there.
import { THREE } from './kit.js';

const PX = 256, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const GEO = { card: box(2.5, 2.9, .12), edge: box(2.72, 3.12, .1), pic: new THREE.PlaneGeometry(2.2, 2.2), leg: box(.16, 3.9, .16), bar: box(2.3, .18, .3), pin: new THREE.SphereGeometry(.17, 12, 8) };

export class MemoryStands {
  constructor(scene, gradient) {
    const toon = color => new THREE.MeshToonMaterial({ color, gradientMap: gradient });
    this.mat = { white: toon('#fffdf5'), wood: toon('#b9793f'), ink: new THREE.MeshBasicMaterial({ color: '#2b2433' }), pin: toon('#ff5a5f') };
    this.group = new THREE.Group(); scene.add(this.group);
    this.stands = new Map();
  }
  // spots: [{ key, x, y, z, slides: [{ src } | { text, mood }] }]
  set(spots) {
    const keep = new Set(spots.map(s => s.key));
    for (const [key, s] of this.stands) if (!keep.has(key)) { this.group.remove(s.root); s.tex.dispose(); s.pic.material.dispose(); this.stands.delete(key); }
    for (const spot of spots) {
      const sign = spot.slides.map(s => s.src || s.text).join('|');
      let s = this.stands.get(spot.key);
      if (!s) this.stands.set(spot.key, s = this.make(spot));
      if (s.sign !== sign) { s.sign = sign; s.slides = spot.slides; s.at = 0; this.paint(s); }
    }
  }
  make(spot) {
    const root = new THREE.Group(), card = new THREE.Group(), canvas = document.createElement('canvas');
    canvas.width = canvas.height = PX;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    mesh(GEO.edge, this.mat.ink, 0, 0, -.06, card); mesh(GEO.card, this.mat.white, 0, 0, 0, card).castShadow = true;
    const pic = mesh(GEO.pic, new THREE.MeshBasicMaterial({ map: tex }), 0, .2, .075, card);
    mesh(GEO.pin, this.mat.pin, 0, 1.42, .1, card);
    card.position.y = 2.75; card.rotation.x = -.07;
    for (const [x, tilt] of [[-.95, .1], [.95, -.1]]) mesh(GEO.leg, this.mat.wood, x, 1.9, -.2, root).rotation.z = tilt;
    mesh(GEO.leg, this.mat.wood, 0, 1.85, -.75, root).rotation.x = .3;
    mesh(GEO.bar, this.mat.wood, 0, 1.2, .02, root);
    root.add(card); root.position.set(spot.x, spot.y, spot.z); root.scale.setScalar(.92);
    const hit = mesh(box(3, 4.6, 1), new THREE.MeshBasicMaterial({ visible: false }), 0, 2.3, 0, root); hit.userData.memory = spot.key;
    this.group.add(root);
    return { key: spot.key, root, card, pic, tex, canvas, hit, slides: [], at: 0, next: 0, flip: -1 };
  }
  get hits() { return [...this.stands.values()].map(s => s.hit); }
  paint(s) {
    const slide = s.slides[s.at], g = s.canvas.getContext('2d'); if (!slide) return;
    const finish = () => { s.tex.needsUpdate = true; };
    if (!slide.src) {
      g.fillStyle = '#fff3c4'; g.fillRect(0, 0, PX, PX); g.strokeStyle = 'rgba(226,85,58,.25)'; g.lineWidth = 2;
      for (let y = 92; y < PX; y += 34) { g.beginPath(); g.moveTo(18, y); g.lineTo(PX - 18, y); g.stroke(); }
      g.fillStyle = '#2b2433'; g.textBaseline = 'alphabetic'; g.font = '34px sans-serif'; g.fillText(slide.mood || '📖', 18, 48);
      g.font = '800 23px "PingFang TC","Noto Sans TC",sans-serif';
      let x = 20, y = 84; for (const ch of slide.text.replace(/\s+/g, ' ')) { const w = g.measureText(ch).width; if (x + w > PX - 18) { x = 20; y += 34; if (y > PX - 10) break; } g.fillText(ch, x, y); x += w; }
      return finish();
    }
    const img = new Image(), at = s.at;
    img.onload = () => {
      if (s.at !== at) return;
      const side = Math.min(img.naturalWidth, img.naturalHeight), top = (img.naturalHeight - side) * .35;
      g.drawImage(img, (img.naturalWidth - side) / 2, top, side, side, 0, 0, PX, PX);
      if (slide.video) { g.fillStyle = 'rgba(43,36,51,.7)'; g.beginPath(); g.arc(PX / 2, PX / 2, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(PX / 2 - 11, PX / 2 - 17); g.lineTo(PX / 2 + 19, PX / 2); g.lineTo(PX / 2 - 11, PX / 2 + 17); g.fill(); }
      finish();
    };
    img.src = slide.src;
  }
  update(dt, t, yaw, party) {
    for (const s of this.stands.values()) {
      s.root.rotation.y = yaw; // always readable from where the camera is
      if (s.flip >= 0) {
        const was = s.flip; s.flip = Math.min(1, s.flip + dt * 2.2);
        if (was < .5 && s.flip >= .5) { s.at = (s.at + 1) % s.slides.length; this.paint(s); }
        s.card.scale.x = Math.max(.03, Math.abs(Math.cos(s.flip * Math.PI)));
        if (s.flip === 1) { s.flip = -1; s.card.scale.x = 1; s.next = t + 3.2; }
      } else if (s.slides.length > 1 && t > s.next && party && Math.hypot(party.x - s.root.position.x, party.z - s.root.position.z) < 9) { if (s.next) s.flip = 0; else s.next = t + 2.5; }
    }
  }
}
