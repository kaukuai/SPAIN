// The golden cup that stands in Taiwan once the trip has been settled (「旅程結算」).
import { THREE } from './kit.js';

const INK = new THREE.MeshBasicMaterial({ color: '#2b2433', side: THREE.BackSide });
export function buildTrophy(gradient) {
  const toon = (color, glow = '#000000') => new THREE.MeshToonMaterial({ color, emissive: glow, gradientMap: gradient });
  const gold = toon('#ffc928', '#6b4300'), pale = toon('#ffe27a', '#6b4a00'), red = toon('#e5473b'), wood = toon('#7a4a2b'), root = new THREE.Group();
  const add = (geo, mat, { x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0, line = 1.06, parent = root } = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true;
    if (line) { const o = new THREE.Mesh(geo, INK); o.scale.setScalar(line); m.add(o); }
    parent.add(m); return m;
  };
  add(new THREE.CylinderGeometry(1.5, 1.75, .7, 8), wood, { y: .35, line: 1.05 });
  add(new THREE.CylinderGeometry(1.1, 1.25, .5, 8), red, { y: .95, line: 1.05 });
  add(new THREE.BoxGeometry(1.1, .34, .1), pale, { y: .38, z: 1.56, rx: -.3, line: 1.1 });
  add(new THREE.CylinderGeometry(.22, .62, .9, 16), gold, { y: 1.6 });
  add(new THREE.SphereGeometry(.34, 18, 12), pale, { y: 2.1 });
  const cup = [[0, 0], [.5, .06], [.95, .5], [1.2, 1.15], [1.3, 1.9], [1.42, 1.98], [1.42, 2.12], [1.22, 2.12], [1.14, 1.9], [0, 1.72]].map(([x, y]) => new THREE.Vector2(x, y));
  add(new THREE.LatheGeometry(cup, 28), gold, { y: 2.3, line: 1.045 });
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(.55, .13, 10, 20, Math.PI * 1.25), pale, { x: s * 1.32, y: 3.55, rz: s > 0 ? -Math.PI * .62 : Math.PI * .37, line: 1.06 });
  const pts = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .22 : .5; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const star = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: .16, bevelEnabled: false });
  add(star, toon('#fff6d8', '#5a4a10'), { y: 3.5, z: 1.14, rx: -.14, line: 0 });
  root.userData.trophy = true;
  return root;
}
