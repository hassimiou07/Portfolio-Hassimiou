// Objets 3D du portfolio, modelés en code (aucun fichier de modèle à télécharger).
// Chaque fonction renvoie { group, update(dt, t, actif) } ; l'objet est posé sur y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Couleur du thème : partagée par tous les objets ---------- */

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const accent = new THREE.Color('#3ddc97');
export const accent2 = new THREE.Color('#5cc8ff');
const accentUsers = [];
const useAccent = (fn) => { accentUsers.push(fn); fn(); };
export function refreshAccent() {
  accent.set(css('--green') || '#3ddc97');
  accent2.set(css('--cyan') || '#5cc8ff');
  accentUsers.forEach((fn) => fn());
}
export const onAccent = useAccent;
accent.set(css('--green') || '#3ddc97');
accent2.set(css('--cyan') || '#5cc8ff');
new MutationObserver(refreshAccent).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

/* ---------- Matières ---------- */

// Toutes les matières ont une texture (blanche par défaut) et les mêmes options : la carte graphique
// ne prépare alors qu'un seul programme, ce qui raccourcit nettement le chargement.
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.colorSpace = THREE.SRGBColorSpace;
white.needsUpdate = true;
export const std = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, map: white, ...extra });
export const mat = {
  plastic: std('#d9d2bf', 0.55),
  plasticDark: std('#a9a28f', 0.6),
  charcoal: std('#1b242d', 0.5, 0.2),
  black: std('#07090c', 0.35),
  steel: std('#c3ccd4', 0.24, 0.95),
  darkSteel: std('#4b5761', 0.35, 0.85),
  wood: std('#6d452b', 0.62),
  paper: std('#efe7d6', 0.85),
  accent: std('#3ddc97', 0.38),
  accent2: std('#5cc8ff', 0.4),
  glow: new THREE.MeshBasicMaterial({ color: '#3ddc97', toneMapped: false }),
  amber: new THREE.MeshBasicMaterial({ color: '#ffc15e', toneMapped: false }),
};
useAccent(() => {
  mat.accent.color.copy(accent);
  mat.accent2.color.copy(accent2);
  mat.glow.color.copy(accent);
});

export function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, r = 0.12, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r1, r2, h, seg = 40) => new THREE.CylinderGeometry(r1, r2, h, seg);
const ease = (cur, goal, dt, k = 8) => cur + (goal - cur) * (1 - Math.exp(-dt * k));

function roundRect(target, w, h, r) {
  const x = -w / 2;
  const y = -h / 2;
  target.moveTo(x + r, y);
  target.lineTo(x + w - r, y); target.quadraticCurveTo(x + w, y, x + w, y + r);
  target.lineTo(x + w, y + h - r); target.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  target.lineTo(x + r, y + h); target.quadraticCurveTo(x, y + h, x, y + h - r);
  target.lineTo(x, y + r); target.quadraticCurveTo(x, y, x + r, y);
  return target;
}
export function frameGeo(w, h, holeW, holeH, depth, r, holeR, bevel = 0.12, holeY = 0) {
  const s = roundRect(new THREE.Shape(), w, h, r);
  const hole = roundRect(new THREE.Path(), holeW, holeH, holeR);
  if (holeY) hole.curves.forEach((c) => ['v0', 'v1', 'v2'].forEach((k) => { if (c[k]) c[k].y += holeY; }));
  // Les courbes voisines ne partagent pas leurs points : chaque extrémité est bien décalée une seule fois.
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 });
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ---------- Reflets : petit studio de panneaux lumineux ---------- */

export function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0a1218');
  const panel = (color, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel('#ffe2b8', 9, 6, 4, 6, 8, 5);
  panel('#9fd0ff', 5, 3, 9, -9, 3, 3);
  panel('#cfeaff', 3, 10, 1.4, 0, 2, 10);
  panel('#7be0b8', 2, 6, 6, 0, -8, 2);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.03).texture;
  pmrem.dispose();
  return tex;
}

/* ---------- Écran cathodique ---------- */

