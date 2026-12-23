// Accueil : le bureau en 3D. Le terminal reste du vrai HTML, affiché dans l'écran cathodique.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import {
  accent, onAccent, box, envelope, frameGeo, keyboard, lamp, mat, mesh, monitor, mug, padlock, portrait, reduceMotion, server, std, studioEnvironment,
} from './kit.js';

const root = document.documentElement;
const stage = document.getElementById('stage');
const terminal = document.querySelector('.terminal');
const input = document.getElementById('cmd');
const links = Array.from(document.querySelectorAll('.stage-link'));
const enterBtn = document.getElementById('stage-enter');
const backBtn = document.getElementById('stage-back');

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PX = 0.01; // 100 pixels du terminal = 1 unité de la scène

async function start() {
  /* ---------- Rendu ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.className = 'stage__gl';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  let ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(ratio);

  const cssRenderer = new CSS3DRenderer();
  cssRenderer.domElement.className = 'stage__css';
  stage.prepend(cssRenderer.domElement, renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070d13');
  scene.environment = studioEnvironment(renderer);
  const cssScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 160);

  /* ---------- Lumières ---------- */
  scene.add(new THREE.HemisphereLight('#7fb0c9', '#2a1a10', 1.1));
  const moon = new THREE.DirectionalLight('#8fbfff', 0.9);
  moon.position.set(14, 16, 6);
  scene.add(moon);
  const spot = new THREE.SpotLight('#ffcf91', 1650, 60, 0.95, 0.75, 2);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.camera.near = 4;
  spot.shadow.camera.far = 45;
  spot.shadow.bias = -0.0006;
  spot.shadow.normalBias = 0.04;
  scene.add(spot, spot.target);
  const screenLight = new THREE.PointLight('#3ddc97', 60, 22, 2);
  scene.add(screenLight);
  onAccent(() => screenLight.color.copy(accent));

  /* ---------- Pièce : panneau perforé, fenêtre sur Grenoble, bureau ---------- */
  const WALL = -10;
  const win = { x: 12.6, y: 11.2, w: 9, h: 8 };
  const wallShape = new THREE.Shape([[-60, -14], [60, -14], [60, 40], [-60, 40]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2(win.x + (x * win.w) / 2, win.y + (y * win.h) / 2)));
  wallShape.holes.push(hole);
  const dots = document.createElement('canvas');
  dots.width = 64;
  dots.height = 64;
  const dc = dots.getContext('2d');
  dc.fillStyle = '#fff';
  dc.fillRect(0, 0, 64, 64);
  dc.fillStyle = '#4c5a60';
  dc.beginPath();
  dc.arc(32, 32, 6, 0, Math.PI * 2);
  dc.fill();
  const dotTex = new THREE.CanvasTexture(dots);
  dotTex.wrapS = THREE.RepeatWrapping;
  dotTex.wrapT = THREE.RepeatWrapping;
  dotTex.repeat.set(0.8, 0.8);
  dotTex.colorSpace = THREE.SRGBColorSpace;
  dotTex.anisotropy = 8;
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(wallShape), std('#23424b', 0.9, 0, { map: dotTex }));
  wall.position.z = WALL;
  wall.receiveShadow = true;
  scene.add(wall);

  const room = new THREE.Group();
  scene.add(room);
  const windowFrame = mesh(frameGeo(win.w + 1, win.h + 1, win.w - 0.1, win.h - 0.1, 0.7, 0.12, 0.05, 0.08), mat.wood, win.x, win.y, WALL - 0.2);
  const sill = mesh(box(win.w + 2, 0.35, 1.6, 0.1), mat.wood, win.x, win.y - win.h / 2 - 0.55, WALL + 0.8);
  const barV = mesh(box(0.28, win.h, 0.3, 0.05), mat.wood, win.x, win.y, WALL + 0.1);
  const barH = mesh(box(win.w, 0.28, 0.3, 0.05), mat.wood, win.x, win.y + 0.9, WALL + 0.1);
  const outside = new THREE.Group();
  outside.position.set(win.x, win.y, WALL);
  scene.add(outside);
  room.add(windowFrame, sill, barV, barH);

  const flat = (color) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false });
  const skyC = document.createElement('canvas');
  skyC.width = 4;
  skyC.height = 256;
  const sg = skyC.getContext('2d');
  const grad = sg.createLinearGradient(0, 0, 0, 256);
  [[0, '#0a1838'], [0.5, '#1f3f72'], [0.78, '#5b78a6'], [1, '#d99a7c']].forEach(([k, c]) => grad.addColorStop(k, c));
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 4, 256);
  const skyT = new THREE.CanvasTexture(skyC);
  skyT.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), new THREE.MeshBasicMaterial({ map: skyT, toneMapped: false }));
  sky.position.set(0, 4, -26);
  outside.add(sky);
  const ridge = (z, color, pts, snow) => {
    const s = new THREE.Shape();
    s.moveTo(-30, -14);
    pts.forEach(([x, y]) => s.lineTo(x, y));
    s.lineTo(30, -14);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), flat(color));
    m.position.z = z;
    outside.add(m);
    if (!snow) return;
    snow.forEach((tri) => {
      const c = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tri.map(([x, y]) => new THREE.Vector2(x, y)))), flat('#d5e3f3'));
      c.position.z = z + 0.05;
      outside.add(c);
    });
  };
  ridge(-20, '#3d5a86', [[-30, 1], [-15, 3], [-10, 1.6], [-6, 4.6], [-3, 2.6], [1, 5.6], [4.5, 2.8], [8, 4.4], [13, 1.8], [18, 4], [30, 1]], [
    [[-7.4, 3.55], [-6, 4.6], [-4.7, 3.75], [-5.4, 3.3], [-6, 3.8], [-6.7, 3.2]],
    [[-0.9, 4.2], [1, 5.6], [2.7, 4.2], [1.9, 3.7], [1.1, 4.4], [0.2, 3.6]],
    [[6.7, 3.8], [8, 4.4], [9.6, 3.6], [8.7, 3.2], [8, 3.8], [7.3, 3.3]],
  ]);
  ridge(-14, '#22395c', [[-30, -1], [-12, 1.2], [-7, -0.6], [-3, 1], [2, -1.4], [7, 1.6], [12, -0.4], [30, 1]]);
  ridge(-9, '#101f35', [[-30, 1], [-9, 0.6], [-5, -1.8], [0, -2.9], [4, -2.6], [9, -0.4], [30, 2]]);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40), flat('#fff3d6'));
  moonDisc.position.set(3.4, 6.6, -25);
  outside.add(moonDisc);
  const cloudOf = (n, fn, color, size) => {
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) p.set(fn(i), i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    outside.add(new THREE.Points(g, new THREE.PointsMaterial({ color, size, toneMapped: false })));
  };
  cloudOf(70, () => [Math.random() * 30 - 15, 5 + Math.random() * 8, -25.5], '#dce9ff', 0.1);
  cloudOf(130, () => { const x = Math.random() * 16 - 8; return [x, -3.4 - Math.random() * 2.2 + Math.abs(x) * 0.08, -8.5]; }, '#ffc97a', 0.13);
  // Les « bulles » du téléphérique de la Bastille
  const cableA = V(-9, -2.6, -7.5);
  const cableB = V(9, 3.2, -7.5);
  const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([cableA, cableB]), new THREE.LineBasicMaterial({ color: '#8fa5bd' }));
  outside.add(cable);
  const cabins = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), std('#cfe4f2', 0.15, 0.3, { emissive: '#ffcf91', emissiveIntensity: 0.5 }));
    b.position.set(i * 0.72, i * 0.232 - 0.42, 0);
    cabins.add(b);
  }
  outside.add(cabins);

  const desk = mesh(box(70, 1.1, 24, 0.25), mat.wood, 0, -0.56, 0.5);
  desk.castShadow = false;
  scene.add(desk);
  const matGeo = box(13.4, 0.1, 6, 0.05);

  /* ---------- Objets ---------- */
  const objects = {
    about: portrait(stage.dataset.photo),
    projects: server(),
    pentest: padlock(),
    contact: envelope(),
  };
  const kb = keyboard();
  const deskMat = mesh(matGeo, mat.charcoal, 0, 0.05, 6);
  const cup = mug();
  const light = lamp();
  scene.add(kb.group, deskMat, cup.group, light.group);
  Object.entries(objects).forEach(([id, o]) => {
    o.id = id;
    o.lift = 0;
    o.link = links.find((l) => l.dataset.object === id);
    o.inner = o.group;
    o.group = new THREE.Group();
    o.group.add(o.inner);
    const b = new THREE.Box3().setFromObject(o.inner);
    o.size = b.getSize(V(0, 0, 0));
    const c = b.getCenter(V(0, 0, 0));
    o.hit = new THREE.Mesh(new THREE.BoxGeometry(o.size.x, o.size.y, o.size.z), new THREE.MeshBasicMaterial({ visible: false }));
    o.hit.position.copy(c);
    o.hit.userData.id = id;
    o.group.add(o.hit);
    scene.add(o.group);
  });
  const hits = Object.values(objects).map((o) => o.hit);
  const targets = hits.concat(kb.caps);

  const cssObject = new CSS3DObject(terminal);
  cssScene.add(cssObject);
  cssObject.scale.setScalar(PX);

  /* ---------- Mise en place selon la taille de l'écran ---------- */
  let narrow = null;
  let crt = null;
  let screen = { w: 10, h: 7.1 };
  const place = (o, x, z, s, ry) => { o.group.position.set(x, 0, z); o.group.scale.setScalar(s); o.group.rotation.y = ry; };

  function arrange(isNarrow) {
    narrow = isNarrow;
    if (crt) { scene.remove(crt.group); }
    const dom = narrow ? [400, 560] : [1000, 710];
    screen = { w: dom[0] * PX, h: dom[1] * PX };
    terminal.style.width = `${dom[0]}px`;
    terminal.style.height = `${dom[1]}px`;
    crt = monitor(screen.w, screen.h);
    scene.add(crt.group);
    cssObject.position.copy(crt.screen).add(V(0, 0, -0.03));
    screenLight.position.set(0, crt.screen.y, 5);
    if (narrow) {
      kb.group.visible = false;
      light.group.visible = false;
      deskMat.visible = false;
      cup.group.visible = false;
      place(objects.about, -2.3, 3.6, 0.36, 0.2);
      place(objects.projects, -0.75, 3.4, 0.3, 0.15);
      place(objects.pentest, 0.8, 3.6, 0.36, -0.12);
      place(objects.contact, 2.35, 3.6, 0.33, -0.2);
      light.group.position.set(4.6, 0, -4);
    } else {
      kb.group.visible = true;
      light.group.visible = true;
      deskMat.visible = true;
      cup.group.visible = true;
      kb.group.position.set(0, 0.08, 6);
      cup.group.position.set(11.4, 0, -3.4);
      place(objects.about, -11.3, 1.6, 0.88, 0.32);
      place(objects.projects, -8.6, -2.6, 0.98, 0.3);
      place(objects.pentest, 8.5, 1, 0.9, -0.3);
      place(objects.contact, 11.8, 1.8, 0.82, -0.36);
      light.group.position.set(8.6, 0, -4.6);
    }
    const h = light.head.clone().add(light.group.position);
    spot.position.copy(h).add(V(-0.4, 1.4, 5.5));
    spot.target.position.set(narrow ? 0 : -3.4, 0, 1.5);
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- Caméra ---------- */
  let mode = 'desk';
  let flying = null;
  const pos = V(-7, 13, 40);
  const look = V(0, 5, 0);
  const goalPos = V(0, 0, 0);
  const goalLook = V(0, 0, 0);
  const pointer = { x: 0, y: 0 };
  const half = Math.tan(THREE.MathUtils.degToRad(15));

  function goals() {
    const a = camera.aspect;
    if (flying) {
      const o = objects[flying];
      const s = o.group.scale.x;
      goalLook.copy(o.group.position).add(V(0, (o.size.y * s) / 2, 0));
      goalPos.copy(goalLook).add(V(0, 0.8 * s, 9.5 * s).applyAxisAngle(V(0, 1, 0), o.group.rotation.y));
      return;
    }
    if (mode === 'focus') {
      const byH = (screen.h * 1.1) / 2 / half;
      const byW = (screen.w * 1.06) / 2 / (half * a);
      // Clavier tactile ouvert : on garde la largeur et on montre le bas (la ligne de saisie).
      const typing = narrow && document.activeElement === input && window.matchMedia('(pointer: coarse)').matches;
      const d = typing ? byW : Math.max(byH, byW);
      const visible = 2 * half * d;
      let y = crt.screen.y;
      if (visible < screen.h) y += visible / 2 - screen.h / 2;
      goalLook.set(0, y, crt.screen.z);
      goalPos.set(pointer.x * 0.12, y - pointer.y * 0.1, crt.screen.z + d);
      return;
    }
    if (narrow) {
      const d = Math.max(6.7 / 2 / (half * a), 13 / 2 / half);
      const visible = 2 * half * d;
      goalLook.set(0, visible * 0.5 - 2.7, 0);
      goalPos.set(pointer.x * 0.8, goalLook.y + 2.4, d + 2);
      return;
    }
    const d = Math.max(16.8 / 2 / half, 29.5 / 2 / (half * a));
    goalLook.set(0, 5.7, 0);
    goalPos.set(pointer.x * 2.6, 9.6 - pointer.y * 1.4, d);
  }

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    root.classList.toggle('is-focus', next === 'focus');
    backBtn.hidden = next !== 'focus';
    if (next === 'focus') {
      setHover(null);
      if (!input.closest('[hidden]') && window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    } else input.blur();
  }

  /* ---------- Interactions ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null;
  function setHover(id) {
    if (hovered === id) return;
    hovered = id;
    stage.classList.toggle('is-pointing', !!id);
    links.forEach((l) => l.classList.toggle('is-hot', l.dataset.object === id));
  }
  const pick = (e) => {
    const r = stage.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(narrow ? hits : targets, false)[0];
    return h ? h.object.userData : {};
  };
  // Écrit dans le terminal depuis n'importe où : touche du vrai clavier ou touche 3D cliquée.
  const form = input.form;
  let waiting = [];
  function sendKey(key) {
    if (form.hidden) { waiting.push(key); return; }
    if (key === 'Enter') form.requestSubmit();
    else if (key === 'Backspace') input.value = input.value.slice(0, -1);
    else if (key.length === 1) input.value += key;
    else input.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    const view = document.getElementById('screen');
    view.scrollTop = view.scrollHeight;
  }
  document.addEventListener('terminal:ready', () => { const keys = waiting; waiting = []; keys.forEach(sendKey); });

  const busy = (e) => e.target.closest('a, button, input');

  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    if (e.pointerType === 'mouse') {
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    }
    if (mode !== 'desk' || flying) return;
    const link = e.target.closest('.stage-link');
    const over = link || busy(e) ? {} : pick(e);
    setHover(link ? link.dataset.object : over.id || null);
    stage.classList.toggle('is-pointing', !!(over.id || over.key));
  });
  stage.addEventListener('pointerleave', () => setHover(null));

  const go = (id) => {
    const href = objects[id].link.href;
    if (reduceMotion) { window.location.href = href; return; }
    flying = id;
    setHover(id);
    root.classList.add('is-flying');
    setTimeout(() => { window.location.href = href; }, 620);
  };
  stage.addEventListener('click', (e) => {
    if (flying) return;
    const link = e.target.closest('.stage-link');
    if (link) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault();
      go(link.dataset.object);
      return;
    }
    if (busy(e)) return;
    if (mode === 'desk') {
      const { id, key } = pick(e);
      if (id) go(id);
      else if (key) { kb.press(key); sendKey(key); }
      else if (e.target.closest('.terminal')) setMode('focus');
    }
  });
  links.forEach((l) => {
    l.addEventListener('focus', () => setHover(l.dataset.object));
    l.addEventListener('blur', () => setHover(null));
  });
  enterBtn.addEventListener('click', () => setMode('focus'));
  const leave = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    setMode('desk');
    enterBtn.focus({ preventScroll: true });
  };
  backBtn.addEventListener('click', leave);
  const pills = ['term-close', 'term-min', 'term-full'].map((id) => document.getElementById(id));
  pills[0].disabled = false;
  pills[1].disabled = false;
  pills[2].disabled = !document.fullscreenEnabled;
  pills[0].addEventListener('click', leave);
  pills[1].addEventListener('click', leave);
  pills[2].addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else root.requestFullscreen().catch(() => {});
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mode === 'focus') setMode('desk');
    else {
      kb.press(e.key);
      const field = e.target === input;
      const onButton = e.target.closest && e.target.closest('a, button');
      const typed = e.key.length === 1 || e.key === 'Backspace';
      if (field || flying || !typed || e.ctrlKey || e.metaKey || e.altKey || (onButton && e.key === ' ')) return;
      e.preventDefault();
      sendKey(e.key);
      setMode('focus');
      input.focus({ preventScroll: true });
    }
  });
  document.addEventListener('terminal:key', (e) => kb.press(e.detail));
  input.addEventListener('input', () => setMode('focus'));
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    flying = null;
    root.classList.remove('is-flying');
    setHover(null);
  });
  // Le navigateur fait défiler les conteneurs pour suivre le curseur de saisie : on les remet en place.
  [stage, cssRenderer.domElement, cssRenderer.domElement.firstElementChild].forEach((n) => n && n.addEventListener('scroll', () => { n.scrollTop = 0; n.scrollLeft = 0; }));

  /* ---------- Taille ---------- */
  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    cssRenderer.setSize(w, h);
    const n = w < 760;
    if (n !== narrow) arrange(n);
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* ---------- Boucle ---------- */
  const tmp = V(0, 0, 0);
  let last = performance.now();
  let elapsed = 0;
  let slow = 0;
  let frames = 0;
  if (reduceMotion) { goals(); pos.copy(goalPos); look.copy(goalLook); }

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000;
    last = now;
    const dt = Math.min(raw, 0.05);
    elapsed += dt;

    goals();
    const k = reduceMotion ? 1 : 1 - Math.exp(-dt * (flying ? 4.5 : 3));
    pos.lerp(goalPos, k);
    look.lerp(goalLook, k);
    camera.position.copy(pos);
    camera.lookAt(look);

    let dirty = frames < 5;
    if (kb.update(dt)) dirty = true;
    Object.values(objects).forEach((o) => {
      const on = hovered === o.id;
      if (o.update(dt, elapsed, on)) dirty = true;
      const lift = o.lift + ((on ? 1 : 0) - o.lift) * (1 - Math.exp(-dt * 9));
      if (Math.abs(lift - o.lift) > 0.0005) dirty = true;
      o.lift = lift;
      o.inner.position.y = lift * 0.45;
      // Étiquette HTML suivie en projection
      tmp.set(0, narrow ? -0.35 / o.group.scale.x : -0.1, o.size.z / 2 + 0.7).applyMatrix4(o.group.matrixWorld).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * stage.clientWidth;
      const y = (-tmp.y * 0.5 + 0.5) * stage.clientHeight;
      o.link.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
    });
    if (!reduceMotion) {
      const p = (elapsed * 0.022) % 1;
      cabins.position.lerpVectors(cableA, cableB, p);
    } else cabins.position.lerpVectors(cableA, cableB, 0.45);

    if (dirty) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    cssRenderer.render(cssScene, camera);

    // Machine modeste : on baisse la définition plutôt que la fluidité.
    frames += 1;
    if (frames > 20 && raw < 0.25) {
      slow = slow * 0.95 + raw * 0.05;
      if (slow > 0.032 && ratio > 0.8 && frames % 45 === 0) {
        ratio = Math.max(0.75, ratio * 0.75);
        renderer.setPixelRatio(ratio);
        resize();
      }
    }
  }
  // Matières préparées en arrière-plan : la page reste fluide pendant ce temps.
  goals();
  camera.position.copy(pos);
  camera.lookAt(look);
  cssRenderer.render(cssScene, camera); // place le terminal avant son animation (le déplacer remet son défilement à zéro)
  await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => { setTimeout(r, 2500); })]);
  last = performance.now();
  requestAnimationFrame(frame);
}

if (root.classList.contains('want-3d')) {
  // Laisse d'abord le navigateur afficher le nom et le menu.
  await new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 200); });
  try {
    await start();
    root.classList.add('is-3d');
  } catch (err) {
    console.warn('Scène 3D indisponible, affichage simple.', err);
    document.querySelectorAll('.stage__gl, .stage__css').forEach((n) => {
      if (n.contains(terminal)) stage.append(terminal);
      n.remove();
    });
    terminal.removeAttribute('style');
  }
  root.classList.remove('want-3d');
  window.dispatchEvent(new Event('stage-ready'));
}
