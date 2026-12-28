import * as THREE from '/vendor/three.module.js';
import { RoomEnvironment } from '/vendor/jsm/environments/RoomEnvironment.js';
import { WEAPONS, RULES, THROW_WINDUP, THROW_RECOVERY, SHIELD_TIME } from '/shared/constants.js';
import { BUY_LIST } from './hud.js';
import { props } from './render/equipment.js';
import { ViewModel, firstPersonModel } from './render/models.js';
import { gunMesh } from './render/character.js';
import { loadStudio, hasStudio, studioFov } from './render/studio.js';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const groups = new Map();
for (const { id, cat } of BUY_LIST) {
  if (!WEAPONS[id]?.clip) continue;
  if (!groups.has(cat)) groups.set(cat, []);
  groups.get(cat).push(id);
}
groups.set('Équipement', ['knife', 'c4', ...Object.keys(props)]);
const names = {},
  ids = [];
for (const [family, members] of groups) {
  const title = document.createElement('h3');
  title.textContent = family;
  $('list').append(title);
  for (const id of members) {
    names[id] = WEAPONS[id]?.name || props[id];
    const button = document.createElement('button');
    const serial = document.createElement('small');
    serial.textContent = pad(ids.push(id));
    button.dataset.id = id;
    button.dataset.family = family;
    button.append(serial, names[id]);
    button.onclick = () => select(id);
    $('list').append(button);
  }
}
const buttons = [...document.querySelectorAll('nav button')];
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, 1, 0.3, 240);
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
room.dispose();
pmrem.dispose();
scene.environmentIntensity = 0.76;
const key = new THREE.DirectionalLight(0xffefd7, 2.45);
const rim = new THREE.DirectionalLight(0xfff4da, 1.65);
rim.position.set(1, 0.8, -1.6);
key.castShadow = true;
Object.assign(key.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 });
key.shadow.camera.updateProjectionMatrix();
key.shadow.mapSize.set(1024, 1024);
key.shadow.normalBias = 0.017;
key.shadow.bias = -0.00018;
const studio = new THREE.Group();
const view = new ViewModel();
let throwStart = null,
  screwStart = null,
  plantStart = null,
  guardStart = null,
  guardUp = false;
scene.add(studio, view.root, key, key.target, rim, new THREE.HemisphereLight(0xfffaea, 0x686050, 1.2));

const query = new URLSearchParams(location.search);
const requested = query.get('arme');
let current = ids.includes(requested) ? requested : 'm249',
  first = query.get('vue') === 'jeu',
  silenced = true;
let yaw,
  pitch,
  zoom,
  drag,
  baseSize,
  reloadStart,
  lastTime = 0;
