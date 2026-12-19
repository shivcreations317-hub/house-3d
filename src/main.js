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
  overview:    { pos: [23.8, 13.4, 31.5], target: [6.2, 1.3, 8.6], fov: 50, label: 'Overview' },
  firstfloor:  { pos: [3.55, UY + 1.62, 8.75], target: [1.55, UY + 1.19, 4.8], fov: 80, label: 'First Floor' },
  uppermaster: { pos: [7.5, UY + 1.65, 6.55], target: [5.3, UY + 1.10, 4.4], fov: 72, label: 'Upper Master' },
  upperlounge: { pos: [14.6, UY + 1.68, 2.35], target: [9.2, UY + 0.95, 6.2], fov: 76, label: 'Upper Lounge' },
  upperhall:   { pos: [2.42, UY + 1.68, 0.62], target: [3.92, UY + 1.15, 2.30], fov: 86, label: 'Upper Hall' },
  upperbath:   { pos: [1.58, UY + 1.60, 1.95], target: [0.95, UY + 1.05, 0.75], fov: 86, label: 'Upper Bath' },
  balcony:     { pos: [5.18, UY + 1.64, 11.45], target: [7.95, UY + 0.86, 12.3], fov: 72, label: 'Balcony' },
  living:      { pos: [1.3, 1.68, 9.15], target: [6.35, 0.9, 7.15], fov: 62, label: 'Living' },
  lounge:      { pos: [8.5, 1.7, 10.05], target: [12.35, 1.05, 8.5], fov: 72, label: 'GF Lounge' },
  dining:      { pos: [6.8, 1.7, 5.75],  target: [3.25, 0.95, 3.15], fov: 62, label: 'Dining' },
  kitchen:     { pos: [9.3, 1.66, 3.05], target: [13.5, 0.92, 1.1], fov: 64, label: 'Kitchen' },
  master:      { pos: [10.38, 1.66, 6.12], target: [12.88, 0.85, 4.52], fov: 66, label: 'GF Master' },
  bath1:       { pos: [10.18, 1.6, 5.12], target: [8.95, 1.15, 4.45], fov: 82, label: 'GF Bath' },
  top:         { pos: [8, 24.5, 6.8], target: [8, 0, 5.6], fov: 50, label: 'Top View' },
  front:       { pos: [3.4, 2.7, 23.0], target: [7.0, 1.6, 6.0], fov: 52, label: 'Front' },
  street:      { pos: [20.8, 8.4, 35.8], target: [5.2, 2.5, 9.2], fov: 55, label: 'Street' },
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
  const screens = {};
  buildInteriors(house, M, T, lamps, screens);
  const pcInfo = buildPcCorner(house, M, T, lamps);
  screens.pc = pcInfo.screenRect;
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

  /* ---------- screens: YouTube overlays projected exactly onto the 3D panels (PC monitor + 3 TVs) ---------- */
  let toastEl = null, toastTimer = 0;
  function pcToast(msg, ms = 3600) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'pc-toast';
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:78px;transform:translateX(-50%) translateY(8px);max-width:min(88vw,440px);text-align:center;padding:9px 14px;border-radius:12px;background:rgba(10,12,22,.9);border:1px solid rgba(255,255,255,.14);color:#eef1ff;font:600 12.5px/1.35 system-ui,Segoe UI,Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);backdrop-filter:blur(8px);z-index:40;pointer-events:none;opacity:0;transition:opacity .25s ease,transform .25s ease';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    toastEl.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; toastEl.style.transform = 'translateX(-50%) translateY(8px)'; }, ms);
  }
  let ytApiLoaded = false, ytApiFailed = false;
  const ytQueue = [];
  function loadYTApi(cb) {
    if (window.YT && window.YT.Player) return cb();
    if (ytApiFailed) return cb();
    ytQueue.push(cb);
    if (ytApiLoaded) return;
    ytApiLoaded = true;
    window.onYouTubeIframeAPIReady = () => {
      ytQueue.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      ytApiFailed = true;
      pcToast('YouTube could not load (offline?) — check your connection and press a TV button to retry.');
      ytQueue.splice(0).forEach(f => { try { f(); } catch (e) {} });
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
  const DEFAULT_YT_ID = 'l4ukT5Ie-Go'; // GTA 6 Loading Screen (FULL) – First Look! on the PC monitor
  // ----- TV channels (fixed to each TV screen) — override with ?tvgf=ID&tvff=ID&tvff2=ID -----
  const TV_GF_ID = 'srSGDJOz4BM';   // ground-floor living room TV
  const TV_FF_ID = '4Bsc2uI_LsM';   // upper master suite TV
  const TV_FF2_ID = 'z5y8Clp_TdE';  // Bedroom 2 (PC room) TV

  function createYtScreen({ key, hostId, defaultVideo, startMuted, onReadyHook }) {
    const wrap = document.createElement('div');
    wrap.id = 'screen-' + key;
    wrap.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;transform-origin:0 0;pointer-events:none;z-index:2;opacity:0;overflow:hidden;background:#000;will-change:transform;backface-visibility:hidden;';
    const host = document.createElement('div');
    host.id = hostId;
    host.style.cssText = 'width:640px;height:360px;';
    wrap.appendChild(host);
    // On-screen notice rendered inside the same warped panel when YouTube refuses to play a video
    // (e.g. error 150 — the owner disabled embedding). It stays glued to the physical screen.
    const noticeEl = document.createElement('div');
    noticeEl.style.cssText = 'position:absolute;inset:0;z-index:3;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:28px 46px;color:#f4f1ea;font-family:"Segoe UI",Inter,system-ui,sans-serif;overflow:hidden;background-color:#0a1322;background-position:center;background-size:cover;background-repeat:no-repeat;';
    wrap.appendChild(noticeEl);
    document.body.appendChild(wrap);
    const tvAudio = startMuted === false; // TVs fade in from silence; the PC monitor is muted by default
    const sc = {
      key, wrap, hostId, noticeEl, player: null, ready: false, failed: false, errorCode: 0, videoId: '',
      muted: !tvAudio, powered: false, visible: false,
      wantVolume: tvAudio ? 0 : 60, curVolume: tvAudio ? 0 : -1, defaultVideo: defaultVideo || '', onReadyHook,
      _createdId: '', _inst: 0, audioCur: 0,
    };
    sc.showNotice = (code) => {
      const c = Number(code) || 0;
      const blocked = c === 101 || c === 150;
      const kicker = blocked ? 'YouTube · Embed blocked' : 'YouTube · Playback error';
      const title = blocked ? 'Blocked by YouTube' : c === 100 ? 'Video unavailable' : c === -1 ? 'YouTube offline' : 'Video won’t play';
      const sub = blocked
        ? 'The owner disabled playback outside YouTube. Send a different link to play it here.'
        : c === -1
          ? 'Could not load the YouTube player. Check the connection and press the TV button to retry.'
          : c === 100
            ? 'This video is private or has been removed. Send a different link to play it here.'
            : 'YouTube error ' + c + '. Press the TV button to retry or send a different link.';
      noticeEl.style.backgroundImage = sc.videoId
        ? 'linear-gradient(180deg, rgba(6,11,22,.72), rgba(6,11,22,.9)), url("https://i.ytimg.com/vi/' + sc.videoId + '/maxresdefault.jpg"), url("https://i.ytimg.com/vi/' + sc.videoId + '/mqdefault.jpg")'
        : 'linear-gradient(180deg, rgba(10,19,34,.96), rgba(6,10,20,.98))';
      noticeEl.innerHTML =
        '<div style="font-size:20px;font-weight:700;line-height:1.1;letter-spacing:5px;color:#f0b35c;text-transform:uppercase;margin-bottom:2px;">' + kicker + '</div>' +
        '<div style="font-size:46px;font-weight:800;line-height:1.06;text-shadow:0 2px 16px rgba(0,0,0,.7);">' + title + '</div>' +
        '<div style="font-size:24px;font-weight:500;line-height:1.3;color:rgba(244,241,234,.88);max-width:540px;">' + sub + '</div>' +
        (sc.videoId ? '<div style="font-size:18px;font-weight:600;line-height:1;letter-spacing:1.5px;color:rgba(244,241,234,.55);margin-top:4px;">youtu.be/' + sc.videoId + '</div>' : '');
      noticeEl.style.display = 'flex';
    };
    sc.hideNotice = () => { noticeEl.style.display = 'none'; };
    const spawnPlayer = () => {
      sc._inst++;
      const inst = sc._inst;
      if (sc.player) { try { sc.player.destroy(); } catch (e) {} sc.player = null; }
      const old = document.getElementById(hostId);
      if (old) old.remove();
      const el = document.createElement('div');
      el.id = hostId;
      el.style.cssText = 'width:640px;height:360px;';
      wrap.insertBefore(el, noticeEl);
      sc._createdId = sc.videoId;
      sc.player = new YT.Player(hostId, {
        width: 640, height: 360, videoId: sc.videoId,
        playerVars: { autoplay: 1, mute: 1, controls: 0, modestbranding: 1, rel: 0, playsinline: 1, loop: 1, playlist: sc.videoId, fs: 0, disablekb: 1, iv_load_policy: 3 },
        events: {
          onReady: (e) => {
            if (inst !== sc._inst) return;
            sc.ready = true; sc.failed = false; sc.errorCode = 0;
            sc.hideNotice();
            try {
              if (sc.videoId && sc.videoId !== sc._createdId) e.target.loadVideoById(sc.videoId);
              if (sc.muted) e.target.mute();
              e.target.setVolume(sc.wantVolume);
              if (sc.powered) { if (!sc.muted) e.target.unMute(); e.target.playVideo(); }
              else e.target.pauseVideo();
            } catch (er) {}
            if (sc.onReadyHook) sc.onReadyHook(e);
          },
          onStateChange: (e) => {
            if (inst !== sc._inst || !sc.ready) return;
            if (e.data === 0) { try { sc.player.seekTo(0); if (sc.powered) sc.player.playVideo(); } catch (er) {} }
            else if (e.data === -1 || e.data === 5) { try { if (sc.powered) sc.player.playVideo(); } catch (er) {} }
          },
          onError: (e) => {
            if (inst !== sc._inst) return;
            const code = (e && e.data) || 0;
            sc.failed = true; sc.ready = false; sc.errorCode = code;
            sc.audioCur = 0; sc.curVolume = 0; sc.wantVolume = 0;
            sc.showNotice(code);
            console.warn('[screen:' + key + '] YouTube video unavailable or embedding blocked:', sc.videoId, 'code', code);
            pcToast(location.protocol === 'file:'
              ? 'YouTube blocks playback from local files — open the hosted site to play videos on the screens.'
              : (code === 101 || code === 150)
                ? 'YouTube won’t play this video in an embedded player (code ' + code + ') — the owner disabled embedding, so the screen shows a notice.'
                : 'YouTube video unavailable (error ' + code + ') — the screen shows a notice.', 5200);
          },
        },
      });
    };
    sc.setVideo = (src) => {
      const id = parseYT(src);
      if (!id) { console.warn('[screen:' + key + '] not a valid YouTube link:', src); return false; }
      sc.videoId = id; sc.failed = false; sc.errorCode = 0;
      sc.hideNotice();
      if (sc.player && sc.ready) {
        try {
          sc.player.loadVideoById(id);
          if (sc.muted) sc.player.mute(); else { sc.player.unMute(); sc.player.setVolume(sc.wantVolume); }
          if (sc.powered) sc.player.playVideo(); else sc.player.pauseVideo();
        } catch (e) {}
        return true;
      }
      loadYTApi(() => {
        if (ytApiFailed || !window.YT || !window.YT.Player) { sc.failed = true; sc.errorCode = -1; sc.showNotice(-1); return; }
        try {
          if (sc.player && sc.ready) {
            sc.player.loadVideoById(sc.videoId);
            if (sc.muted) sc.player.mute(); else { sc.player.unMute(); sc.player.setVolume(sc.wantVolume); }
            if (sc.powered) sc.player.playVideo();
            return;
          }
          spawnPlayer();
        } catch (e) { sc.failed = true; sc.errorCode = -1; sc.showNotice(-1); console.warn('[screen:' + key + '] YouTube init failed', e); }
      });
      return true;
    };
    sc.setMuted = (m) => {
      sc.muted = m;
      try { if (sc.player && sc.ready) { if (m) sc.player.mute(); else sc.player.unMute(); } } catch (e) {}
    };
    sc.setVolume = (v) => {
      const vol = Math.max(0, Math.min(100, Math.round(v)));
      if (vol === sc.curVolume) return;
      sc.curVolume = vol; sc.wantVolume = vol;
      try { if (sc.player && sc.ready) sc.player.setVolume(vol); } catch (e) {}
    };
    sc.power = (on) => {
      if (!on) {
        sc.powered = false; sc.visible = false; wrap.style.opacity = '0';
        try { if (sc.player && sc.ready) sc.player.pauseVideo(); } catch (e) {}
        return true;
      }
      const vid = sc.videoId || sc.defaultVideo;
      if (!vid) return false;
      sc.powered = true;
      // first power-on, retry after an error (e.g. embedding was enabled later), or a fresh link
      if (!sc.videoId || sc.failed) {
        const ok = sc.setVideo(sc.videoId || vid);
        if (!ok) sc.powered = false;
        return ok;
      }
      try { if (sc.player && sc.ready) sc.player.playVideo(); } catch (e) {}
      return true;
    };
    return sc;
  }

  // PC monitor — muted by default, click the monitor to mute / unmute (or paste a link)
  let ytNotified = false;
  const pcScreen = createYtScreen({
    key: 'pc', hostId: 'yt-player', defaultVideo: DEFAULT_YT_ID, startMuted: true,
    onReadyHook: () => {
      if (!ytNotified) {
        ytNotified = true;
        pcToast('Playing on the PC monitor — click the monitor to mute / unmute', 4200);
      }
    },
  });
  function setMonitorVideo(src) {
    const ok = pcScreen.setVideo(src);
    if (ok) pcScreen.powered = true;
    return ok;
  }
  // Ground-floor & upper-floor TVs — powered off until their buttons are pressed (spatial volume follows camera distance/facing/zone)
  const gfScreen = createYtScreen({ key: 'gf', hostId: 'yt-tv-gf', defaultVideo: TV_GF_ID, startMuted: false });
  const ffScreen = createYtScreen({ key: 'ff', hostId: 'yt-tv-ff', defaultVideo: TV_FF_ID, startMuted: false });
  const ff2Screen = createYtScreen({ key: 'ff2', hostId: 'yt-tv-ff2', defaultVideo: TV_FF2_ID, startMuted: false });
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
  // The monitor sits on the Bedroom 2 north wall (wall A) facing +z, so only viewers inside Bedroom 2
  // can actually see it — walls block the landing, bathroom and the rest of the upper floor.
  function pcViewable(cp, pad = 0.25) {
    const r = screens.pc;
    if (!r) return false;
    return cp.x > 0.08 && cp.x < 4.62 && cp.z > 2.98 && cp.z < 10.86 && cp.y > 3.08 && cp.y < 6.2 && cp.z - r.cz > pad;
  }
  function gfViewable(cp) {
    return cp.y > 0.25 && cp.y < 2.98 && cp.x > 0.15 && cp.x < 7.6 && cp.z > 0.15 && cp.z < 10.75;
  }
  // Master TV on Wall B (east face x≈4.83, facing +x): the sleeping area west of the feature wall + north office
  function ffViewable(cp) {
    return cp.y > 3.08 && cp.y < 6.2 && cp.x > 4.9 && cp.x < 15.8 && cp.z > 1.2 && cp.z < 10.8;
  }
  // Bedroom 2 TV on the west wall (x≈0.198, facing +x)
  function ff2Viewable(cp) {
    return cp.y > 3.08 && cp.y < 6.2 && cp.x > 0.45 && cp.x < 4.60 && cp.z > 3.05 && cp.z < 10.8;
  }

  // Four world-space corners of a display (viewer's TL, TR, BR, BL). The 0.6% inset keeps the
  // iframe inside the physical bezel instead of bleeding over its edge.
  function screenQuad(r) {
    const right = r.right || [1, 0, 0], up = r.up || [0, 1, 0];
    const hw = r.w * 0.497, hh = r.h * 0.497;
    const q = [];
    for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      q.push([
        r.cx + right[0] * sx * hw + up[0] * sy * hh,
        r.cy + right[1] * sx * hw + up[1] * sy * hh,
        r.cz + right[2] * sx * hw + up[2] * sy * hh,
      ]);
    }
    return q;
  }
  // slab test: does the segment camera->screen point pass through an occluder box?
  function rayHitsBox(ox, oy, oz, dx, dy, dz, b) {
    let tmin = 0, tmax = 1;
    for (let i = 0; i < 3; i++) {
      const o = i === 0 ? ox : i === 1 ? oy : oz;
      const d = i === 0 ? dx : i === 1 ? dy : dz;
      const mn = b.min[i], mx = b.max[i];
      if (Math.abs(d) < 1e-8) { if (o < mn || o > mx) return false; continue; }
      let t1 = (mn - o) / d, t2 = (mx - o) / d;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return false;
    }
    return tmin > 0.012 && tmin < 0.995;
  }
  // If furniture blocks any part of the display, hide the DOM overlay: otherwise the video would
  // paint over the chair / bed / wall instead of looking like it is on the screen.
  function screenOccluded(r, cp) {
    const occ = r.occluders;
    if (!occ || !occ.length) return false;
    const right = r.right || [1, 0, 0], up = r.up || [0, 1, 0];
    const hw = r.w * 0.46, hh = r.h * 0.46;
    for (let ix = -1; ix <= 1; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        const sx = ix * 0.92, sy = iy * 0.92;
        const px = r.cx + right[0] * sx * hw + up[0] * sy * hh;
        const py = r.cy + right[1] * sx * hw + up[1] * sy * hh;
        const pz = r.cz + right[2] * sx * hw + up[2] * sy * hh;
        const dx = px - cp.x, dy = py - cp.y, dz = pz - cp.z;
        for (const b of occ) {
          if (rayHitsBox(cp.x, cp.y, cp.z, dx, dy, dz, b)) return true;
        }
      }
    }
    return false;
  }
  function updateScreenOverlay(sc, r, viewable) {
    let show = false, why = '';
    if (r && sc.powered && (sc.ready || sc.failed)) {
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      const cp = camera.position;
      if (viewable(cp)) {
        _center.set(r.cx, r.cy, r.cz);
        if (cp.distanceTo(_center) > 0.45 && !screenOccluded(r, cp)) {
          const quad = screenQuad(r);
          const d = [];
          let ok = true, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
          for (const P of quad) {
            _w.set(P[0], P[1], P[2]).applyMatrix4(camera.matrixWorldInverse);
            if (_w.z > -0.08) { ok = false; why = 'behind'; break; }
            _v.set(P[0], P[1], P[2]).project(camera);
            const X = (_v.x * 0.5 + 0.5) * window.innerWidth, Y = (-_v.y * 0.5 + 0.5) * window.innerHeight;
            d.push({ x: X, y: Y });
            minX = Math.min(minX, X); maxX = Math.max(maxX, X); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y);
          }
          if (ok && maxX > 0 && minX < window.innerWidth && maxY > 0 && minY < window.innerHeight) {
            const cross = (a, b, c) => (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
            if (cross(d[0], d[1], d[2]) > 1 && (maxX - minX) * (maxY - minY) > 250) {
              sc.wrap.style.transform = homographyCSS(640, 360, d);
              show = true; why = 'ok';
            } else why = 'cross/area';
          } else if (ok) why = 'offscreen';
        } else why = 'near/occluded';
      } else why = 'viewregion';
    } else why = 'gate:' + [!!r, sc.powered, sc.ready, sc.failed, !!window.YT].join(',');
    if (show !== sc.visible) { sc.visible = show; sc.wrap.style.opacity = show ? '1' : '0'; }
  }

  // ---- TV power buttons + pseudo-3D sound: distance falloff, facing direction, floor/wall zone muffling, smooth ramping ----
  function wireTvButton(btn, sc, label) {
    if (!btn) return;
    btn.addEventListener('click', () => {
      if (sc.powered) {
        sc.power(false);
        sc.audioCur = 0;
        btn.classList.remove('on');
        pcToast(label + ' TV off', 1400);
        return;
      }
      const ok = sc.power(true);
      if (!ok) {
        pcToast(label + ' TV is ready — its video link has not been added yet.', 4200);
        return;
      }
      sc.audioCur = 0;
      btn.classList.add('on');
      pcToast(label + ' TV on — sound is spatial: walk closer or turn toward the screen to hear it', 2800);
    });
  }
  wireTvButton($('#btn-tv-gf'), gfScreen, 'Living room');
  wireTvButton($('#btn-tv-ff'), ffScreen, 'Master suite');
  wireTvButton($('#btn-tv-ff2'), ff2Screen, 'Bedroom 2');
  const _tvFwd = new THREE.Vector3();
  function tvTargetVolume(sc, r, cp) {
    const dx = r.cx - cp.x, dy = r.cy - cp.y, dz = r.cz - cp.z;
    const d = Math.hypot(dx, dy, dz) || 0.001;
    // inverse-square distance falloff
    let gain = 62 / (1 + (d / 2.4) * (d / 2.4));
    // facing: louder when the viewer looks toward the screen, quieter when facing away
    camera.getWorldDirection(_tvFwd);
    const face = (dx * _tvFwd.x + dy * _tvFwd.y + dz * _tvFwd.z) / d; // -1..1
    gain *= 0.36 + 0.64 * Math.max(0, face * 0.5 + 0.5);
    // room / floor acoustic zones: slabs muffle sound across floors, walls muffle & redirect around corners
    if (sc === gfScreen) {
      if (cp.y > 3.0) gain *= 0.15;                       // upstairs: the floor slab muffles it
      else if (cp.x > 7.95 && cp.z > 1.2) gain *= 0.42;   // kitchen / GF master behind walls
    } else if (sc === ffScreen) {
      if (cp.y < 3.0) gain *= 0.12;                       // ground floor
      else if (cp.x > 7.96) gain *= 0.22;                 // east wing behind the feature wall
      else if (cp.x < 4.64) gain *= 0.25;                 // around Wall B in Bedroom 2
      else if (cp.z < 1.5) gain *= 0.62;                  // north office corner
    } else if (sc === ff2Screen) {
      if (cp.y < 3.0) gain *= 0.12;                       // ground floor
      else if (cp.x > 4.70) gain *= 0.16;                 // east of Wall B (landing / master suite)
      else if (cp.z < 2.98) gain *= 0.35;                 // shared landing north of Wall A
    }
    if (gain < 0.6) gain = 0;
    return Math.min(100, gain);
  }
  let audioTimer = 0;
  function updateTvAudio(dt) {
    audioTimer += dt;
    const tick = audioTimer >= 0.16;
    if (tick) audioTimer = 0;
    const cp = camera.position;
    for (const [sc, r] of [[gfScreen, screens.gfTv], [ffScreen, screens.ffTv], [ff2Screen, screens.ff2Tv]]) {
      if (!sc.ready) continue;
      const target = (sc.powered && !sc.failed && r) ? tvTargetVolume(sc, r, cp) : 0;
      if (tick) {
        // exponential approach so volume glides when walking between rooms instead of stepping
        const k = target > sc.audioCur ? 0.42 : 0.3;
        sc.audioCur += (target - sc.audioCur) * k;
        if (Math.abs(target - sc.audioCur) < 0.4) sc.audioCur = target;
        sc.setVolume(sc.audioCur);
      }
    }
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
    const r = screens.pc;
    if (!r || !pcViewable(camera.position, 0.1)) return;
    _ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    _ray.setFromCamera(_ndc, camera);
    const d = _ray.ray.direction, o = _ray.ray.origin;
    if (Math.abs(d.z) < 1e-6) return;
    const t = (r.cz - o.z) / d.z;
    if (t <= 0) return;
    const hx = o.x + d.x * t, hy = o.y + d.y * t;
    if (Math.abs(hx - r.cx) > r.w / 2 || Math.abs(hy - r.cy) > r.h / 2) return;
    if (pcScreen.ready && pcScreen.player && !pcScreen.failed) {
      try {
        pcScreen.setMuted(!pcScreen.muted);
        pcToast(pcScreen.muted ? 'PC monitor muted' : 'PC monitor sound on', 1300);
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
    const qGf = qParams.get('tvgf'), qFf = qParams.get('tvff'), qFf2 = qParams.get('tvff2');
    if (qGf) gfScreen.defaultVideo = qGf;
    if (qFf) ffScreen.defaultVideo = qFf;
    if (qFf2) ff2Screen.defaultVideo = qFf2;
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
  const keyMap = ['overview', 'firstfloor', 'uppermaster', 'upperlounge', 'upperhall', 'upperbath', 'balcony', 'living', 'lounge', 'dining'];
  window.addEventListener('keydown', (e) => {
    const i = '1234567890'.indexOf(e.key);
    if (i >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) goTo(keyMap[i]);
    if (e.key === 'r' || e.key === 'R') $('#btn-roof').click();
    if (e.key === 'n' || e.key === 'N') setEvening(!evening);
  });

  // exposed for debugging / inspection
  window.__house = {
    scene, camera, renderer, controls, house, street, pc: pcInfo, screens,
    tv: { gf: gfScreen, ff: ffScreen, ff2: ff2Screen }, pcScreen, goTo, setEvening,
    setMonitorVideo, roofGroup, lamps, mergeStats, VIEWS,
  };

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
    updateScreenOverlay(pcScreen, screens.pc, (cp) => pcViewable(cp, 0.25));
    updateScreenOverlay(gfScreen, screens.gfTv, gfViewable);
    updateScreenOverlay(ffScreen, screens.ffTv, ffViewable);
    updateScreenOverlay(ff2Screen, screens.ff2Tv, ff2Viewable);
    updateTvAudio(dt);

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