export function monitor(sw, sh) {
  const group = new THREE.Group();
  const small = sw < 6;
  const side = small ? 0.42 : 0.75;
  const chin = small ? 0.95 : 1.25;
  const w = sw + side * 2;
  const h = sh + side + chin;
  const cy = h / 2 + 0.75;
  const body = new THREE.Group();
  body.position.y = cy;
  group.add(body);

  const holeY = (chin - side) / 2;
  const bezel = mesh(frameGeo(w, h, sw + 0.24, sh + 0.24, 1.1, 0.5, 0.34, 0.14, holeY), mat.plastic, 0, 0, -1.1);
  body.add(bezel);
  body.add(mesh(box(w - 0.1, h - 0.1, 1.6, 0.45), mat.plastic, 0, 0, -2));
  body.add(mesh(box(w * 0.86, h * 0.84, 2.6, 0.7), mat.plasticDark, 0, 0, -3.6));
  body.add(mesh(box(w * 0.62, h * 0.6, 1.8, 0.6), mat.plasticDark, 0, -0.2, -5.4));

  // Façade : bouton, voyant, grille
  const by = -h / 2 + (small ? 0.44 : 0.62);
  const knob = mesh(cyl(0.27, 0.3, 0.3), mat.plasticDark, w / 2 - 0.95, by, 0.28);
  knob.rotation.x = Math.PI / 2;
  const led = mesh(new THREE.SphereGeometry(0.09, 16, 12), mat.glow, w / 2 - 1.6, by, 0.16);
  led.castShadow = false;
  body.add(knob, led);
  for (let i = 0; i < 7; i += 1) body.add(mesh(box(0.09, 0.42, 0.06, 0.03, 1), mat.charcoal, -w / 2 + 0.85 + i * 0.22, by, 0.14));

  // Vitre percée : laisse voir le vrai terminal HTML, placé derrière le canevas
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(sw + 0.3, sh + 0.3),
    new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending }),
  );
  glass.position.set(0, holeY, -0.3);
  body.add(glass);

  group.add(mesh(box(w * 0.5, 0.5, 4, 0.2), mat.plasticDark, 0, 0.6, -2.4));
  group.add(mesh(box(w * 0.66, 0.4, 5, 0.18), mat.plastic, 0, 0.2, -2));
  return { group, screen: new THREE.Vector3(0, cy + holeY, -0.3), update() {} };
}

/* ---------- Clavier AZERTY : les touches s'enfoncent vraiment ---------- */

function capGeometry(w, h, d, r = 0.09, taper = 0.8) {
  const g = box(w, h, d, r, 3);
  const p = g.attributes.position;
  const inset = (1 - taper) * d / 2;
  for (let i = 0; i < p.count; i += 1) {
    const k = (p.getY(i) + h / 2) / h;
    p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * inset * k * Math.min(1, Math.abs(p.getX(i)) / (w / 4)));
    p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * inset * k * Math.min(1, Math.abs(p.getZ(i)) / (d / 4)));
  }
  g.computeVertexNormals();
  return g;
}

