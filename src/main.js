// Oýnuň giriş nokady: sahna, ulag, düzgün barlaýjy, synag we interfeýsi birleşdirýär.
import * as THREE from 'three';
import { t, setLang } from './i18n/index.js';
import { Input } from './core/input.js';
import { loadSettings, saveSettings, addHistory } from './core/storage.js';
import { AudioSys } from './core/audio.js';
import { World } from './world/World.js';
import { zones, crosswalks, buildRoute } from './world/layout.js';
import { Pedestrians } from './world/Pedestrians.js';
import { Car } from './vehicle/Car.js';
import { Traffic } from './vehicle/Traffic.js';
import { CameraRig } from './camera/CameraRig.js';
import { ViolationTracker } from './rules/ViolationTracker.js';
import { RuleEngine } from './rules/RuleEngine.js';
import { Exam } from './exam/Exam.js';
import { HUD } from './ui/HUD.js';
import { Minimap } from './ui/Minimap.js';
import { Screens } from './ui/Screens.js';

const settings = loadSettings();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------- Render we sahna ----------------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9cdea);
scene.fog = new THREE.Fog(0xa9cdea, 240, 640);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 1500);

const hemi = new THREE.HemisphereLight(0xe3f0ff, 0x4d5b3c, 1.0);
const sun = new THREE.DirectionalLight(0xfff1d8, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 320 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
const SUN_OFFSET = new THREE.Vector3(70, 120, 45);

const world = new World(scene);
const route = buildRoute();
const player = new Car({ color: 0xf3f5f8, player: true });
scene.add(player.group);
player.reset(route.start);
const traffic = new Traffic(scene);
const peds = new Pedestrians(scene, crosswalks);

// Indiki barlag nokadynyň belgisi
const marker = new THREE.Group();
const markerMat = new THREE.MeshBasicMaterial({ color: 0x50e68c, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
const markerArrowMat = new THREE.MeshBasicMaterial({ color: 0x50e68c });
const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3, 48, 1, true), markerMat);
ring.position.y = 1.5;
const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 16), markerArrowMat);
arrow.rotation.x = Math.PI;
marker.add(ring, arrow);
marker.visible = false;
scene.add(marker);

// ---------------- Ulgamlar ----------------
const input = new Input();
const audio = new AudioSys();
audio.setMuted(settings.muted);
const hud = new HUD();
const minimap = new Minimap(document.getElementById('minimap'));
const rig = new CameraRig(camera);
rig.setMode(settings.camera);

let session = null;
let state = 'menu'; // 'menu' | 'running' | 'paused' | 'report'
let simTime = 0;
let clockT = 0;

const tracker = new ViolationTracker(onViolation);
const rules = new RuleEngine({ zones, peds, tracker });

/** Düzgün bozulanda: jerime, ekrandaky duýduryş we sesli signal */
function onViolation(v, flags) {
  if (!session || session.state !== 'running') return;
  const points = flags.penalized ? session.penalize(v) : 0;
  hud.showAlert(v, flags, points);
  if (flags.reminder) audio.reminder();
  else audio.violation(points >= 15);
  if (session.state === 'finished') finishSession();
}

const screens = new Screens({
  startExam: () => startSession('exam'),
  freeDrive: () => startSession('free'),
  resume,
  restart: () => startSession(session?.mode ?? 'exam'),
  endExam: () => {
    session.finish('aborted');
    finishSession();
  },
  toMenu,
  toggleSound,
  isMuted: () => settings.muted,
  setLang: (code) => {
    settings.lang = code;
    saveSettings(settings);
    setLang(code);
    screens.refreshLang();
    hud.refreshLang();
  },
});

// ---------------- Sessiýa dolandyryşy ----------------
function startSession(mode) {
  audio.ensure();
  player.reset(route.start);
  player.group.visible = true;
  traffic.reset();
  peds.reset();
  rules.reset();
  session = new Exam(mode, route);
  simTime = 0;
  state = 'running';
  screens.hideAll();
  hud.show(true);
  hud.setMode(mode);
  rig.snap = true;
  hud.toast(t(mode === 'exam' ? 'hud.examStarted' : 'hud.freeStarted'), 'info');
}

