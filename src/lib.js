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

  /* ---------- Virat Kohli "Format Series" triptych (ODI / Test / IPL), 512x680 each ---------- */
  function drawFormatBatsman(g, k) {
    const cx = 384, skin = '#c58a5e', skinD = '#a96f47';
    // ground shadow
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(cx, 906, 152, 22, 0, 0, Math.PI * 2); g.fill();
    // trousers
    const legG = g.createLinearGradient(0, 740, 0, 900);
    legG.addColorStop(0, k.pants[0]); legG.addColorStop(1, k.pants[1]);
    g.fillStyle = legG;
    g.beginPath(); g.moveTo(342, 730); g.lineTo(381, 730); g.lineTo(376, 898); g.lineTo(336, 898); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(387, 730); g.lineTo(426, 730); g.lineTo(432, 898); g.lineTo(392, 898); g.closePath(); g.fill();
    g.strokeStyle = k.pantsTrim || 'rgba(255,255,255,0.55)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(344, 748); g.lineTo(340, 892); g.stroke();
    g.beginPath(); g.moveTo(424, 748); g.lineTo(428, 892); g.stroke();
    g.fillStyle = k.padShade || 'rgba(235,242,255,0.14)'; g.fillRect(344, 792, 30, 100); g.fillRect(394, 792, 30, 100);
    // torso jersey
    const jg = g.createLinearGradient(0, 450, 0, 760);
    jg.addColorStop(0, k.jersey[0]); jg.addColorStop(0.55, k.jersey[1]); jg.addColorStop(1, k.jersey[2]);
    g.fillStyle = jg;
    g.beginPath();
    g.moveTo(316, 474); g.quadraticCurveTo(384, 436, 452, 474);
    g.lineTo(462, 520); g.quadraticCurveTo(432, 540, 428, 560);
    g.lineTo(436, 742); g.lineTo(332, 742); g.lineTo(340, 560);
    g.quadraticCurveTo(336, 540, 306, 520); g.closePath(); g.fill();
    // soft sleeve highlights
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.beginPath(); g.moveTo(316, 474); g.lineTo(306, 520); g.lineTo(340, 560); g.lineTo(348, 520); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(452, 474); g.lineTo(462, 520); g.lineTo(428, 560); g.lineTo(420, 520); g.closePath(); g.fill();
    if (k.sidePanels) {
      g.fillStyle = k.sidePanels;
      g.beginPath(); g.moveTo(332, 742); g.lineTo(345, 742); g.lineTo(349, 560); g.lineTo(340, 560); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(436, 742); g.lineTo(423, 742); g.lineTo(419, 560); g.lineTo(428, 560); g.closePath(); g.fill();
    }
    if (k.sweaterVest) {
      g.fillStyle = k.sweaterVest;
      g.beginPath(); g.moveTo(322, 500); g.quadraticCurveTo(350, 545, 362, 556); g.lineTo(352, 742); g.lineTo(333, 742); g.lineTo(340, 560); g.quadraticCurveTo(330, 540, 312, 522); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(446, 500); g.quadraticCurveTo(418, 545, 406, 556); g.lineTo(416, 742); g.lineTo(435, 742); g.lineTo(428, 560); g.quadraticCurveTo(438, 540, 456, 522); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 3;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(330 + i * 2, 572 + i * 12); g.lineTo(323 + i * 2, 590 + i * 12); g.stroke(); g.beginPath(); g.moveTo(438 - i * 2, 572 + i * 12); g.lineTo(445 - i * 2, 590 + i * 12); g.stroke(); }
    }
    if (k.shoulderStripes) {
      g.lineWidth = 4;
      for (let i = 0; i < k.shoulderStripes.length; i++) {
        g.strokeStyle = k.shoulderStripes[i];
        g.beginPath(); g.moveTo(332 + i * 2, 480 + i * 7); g.lineTo(354 + i * 2, 491 + i * 7); g.stroke();
        g.beginPath(); g.moveTo(436 - i * 2, 480 + i * 7); g.lineTo(414 - i * 2, 491 + i * 7); g.stroke();
      }
    }
    // collar
    g.fillStyle = k.collar;
    g.beginPath(); g.moveTo(362, 452); g.lineTo(384, 486); g.lineTo(406, 452); g.lineTo(396, 446); g.lineTo(384, 468); g.lineTo(372, 446); g.closePath(); g.fill();
    if (k.collarEdge) { g.strokeStyle = k.collarEdge; g.lineWidth = 3; g.beginPath(); g.moveTo(362, 452); g.lineTo(384, 486); g.lineTo(406, 452); g.stroke(); }
    // chest text + number + name
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = k.chestColor; g.font = '900 34px Arial, sans-serif'; g.fillText(k.chest, cx, 560);
    g.font = '900 58px "Arial Black", Arial, sans-serif'; g.fillStyle = k.numColor; g.fillText('18', cx, 632);
    g.font = '700 17px Arial, sans-serif'; g.fillStyle = k.nameColor || 'rgba(255,255,255,0.8)'; g.fillText('KOHLI', cx, 674);

    // raised arm (viewer right)
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = k.sleeve; g.lineWidth = 46; g.beginPath(); g.moveTo(446, 492); g.lineTo(502, 556); g.stroke();
    g.strokeStyle = skin; g.lineWidth = 34; g.beginPath(); g.moveTo(502, 556); g.lineTo(474, 428); g.stroke();
    g.strokeStyle = k.wristband || '#f4f7ff'; g.lineWidth = 10; g.beginPath(); g.moveTo(494, 448); g.lineTo(487, 425); g.stroke();
    g.fillStyle = skin; g.beginPath(); g.arc(470, 410, 25, 0, Math.PI * 2); g.fill();
    g.fillStyle = skinD; g.beginPath(); g.arc(462, 404, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = k.sleeveShade || '#123a9e'; g.lineWidth = 6; g.beginPath(); g.moveTo(474, 506); g.lineTo(492, 486); g.stroke();

    // left arm + bat
    g.strokeStyle = k.sleeve; g.lineWidth = 46; g.beginPath(); g.moveTo(324, 494); g.lineTo(288, 598); g.stroke();
    g.strokeStyle = skin; g.lineWidth = 34; g.beginPath(); g.moveTo(288, 598); g.lineTo(312, 690); g.stroke();
    g.strokeStyle = k.wristband || '#f4f7ff'; g.lineWidth = 10; g.beginPath(); g.moveTo(297, 672); g.lineTo(306, 700); g.stroke();
    g.save(); g.translate(314, 700); g.rotate(0.2);
    g.fillStyle = '#20242c'; g.fillRect(-8, -26, 16, 82);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#3a4150' : '#12151b'; g.fillRect(-8, -20 + i * 15, 16, 7); }
    const bgr = g.createLinearGradient(-32, 0, 32, 0);
    bgr.addColorStop(0, '#c69152'); bgr.addColorStop(0.45, '#efc384'); bgr.addColorStop(1, '#b47d3f');
    g.fillStyle = bgr;
    g.beginPath(); g.moveTo(-26, 56); g.lineTo(26, 56); g.lineTo(31, 236); g.quadraticCurveTo(30, 256, 8, 256); g.lineTo(-8, 256); g.quadraticCurveTo(-30, 256, -31, 236); g.closePath(); g.fill();
    if (k.batSticker) { g.fillStyle = k.batSticker; g.beginPath(); g.moveTo(-22, 152); g.lineTo(22, 152); g.lineTo(26, 232); g.quadraticCurveTo(24, 252, 8, 252); g.lineTo(-8, 252); g.quadraticCurveTo(-24, 252, -26, 232); g.closePath(); g.fill(); }
    if (k.batStripe) { g.fillStyle = k.batStripe; g.fillRect(-26, 56, 52, 14); g.fillRect(-24, 132, 48, 8); }
    g.strokeStyle = 'rgba(90,55,25,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 66); g.lineTo(0, 248); g.stroke();
    g.save(); g.translate(15, 192); g.rotate(-Math.PI / 2); g.fillStyle = k.batTextColor || '#ffffff'; g.font = '900 30px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('18', 0, 0); g.restore();
    g.restore();
    g.fillStyle = skin; g.beginPath(); g.arc(311, 694, 22, 0, Math.PI * 2); g.fill();

    // neck + head
    g.fillStyle = skinD; g.beginPath(); g.moveTo(366, 428); g.lineTo(402, 428); g.lineTo(398, 466); g.lineTo(370, 466); g.closePath(); g.fill();
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, 392, 35, 42, 0, 0, Math.PI * 2); g.fill();
    if (k.headgear.type === 'cap') {
      // hair + beard under the cap
      g.fillStyle = '#221913';
      g.beginPath(); g.moveTo(350, 386); g.quadraticCurveTo(346, 428, 360, 442); g.quadraticCurveTo(384, 452, 408, 442); g.quadraticCurveTo(422, 428, 418, 386); g.lineTo(412, 386); g.quadraticCurveTo(412, 420, 384, 424); g.quadraticCurveTo(356, 420, 356, 386); g.closePath(); g.fill();
      g.fillRect(350, 374, 7, 28); g.fillRect(411, 374, 7, 28);
    } else {
      g.fillStyle = '#221913';
      g.beginPath(); g.moveTo(350, 392); g.quadraticCurveTo(350, 438, 384, 444); g.quadraticCurveTo(418, 438, 418, 392); g.quadraticCurveTo(408, 424, 384, 428); g.quadraticCurveTo(360, 424, 350, 392); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(384, 408, 15, 5, 0, 0, Math.PI * 2); g.fill();
    }
    // face
    g.fillStyle = '#1b1410'; g.beginPath(); g.ellipse(369, 388, 5, 3, 0.1, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(399, 388, 5, 3, -0.1, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1b1410'; g.lineWidth = 4; g.beginPath(); g.moveTo(358, 379); g.lineTo(378, 377); g.moveTo(390, 377); g.lineTo(410, 379); g.stroke();
    g.strokeStyle = 'rgba(120,70,40,0.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(384, 388); g.lineTo(382, 401); g.stroke();
    if (k.headgear.type === 'cap') {
      const c = k.headgear;
      const cg = g.createLinearGradient(0, 328, 0, 380); cg.addColorStop(0, c.main); cg.addColorStop(1, c.dark);
      g.fillStyle = cg;
      g.beginPath(); g.moveTo(336, 368); g.quadraticCurveTo(338, 332, 384, 328); g.quadraticCurveTo(430, 332, 432, 368); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(384, 329); g.lineTo(384, 366); g.moveTo(360, 337); g.quadraticCurveTo(364, 354, 360, 368); g.moveTo(408, 337); g.quadraticCurveTo(404, 354, 408, 368); g.stroke();
      g.fillStyle = c.brim; g.beginPath(); g.ellipse(384, 371, 57, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.ellipse(384, 367, 44, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = c.emblem; g.beginPath(); g.arc(384, 344, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = c.dark; g.beginPath(); g.arc(384, 344, 2.6, 0, Math.PI * 2); g.fill();
    } else {
      const h = k.headgear;
      const hg = g.createLinearGradient(0, 320, 0, 390); hg.addColorStop(0, h.colors[0]); hg.addColorStop(1, h.colors[1]);
      g.fillStyle = hg;
      g.beginPath(); g.arc(cx, 378, 50, Math.PI * 1.03, Math.PI * 1.97); g.quadraticCurveTo(cx + 22, 356, cx, 356); g.quadraticCurveTo(cx - 22, 356, cx - 49, 372); g.closePath(); g.fill();
      g.fillStyle = h.dark; g.beginPath(); g.roundRect(332, 362, 17, 46, 6); g.fill(); g.beginPath(); g.roundRect(419, 362, 17, 46, 6); g.fill();
      g.fillStyle = h.colors[1]; g.beginPath(); g.ellipse(cx, 356, 58, 10, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = h.grille; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, 392, 43, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();
      g.beginPath(); g.arc(cx, 384, 39, 0.22 * Math.PI, 0.78 * Math.PI); g.stroke();
      g.beginPath(); g.moveTo(350, 394); g.lineTo(418, 394); g.stroke();
      g.fillStyle = h.crest; g.beginPath(); g.moveTo(cx, 334); g.lineTo(cx + 12, 348); g.lineTo(cx - 12, 348); g.closePath(); g.fill();
    }
  }

  function formatPoster(cfg) {
    return canvasTex(512, 680, (g, w, h) => {
      g.lineJoin = 'round'; g.lineCap = 'round';
      const bg = g.createLinearGradient(0, 0, 0, h);
      cfg.bg.forEach(([p, c]) => bg.addColorStop(p, c));
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      cfg.decor(g, w, h);
      // ghost 18 behind the batsman
      g.save();
      g.font = 'italic 900 300px "Arial Black", Impact, Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = cfg.ghost; g.globalAlpha = cfg.ghostA ?? 0.16;
      g.fillText('18', 256, 468);
      g.restore();
      // micro header
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = cfg.muted; g.font = '700 13px Arial, sans-serif';
      g.fillText('V I R A T   K O H L I   •   F O R M A T   S E R I E S', 256, 38);
      g.font = '700 12px Arial, sans-serif'; g.fillStyle = cfg.accent;
      g.textAlign = 'left'; g.fillText('0' + cfg.idx, 34, 60);
      g.textAlign = 'right'; g.fillText(cfg.side, w - 34, 60);
      // big format title
      g.save();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = cfg.titleFont || 'italic 900 122px "Arial Black", Impact, Arial, sans-serif';
      g.shadowColor = cfg.titleShadow || 'rgba(0,0,0,0.35)'; g.shadowBlur = 12; g.shadowOffsetY = 5;
      const tg = g.createLinearGradient(0, 72, 0, 170);
      cfg.titleGrad.forEach(([p, c]) => tg.addColorStop(p, c));
      g.fillStyle = tg; g.fillText(cfg.title, 256, 118);
      g.restore();
      // subtitle ribbon
      const sw = cfg.ribbonW || 264;
      g.fillStyle = cfg.ribbon || cfg.accent;
      g.beginPath(); g.roundRect(256 - sw / 2, 172, sw, 28, 14); g.fill();
      g.fillStyle = cfg.ribbonText || '#0b1220';
      g.font = '800 13px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(cfg.sub, 256, 186.5);
      g.strokeStyle = cfg.accent; g.lineWidth = 2;
      g.beginPath(); g.moveTo(30, 186); g.lineTo(256 - sw / 2 - 12, 186); g.stroke();
      g.beginPath(); g.moveTo(256 + sw / 2 + 12, 186); g.lineTo(w - 30, 186); g.stroke();
      // batsman
      g.save();
      g.translate(33.3, 31.2); g.scale(0.58, 0.58);
      drawFormatBatsman(g, cfg.kit);
      g.restore();
      // caption band
      const bandG = g.createLinearGradient(0, 594, 0, h);
      cfg.band.forEach(([p, c]) => bandG.addColorStop(p, c));
      g.fillStyle = bandG; g.fillRect(0, 594, w, 86);
      g.fillStyle = cfg.accent; g.fillRect(26, 594, w - 52, 3);
      g.fillStyle = cfg.footText || '#ffffff';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 38px "Arial Black", Impact, Arial, sans-serif';
      g.fillText('VIRAT KOHLI', 256, 629);
      g.fillStyle = cfg.statColor || cfg.accent; g.font = '700 16px Arial, sans-serif';
      g.fillText(cfg.stat, 256, 661);
      // print borders
      g.strokeStyle = cfg.border || cfg.accent; g.lineWidth = 3; g.strokeRect(13, 13, w - 26, h - 26);
      if (cfg.innerBorder) { g.strokeStyle = cfg.innerBorder; g.lineWidth = 1.5; g.strokeRect(20, 20, w - 40, h - 40); }
    });
  }

  // 01 — ODI (blue jersey, chase master)
  T.posterKohliODI = formatPoster({
    idx: 1, side: 'BLUE', title: 'ODI', sub: 'T H E   C H A S E   M A S T E R', ribbonW: 280,
    bg: [[0, '#04102b'], [0.45, '#0f3687'], [0.8, '#1657c4'], [1, '#07183c']],
    accent: '#7fd8ff', muted: 'rgba(215,235,255,0.75)', ghost: '#8fd4ff', ghostA: 0.16,
    titleGrad: [[0, '#ffffff'], [0.45, '#a6e6ff'], [1, '#2f8dff']],
    ribbon: '#ffcf5a', ribbonText: '#08152f',
    border: '#8fd8ff', innerBorder: 'rgba(143,216,255,0.4)',
    band: [[0, '#0a214f'], [1, '#040f26']], footText: '#ffffff', statColor: '#ffd46a',
    stat: '50 ODI HUNDREDS  •  INDIA  •  NO. 18',
    decor: (g, w, h) => {
      const rg = g.createRadialGradient(256, 380, 30, 256, 380, 310);
      rg.addColorStop(0, 'rgba(100,200,255,0.55)'); rg.addColorStop(0.55, 'rgba(30,90,210,0.28)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
      g.save(); g.translate(256, 390);
      for (let i = 0; i < 28; i++) {
        g.rotate(Math.PI * 2 / 28);
        g.fillStyle = i % 2 ? 'rgba(150,220,255,0.10)' : 'rgba(255,208,100,0.07)';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(760, -22); g.lineTo(760, 22); g.closePath(); g.fill();
      }
      g.restore();
      g.strokeStyle = 'rgba(130,215,255,0.22)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(256, 640, 190 + i * 36, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
      g.fillStyle = 'rgba(160,225,255,0.22)';
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(36 + i * 15, 560 - j * 14, 2.2 - j * 0.3, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,210,110,0.22)';
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(472 - i * 15, 560 - j * 14, 2.2 - j * 0.3, 0, Math.PI * 2); g.fill(); }
    },
    kit: {
      jersey: ['#63a4ff', '#2461e6', '#10328c'], sleeve: '#2258d8', sleeveShade: '#123a9e',
      pants: ['#183f96', '#0a2158'], pads: true,
      collar: '#f4f7ff', collarEdge: '#ffcf5a', shoulderStripes: ['#ff9933', '#ffffff', '#138808'],
      chest: 'INDIA', chestColor: '#ffffff', numColor: '#ffd15c', nameColor: 'rgba(255,255,255,0.85)',
      wristband: '#f4f7ff',
      headgear: { type: 'helmet', colors: ['#4a8eff', '#12358f'], dark: '#0e2b78', grille: 'rgba(232,242,255,0.9)', crest: '#ffd15c' },
      batSticker: '#1a4fc0', batStripe: '#ffd15c', batTextColor: '#ffffff',
    },
  });

  // 02 — TEST (classic whites, navy cap, cream & navy editorial style)
  T.posterKohliTest = formatPoster({
    idx: 2, side: 'RED BALL', title: 'TEST', sub: 'T H E   C L A S S I C', ribbonW: 250,
    titleFont: '900 106px Georgia, "Times New Roman", serif',
    bg: [[0, '#f6f1e6'], [0.55, '#ece4d2'], [1, '#ded3bd']],
    accent: '#b3261e', muted: 'rgba(20,40,74,0.7)', ghost: '#f0d58f', ghostA: 0.15,
    titleGrad: [[0, '#24406f'], [1, '#0b1a35']],
    titleShadow: 'rgba(20,30,50,0.18)',
    ribbon: '#14284a', ribbonText: '#f6efdf',
    border: '#14284a', innerBorder: '#c9a24a',
    band: [[0, '#172b50'], [1, '#0a1831']], footText: '#f6efdf', statColor: '#e4be6a',
    stat: 'TEST CRICKET  •  WHITES  •  NO. 18',
    decor: (g, w, h) => {
      g.strokeStyle = 'rgba(120,105,80,0.06)'; g.lineWidth = 1;
      for (let i = -h; i < w; i += 9) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
      g.fillStyle = 'rgba(20,40,74,0.16)';
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(30 + i * 10, 236 + j * 10, 1.7, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(482 - i * 10, 236 + j * 10, 1.7, 0, Math.PI * 2); g.fill(); }
      // navy arch medallion
      const arch = () => { g.beginPath(); g.moveTo(96, 592); g.lineTo(96, 376); g.bezierCurveTo(96, 264, 164, 216, 256, 216); g.bezierCurveTo(348, 216, 416, 264, 416, 376); g.lineTo(416, 592); g.closePath(); };
      arch();
      const ag = g.createLinearGradient(0, 216, 0, 592); ag.addColorStop(0, '#203d6c'); ag.addColorStop(0.6, '#132a50'); ag.addColorStop(1, '#0a1a36');
      g.fillStyle = ag; g.fill();
      g.strokeStyle = '#c9a24a'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.moveTo(108, 584); g.lineTo(108, 378); g.bezierCurveTo(108, 276, 170, 230, 256, 230); g.bezierCurveTo(342, 230, 404, 276, 404, 378); g.lineTo(404, 584); g.closePath();
      g.strokeStyle = 'rgba(201,162,74,0.5)'; g.lineWidth = 1.5; g.stroke();
      // red cricket ball
      const rb = g.createRadialGradient(64, 324, 3, 66, 330, 22);
      rb.addColorStop(0, '#e2594a'); rb.addColorStop(0.6, '#b3261e'); rb.addColorStop(1, '#7a1510');
      g.fillStyle = rb; g.beginPath(); g.arc(66, 332, 20, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,235,220,0.85)'; g.lineWidth = 2; g.beginPath(); g.arc(66, 332, 17, -0.9, 0.9); g.stroke();
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(64 + i * 5.5, 318 + Math.abs(i) * 4); g.lineTo(61 + i * 5.5, 321 + Math.abs(i) * 4); g.stroke(); }
      // stumps & bails
      g.fillStyle = '#14284a'; for (let i = 0; i < 3; i++) g.fillRect(438 + i * 9, 374, 5, 42);
      g.fillStyle = '#c9a24a'; g.beginPath(); g.roundRect(436, 369, 9, 4, 2); g.fill(); g.beginPath(); g.roundRect(450, 369, 9, 4, 2); g.fill();
    },
    kit: {
      jersey: ['#ffffff', '#f1eadc', '#d2c7b2'], sleeve: '#f4efe4', sleeveShade: '#14284a',
      pants: ['#f4eee2', '#cfc5b1'], pantsTrim: 'rgba(20,40,74,0.55)', padShade: 'rgba(20,40,74,0.10)',
      sweaterVest: '#14284a',
      collar: '#14284a', collarEdge: '#c9a24a',
      chest: 'INDIA', chestColor: '#14284a', numColor: '#14284a', nameColor: '#14284a',
      wristband: '#14284a',
      headgear: { type: 'cap', main: '#1a315c', dark: '#0d1e3d', brim: '#0b1933', emblem: '#e4be6a' },
      batSticker: '#f4eee2', batStripe: '#14284a', batTextColor: '#14284a',
    },
  });

  // 03 — IPL (red & black, gold crown, bold showman)
  T.posterKohliIPL = formatPoster({
    idx: 3, side: 'GOLD', title: 'IPL', sub: 'T H E   S H O W M A N', ribbonW: 250,
    bg: [[0, '#0c0709'], [0.5, '#1d0a0e'], [0.85, '#351015'], [1, '#090506']],
    accent: '#ffc84a', muted: 'rgba(255,220,160,0.75)', ghost: '#ffcf6a', ghostA: 0.12,
    titleGrad: [[0, '#fff4c4'], [0.45, '#ffc84a'], [1, '#f08a1a']],
    ribbon: '#c81e2b', ribbonText: '#ffe9b0',
    border: '#ffc84a', innerBorder: 'rgba(255,200,74,0.35)',
    band: [[0, '#2a0b0f'], [1, '#0a0607']], footText: '#fff4dc', statColor: '#ffc84a',
    stat: '973 RUNS  •  2016 SEASON  •  NO. 18',
    decor: (g, w, h) => {
      const rg = g.createRadialGradient(256, 380, 20, 256, 380, 300);
      rg.addColorStop(0, 'rgba(255,196,72,0.36)'); rg.addColorStop(0.5, 'rgba(220,45,45,0.20)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
      g.save(); g.translate(256, 420); g.rotate(-0.42);
      const sg = g.createLinearGradient(-400, 0, 400, 0);
      sg.addColorStop(0, 'rgba(180,20,32,0)'); sg.addColorStop(0.25, 'rgba(210,28,42,0.75)'); sg.addColorStop(0.75, 'rgba(170,18,28,0.75)'); sg.addColorStop(1, 'rgba(120,10,18,0)');
      g.fillStyle = sg; g.fillRect(-400, -92, 800, 184);
      g.fillStyle = 'rgba(255,200,74,0.55)'; g.fillRect(-400, -98, 800, 3); g.fillRect(-400, 95, 800, 3);
      g.fillStyle = 'rgba(10,5,6,0.35)'; g.fillRect(-400, -60, 800, 120);
      g.restore();
      g.fillStyle = 'rgba(255,208,100,0.8)';
      for (const [x, y, s] of [[62, 250, 5], [452, 282, 4], [88, 530, 4], [430, 542, 5], [116, 438, 3], [404, 452, 3], [56, 590, 3], [462, 582, 4]]) {
        g.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.lineTo(x + Math.cos(a) * (i % 2 ? s * 0.45 : s * 1.7), y + Math.sin(a) * (i % 2 ? s * 0.45 : s * 1.7)); }
        g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(255,200,74,0.18)';
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(34 + i * 12, 566 - j * 12, 2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(478 - i * 12, 566 - j * 12, 2, 0, Math.PI * 2); g.fill(); }
      // small crown flourish on the arch of the title
      g.fillStyle = 'rgba(255,200,74,0.9)';
      g.beginPath(); g.moveTo(228, 70); g.lineTo(222, 54); g.lineTo(236, 61); g.lineTo(244, 47); g.lineTo(252, 61); g.lineTo(266, 54); g.lineTo(260, 70); g.closePath(); g.fill();
    },
    kit: {
      jersey: ['#ff4b52', '#d51d28', '#6d0c13'], sleeve: '#b81620', sleeveShade: '#ffcf5a',
      pants: ['#222228', '#0a0a0d'], pantsTrim: 'rgba(255,200,74,0.65)', padShade: 'rgba(255,255,255,0.06)',
      sidePanels: '#121014',
      collar: '#ffd15c', collarEdge: '#121014', shoulderStripes: ['#ffd15c', '#121014'],
      chest: 'RCB', chestColor: '#ffe6a0', numColor: '#ffd15c', nameColor: '#ffe6a0',
      wristband: '#ffd15c',
      headgear: { type: 'helmet', colors: ['#3a1a1c', '#120708'], dark: '#0d0607', grille: '#ffd15c', crest: '#e0222e' },
      batSticker: '#1a0d0e', batStripe: '#ffc84a', batTextColor: '#ffd15c',
    },
  });

  return T;
}