export function keyboard() {
  const group = new THREE.Group();
  const U = 0.66;
  const rows = [
    ['²', ...'1234567890', ')', '=', ['Backspace', 2]],
    [['Tab', 1.5], ...'azertyuiop', '^', '$', ['Enter', 1.5]],
    [['Caps', 1.75], ...'qsdfghjklm', 'ù', ['*', 2.25]],
    [['Shift', 1.25], '<', ...'wxcvbn,;:!', ['Shift2', 2.75]],
    [['Ctrl', 1.5], ['Alt', 1.5], [' ', 7], ['AltGr', 1.5], ['ArrowUp', 1.75], ['ArrowDown', 1.75]],
  ];
  const legends = { Backspace: '←', Enter: '↵', Tab: '⇥', Caps: '⇪', Shift: '⇧', Shift2: '⇧', Ctrl: 'ctrl', Alt: 'alt', AltGr: 'alt', ArrowUp: '↑', ArrowDown: '↓', ' ': '' };
  const all = rows.flat().map((k) => (Array.isArray(k) ? k[0] : k));
  const cell = 64;
  const cols = 10;
  const lines = Math.ceil(all.length / cols);
  const atlas = canvasTexture(cols * cell, lines * cell, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    all.forEach((k, i) => {
      const s = legends[k] ?? k.toUpperCase();
      c.font = `600 ${s.length > 1 ? 24 : 38}px ui-monospace, Consolas, monospace`;
      c.fillText(s, (i % cols + 0.5) * cell, (Math.floor(i / cols) + 0.53) * cell);
    });
  });
  const inkDark = new THREE.MeshBasicMaterial({ map: atlas, color: '#2a2f33', transparent: true });
  const inkLight = new THREE.MeshBasicMaterial({ map: atlas, color: '#04130c', transparent: true });

  const base = mesh(box(15 * U + 0.6, 0.55, 5 * U + 0.6, 0.22), mat.charcoal, 0, 0.42, 0);
  const deck = new THREE.Group();
  deck.rotation.x = 0.09;
  deck.add(base);
  group.add(deck);

  const geos = {};
  const keys = {};
  let n = 0;
  rows.forEach((row, r) => {
    let x = -7.5 * U;
    row.forEach((def) => {
      const [id, w] = Array.isArray(def) ? def : [def, 1];
      geos[w] = geos[w] || capGeometry(w * U - 0.06, 0.42, U - 0.06);
      const special = ['Enter', 'Backspace'].includes(id);
      const cap = mesh(geos[w], special ? mat.accent : (w > 1 && id !== ' ' ? mat.plasticDark : mat.plastic), x + (w * U) / 2, 0.86, (r - 2) * U);
      const g = new THREE.PlaneGeometry(0.4, 0.4);
      const uv = g.attributes.uv;
      const cx = n % cols;
      const cy = Math.floor(n / cols);
      for (let i = 0; i < 4; i += 1) uv.setXY(i, (cx + uv.getX(i)) / cols, 1 - (cy + 1 - uv.getY(i)) / lines);
      const ink = new THREE.Mesh(g, special ? inkLight : inkDark);
      ink.rotation.x = -Math.PI / 2;
      ink.position.y = 0.216;
      if (id !== ' ') cap.add(ink);
      deck.add(cap);
      cap.userData.key = id;
      keys[id] = { cap, down: 0, y: cap.position.y };
      x += w * U;
      n += 1;
    });
  });

  const plain = (k) => (k.length === 1 ? k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') || k : k);
  return {
    group,
    caps: Object.values(keys).map((k) => k.cap),
    press(raw) {
      const k = keys[raw] || keys[plain(raw)] || keys[{ '-': '6', _: '8', '.': ';', '/': ':', '?': ',' }[raw]];
      if (k) k.down = 1;
    },
    update(dt) {
      let moving = false;
      Object.values(keys).forEach((k) => {
        if (k.down <= 0 && k.cap.position.y === k.y) return;
        moving = true;
        k.down = Math.max(0, k.down - dt * 7);
        k.cap.position.y = k.down > 0 ? k.y - 0.17 * Math.min(1, k.down * 1.6) : k.y;
      });
      return moving;
    },
  };
}

/* ---------- À propos : portrait encadré et ballon de basket ---------- */