const clamp = THREE.MathUtils.clamp;
function draw() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio()))
    renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = first
    ? view.studio
      ? studioFov(camera.aspect)
      : Math.max(67.84, (2 * Math.atan(1.176 / camera.aspect) * 180) / Math.PI)
    : 21;
  camera.updateProjectionMatrix();
  if (first) {
    key.target.position.set(4, -5, -16);
    key.position.set(-8, 17, -11);
  } else {
    studio.rotation.set(pitch, yaw, 0, 'XYZ');
    const halfHeight = Math.max(baseSize.y / 1.49, baseSize.x / (camera.aspect * 1.79));
    const distance = (halfHeight / Math.tan((camera.fov * Math.PI) / 360) + baseSize.z * 0.23) / zoom;
    studio.position.z = -Math.max(14.5, distance);
    // Recenter the projection when the stock is closer to the lens than the barrel.
    studio.position.x = (-Math.sin(yaw * 2) * baseSize.x * baseSize.x) / (8 * -studio.position.z);
    key.target.position.copy(studio.position);
    key.position.set(-12, 19, 10).add(studio.position);
  }
  renderer.render(scene, camera);
}
function centerModel() {
  pitch = current === 'c4' ? 1.09 : 0.205;
  yaw = current === 'shield' ? Math.PI + 0.38 : current === 'c4' ? -0.19 : 1.215;
  zoom = 1;
  studio.rotation.set(pitch, yaw, 0, 'XYZ');
  baseSize = new THREE.Box3().setFromObject(studio, true).getSize(new THREE.Vector3());
  draw();
}
function loadModel() {
  const def = WEAPONS[current];
  const sil = !!def?.silencer && silenced;
  reloadStart = throwStart = guardStart = screwStart = plantStart = null;
  $('silencer').disabled = false;
  guardUp = false;
  $('reload').disabled = false;
  $('fire').disabled = false;
  $('game').textContent = def ? 'Vue en jeu' : 'Vue en main';
  $('game').setAttribute('aria-pressed', first);
  $('studio').setAttribute('aria-pressed', !first);
  $('silencer').hidden = !def?.silencer;
  $('silencer').setAttribute('aria-pressed', sil);
  $('inspection').hidden = first;
  $('actions').hidden = !first || !def || (current === 'c4' && !hasStudio(current));
  $('reload').hidden = !def?.clip;
  $('fire').textContent =
    current === 'c4'
      ? 'Poser'
      : current === 'knife'
        ? 'Frapper'
        : def.kind === 'grenade'
          ? 'Lancer'
          : current === 'shield'
            ? 'Lever'
            : 'Tirer';
  $('hint').textContent = first
    ? hasStudio(current)
      ? 'Modèle importé · animations d’origine'
      : 'Vue subjective · éclairage de l’armurerie'
    : 'Glisser pour tourner · molette pour zoomer';
  canvas.classList.toggle('game', first);
  studio.visible = !first;
  view.root.visible = first && !!def;
  studio.clear();
  if (first) {
    view.set(current === 'shield' ? 'usp' : current, def.team || 1, sil, current === 'shield');
    return;
  }
  view.set(null);
  const object = new THREE.Group();
  const imported = hasStudio(current, 'p');
  const model = imported ? gunMesh(current, sil) : firstPersonModel(current, sil);
  if (!imported && current === 'm4a1') {
    const tube = model.getObjectByName('suppressor');
    if (!sil) tube.removeFromParent();
  }
  object.add(model);
  if (!imported && current === 'elite') {
    const left = model.clone();
    left.position.set(3.1, -1.7, 1.9);
    left.rotation.z = 0.1;
    object.add(left);
  }
  object.traverse((m) => {
    if (m.isMesh) m.castShadow = m.receiveShadow = true;
  });
  const box = new THREE.Box3().setFromObject(object, true);
  const size = box.getSize(new THREE.Vector3());
  const scale = 22 / Math.max(size.x, size.y, size.z);
  object.scale.setScalar(scale);
  object.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  studio.add(object);
  centerModel();
}
function stat(label, value) {
  const group = document.createElement('div'),
    term = document.createElement('dt'),
    data = document.createElement('dd');
  term.textContent = label;
  data.textContent = value;
  group.append(term, data);
  $('specs').append(group);
}
function select(id) {
  current = id;
  const def = WEAPONS[id],
    index = ids.indexOf(id);
  for (const b of buttons) b.setAttribute('aria-current', b.dataset.id === id);
  buttons[index].scrollIntoView({ block: !document.querySelector('h2').textContent ? 'center' : 'nearest', inline: 'nearest' });
  $('family').textContent = buttons[index].dataset.family;
  $('name').textContent = names[id];
  $('count').innerHTML = '<b>' + pad(index + 1) + '</b> / ' + ids.length;
  $('specs').replaceChildren();
  if (def?.clip) {
    stat('Équipe', def.team === 1 ? 'T' : def.team === 2 ? 'CT' : 'T + CT');
    stat('Prix', def.price + ' $');
    stat('Chargeur', def.clip);
    stat('Réserve', def.reserve);
  } else if (def.price) {
    stat('Équipe', def.team === 2 ? 'CT' : 'T + CT');
    stat('Prix', def.price + ' $');
    stat('Capacité', def.limit || 1);
    stat('Commande', id === 'shield' ? 'Clic droit' : '4 + clic gauche');
  } else stat('Usage', id === 'c4' ? 'Objectif des terroristes' : 'Corps à corps');
  history.replaceState(null, '', '?arme=' + id + (first ? '&vue=jeu' : ''));
  loadModel();
}
function step(n) {
  select(ids[(ids.indexOf(current) + n + ids.length) % ids.length]);
}
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('studio').onclick = () => {
  first = false;
  select(current);
};
$('game').onclick = () => {
  first = true;
  select(current);
};
$('silencer').onclick = () => {
  silenced = !silenced;
  if (!first || !view.studio) return loadModel();
  screwStart = performance.now() / 1000;
  view.set(current, WEAPONS[current].team || 1, silenced);
  $('silencer').setAttribute('aria-pressed', silenced);
  $('silencer').disabled = $('reload').disabled = $('fire').disabled = true;
};
$('fire').onclick = () => {
  if (current === 'c4') {
    plantStart = performance.now() / 1000;
    $('fire').disabled = true;
  } else if (current === 'shield') {
    guardStart = performance.now() / 1000;
    guardUp = !guardUp;
    $('fire').disabled = true;
    $('fire').textContent = guardUp ? 'Baisser' : 'Lever';
  } else if (WEAPONS[current].kind === 'grenade') {
    throwStart = performance.now() / 1000;
    $('fire').disabled = true;
  } else if (current === 'knife') view.slash();
  else view.fire(!!WEAPONS[current].suppressed || (!!WEAPONS[current].silencer && silenced));
};
$('reload').onclick = () => {
  reloadStart = performance.now() / 1000;
  $('silencer').disabled = $('reload').disabled = $('fire').disabled = true;
};
function magnify(mult) {
  zoom = clamp(zoom * mult, 0.65, 2.4);
  draw();
}
$('in').onclick = () => magnify(1.18);
$('out').onclick = () => magnify(1 / 1.18);
$('reset').onclick = centerModel;
canvas.onwheel = (e) => {
  if (!first) {
    e.preventDefault();
    magnify(Math.exp(-0.0015 * e.deltaY));
  }
};
canvas.onpointerdown = (e) => {
  if (first) return;
  drag = { x: e.clientX, y: e.clientY, yaw, pitch };
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!drag || first) return;
  yaw = drag.yaw + (e.clientX - drag.x) * 0.009;
  pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.009, -1.57, 1.57);
  draw();
};
canvas.onlostpointercapture = () => {
  drag = null;
};
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});
await loadStudio();
// The user may have picked a different weapon while the pack was downloading.
select(current);
new ResizeObserver(draw).observe(canvas);
function animate(ms) {
  const time = ms / 1000;
  const dt = Math.min(0.06, time - lastTime);
  lastTime = time;
  if (first) {
    const progress = reloadStart === null ? 0 : (time - reloadStart) / WEAPONS[current].reload;
    const screw = screwStart === null ? -1 : (time - screwStart) / WEAPONS[current].silencer.time;
    const plant = plantStart === null ? -1 : (time - plantStart) / RULES.plantTime;
    if (progress >= 1 || screw >= 1 || plant >= 1) {
      reloadStart = screwStart = plantStart = null;
      $('silencer').disabled = $('reload').disabled = $('fire').disabled = false;
    }
    const age = throwStart === null ? -1 : time - throwStart;
    const release = THROW_WINDUP + 0.38;
    if (age > release + THROW_RECOVERY) {
      throwStart = null;
      view.deployT = 1;
      $('fire').disabled = false;
    }
    const guardRemaining = guardStart === null ? 0 : Math.max(0, SHIELD_TIME - time + guardStart);
    if (guardStart !== null && guardRemaining === 0) $('fire').disabled = false;
    view.update(dt, {
      pinAge: throwStart !== null && age < release ? age : -1,
      throwAge: throwStart !== null && age >= release ? age - release : -1,
      shieldUp: guardUp,
      shieldRemaining: guardRemaining,
      time,
      bobSpeed: 0,
      progress: clamp(progress, 0, 1),
      reloading: reloadStart !== null,
      missing: WEAPONS[current].clip,
      silencerProgress: screwStart === null ? -1 : screw,
      plantProgress: plantStart === null ? -1 : plant,
      silencer: silenced ? 1 : 0,
      scoped: false,
      yaw: 0,
    });
    draw();
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