function finishSession() {
  if (state === 'report') return;
  const r = session.result;
  audio.engine(false, 0, false);
  marker.visible = false;
  if (session.isExam) {
    addHistory(r);
    audio.result(r.passed);
    state = 'report';
    hud.show(false);
    screens.showReport(r, 'game');
  } else {
    toMenu();
  }
}

function pause() {
  if (state !== 'running') return;
  state = 'paused';
  audio.engine(false, 0, false);
  screens.showPause(session.isExam);
}

function resume() {
  if (state !== 'paused') return;
  state = 'running';
  screens.hideAll();
}

function toMenu() {
  state = 'menu';
  session = null;
  hud.show(false);
  marker.visible = false;
  audio.engine(false, 0, false);
  player.reset(route.start);
  player.group.visible = false;
  screens.show('screen-menu');
}

function toggleSound() {
  audio.ensure();
  settings.muted = !settings.muted;
  audio.setMuted(settings.muted);
  saveSettings(settings);
  document.getElementById('btn-sound').classList.toggle('off', settings.muted);
  if (state === 'menu') screens.refreshMenu();
  else hud.flashLabel(t(settings.muted ? 'hud.soundOff' : 'hud.soundOn'));
}

function toggleZones() {
  settings.showZones = !settings.showZones;
  saveSettings(settings);
  applyZones();
  hud.flashLabel(t(settings.showZones ? 'hud.zonesOn' : 'hud.zonesOff'));
}

function applyZones() {
  world.setZonesVisible(settings.showZones);
  document.getElementById('btn-zones').classList.toggle('active', settings.showZones);
}

function nextCamera() {
  const m = rig.next();
  settings.camera = m;
  saveSettings(settings);
  hud.flashLabel(`${t('hud.camera')}: ${t(`camera.${m}`)}`);
}

// ---------------- Dolandyryş düwmeleri ----------------
const running = () => state === 'running';
input.on('KeyQ', () => running() && player.setIndicator('left'));
input.on('KeyE', () => running() && player.setIndicator('right'));
input.on('KeyH', () => { if (running()) player.hazard = !player.hazard; });
input.on('KeyC', () => running() && nextCamera());
input.on('KeyZ', () => running() && toggleZones());
input.on('KeyM', toggleSound);
input.on(['Escape', 'KeyP'], () => (state === 'running' ? pause() : state === 'paused' ? resume() : null));

document.getElementById('btn-sound').onclick = toggleSound;
document.getElementById('btn-camera').onclick = nextCamera;
document.getElementById('btn-zones').onclick = toggleZones;
document.getElementById('btn-pause').onclick = pause;
document.getElementById('btn-sound').classList.toggle('off', settings.muted);
window.addEventListener('pointerdown', () => audio.ensure());
document.addEventListener('visibilitychange', () => document.hidden && pause());
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- Çaknyşmalar ----------------
function pushOutOfBox(c, b) {
  const px = clamp(c.x, b.minX, b.maxX);
  const pz = clamp(c.z, b.minZ, b.maxZ);
  let dx = c.x - px, dz = c.z - pz;
  const d = Math.hypot(dx, dz);
  if (d >= c.r) return null;
  if (d > 1e-4) return { x: (dx / d) * (c.r - d), z: (dz / d) * (c.r - d) };
  // Merkez gutynyň içinde: iň az girilen tarapa çykarýarys
  const opts = [
    { x: b.minX - c.r - c.x, z: 0 }, { x: b.maxX + c.r - c.x, z: 0 },
    { x: 0, z: b.minZ - c.r - c.z }, { x: 0, z: b.maxZ + c.r - c.z },
  ];
  return opts.reduce((m, o) => (Math.abs(o.x + o.z) < Math.abs(m.x + m.z) ? o : m));
}