function basketball(r) {
  const W = 512;
  const H = 256;
  const seam = 0.02;
  const map = canvasTexture(W, H, (c) => {
    const img = c.createImageData(W, H);
    const px = img.data;
    for (let j = 0; j < H; j += 1) {
      const th = ((j + 0.5) / H) * Math.PI;
      for (let i = 0; i < W; i += 1) {
        const ph = (i / W) * Math.PI * 2;
        const x = Math.sin(th) * Math.cos(ph);
        const y = Math.cos(th);
        const z = Math.sin(th) * Math.sin(ph);
        const line = Math.min(Math.abs(y), Math.abs(z), Math.abs(Math.abs(x) - 0.66) * 1.3) < seam;
        const o = (j * W + i) * 4;
        const n = Math.random();
        px[o] = line ? 26 : 196 + n * 34;
        px[o + 1] = line ? 18 : 84 + n * 28;
        px[o + 2] = line ? 15 : 32 + n * 16;
        px[o + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  });
  return mesh(new THREE.SphereGeometry(r, 48, 32), std('#ffffff', 0.72, 0, { map }));
}

export function portrait(photoUrl) {
  const group = new THREE.Group();
  const frame = new THREE.Group();
  frame.add(mesh(frameGeo(3.7, 4.1, 2.9, 3.3, 0.3, 0.18, 0.08, 0.08), mat.wood));
  frame.add(mesh(box(3.5, 3.9, 0.12, 0.04), mat.charcoal, 0, 0, 0));
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 3.36), std('#1b242d', 0.45));
  photo.position.z = 0.1;
  photo.receiveShadow = true;
  new THREE.TextureLoader().load(photoUrl, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const ratio = (t.image.width / t.image.height) / (2.96 / 3.36);
    if (ratio > 1) { t.repeat.x = 1 / ratio; t.offset.x = (1 - 1 / ratio) / 2; } else { t.repeat.y = ratio; t.offset.y = (1 - ratio) * 0.7; }
    photo.material.map = t;
    photo.material.color.set('#ffffff');
  });
  frame.add(photo);
  frame.position.set(-0.9, 2.1, -0.4);
  frame.rotation.x = -0.13;
  frame.rotation.y = 0.16;
  const ball = basketball(1.25);
  ball.position.set(1.75, 1.25, 0.9);
  ball.rotation.set(0.4, 0.5, 0.35);
  group.add(frame, ball);
  let hop = 0;
  return {
    group,
    update(dt, t, active) {
      hop = ease(hop, active ? 1 : 0, dt, 5);
      if (reduceMotion) return false;
      ball.position.y = 1.25 + Math.abs(Math.sin(t * 4.2)) * 1.1 * hop;
      ball.rotation.y += dt * 3 * hop;
      return hop > 0.01;
    },
  };
}

/* ---------- Projets : baie de serveurs ---------- */

export function server() {
  const group = new THREE.Group();
  group.add(mesh(frameGeo(4.2, 5.3, 3.7, 4.8, 3.2, 0.2, 0.08, 0.07), mat.darkSteel, 0, 2.75, -1.7));
  group.add(mesh(box(4, 5.1, 0.2, 0.06), mat.charcoal, 0, 2.75, -1.6));
  const leds = [];
  const units = [];
  const ledGeo = new THREE.SphereGeometry(0.075, 12, 10);
  for (let i = 0; i < 4; i += 1) {
    const u = new THREE.Group();
    u.position.set(0, 0.98 + i * 1.18, 0);
    u.add(mesh(box(3.6, 1.06, 3, 0.07), i === 2 ? mat.accent : mat.charcoal, 0, 0, -0.05));
    for (let s = 0; s < 9; s += 1) u.add(mesh(box(0.1, 0.62, 0.06, 0.03, 1), mat.black, -1.35 + s * 0.2, 0, 1.47));
    [-1, 1].forEach((k) => u.add(mesh(box(0.09, 0.7, 0.22, 0.04, 2), mat.steel, k * 1.68, 0, 1.55)));
    for (let l = 0; l < 3; l += 1) {
      const m = new THREE.Mesh(ledGeo, (l === 0 ? mat.amber : mat.glow));
      m.position.set(0.75 + l * 0.3, 0.2, 1.47);
      u.add(m);
      leds.push({ m, f: 2 + ((i * 3 + l) * 1.7) % 5, p: i * 2 + l });
    }
    u.add(mesh(box(0.72, 0.2, 0.06, 0.04, 2), mat.black, 1.05, -0.22, 1.47));
    group.add(u);
    units.push(u);
  }
  let out = 0;
  return {
    group,
    update(dt, t, active) {
      if (!reduceMotion) leds.forEach((l) => l.m.scale.setScalar(Math.sin(t * l.f + l.p) > -0.35 ? 1 : 0.35));
      out = ease(out, active ? 1 : 0, dt, 6);
      units[2].position.z = out * 0.9;
      units[0].position.z = out * 0.4;
      return out > 0.01;
    },
  };
}

