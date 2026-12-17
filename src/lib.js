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

  return T;
}