function handleCollisions() {
  const impact = player.kmh;
  let hit = false;
  const apply = (p) => {
    player.x += p.x;
    player.z += p.z;
    hit = true;
  };
  for (const c of player.circles()) {
    for (const b of world.colliders) {
      if (c.x < b.minX - 2 || c.x > b.maxX + 2 || c.z < b.minZ - 2 || c.z > b.maxZ + 2) continue;
      const p = pushOutOfBox(c, b);
      if (p) { apply(p); c.x += p.x; c.z += p.z; }
    }
  }
  const others = traffic.cars.flatMap((car) => car.circles()).concat(peds.obstacles().map((o) => ({ ...o, r: 0.5 })));
  for (const c of player.circles()) {
    for (const o of others) {
      const dx = c.x - o.x, dz = c.z - o.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + o.r;
      if (d < min && d > 1e-4) apply({ x: (dx / d) * (min - d), z: (dz / d) * (min - d) });
    }
  }
  if (hit) {
    player.speed *= -0.15;
    if (impact > 3) rules.reportCollision(simTime);
  }
}

// ---------------- Ugur görkeziji ----------------
function navInfo() {
  const c = session.nextCheckpoint;
  if (!c) return null;
  const dx = c.x - player.x, dz = c.z - player.z;
  const f = player.forward, r = player.right;
  return {
    text: t(`nav.${c.maneuver}`),
    dist: `${Math.round(Math.hypot(dx, dz))} ${t('unit.m')}`,
    angle: Math.atan2(dx * r.x + dz * r.z, dx * f.x + dz * f.z),
  };
}

function updateMarker(time) {
  const c = session?.isExam && state !== 'report' ? session.nextCheckpoint : null;
  marker.visible = !!c;
  if (!c) return;
  marker.position.set(c.x, 0, c.z);
  ring.scale.set(c.half, 1, c.half);
  const col = c.kind === 'finish' ? 0xffd400 : 0x50e68c;
  markerMat.color.setHex(col);
  markerArrowMat.color.setHex(col);
  arrow.position.y = 7 + Math.sin(time * 3) * 0.6;
  arrow.rotation.y = time;
}

// ---------------- Esasy aýlaw ----------------
const clock = new THREE.Clock();
const focus = new THREE.Vector3();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state === 'paused') {
    renderer.render(scene, camera);
    return;
  }
  clockT += dt;

  if (state === 'running') {
    simTime += dt;
    player.update(dt, input.controls());
    handleCollisions();
    rules.update(simTime, dt, player);
    const ev = session.tick(dt, player);
    if (ev === 'checkpoint') {
      audio.chime();
      hud.toast(t('hud.checkpointPassed', { n: session.cp, total: route.checkpoints.length }), 'ok');
    }
    if (session.state === 'finished') finishSession();
  }

  const obstacles = peds.obstacles();
  if (player.group.visible) obstacles.push({ x: player.x, z: player.z });
  traffic.update(dt, clockT, obstacles);
  peds.update(dt, traffic.cars.concat(player.group.visible ? [player] : []));

  const lampToggled = player.syncVisual(state === 'running' ? dt : 0, simTime);
  if (lampToggled && state === 'running') audio.tick(player.lampOn);

  if (state === 'menu') {
    rig.updateMenu(clockT);
    focus.set(0, 0, 0);
  } else {
    rig.update(dt, player);
    player.setCockpitView(rig.modeName === 'cockpit');
    focus.set(player.x, 0, player.z);
  }

  if (state === 'running') {
    hud.update({ car: player, exam: session, zones: rules.activeZones, nav: session.isExam ? navInfo() : null });
    minimap.draw(player, session, clockT);
    audio.engine(true, player.kmh, player.throttle);
  }
  updateMarker(clockT);

  sun.position.copy(focus).add(SUN_OFFSET);
  sun.target.position.copy(focus);
  renderer.render(scene, camera);
}

// ---------------- Başlangyç ----------------
setLang(settings.lang);
applyZones();
player.group.visible = false;
screens.show('screen-menu');
frame();

// Synag/test üçin gurallar (brauzer konsolynda)
window.__game = { player, rules, get session() { return session; }, startSession, zones, route };
