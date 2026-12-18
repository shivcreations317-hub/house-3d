import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------- deterministic random ---------- */
export function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- canvas texture helper ---------- */
export function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  return t;
}

export function cloneTex(tex, rx, ry, rot = 0) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(rx, ry);
  if (rot) { t.center.set(0.5, 0.5); t.rotation = rot; }
  return t;
}

/* ---------- geometry helpers ---------- */
export function mesh(geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
  m.castShadow = o.cast !== false;
  m.receiveShadow = o.recv !== false;
  if (o.parent) o.parent.add(m);
  return m;
}

export function boxMesh(w, h, d, mat, x = 0, y = 0, z = 0, o = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
}

export function rboxMesh(w, h, d, r, mat, x = 0, y = 0, z = 0, o = {}) {
  const rr = Math.max(0.001, Math.min(r, Math.min(w, h, d) * 0.49));
  return mesh(new RoundedBoxGeometry(w, h, d, o.seg || 3, rr), mat, x, y, z, o);
}

export function cylMesh(rTop, rBot, h, mat, x = 0, y = 0, z = 0, o = {}) {
  return mesh(new THREE.CylinderGeometry(rTop, rBot, h, o.radial || 24, 1, !!o.open), mat, x, y, z, o);
}

export function sphMesh(r, mat, x = 0, y = 0, z = 0, o = {}) {
  return mesh(new THREE.SphereGeometry(r, o.ws || 24, o.hs || 16), mat, x, y, z, o);
}

export function latheMesh(profile, mat, seg = 28, o = {}) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0008), y));
  return mesh(new THREE.LatheGeometry(pts, seg), mat, o.x || 0, o.y || 0, o.z || 0, o);
}

export function torusMesh(r, tube, mat, x = 0, y = 0, z = 0, o = {}) {
  return mesh(new THREE.TorusGeometry(r, tube, o.rs || 12, o.ts || 32, o.arc || Math.PI * 2), mat, x, y, z, o);
}

export function planeMesh(w, h, mat, x = 0, y = 0, z = 0, o = {}) {
  return mesh(new THREE.PlaneGeometry(w, h, o.sx || 1, o.sy || 1), mat, x, y, z, o);
}

export function cylBetween(a, b, r, mat, parent, radial = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, radial), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

export function place(obj, x, z, ry = 0, y = 0) {
  obj.position.set(x, y, z);
  obj.rotation.y = ry;
  return obj;
}

/* pleated curtain geometry (hangs in XY plane facing +Z) */
export function curtainGeo(width, height, folds = 7, depth = 0.05) {
  const g = new THREE.PlaneGeometry(width, height, Math.max(12, folds * 8), 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const u = (x + width / 2) / width;
    pos.setZ(i, Math.sin(u * Math.PI * 2 * folds) * depth * 0.5);
  }
  g.computeVertexNormals();
  return g;
}

export function leafGeo(len = 0.35, wid = 0.17) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(wid * 0.62, len * 0.22, wid * 0.55, len * 0.68, 0, len);
  s.bezierCurveTo(-wid * 0.55, len * 0.68, -wid * 0.62, len * 0.22, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10);
  // gentle fold along the midrib
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.35);
  g.computeVertexNormals();
  return g;
}