/* ---------- Pentest : cadenas ---------- */

export function padlock() {
  const group = new THREE.Group();
  const body = mesh(box(3.5, 2.9, 1.5, 0.42, 6), mat.accent, 0, 1.46, 0);
  group.add(body);
  [-1, 1].forEach((k) => group.add(mesh(box(3.62, 0.24, 1.6, 0.1, 3), mat.darkSteel, 0, 1.46 + k * 1.02, 0)));
  const plate = mesh(cyl(0.66, 0.7, 0.14, 48), mat.steel, 0, 1.46, 0.78);
  plate.rotation.x = Math.PI / 2;
  const hole = mesh(cyl(0.2, 0.2, 0.05), mat.black, 0, 1.6, 0.85);
  hole.rotation.x = Math.PI / 2;
  group.add(plate, hole, mesh(box(0.17, 0.5, 0.05, 0.02, 1), mat.black, 0, 1.32, 0.85));

  const pts = [new THREE.Vector3(-1.05, -0.9, 0), new THREE.Vector3(-1.05, 0.9, 0)];
  for (let i = 1; i < 16; i += 1) {
    const a = Math.PI - (i / 16) * Math.PI;
    pts.push(new THREE.Vector3(Math.cos(a) * 1.05, 0.9 + Math.sin(a) * 1.05, 0));
  }
  pts.push(new THREE.Vector3(1.05, 0.9, 0), new THREE.Vector3(1.05, 0.1, 0));
  const shackle = new THREE.Group();
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 90, 0.27, 18), mat.steel, 1.05, 0, 0);
  const tip = mesh(new THREE.SphereGeometry(0.27, 18, 12), mat.steel, 2.1, 0.1, 0);
  shackle.add(tube, tip);
  shackle.position.set(-1.05, 2.75, 0);
  group.add(shackle);
  let open = 0;
  return {
    group,
    update(dt, t, active) {
      open = ease(open, active ? 1 : 0, dt, 7);
      shackle.position.y = 2.75 + Math.min(1, open * 1.8) * 0.72;
      shackle.rotation.y = -Math.max(0, open - 0.35) * 1.25;
      return open > 0.01;
    },
  };
}

/* ---------- Contact : enveloppe ---------- */

export function envelope() {
  const group = new THREE.Group();
  const g = new THREE.Group();
  const W = 4.4;
  const H = 2.9;
  const tri = (pts, d) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 3 });
  };
  const shade = std('#d8cdb6', 0.85);
  g.add(mesh(box(W, H, 0.12, 0.05), mat.paper, 0, H / 2, -0.2));
  const letter = mesh(box(W - 0.5, H - 0.4, 0.06, 0.02, 1), std('#ffffff', 0.9), 0, H / 2, -0.06);
  for (let i = 0; i < 4; i += 1) letter.add(mesh(box(i === 0 ? 1.4 : 3 - i * 0.3, 0.1, 0.03, 0.01, 1), i === 0 ? mat.accent : mat.darkSteel, i === 0 ? -0.85 : -0.05 - i * 0.15, 0.95 - i * 0.36, 0.04));
  g.add(letter);
  g.add(mesh(tri([[-W / 2, 0], [-W / 2, H], [0, H * 0.45]], 0.06), shade, 0, 0, 0.03));
  g.add(mesh(tri([[W / 2, 0], [W / 2, H], [0, H * 0.45]], 0.06), shade, 0, 0, 0.03));
  g.add(mesh(tri([[-W / 2, 0], [W / 2, 0], [0, H * 0.6]], 0.07), mat.paper, 0, 0, 0.12));
  const flap = new THREE.Group();
  flap.position.set(0, H, 0.12);
  flap.add(mesh(tri([[-W / 2, 0], [W / 2, 0], [0, -H * 0.62]], 0.07), mat.paper, 0, 0, 0.1));
  const seal = mesh(cyl(0.44, 0.48, 0.16, 36), mat.accent, 0, -H * 0.5, 0.26);
  seal.rotation.x = Math.PI / 2;
  flap.add(seal);
  g.add(flap);
  g.rotation.x = -0.16;
  g.position.set(0, 0.08, 0.1);
  group.add(g);
  group.add(mesh(box(2.4, 0.3, 1.5, 0.1), mat.wood, 0, 0.12, 0.05));
  let open = 0;
  return {
    group,
    update(dt, t, active) {
      open = ease(open, active ? 1 : 0, dt, 6);
      flap.rotation.x = -open * 2.75;
      letter.position.y = H / 2 + Math.max(0, open - 0.45) * 2.3;
      return open > 0.01;
    },
  };
}

