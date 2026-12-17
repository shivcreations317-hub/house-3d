import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createTextures } from './lib.js';
import { createMaterials } from './materials.js';
import { buildShell } from './shell.js';
import { buildInteriors } from './interiors.js';

const VIEWS = {
  overview: { pos: [19.6, 12.4, 21.2], target: [7.9, 0.2, 5.4], fov: 54, label: 'Overview' },
  living:   { pos: [1.3, 1.68, 9.15], target: [6.35, 0.9, 7.15], fov: 62, label: 'Living' },
  dining:   { pos: [6.8, 1.7, 5.75],  target: [3.25, 0.95, 3.15], fov: 62, label: 'Dining' },
  kitchen:  { pos: [9.3, 1.66, 3.05], target: [13.5, 0.92, 1.1], fov: 64, label: 'Kitchen' },
  master:   { pos: [10.38, 1.66, 6.12], target: [12.88, 0.85, 4.52], fov: 66, label: 'Master Bed' },
  bed2:     { pos: [8.48, 1.66, 8.5], target: [11.2, 0.8, 9.95], fov: 64, label: 'Bed 2' },
  bath1:    { pos: [10.18, 1.6, 5.12], target: [8.95, 1.15, 4.45], fov: 82, label: 'Master Bath' },
  bath2:    { pos: [13.6, 1.6, 8.34], target: [15.02, 1.22, 7.98], fov: 82, label: 'Bath 2' },
  top:      { pos: [8, 22.2, 5.8], target: [8, 0, 5.5], fov: 48, label: 'Top View' },
  front:    { pos: [3.4, 2.7, 23.0], target: [7.0, 1.2, 6.0], fov: 50, label: 'Front' },
};

const $ = (s) => document.querySelector(s);