/* ---------- procedural textures ---------- */
export function createTextures() {
  const T = {};
  const R = rng(42);

  /* wood planks floor (tile = 1.8m x 1.8m) */
  T.woodFloor = canvasTex(1024, 1024, (g, w, h) => {
    const rows = 8, rh = h / rows;
    const bases = ['#b48657', '#bd8f60', '#ad7d4e', '#c39767', '#b88a5a', '#c49a6c', '#b08153', '#ba8c5d'];
    for (let r = 0; r < rows; r++) {
      g.fillStyle = bases[r % bases.length];
      g.fillRect(0, r * rh, w, rh);
      // grain streaks
      for (let i = 0; i < 70; i++) {
        const y = r * rh + R() * rh;
        g.strokeStyle = `rgba(${R() < 0.5 ? '70,40,20' : '235,205,160'},${0.04 + R() * 0.08})`;
        g.lineWidth = 0.6 + R() * 1.6;
        g.beginPath();
        const x0 = R() * w, len = 120 + R() * 500;
        g.moveTo(x0, y);
        g.bezierCurveTo(x0 + len * 0.3, y + (R() - 0.5) * 5, x0 + len * 0.6, y + (R() - 0.5) * 5, x0 + len, y + (R() - 0.5) * 3);
        g.stroke();
      }
      // knots
      for (let i = 0; i < 2; i++) {
        if (R() < 0.55) {
          const kx = R() * w, ky = r * rh + (0.25 + R() * 0.5) * rh;
          const gr = g.createRadialGradient(kx, ky, 1, kx, ky, 14);
          gr.addColorStop(0, 'rgba(80,45,22,0.55)');
          gr.addColorStop(1, 'rgba(80,45,22,0)');
          g.fillStyle = gr;
          g.beginPath(); g.ellipse(kx, ky, 22, 8, 0, 0, Math.PI * 2); g.fill();
        }
      }
      // plank shadow line
      g.fillStyle = 'rgba(50,30,15,0.42)';
      g.fillRect(0, r * rh, w, 2.5);
      // end joints
      const off = (r * 331 + 90) % 600;
      for (let k = 0; k < 2; k++) {
        const x = (off + k * 512) % w;
        g.fillStyle = 'rgba(50,30,15,0.42)';
        g.fillRect(x, r * rh, 2.5, rh);
      }
    }
  });

  /* generic tile texture factory */
  function tileTex(base, grout, veinAlpha = 0.10, n = 4, seed = 1) {
    const rr = rng(seed);
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = grout; g.fillRect(0, 0, w, h);
      const s = w / n, gr = 3;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        g.fillStyle = base; g.fillRect(i * s + gr, j * s + gr, s - gr * 2, s - gr * 2);
        const l = (rr() - 0.5) * 18;
        g.fillStyle = l > 0 ? `rgba(255,255,255,${l / 100})` : `rgba(0,0,0,${-l / 130})`;
        g.fillRect(i * s + gr, j * s + gr, s - gr * 2, s - gr * 2);
        // faint veins
        for (let v = 0; v < 3; v++) {
          g.strokeStyle = `rgba(120,115,105,${veinAlpha * rr()})`;
          g.lineWidth = 0.8 + rr() * 1.6;
          g.beginPath();
          let x = i * s + gr + rr() * s, y = j * s + gr + rr() * s * 0.4;
          g.moveTo(x, y);
          for (let k = 0; k < 4; k++) { x += (rr() - 0.3) * s * 0.35; y += rr() * s * 0.26; g.lineTo(x, y); }
          g.stroke();
        }
      }
    });
  }
  T.floorTile = tileTex('#d9d6cf', '#b9b6ae', 0.16, 4, 7);   // kitchen porcelain
  T.bathTile = tileTex('#dcd8d1', '#b4b0a8', 0.14, 4, 11);
  T.wallTile = canvasTex(512, 512, (g, w, h) => {
    // glazed subway wall tiles (0.2 x 0.15 m bricks, running bond)
    const rr = rng(23);
    g.fillStyle = '#b2ada4'; g.fillRect(0, 0, w, h);
    const cols = 3, rows = 8, tw = w / cols, th = h / rows;
    for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
      const off = r % 2 ? tw / 2 : 0;
      const x = c * tw + off, y = r * th;
      const l = 197 + Math.floor((rr() - 0.5) * 18);
      g.fillStyle = `rgb(${l + 1},${l},${l - 4})`;
      g.fillRect(x + 1.5, y + 1.5, tw - 3, th - 3);
      g.fillStyle = 'rgba(255,255,255,0.13)';
      g.fillRect(x + 6, y + 5, tw - 12, 7);
      g.fillStyle = 'rgba(90,80,65,0.05)';
      g.fillRect(x + 2, y + th - 9, tw - 4, 6);
    }
  });
  /* flat-roof membrane panels */
  T.roof = canvasTex(512, 512, (g, w, h) => {
    const rr = rng(41);
    g.fillStyle = '#84817b'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      for (let x = 0; x < w; x += 128) {
        const l = 138 + Math.floor((rr() - 0.5) * 16);
        g.fillStyle = `rgb(${l},${l - 2},${l - 6})`;
        g.fillRect(x + 2, y + 2, 124, 60);
      }
    }
    for (let i = 0; i < 2400; i++) {
      const light = rr() < 0.5;
      g.fillStyle = `rgba(${light ? 255 : 0},${light ? 255 : 0},${light ? 250 : 0},${(0.03 + rr() * 0.04).toFixed(3)})`;
      g.fillRect(rr() * w, rr() * h, 1 + rr() * 2, 1 + rr() * 2);
    }
  });
  /* subtle fake mirror reflection */
  T.mirror = canvasTex(256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#e2eaec'); grd.addColorStop(0.42, '#bcc9ce'); grd.addColorStop(0.72, '#d3dbdb'); grd.addColorStop(1, '#93a2a8');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w * 0.6, h * 0.4); g.rotate(-0.14);
    g.fillStyle = 'rgba(255,251,240,0.6)'; g.fillRect(-58, -64, 48, 96); g.fillRect(6, -64, 48, 96);
    g.fillStyle = 'rgba(110,85,60,0.22)'; g.fillRect(-64, 34, 124, 9);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(0, 46); g.lineTo(w, 0); g.lineTo(w, 54); g.lineTo(0, 132); g.closePath(); g.fill();
  });
  T.subway = canvasTex(512, 512, (g, w, h) => {
    const rr = rng(31);
    g.fillStyle = '#c8c4bc'; g.fillRect(0, 0, w, h);
    const rows = 8, cols = 4, th = h / rows, tw = w / cols;
    for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
      const off = r % 2 ? tw / 2 : 0;
      const x = c * tw + off, y = r * th;
      const l = 238 + Math.floor((rr() - 0.5) * 14);
      g.fillStyle = `rgb(${l},${l - 1},${l - 4})`;
      g.fillRect(x + 2, y + 2, tw - 4, th - 4);
    }
  });

  /* furniture wood grain (vertical grain) */
  function woodGrain(base, dark, light, seed = 3) {
    const rr = rng(seed);
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 130; i++) {
        const x = rr() * w;
        g.strokeStyle = rr() < 0.55 ? dark : light;
        g.globalAlpha = 0.05 + rr() * 0.12;
        g.lineWidth = 0.5 + rr() * 2.2;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + (rr() - 0.5) * 18, h * 0.33, x + (rr() - 0.5) * 18, h * 0.66, x + (rr() - 0.5) * 10, h);
        g.stroke();
      }
      g.globalAlpha = 1;
    });
  }
  T.walnut = woodGrain('#6b4526', '#3d2411', '#a0703f', 3);
  T.oak = woodGrain('#c8a578', '#9a7647', '#e6cba0', 5);
  T.darkWood = woodGrain('#463023', '#281810', '#6e4c32', 9);

  /* linen / fabric noise */
  function linen(hex, seed = 1, strength = 0.05) {
    const rr = rng(seed);
    return canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = hex; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = rr() < 0.5 ? `rgba(255,255,255,${rr() * strength})` : `rgba(0,0,0,${rr() * strength})`;
        g.fillRect(rr() * w, rr() * h, 1 + rr() * 1.5, 1 + rr() * 1.5);
      }
      for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${strength * 0.35})`; g.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(255,255,255,${strength * 0.3})`; g.fillRect(x, 0, 1, h); }
    });
  }
  T.linenWhite = linen('#ece6da', 1);
  T.linenCream = linen('#e6dccb', 2);
  T.linenSage = linen('#8b9a86', 3, 0.09);
  T.linenTeal = linen('#2f5560', 4, 0.09);
  T.linenMustard = linen('#c9963f', 5, 0.09);
  T.linenRust = linen('#b5623f', 6, 0.09);
  T.linenGrey = linen('#8d9298', 7, 0.08);
  T.linenBlush = linen('#d3a08f', 8, 0.08);
  T.duvet = canvasTex(512, 512, (g, w, h) => {
    const rr = rng(17);
    g.fillStyle = '#f1ece3'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { g.fillStyle = rr() < 0.5 ? `rgba(255,255,255,${rr() * 0.07})` : `rgba(120,105,85,${rr() * 0.05})`; g.fillRect(rr() * w, rr() * h, 2, 2); }
    g.strokeStyle = 'rgba(150,135,115,0.16)'; g.lineWidth = 1.2;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(0, k * h / 4); g.lineTo(w, k * h / 4); g.stroke(); }
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(k * w / 4, 0); g.lineTo(k * w / 4, h); g.stroke(); }
  });
  T.duvetSage = canvasTex(512, 512, (g, w, h) => {
    const rr = rng(19);
    g.fillStyle = '#a9b5a0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { g.fillStyle = rr() < 0.5 ? `rgba(255,255,255,${rr() * 0.07})` : `rgba(40,55,35,${rr() * 0.05})`; g.fillRect(rr() * w, rr() * h, 2, 2); }
    g.strokeStyle = 'rgba(60,78,55,0.16)'; g.lineWidth = 1.2;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(0, k * h / 4); g.lineTo(w, k * h / 4); g.stroke(); }
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(k * w / 4, 0); g.lineTo(k * w / 4, h); g.stroke(); }
  });

  /* rugs */
  T.rugLiving = canvasTex(1024, 1024, (g, w, h) => {
    const rr = rng(51);
    g.fillStyle = '#dccfbb'; g.fillRect(0, 0, w, h);
    // subtle weave noise
    for (let i = 0; i < 9000; i++) { g.fillStyle = rr() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(60,45,30,0.05)'; g.fillRect(rr() * w, rr() * h, 2, 2); }
    // outer borders
    g.strokeStyle = '#2f5a5e'; g.lineWidth = 26; g.strokeRect(38, 38, w - 76, h - 76);
    g.strokeStyle = '#b4613f'; g.lineWidth = 10; g.strokeRect(70, 70, w - 140, h - 140);
    g.strokeStyle = '#2f5a5e'; g.lineWidth = 3; g.strokeRect(86, 86, w - 172, h - 172);
    // diamond lattice field
    const cx = w / 2, cy = h / 2;
    const cols = ['#2f5a5e', '#b4613f', '#c8a15f', '#7b8f7a', '#ece2d0'];
    for (let ry = 0; ry < 5; ry++) for (let rx = 0; rx < 5; rx++) {
      const px = 170 + rx * 171, py = 170 + ry * 171;
      const dsz = 74;
      g.save(); g.translate(px, py); g.rotate(Math.PI / 4);
      g.fillStyle = cols[(rx + ry) % 3];
      g.fillRect(-dsz / 2, -dsz / 2, dsz, dsz);
      g.fillStyle = '#e7dcc8'; g.fillRect(-dsz / 5, -dsz / 5, dsz / 2.5, dsz / 2.5);
      g.fillStyle = cols[(rx + ry + 1) % 4];
      g.fillRect(-dsz / 9, -dsz / 9, dsz / 4.5, dsz / 4.5);
      g.restore();
    }
    // center medallion
    g.save(); g.translate(cx, cy);
    g.fillStyle = '#2f5a5e'; g.beginPath(); g.moveTo(0, -190); g.lineTo(190, 0); g.lineTo(0, 190); g.lineTo(-190, 0); g.closePath(); g.fill();
    g.fillStyle = '#dccfbb'; g.beginPath(); g.moveTo(0, -142); g.lineTo(142, 0); g.lineTo(0, 142); g.lineTo(-142, 0); g.closePath(); g.fill();
    g.fillStyle = '#b4613f'; g.beginPath(); g.moveTo(0, -95); g.lineTo(95, 0); g.lineTo(0, 95); g.lineTo(-95, 0); g.closePath(); g.fill();
    g.fillStyle = '#c8a15f'; g.beginPath(); g.arc(0, 0, 38, 0, Math.PI * 2); g.fill();
    g.restore();
  });
  T.rugMaster = canvasTex(1024, 1024, (g, w, h) => {
    const rr = rng(61);
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#c9c4b9'); grd.addColorStop(1, '#b9b3a7');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const cols = ['#3c5866', '#7f97a1', '#c8a15f', '#8a5b45', '#e6dfd2', '#2c3e48'];
    for (let i = 0; i < 26; i++) {
      g.fillStyle = cols[Math.floor(rr() * cols.length)];
      g.globalAlpha = 0.35 + rr() * 0.45;
      g.beginPath();
      g.ellipse(rr() * w, rr() * h, 90 + rr() * 260, 26 + rr() * 90, rr() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 9000; i++) { g.fillStyle = rr() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; g.fillRect(rr() * w, rr() * h, 2, 2); }
  });
  T.rugBed2 = canvasTex(1024, 1024, (g, w, h) => {
    const rr = rng(71);
    g.fillStyle = '#e3d7c9'; g.fillRect(0, 0, w, h);
    const cols = ['#7d9179', '#cf8f7a', '#b9a48a', '#f0e8db', '#5d7460'];
    for (let i = 0; i < 7; i++) {
      g.fillStyle = cols[i % cols.length];
      g.beginPath(); g.arc(100 + rr() * 800, 150 + rr() * 750, 90 + rr() * 170, Math.PI, 0); g.lineTo(1024, 1024); g.lineTo(0, 1024); g.closePath(); g.globalAlpha = 0.55; g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 7000; i++) { g.fillStyle = rr() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'; g.fillRect(rr() * w, rr() * h, 2, 2); }
  });
  T.rugJute = canvasTex(512, 512, (g, w, h) => {
    const rr = rng(81);
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    for (let r = 250; r > 4; r -= 9) {
      g.strokeStyle = `rgb(${170 + Math.floor(rr() * 30)},${140 + Math.floor(rr() * 26)},${96 + Math.floor(rr() * 22)})`;
      g.lineWidth = 6.5; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(90,65,35,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r - 3.6, 0, Math.PI * 2); g.stroke();
    }
  });

  /* grass / ground */
  T.grass = canvasTex(512, 512, (g, w, h) => {
    const rr = rng(91);
    g.fillStyle = '#6f8a56'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      const gr = rr();
      g.fillStyle = gr < 0.5 ? `rgba(${60 + rr() * 30},${95 + rr() * 45},${45 + rr() * 30},0.5)` : `rgba(${120 + rr() * 45},${145 + rr() * 35},${85 + rr() * 30},0.4)`;
      g.fillRect(rr() * w, rr() * h, 2 + rr() * 3, 2 + rr() * 4);
    }
  });

  /* abstraction art generator */
  T.makeArt = (seed, palette, bg = '#efe9df') => canvasTex(512, 640, (g, w, h) => {
    const rr = rng(seed);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const c = palette[Math.floor(rr() * palette.length)];
      g.fillStyle = c; g.globalAlpha = 0.82 + rr() * 0.18;
      const t = Math.floor(rr() * 4);
      if (t === 0) { g.beginPath(); g.arc(80 + rr() * 350, 100 + rr() * 440, 40 + rr() * 130, 0, Math.PI * 2); g.fill(); }
      else if (t === 1) { g.beginPath(); g.arc(80 + rr() * 350, 120 + rr() * 420, 70 + rr() * 150, rr() * 3, rr() * 3 + 2 + rr() * 2.4); g.lineTo(80 + rr() * 350, 120 + rr() * 420); g.closePath(); g.fill(); }
      else if (t === 2) { g.save(); g.translate(100 + rr() * 310, 120 + rr() * 400); g.rotate(rr() * 1.2 - 0.6); g.fillRect(-30 - rr() * 90, -110 - rr() * 160, 60 + rr() * 120, 150 + rr() * 200); g.restore(); }
      else { g.lineWidth = 6 + rr() * 14; g.strokeStyle = c; g.beginPath(); let x = rr() * w, y = rr() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rr() - 0.5) * 260; y += (rr() - 0.5) * 260; g.lineTo(x, y); } g.stroke(); }
    }
    g.globalAlpha = 1;
    // canvas texture noise
    for (let i = 0; i < 3500; i++) { g.fillStyle = rr() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)'; g.fillRect(rr() * w, rr() * h, 2, 2); }
  });

  /* outdoor slat texture */
  T.slats = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3c2a1c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = i * (w / 16);
      g.fillStyle = '#9c6d40'; g.fillRect(x + 2, 0, w / 16 - 5, h);
      g.fillStyle = 'rgba(255,220,170,0.10)'; g.fillRect(x + 2, 0, 3, h);
    }
  });

  /* outdoor timber decking (tile = 1.6m x 1.6m) */
  T.deck = canvasTex(1024, 1024, (g, w, h) => {
    const rr = rng(141);
    const rows = 9, rh = h / rows;
    const bases = ['#8a6a4b', '#93724f', '#84654a', '#977653', '#8d6c4d', '#90704f'];
    for (let r = 0; r < rows; r++) {
      g.fillStyle = bases[r % bases.length]; g.fillRect(0, r * rh, w, rh);
      for (let i = 0; i < 46; i++) {
        const y = r * rh + 6 + rr() * (rh - 12);
        g.strokeStyle = rr() < 0.5 ? 'rgba(55,35,20,0.16)' : 'rgba(240,210,170,0.10)';
        g.lineWidth = 0.7 + rr() * 1.8;
        g.beginPath(); const x0 = rr() * w, len = 140 + rr() * 520;
        g.moveTo(x0, y); g.bezierCurveTo(x0 + len * 0.33, y + (rr() - 0.5) * 5, x0 + len * 0.66, y + (rr() - 0.5) * 5, x0 + len, y + (rr() - 0.5) * 3); g.stroke();
      }
      // gap between boards
      g.fillStyle = 'rgba(22,16,12,0.82)'; g.fillRect(0, r * rh - 3, w, 6);
      g.fillStyle = 'rgba(255,236,205,0.10)'; g.fillRect(0, r * rh + 3, w, 3);
      // butt joints
      const jx = ((r * 389 + 170) % w);
      g.fillStyle = 'rgba(22,16,12,0.7)'; g.fillRect(jx, r * rh, 5, rh);
    }
  });

  /* Virat Kohli fan poster (procedural flat-vector illustration, 768x1024) */
  T.posterKohli = canvasTex(768, 1024, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#040b1b'); bg.addColorStop(0.45, '#0b2454'); bg.addColorStop(0.82, '#08193a'); bg.addColorStop(1, '#03070f');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const rg = g.createRadialGradient(w / 2, 520, 20, w / 2, 520, 440);
    rg.addColorStop(0, 'rgba(70,145,255,0.72)'); rg.addColorStop(0.5, 'rgba(22,70,170,0.28)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    // rays
    g.save(); g.translate(w / 2, 470); g.globalAlpha = 0.1;
    for (let i = 0; i < 32; i++) {
      g.rotate((Math.PI * 2) / 32); g.fillStyle = i % 2 ? '#9cc9ff' : '#ffcf70';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(1000, -30); g.lineTo(1000, 30); g.closePath(); g.fill();
    }
    g.restore();
    // halftone dot corners
    g.fillStyle = 'rgba(255,205,110,0.22)';
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(40 + i * 22 - j * 11, 960 - j * 20, 3 + j * 0.8, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(120,190,255,0.2)';
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(728 - i * 22 + j * 11, 960 - j * 20, 3 + j * 0.8, 0, Math.PI * 2); g.fill(); }
    // giant 18
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 570px "Arial Black", Impact, Arial, sans-serif';
    const ng = g.createLinearGradient(0, 430, 0, 930);
    ng.addColorStop(0, '#ffe7a0'); ng.addColorStop(0.45, '#ffb43c'); ng.addColorStop(1, '#e35a1c');
    g.fillStyle = ng; g.globalAlpha = 0.96; g.fillText('18', w / 2 + 8, 705);
    g.globalAlpha = 0.35; g.lineWidth = 5; g.strokeStyle = '#fff3d0'; g.strokeText('18', w / 2 + 8, 705);
    g.restore();

    // ===== flat-vector batsman =====
    const cx = 384, skin = '#c58a5e', skinD = '#a96f47';
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(cx, 898, 150, 22, 0, 0, Math.PI * 2); g.fill();
    // legs / trousers
    const legG = g.createLinearGradient(0, 740, 0, 900); legG.addColorStop(0, '#173a86'); legG.addColorStop(1, '#0a1d48');
    g.fillStyle = legG;
    g.beginPath(); g.moveTo(342, 730); g.lineTo(381, 730); g.lineTo(376, 898); g.lineTo(336, 898); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(387, 730); g.lineTo(426, 730); g.lineTo(432, 898); g.lineTo(392, 898); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(344, 748); g.lineTo(340, 892); g.stroke();
    g.beginPath(); g.moveTo(424, 748); g.lineTo(428, 892); g.stroke();
    g.fillStyle = 'rgba(235,242,255,0.16)'; g.fillRect(344, 800, 30, 90); g.fillRect(394, 800, 30, 90);
    // torso jersey
    const jg = g.createLinearGradient(0, 450, 0, 760);
    jg.addColorStop(0, '#3a7bff'); jg.addColorStop(0.55, '#1d55d6'); jg.addColorStop(1, '#0f2f7a');
    g.fillStyle = jg;
    g.beginPath();
    g.moveTo(316, 474); g.quadraticCurveTo(384, 436, 452, 474);
    g.lineTo(462, 520); g.quadraticCurveTo(432, 540, 428, 560);
    g.lineTo(436, 742); g.lineTo(332, 742); g.lineTo(340, 560);
    g.quadraticCurveTo(336, 540, 306, 520); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath(); g.moveTo(316, 474); g.lineTo(306, 520); g.lineTo(340, 560); g.lineTo(348, 520); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(452, 474); g.lineTo(462, 520); g.lineTo(428, 560); g.lineTo(420, 520); g.closePath(); g.fill();
    // collar
    g.fillStyle = '#f4f7ff';
    g.beginPath(); g.moveTo(362, 452); g.lineTo(384, 486); g.lineTo(406, 452); g.lineTo(396, 446); g.lineTo(384, 468); g.lineTo(372, 446); g.closePath(); g.fill();
    // chest text + number
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 34px Arial, sans-serif'; g.fillText('INDIA', cx, 560);
    g.font = '900 58px "Arial Black", Arial, sans-serif'; g.fillStyle = '#ffd15c'; g.fillText('18', cx, 632);
    g.font = '700 17px Arial, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText('KOHLI', cx, 674);

    // right arm raised (viewer right)
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#2a66ee'; g.lineWidth = 46; g.beginPath(); g.moveTo(446, 492); g.lineTo(502, 556); g.stroke();
    g.strokeStyle = skin; g.lineWidth = 34; g.beginPath(); g.moveTo(502, 556); g.lineTo(474, 428); g.stroke();
    g.strokeStyle = '#f4f7ff'; g.lineWidth = 10; g.beginPath(); g.moveTo(494, 448); g.lineTo(487, 425); g.stroke();
    g.fillStyle = skin; g.beginPath(); g.arc(470, 410, 25, 0, Math.PI * 2); g.fill();
    g.fillStyle = skinD; g.beginPath(); g.arc(462, 404, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#123a9e'; g.lineWidth = 6; g.beginPath(); g.moveTo(474, 506); g.lineTo(492, 486); g.stroke();

    // left arm + bat (viewer left)
    g.strokeStyle = '#2a66ee'; g.lineWidth = 46; g.beginPath(); g.moveTo(324, 494); g.lineTo(288, 598); g.stroke();
    g.strokeStyle = skin; g.lineWidth = 34; g.beginPath(); g.moveTo(288, 598); g.lineTo(312, 690); g.stroke();
    g.strokeStyle = '#f4f7ff'; g.lineWidth = 10; g.beginPath(); g.moveTo(297, 672); g.lineTo(306, 700); g.stroke();
    g.save(); g.translate(314, 700); g.rotate(0.2);
    g.fillStyle = '#20242c'; g.fillRect(-8, -26, 16, 82);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#3a4150' : '#12151b'; g.fillRect(-8, -20 + i * 15, 16, 7); }
    const bgr = g.createLinearGradient(-32, 0, 32, 0);
    bgr.addColorStop(0, '#c69152'); bgr.addColorStop(0.45, '#efc384'); bgr.addColorStop(1, '#b47d3f');
    g.fillStyle = bgr;
    g.beginPath(); g.moveTo(-26, 56); g.lineTo(26, 56); g.lineTo(31, 236); g.quadraticCurveTo(30, 256, 8, 256); g.lineTo(-8, 256); g.quadraticCurveTo(-30, 256, -31, 236); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,55,25,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 66); g.lineTo(0, 248); g.stroke();
    g.save(); g.translate(15, 156); g.rotate(-Math.PI / 2); g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '900 30px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('18', 0, 0); g.restore();
    g.restore();
    g.fillStyle = skin; g.beginPath(); g.arc(311, 694, 22, 0, Math.PI * 2); g.fill();

    // neck + head
    g.fillStyle = skinD; g.beginPath(); g.moveTo(366, 428); g.lineTo(402, 428); g.lineTo(398, 466); g.lineTo(370, 466); g.closePath(); g.fill();
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, 392, 35, 42, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#221913';
    g.beginPath(); g.moveTo(350, 400); g.quadraticCurveTo(356, 440, 384, 442); g.quadraticCurveTo(412, 440, 418, 400); g.quadraticCurveTo(410, 424, 384, 428); g.quadraticCurveTo(358, 424, 350, 400); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(384, 408, 15, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1b1410'; g.beginPath(); g.ellipse(370, 388, 5, 3, 0.1, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(398, 388, 5, 3, -0.1, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1b1410'; g.lineWidth = 4; g.beginPath(); g.moveTo(360, 380); g.lineTo(378, 378); g.moveTo(390, 378); g.lineTo(408, 380); g.stroke();
    g.strokeStyle = 'rgba(120,70,40,0.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(384, 388); g.lineTo(382, 400); g.stroke();
    // helmet
    const hg = g.createLinearGradient(0, 320, 0, 390); hg.addColorStop(0, '#2f6bf2'); hg.addColorStop(1, '#102c72');
    g.fillStyle = hg;
    g.beginPath(); g.arc(cx, 378, 50, Math.PI * 1.03, Math.PI * 1.97); g.quadraticCurveTo(cx + 22, 356, cx, 356); g.quadraticCurveTo(cx - 22, 356, cx - 49, 372); g.closePath(); g.fill();
    g.fillStyle = '#102c72'; g.beginPath(); g.roundRect(332, 362, 17, 46, 6); g.fill(); g.beginPath(); g.roundRect(419, 362, 17, 46, 6); g.fill();
    g.fillStyle = '#1d47b4'; g.beginPath(); g.ellipse(cx, 356, 58, 10, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(215,228,245,0.9)'; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, 392, 43, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();
    g.beginPath(); g.arc(cx, 384, 39, 0.22 * Math.PI, 0.78 * Math.PI); g.stroke();
    g.beginPath(); g.moveTo(350, 394); g.lineTo(418, 394); g.stroke();
    g.fillStyle = '#ffd15c'; g.beginPath(); g.moveTo(cx, 334); g.lineTo(cx + 12, 348); g.lineTo(cx - 12, 348); g.closePath(); g.fill();

    // ===== header =====
    g.fillStyle = '#ffce5a';
    g.beginPath(); g.moveTo(348, 92); g.lineTo(336, 58); g.lineTo(364, 74); g.lineTo(384, 44); g.lineTo(404, 74); g.lineTo(432, 58); g.lineTo(420, 92); g.closePath(); g.fill();
    g.fillStyle = '#ffe9a8'; for (const [x, y] of [[336, 52], [384, 38], [432, 52]]) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffce5a'; g.fillRect(346, 94, 76, 8);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 84px "Arial Black", Impact, Arial, sans-serif';
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    const tg2 = g.createLinearGradient(0, 120, 0, 190);
    tg2.addColorStop(0, '#fff0c0'); tg2.addColorStop(0.5, '#ffc64a'); tg2.addColorStop(1, '#f58a2a');
    g.fillStyle = tg2; g.fillText('KING KOHLI', cx, 160);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.textAlign = 'center'; g.font = '700 25px Arial, sans-serif';
    g.fillText('C H A S E   M A S T E R   •   N O .   1 8', cx, 216);
    g.fillStyle = 'rgba(255,210,100,0.9)';
    for (const [x, y, s] of [[150, 250, 9], [618, 250, 9], [118, 330, 6], [650, 330, 6]]) {
      g.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.lineTo(x + Math.cos(a) * (i % 2 ? s : s * 2.6), y + Math.sin(a) * (i % 2 ? s : s * 2.6)); }
      g.closePath(); g.fill();
    }
    // bottom band
    const bband = g.createLinearGradient(0, 892, 0, 1024);
    bband.addColorStop(0, 'rgba(3,8,18,0)'); bband.addColorStop(0.22, '#030812'); bband.addColorStop(1, '#02060d');
    g.fillStyle = bband; g.fillRect(0, 892, w, 132);
    g.fillStyle = '#ffc64a'; g.fillRect(24, 918, w - 48, 3);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '900 88px "Arial Black", Impact, Arial, sans-serif';
    g.fillText('VIRAT KOHLI', cx, 972);
    g.fillStyle = '#ffc64a'; g.font = '700 24px Arial, sans-serif';
    g.fillText('R U N   M A C H I N E   •   G O A T', cx, 1016);
    // borders
    g.strokeStyle = 'rgba(255,205,110,0.75)'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = 'rgba(120,190,255,0.35)'; g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
  });

  return T;
}