/* ---------- Détail d'un projet : touche de clavier géante avec le logo ---------- */

export function keycap({ glyph, font, image }) {
  const group = new THREE.Group();
  const cap = new THREE.Group();
  cap.add(mesh(capGeometry(4, 2.3, 4, 0.42, 0.74), image ? mat.plastic : mat.accent, 0, 1.75, 0));
  const S = 512;
  const tex = canvasTexture(S, S, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (glyph) {
      c.fillStyle = '#04130c';
      c.font = font;
      c.fillText(glyph, S / 2, S / 2);
    } else if (image) {
      const k = Math.min(S / (image.naturalWidth || S), S / (image.naturalHeight || S)) * 0.92;
      const w = (image.naturalWidth || S) * k;
      const h = (image.naturalHeight || S) * k;
      c.drawImage(image, (S - w) / 2, (S - h) / 2, w, h);
    }
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 2.915;
  cap.add(top);
  group.add(mesh(box(4.9, 0.7, 4.9, 0.3), mat.charcoal, 0, 0.35, 0), mesh(box(1.5, 1, 1.5, 0.1), mat.darkSteel, 0, 1, 0), cap);
  let down = 0;
  return {
    group,
    pitch: 0.72,
    update(dt, t, active) {
      down = ease(down, active ? 1 : 0, dt, 14);
      cap.position.y = -down * 0.5;
      return true;
    },
  };
}

/* ---------- Petits objets du bureau ---------- */

export function mug() {
  const group = new THREE.Group();
  const prof = [[0, 0], [0.78, 0], [0.86, 0.08], [0.88, 1.9], [0.83, 1.96], [0.77, 1.9], [0.75, 0.25], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  group.add(mesh(new THREE.LatheGeometry(prof, 44), mat.accent2));
  const coffee = mesh(new THREE.CircleGeometry(0.76, 32), std('#1c0f08', 0.15), 0, 1.6, 0);
  coffee.rotation.x = -Math.PI / 2;
  group.add(coffee);
  const handle = mesh(new THREE.TorusGeometry(0.5, 0.12, 14, 30, Math.PI), mat.accent2, 0.85, 1, 0);
  handle.rotation.z = -Math.PI / 2;
  group.add(handle);
  return { group, update() {} };
}

export function lamp() {
  const group = new THREE.Group();
  group.add(mesh(cyl(1.25, 1.35, 0.3), mat.charcoal, 0, 0.15, 0));
  const rod = (a, b, r = 0.11) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const m = mesh(cyl(r, r, d.length(), 16), mat.steel);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return m;
  };
  const a = new THREE.Vector3(0, 0.3, 0);
  const b = new THREE.Vector3(1.3, 6.2, 0);
  const c = new THREE.Vector3(-2, 10.2, 1.2);
  group.add(rod(a, b), rod(b, c));
  [b, c].forEach((p) => group.add(mesh(new THREE.SphereGeometry(0.26, 20, 14), mat.charcoal, p.x, p.y, p.z)));
  const head = new THREE.Group();
  head.position.copy(c);
  const shade = mesh(new THREE.LatheGeometry([[0.7, -0.05], [1.44, -1.3], [1.5, -1.3], [0.75, 0], [0.5, 0.45], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 48), mat.accent);
  shade.castShadow = false;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.52, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe0a8').multiplyScalar(1.6), toneMapped: false }));
  bulb.position.y = -0.75;
  head.add(shade, bulb);
  head.rotation.set(-0.3, 0, -0.42);
  group.add(head);
  return { group, head: c, update() {} };
}