function skyTex(top, mid, bot) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, top); grd.addColorStop(0.58, mid); grd.addColorStop(1, bot);
  g.fillStyle = grd; g.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function init() {
  const canvas = $('#scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  } catch (e) {
    $('#loader').innerHTML = '<div style="max-width:420px;text-align:center;line-height:1.6">WebGL could not be started in this browser.<br>Try Chrome or Edge with hardware acceleration enabled.</div>';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const scene = new THREE.Scene();
  const daySky = skyTex('#6ea8dc', '#c8dfef', '#e8eff2');
  const nightSky = skyTex('#070c18', '#101a30', '#1a2236');
  scene.background = daySky;

  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.05, 220);
  camera.position.fromArray(VIEWS.overview.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.fromArray(VIEWS.overview.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 0.5;
  controls.maxDistance = 42;
  controls.maxPolarAngle = Math.PI / 2 - 0.015;
  controls.autoRotateSpeed = 0.55;
  controls.update();

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;

  const hemi = new THREE.HemisphereLight(0xd2e4ff, 0xb9a892, 0.55);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d6, 2.6);
  sun.position.set(-9, 16, 24);
  sun.target.position.set(8, 0.6, 5.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -15; sun.shadow.camera.right = 15;
  sun.shadow.camera.top = 15; sun.shadow.camera.bottom = -15;
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  /* ---------- build the house ---------- */
  const T = createTextures();
  const M = createMaterials(T);
  const house = new THREE.Group(); house.name = 'Modern2BHK'; scene.add(house);
  const { roofGroup } = buildShell(house, M, T);
  const lamps = [];
  buildInteriors(house, M, T, lamps);

  /* ---------- camera tween ---------- */
  let tween = null;
  let activeView = 'overview';
  const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function goTo(name, instant = false) {
    const v = VIEWS[name]; if (!v) return;
    activeView = name;
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    if (instant) {
      camera.position.fromArray(v.pos); controls.target.fromArray(v.target);
      camera.fov = v.fov; camera.updateProjectionMatrix(); controls.update();
      tween = null; return;
    }
    tween = {
      t: 0, dur: 1.15,
      p0: camera.position.clone(), p1: new THREE.Vector3().fromArray(v.pos),
      t0: controls.target.clone(), t1: new THREE.Vector3().fromArray(v.target),
      f0: camera.fov, f1: v.fov,
    };
  }
  controls.addEventListener('start', () => { tween = null; });

  /* ---------- UI ---------- */
  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.addEventListener('click', () => goTo(btn.dataset.view));
  });

  let evening = false;
  function setEvening(on) {
    evening = on;
    sun.intensity = on ? 0.22 : 2.6;
    sun.color.set(on ? 0x9fb4e2 : 0xfff0d6);
    hemi.intensity = on ? 0.22 : 0.55;
    hemi.color.set(on ? 0x44557a : 0xd2e4ff);
    hemi.groundColor.set(on ? 0x1a1613 : 0xb9a892);
    scene.environmentIntensity = on ? 0.1 : 0.38;
    scene.background = on ? nightSky : daySky;
    renderer.toneMappingExposure = on ? 1.1 : 0.98;
    for (const l of lamps) l.light.intensity = l.base * (on ? 1.65 : 1.0);
    document.body.classList.toggle('evening', on);
    const b = $('#btn-evening'); if (b) b.classList.toggle('on', on);
  }
  $('#btn-evening').addEventListener('click', () => setEvening(!evening));

  $('#btn-roof').addEventListener('click', (e) => {
    roofGroup.visible = !roofGroup.visible;
    e.currentTarget.classList.toggle('on', roofGroup.visible);
  });

  $('#btn-rotate').addEventListener('click', (e) => {
    controls.autoRotate = !controls.autoRotate;
    e.currentTarget.classList.toggle('on', controls.autoRotate);
  });

  $('#btn-export').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const old = btn.textContent; btn.textContent = 'Exporting…'; btn.disabled = true;
    try {
      const exporter = new GLTFExporter();
      exporter.parse(house, (res) => {
        const blob = new Blob([res], { type: 'model/gltf-binary' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'modern-2bhk-house.glb'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        btn.textContent = 'Saved ✓'; btn.disabled = false;
        setTimeout(() => { btn.textContent = old; }, 2200);
      }, (err) => {
        console.error(err); btn.textContent = 'Export failed'; btn.disabled = false;
        setTimeout(() => { btn.textContent = old; }, 2200);
      }, { binary: true });
    } catch (err) {
      console.error(err); btn.textContent = 'Export failed'; btn.disabled = false;
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // keyboard shortcuts: 1..0 jump between views
  const keyMap = ['overview', 'living', 'dining', 'kitchen', 'master', 'bed2', 'bath1', 'bath2', 'top', 'front'];
  window.addEventListener('keydown', (e) => {
    const i = '1234567890'.indexOf(e.key);
    if (i >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) goTo(keyMap[i]);
    if (e.key === 'r' || e.key === 'R') $('#btn-roof').click();
    if (e.key === 'n' || e.key === 'N') setEvening(!evening);
  });

  // expose for debugging
  window.__house = { scene, camera, renderer, controls, house, goTo, setEvening, roofGroup };

  /* ---------- render loop ---------- */
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (tween) {
      tween.t += dt / tween.dur;
      const k = ease(Math.min(1, tween.t));
      camera.position.lerpVectors(tween.p0, tween.p1, k);
      controls.target.lerpVectors(tween.t0, tween.t1, k);
      camera.fov = tween.f0 + (tween.f1 - tween.f0) * k;
      camera.updateProjectionMatrix();
      if (tween.t >= 1) tween = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  // hide loader after first few frames
  let frames = 0;
  (function waitHide() {
    frames++;
    if (frames > 3) { $('#loader').classList.add('hide'); setTimeout(() => $('#loader').remove(), 700); }
    else requestAnimationFrame(waitHide);
  })();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 60));
else setTimeout(init, 60);
