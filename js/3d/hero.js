// Pages intérieures : un objet du bureau, en grand, dans l'en-tête. On peut le faire tourner et cliquer dessus.
import * as THREE from 'three';
import { envelope, keycap, padlock, portrait, reduceMotion, server, studioEnvironment } from './kit.js';

const waitImage = (img) => (img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => {}));

async function build(holder) {
  const kind = holder.dataset.object;
  if (kind === 'about') return portrait(holder.dataset.photo);
  if (kind === 'projects') return server();
  if (kind === 'pentest') return padlock();
  if (kind === 'contact') return envelope();
  const image = holder.querySelector('img');
  if (image) {
    image.loading = 'eager';
    await waitImage(image);
    return keycap({ image });
  }
  const icon = holder.querySelector('i');
  const s = getComputedStyle(icon, '::before');
  const font = `${s.fontWeight} 330px ${s.fontFamily}`;
  const glyph = s.content.replace(/["']/g, '');
  await document.fonts.load(font, glyph);
  return keycap({ glyph, font });
}

async function mount(holder) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.add(new THREE.HemisphereLight('#a9d3e8', '#2a1a10', 0.7));
  const key = new THREE.DirectionalLight('#ffd9a6', 3.2);
  key.position.set(6, 10, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: 1, far: 30 });
  key.shadow.normalBias = 0.04;
  const rim = new THREE.DirectionalLight('#7fb8ff', 1.6);
  rim.position.set(-8, 4, -5);
  scene.add(key, rim);

  const obj = await build(holder);
  const bounds = new THREE.Box3().setFromObject(obj.group);
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = bounds.getSize(new THREE.Vector3()).length() / 2;
  obj.group.position.sub(center);
  const pivot = new THREE.Group();
  pivot.add(obj.group);
  scene.add(pivot);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = bounds.min.y - center.y - 0.5;
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 80);
  const dist = (radius * (holder.dataset.object === 'about' ? 0.88 : 1.12)) / Math.sin(THREE.MathUtils.degToRad(14));
  const pitch = obj.pitch ?? 0.2;
  camera.position.set(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist);
  camera.lookAt(0, 0, 0);

  const canvas = renderer.domElement;
  canvas.className = 'hero3d';
  canvas.setAttribute('aria-hidden', 'true');
  holder.append(canvas);
  holder.classList.add('is-live');

  const resize = () => {
    const w = holder.clientWidth;
    const h = holder.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (reduceMotion) renderer.render(scene, camera);
  };

  let active = false;
  let hover = false;
  let drag = null;
  let spin = 0;
  let turn = -0.45;
  let aimX = 0;
  let aimY = 0;
  const isCap = !['about', 'projects', 'pentest', 'contact'].includes(holder.dataset.object);
  canvas.addEventListener('pointerenter', () => { hover = true; });
  canvas.addEventListener('pointerleave', () => { hover = false; });
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, moved: 0 }; active = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    spin = dx * 0.012;
    turn += spin;
  });
  const release = () => { drag = null; active = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    aimX = (e.clientX / window.innerWidth) * 2 - 1;
    aimY = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  let visible = true;
  let running = false;
  let last = 0;
  let t = 0;
  const frame = (now) => {
    if (!visible) { running = false; return; }
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    if (!drag) {
      turn += spin;
      spin *= Math.exp(-dt * 3);
      // Revient doucement de face après un lancer
      const rest = Math.round((turn + 0.4) / (Math.PI * 2)) * Math.PI * 2 - 0.4;
      if (Math.abs(spin) < 0.01) turn += (rest - turn) * (1 - Math.exp(-dt * 1.6));
    }
    obj.update(dt, t, isCap ? active : (hover || active));
    if (!reduceMotion) {
      pivot.rotation.y += (turn + aimX * 0.35 - pivot.rotation.y) * (1 - Math.exp(-dt * 8));
      pivot.rotation.x += (aimY * 0.1 - pivot.rotation.x) * (1 - Math.exp(-dt * 6));
      pivot.position.y = Math.sin(t * 1.3) * 0.12;
    } else pivot.rotation.y = turn;
    renderer.render(scene, camera);
  };
  const run = () => { if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  new ResizeObserver(resize).observe(holder);
  resize();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(holder);
  run();
}

document.querySelectorAll('[data-object].object3d').forEach((holder) => {
  mount(holder).catch((err) => console.warn('Objet 3D indisponible.', err));
});
