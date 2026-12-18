import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTextures } from './lib.js';
import { createMaterials } from './materials.js';
import { buildShell } from './shell.js';
import { buildInteriors } from './interiors.js';
import { buildStreet } from './street.js';
import { buildPcCorner } from './pc.js';

const UY = 3.16;

const VIEWS = {
  overview:   { pos: [23.8, 13.4, 31.5], target: [6.2, 1.3, 8.6], fov: 50, label: 'Overview' },
  firstfloor: { pos: [0.78, UY + 1.78, 5.78], target: [4.4, UY + 1.02, 1.5], fov: 74, label: 'First Floor' },
  balcony:    { pos: [7.78, UY + 1.62, 8.74], target: [1.6, UY + 1.1, 7.3], fov: 68, label: 'Balcony' },
  living:     { pos: [1.3, 1.68, 9.15], target: [6.35, 0.9, 7.15], fov: 62, label: 'Living' },
  dining:     { pos: [6.8, 1.7, 5.75],  target: [3.25, 0.95, 3.15], fov: 62, label: 'Dining' },
  kitchen:    { pos: [9.3, 1.66, 3.05], target: [13.5, 0.92, 1.1], fov: 64, label: 'Kitchen' },
  master:     { pos: [10.38, 1.66, 6.12], target: [12.88, 0.85, 4.52], fov: 66, label: 'Master Bed' },
  bed2:       { pos: [8.48, 1.66, 8.5], target: [11.2, 0.8, 9.95], fov: 64, label: 'Bed 2' },
  bath1:      { pos: [10.18, 1.6, 5.12], target: [8.95, 1.15, 4.45], fov: 82, label: 'Master Bath' },
  bath2:      { pos: [13.6, 1.6, 8.34], target: [15.02, 1.22, 7.98], fov: 82, label: 'Bath 2' },
  top:        { pos: [8, 24.5, 6.8], target: [8, 0, 5.6], fov: 50, label: 'Top View' },
  front:      { pos: [3.4, 2.7, 23.0], target: [7.0, 1.6, 6.0], fov: 52, label: 'Front' },
  street:     { pos: [20.8, 8.4, 35.8], target: [5.2, 2.5, 9.2], fov: 55, label: 'Street' },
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

/* ---------- merge static meshes per material (big draw-call win) ---------- */
function mergeStatic(root, skip = new Set()) {
  const buckets = new Map();
  const rm = [];
  root.updateMatrixWorld(true);
  const walk = (o, skipped) => {
    if (o !== root && skip.has(o)) skipped = true;
    if (o.isMesh && !skipped) {
      const g = o.geometry, m = o.material;
      if (g && m && !Array.isArray(m) && !m.transparent && m.opacity >= 1 && m.depthWrite !== false && g.attributes && g.attributes.position) {
        const geo = g.index ? g.toNonIndexed() : g.clone();
        for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
        if (!geo.attributes.normal) geo.computeVertexNormals();
        if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
        geo.morphAttributes = {};
        geo.applyMatrix4(o.matrixWorld);
        const key = m.uuid + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0);
        if (!buckets.has(key)) buckets.set(key, { mat: m, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
        buckets.get(key).geos.push(geo);
        rm.push(o);
      }
    }
    for (const c of o.children) walk(c, skipped);
  };
  walk(root, false);
  for (const o of rm) o.removeFromParent();
  let merged = 0;
  for (const b of buckets.values()) {
    let geo;
    if (b.geos.length === 1) geo = b.geos[0];
    else { geo = mergeGeometries(b.geos, false); if (!geo) continue; }
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    root.add(mesh); merged++;
  }
  return { sourceMeshes: rm.length, mergedMeshes: merged };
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
  const isMobile = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth < 820 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  let dprCap = isMobile ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const gl = renderer.getContext();
  let isSoftwareGL = false;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rn = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    isSoftwareGL = /swiftshader|software/i.test(String(rn || ''));
  } catch (e) { /* ignore */ }

  const scene = new THREE.Scene();
  const daySky = skyTex('#6ea8dc', '#c8dfef', '#e8eff2');
  const nightSky = skyTex('#070c18', '#101a30', '#1a2236');
  scene.background = daySky;
  scene.fog = new THREE.Fog(0xc8dfef, 58, 175);

  const camera = new THREE.PerspectiveCamera(VIEWS.overview.fov, window.innerWidth / window.innerHeight, 0.05, 260);
  camera.position.fromArray(VIEWS.overview.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.fromArray(VIEWS.overview.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.62;
  controls.zoomSpeed = 0.85;
  controls.panSpeed = 0.8;
  controls.screenSpacePanning = true;
  controls.minDistance = 0.5;
  controls.maxDistance = 50;
  controls.maxPolarAngle = Math.PI / 2 - 0.015;
  controls.autoRotateSpeed = 0.55;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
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
  const shadowSize = (isMobile || window.innerWidth < 820) ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = -15; sun.shadow.camera.right = 15;
  sun.shadow.camera.top = 15; sun.shadow.camera.bottom = -15;
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  /* ---------- build the house + street ---------- */
  const T = createTextures();
  const M = createMaterials(T);
  const house = new THREE.Group(); house.name = 'Modern2BHK'; scene.add(house);
  const { roofGroup } = buildShell(house, M, T);
  const lamps = [];
  buildInteriors(house, M, T, lamps);
  const pcInfo = buildPcCorner(house, M, T, lamps);
  const street = buildStreet(scene, M, T, lamps);

  /* ---------- static batching ---------- */
  const mergeStats = {
    house: mergeStatic(house, new Set([roofGroup])),
    roof: mergeStatic(roofGroup),
    street: mergeStatic(street),
  };
  renderer.shadowMap.needsUpdate = true;

  /* ---------- point-light budget: keep only nearest N lit (constant count = stable shaders) ---------- */
  const MAX_LIT = isMobile ? 6 : 8;
  let cullTimer = 0;
  function cullLamps(force = false) {
    if (lamps.length <= MAX_LIT) return;
    if (!force && cullTimer > 0 && cullTimer < 0.3) return;
    cullTimer = 0;
    const cp = camera.position;
    const scored = lamps.map((l, i) => {
      const p = l.light.position;
      const dx = p.x - cp.x, dy = p.y - cp.y, dz = p.z - cp.z;
      return { i, d: dx * dx + dy * dy + dz * dz };
    }).sort((a, b) => a.d - b.d);
    const lit = new Set();
    for (let k = 0; k < MAX_LIT; k++) lit.add(scored[k].i);
    lamps.forEach((l, i) => { l.light.visible = lit.has(i); });
  }
  cullLamps(true);

  /* ---------- camera tween ---------- */
  let tween = null;
  let activeView = 'overview';
  const ease = (t) => t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
  function goTo(name, instant = false) {
    const v = VIEWS[name]; if (!v) return;
    activeView = name;
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    if (instant) {
      camera.position.fromArray(v.pos); controls.target.fromArray(v.target);
      camera.fov = v.fov; camera.updateProjectionMatrix(); controls.update();
      tween = null; cullLamps(true); return;
    }
    tween = {
      t: 0, dur: 1.4,
      p0: camera.position.clone(), p1: new THREE.Vector3().fromArray(v.pos),
      t0: controls.target.clone(), t1: new THREE.Vector3().fromArray(v.target),
      f0: camera.fov, f1: v.fov,
    };
  }
  controls.addEventListener('start', () => { tween = null; });

  /* ---------- PC monitor: YouTube playback overlay (iframe projected onto the 3D screen) ---------- */
  const ytWrap = document.createElement('div');
  ytWrap.id = 'yt-monitor';
  ytWrap.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;transform-origin:0 0;pointer-events:none;z-index:2;opacity:0;overflow:hidden;background:#000;will-change:transform';
  const ytHost = document.createElement('div');
  ytHost.id = 'yt-player';
  ytWrap.appendChild(ytHost);
  document.body.appendChild(ytWrap);
  let ytPlayer = null, ytReady = false, ytFailed = false, ytMuted = true, ytId = '', ytVisible = false, ytApiLoaded = false, ytNotified = false;
  const DEFAULT_YT_ID = 'xKVVvEf7GII'; // Virat Kohli 122* highlights (Asia Cup 2022) — plays on the PC monitor when hosted over http(s)
  const ytQueue = [];
  let toastEl = null, toastTimer = 0;
  function pcToast(msg, ms = 3600) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'pc-toast';
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:66px;transform:translateX(-50%) translateY(8px);max-width:min(88vw,440px);text-align:center;padding:9px 14px;border-radius:12px;background:rgba(10,12,22,.9);border:1px solid rgba(255,255,255,.14);color:#eef1ff;font:600 12.5px/1.35 system-ui,Segoe UI,Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);backdrop-filter:blur(8px);z-index:40;pointer-events:none;opacity:0;transition:opacity .25s ease,transform .25s ease';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    toastEl.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; toastEl.style.transform = 'translateX(-50%) translateY(8px)'; }, ms);
  }
  function loadYTApi(cb) {
    if (window.YT && window.YT.Player) return cb();
    ytQueue.push(cb);
    if (ytApiLoaded) return;
    ytApiLoaded = true;
    window.onYouTubeIframeAPIReady = () => {
      ytQueue.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      ytFailed = true;
      ytQueue.length = 0;
      pcToast('YouTube could not load (offline?) — the RGB desktop stays on the monitor.');
    };
    document.head.appendChild(s);
  }
  function parseYT(src) {
    if (!src) return '';
    const s = String(src).trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/);
    return m ? m[1] : '';
  }
  function setMonitorVideo(src) {
    const id = parseYT(src);
    if (!id) { console.warn('[monitor] not a valid YouTube link:', src); return false; }
    if (id === ytId && ytPlayer && ytReady && !ytFailed) { try { ytPlayer.playVideo(); } catch (e) {} return true; }
    ytId = id; ytFailed = false; ytWrap.style.opacity = '0';
    loadYTApi(() => {
      if (ytFailed || !window.YT || !window.YT.Player) { ytFailed = true; return; }
      try {
        if (ytPlayer) {
          ytReady = true; ytPlayer.loadVideoById(id); ytPlayer.mute(); ytMuted = true; ytPlayer.playVideo();
          return;
        }
        ytPlayer = new YT.Player('yt-player', {
          width: 640, height: 360, videoId: id,
          playerVars: { autoplay: 1, mute: 1, controls: 0, modestbranding: 1, rel: 0, playsinline: 1, loop: 1, playlist: id, fs: 0, disablekb: 1, iv_load_policy: 3 },
          events: {
            onReady: (e) => {
              ytReady = true;
              try { e.target.mute(); e.target.playVideo(); } catch (er) {}
              if (!ytNotified) { ytNotified = true; pcToast('Playing on the PC monitor — click the monitor to mute / unmute', 4200); }
            },
            onStateChange: (e) => {
              if (!ytPlayer || !ytReady) return;
              if (e.data === 0) { try { ytPlayer.seekTo(0); ytPlayer.playVideo(); } catch (er) {} }
              else if (e.data === -1 || e.data === 5) { try { ytPlayer.playVideo(); } catch (er) {} }
            },
            onError: (e) => {
              ytFailed = true; ytReady = false; ytWrap.style.opacity = '0';
              console.warn('[monitor] YouTube video unavailable or embedding blocked:', id, 'code', e && e.data);
              pcToast(location.protocol === 'file:'
                ? 'YouTube blocks playback from local files — open the hosted site to play videos on the monitor.'
                : 'YouTube video unavailable or embedding blocked — keeping the RGB desktop on.', 4600);
            },
          },
        });
      } catch (e) { ytFailed = true; console.warn('[monitor] YouTube init failed', e); }
    });
    return true;
  }
  function homographyCSS(W, H, dst) {
    const A = [], b = [];
    const src = [[0, 0], [W, 0], [W, H], [0, H]];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], { x: X, y: Y } = dst[i];
      A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y);
    }
    for (let i = 0; i < 8; i++) {
      let piv = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
      if (piv !== i) { [A[i], A[piv]] = [A[piv], A[i]]; [b[i], b[piv]] = [b[piv], b[i]]; }
      const d = A[i][i] || 1e-9;
      for (let c = i; c < 8; c++) A[i][c] /= d;
      b[i] /= d;
      for (let r = 0; r < 8; r++) {
        if (r === i) continue;
        const f = A[r][i];
        if (!f) continue;
        for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const [h11, h12, h13, h21, h22, h23, h31, h32] = b;
    return `matrix3d(${h11},${h21},0,${h31},${h12},${h22},0,${h32},0,0,1,0,${h13},${h23},0,1)`;
  }
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _center = new THREE.Vector3();
  function updateYtOverlay() {
    let show = false;
    if (ytReady && !ytFailed && ytPlayer && window.YT) {
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      const cp = camera.position;
      const inRoom = cp.x > 0.1 && cp.x < 7.9 && cp.z > 0.1 && cp.z < 6.22 && cp.y > 3.08 && cp.y < 6.2;
      const nearSouth = cp.y > 3.3 && cp.z > 6.24;
      if ((inRoom || nearSouth) && cp.z - pcInfo.screenRect.cz > 0.25) {
        const r = pcInfo.screenRect;
        _center.set(r.cx, r.cy, r.cz);
        if (cp.distanceTo(_center) > 0.45) {
          const d = [];
          let ok = true, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
          for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
            _v.set(r.cx + sx * r.w / 2, r.cy + sy * r.h / 2, r.cz + 0.002);
            _w.copy(_v).applyMatrix4(camera.matrixWorldInverse);
            if (_w.z > -0.08) { ok = false; break; }
            _v.project(camera);
            const X = (_v.x * 0.5 + 0.5) * window.innerWidth, Y = (-_v.y * 0.5 + 0.5) * window.innerHeight;
            d.push({ x: X, y: Y });
            minX = Math.min(minX, X); maxX = Math.max(maxX, X); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y);
          }
          if (ok && maxX > 0 && minX < window.innerWidth && maxY > 0 && minY < window.innerHeight) {
            const cross = (a, b, c) => (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
            if (cross(d[0], d[1], d[2]) > 1 && (maxX - minX) * (maxY - minY) > 250) {
              ytWrap.style.transform = homographyCSS(640, 360, d);
              show = true;
            }
          }
        }
      }
    }
    if (show !== ytVisible) { ytVisible = show; ytWrap.style.opacity = show ? '1' : '0'; }
  }
  // click the PC monitor: toggle YouTube sound, or paste a link when no video is loaded
  const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
  let downPt = null;
  canvas.addEventListener('pointerdown', (e) => { downPt = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!downPt) return;
    const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
    downPt = null;
    if (moved > 6) return;
    const r = pcInfo.screenRect;
    if (camera.position.z < r.cz + 0.1 || camera.position.y < 3.0) return;
    _ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    _ray.setFromCamera(_ndc, camera);
    const d = _ray.ray.direction, o = _ray.ray.origin;
    if (Math.abs(d.z) < 1e-6) return;
    const t = (r.cz - o.z) / d.z;
    if (t <= 0) return;
    const hx = o.x + d.x * t, hy = o.y + d.y * t;
    if (Math.abs(hx - r.cx) > r.w / 2 || Math.abs(hy - r.cy) > r.h / 2) return;
    if (ytReady && ytPlayer && !ytFailed) {
      try {
        if (ytMuted) { ytPlayer.unMute(); ytMuted = false; pcToast('PC monitor sound on', 1300); }
        else { ytPlayer.mute(); ytMuted = true; pcToast('PC monitor muted', 1300); }
      } catch (err) {}
    } else {
      const link = window.prompt('Paste a YouTube link to play on the PC monitor:', '');
      if (link) {
        const ok = setMonitorVideo(link);
        if (ok && location.protocol === 'file:') pcToast('YouTube embeds need the hosted site (local files are blocked by YouTube).', 4200);
        else if (!ok) pcToast('That does not look like a YouTube link.', 2400);
      }
    }
  });
  {
    const qParams = new URLSearchParams(location.search);
    const qYt = qParams.get('yt');
    if (qYt) {
      if (qYt !== 'off' && qYt !== '0') setMonitorVideo(qYt);
    } else if (location.protocol !== 'file:') {
      setMonitorVideo(DEFAULT_YT_ID);
    }
  }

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
    if (scene.fog) scene.fog.color.set(on ? 0x101a30 : 0xc8dfef);
    renderer.toneMappingExposure = on ? 1.1 : 0.98;
    for (const l of lamps) l.light.intensity = l.base * (on ? 1.65 : 1.0);
    document.body.classList.toggle('evening', on);
    const b = $('#btn-evening'); if (b) b.classList.toggle('on', on);
  }
  $('#btn-evening').addEventListener('click', () => setEvening(!evening));

  $('#btn-roof').addEventListener('click', (e) => {
    roofGroup.visible = !roofGroup.visible;
    renderer.shadowMap.needsUpdate = true;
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

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

  // keyboard shortcuts: 1..0 jump between the 10 main views
  const keyMap = ['overview', 'firstfloor', 'balcony', 'living', 'dining', 'kitchen', 'master', 'bed2', 'bath1', 'bath2'];
  window.addEventListener('keydown', (e) => {
    const i = '1234567890'.indexOf(e.key);
    if (i >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) goTo(keyMap[i]);
    if (e.key === 'r' || e.key === 'R') $('#btn-roof').click();
    if (e.key === 'n' || e.key === 'N') setEvening(!evening);
  });

  // expose for debugging
  window.__house = { scene, camera, renderer, controls, house, street, pc: pcInfo, goTo, setEvening, setMonitorVideo, roofGroup, lamps, mergeStats, VIEWS };

  /* ---------- render loop ---------- */
  const clock = new THREE.Clock();
  let slowAcc = 0, slowFrames = 0, dprLevel = renderer.getPixelRatio(), elapsed = 0;
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    if (tween) {
      tween.t += dt / tween.dur;
      const k = ease(Math.min(1, tween.t));
      camera.position.lerpVectors(tween.p0, tween.p1, k);
      controls.target.lerpVectors(tween.t0, tween.t1, k);
      camera.fov = tween.f0 + (tween.f1 - tween.f0) * k;
      camera.updateProjectionMatrix();
      if (tween.t >= 1) { tween = null; cullLamps(true); }
    }
    cullTimer += dt;
    if (cullTimer > 0.3) cullLamps(true);
    controls.update();
    if (pcInfo && pcInfo.drawScreen) pcInfo.drawScreen(elapsed);
    updateYtOverlay();

    // gentle adaptive resolution: only steps down after sustained slow frames (mobile / weak GPUs)
    if (!isSoftwareGL) {
      const ms = dt * 1000;
      slowAcc += ms; slowFrames++;
      if (slowFrames >= 80) {
        const avg = slowAcc / slowFrames;
        slowAcc = 0; slowFrames = 0;
        if (avg > 34 && dprLevel > 0.8 && (isMobile || avg > 42)) {
          dprLevel = Math.max(0.75, dprLevel - 0.25);
          renderer.setPixelRatio(dprLevel);
          renderer.setSize(window.innerWidth, window.innerHeight);
        }
      }
    }

    renderer.render(scene, camera);
  }
  animate();

  // hide loader after first few frames
  let frames = 0;
  (function waitHide() {
    frames++;
    if (frames > 3) { $('#loader').classList.add('hide'); setTimeout(() => { const el = $('#loader'); if (el) el.remove(); }, 700); }
    else requestAnimationFrame(waitHide);
  })();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 60));
else setTimeout(init, 60);
