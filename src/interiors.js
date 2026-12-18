import * as THREE from 'three';
import {
  rng, boxMesh, rboxMesh, mesh, planeMesh, cylMesh, sphMesh, latheMesh, torusMesh,
  cylBetween, place, leafGeo, cloneTex,
} from './lib.js';
import { addCurtains } from './shell.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildInteriors(parent, M, T, lamps) {
  const UY = 3.16, UTOP = 6.16;
  /* ---------------- light helper ---------------- */
  function addLight(x, y, z, intensity, color = 0xffe6c4, dist = 9) {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.set(x, y, z);
    parent.add(l);
    lamps.push({ light: l, base: intensity });
    return l;
  }

  /* ================= reusable builders ================= */
  function makePlant({ h = 1.6, potR = 0.17, potH, potMat = M.potDark, leafLen = 0.34, leafW = 0.15, count = 11, seed = 1, leafMats = [M.leaf1, M.leaf2], droop = 0.42, maxR = 1.1 }) {
    const g = new THREE.Group();
    potH = potH ?? potR * 1.75;
    latheMesh([[0.001, 0], [potR * 0.7, 0], [potR * 0.78, potH * 0.1], [potR * 0.98, potH * 0.88], [potR * 1.04, potH], [potR * 0.93, potH], [potR * 0.9, potH - 0.03], [0.001, potH - 0.03]], potMat, 26, { parent: g });
    cylMesh(potR * 0.9, potR * 0.9, 0.025, M.soil, 0, potH - 0.045, 0, { parent: g, radial: 20, cast: false });
    const rr = rng(seed);
    const top = potH - 0.05;
    const span = Math.max(0.15, h - top);
    const lg = leafGeo(leafLen, leafW);
    const Y = V(0, 1, 0);
    const stemLimit = Math.max(0.05, maxR * 0.72);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rr() * 0.7;
      const lean = 0.2 + rr() * 0.62;
      const len = span * (0.5 + rr() * 0.5);
      let tx = Math.sin(lean) * Math.cos(ang) * len, tz = Math.sin(lean) * Math.sin(ang) * len;
      const dy = Math.cos(lean);
      const hr = Math.hypot(tx, tz);
      if (hr > stemLimit) { tx *= stemLimit / hr; tz *= stemLimit / hr; }
      const base = V(Math.cos(ang) * 0.015, top, Math.sin(ang) * 0.015);
      const tip = V(base.x + tx, base.y + dy * len, base.z + tz);
      cylBetween(base, tip, 0.011, M.stem, g, 6);
      const hlen = Math.hypot(tx, tz) + 1e-5, ux = tx / hlen, uz = tz / hlen;
      const sc = 0.85 + rr() * 0.4;
      const hrTip = Math.hypot(tip.x, tip.z);
      const vy0 = Math.max(0.12, dy * 0.72 - droop);
      const oh = Math.min(1, Math.max(0.05, (maxR * 0.92 - hrTip) / Math.max(0.02, leafLen * sc)));
      const outDir = V(ux * oh, vy0, uz * oh).normalize();
      const dirH = Math.hypot(outDir.x, outDir.z);
      let leafSc = sc;
      const avail = Math.max(0.03, maxR - 0.015 - hrTip);
      const need = leafSc * (leafLen * dirH + leafW * 0.5);
      if (need > avail) leafSc = Math.max(0.26, leafSc * avail / need);
      const leaf = new THREE.Mesh(lg, leafMats[i % leafMats.length]);
      leaf.position.copy(tip);
      leaf.quaternion.setFromUnitVectors(Y, outDir);
      leaf.rotateY(rr() * Math.PI * 2);
      leaf.scale.setScalar(leafSc);
      leaf.castShadow = true;
      g.add(leaf);
      if (rr() < 0.7) {
        const mid = base.clone().lerp(tip, 0.6);
        const out2 = V((ux + (rr() - 0.5) * 0.9), 0.16 - rr() * 0.45, (uz + (rr() - 0.5) * 0.9)).normalize();
        let sc2 = 0.58 + rr() * 0.3;
        const hrM = Math.hypot(mid.x, mid.z);
        const avail2 = Math.max(0.03, maxR - 0.015 - hrM);
        const need2 = sc2 * (leafLen * Math.hypot(out2.x, out2.z) + leafW * 0.5);
        if (need2 > avail2) sc2 = Math.max(0.22, sc2 * avail2 / need2);
        const l2 = new THREE.Mesh(lg, leafMats[(i + 1) % leafMats.length]);
        l2.position.copy(mid);
        l2.quaternion.setFromUnitVectors(Y, out2);
        l2.rotateY(rr() * 6.28);
        l2.scale.setScalar(sc2);
        l2.castShadow = true;
        g.add(l2);
      }
    }
    return g;
  }

  function addBooks(g, { x0, x1, y, z, depth = 0.2, seed = 1, maxH = 0.27 }) {
    const rr = rng(seed);
    let x = x0;
    while (x < x1 - 0.035) {
      const w = 0.022 + rr() * 0.034, h = maxH * (0.6 + rr() * 0.4);
      if (x + w > x1) break;
      const mat = M.bookPalette[Math.floor(rr() * M.bookPalette.length)];
      boxMesh(w, h, depth * (0.8 + rr() * 0.2), mat, x + w / 2, y + h / 2, z, { parent: g, cast: false });
      x += w + 0.0045;
      if (rr() < 0.07) x += 0.04 + rr() * 0.05;
    }
  }
  function addFlatBooks(g, x, y, z, { n = 3, seed = 1, ry = 0 } = {}) {
    const rr = rng(seed);
    let yy = y;
    for (let i = 0; i < n; i++) {
      const w = 0.25 - rr() * 0.05, d = 0.18 - rr() * 0.03, t = 0.026 + rr() * 0.014;
      boxMesh(w, t, d, M.bookPalette[Math.floor(rr() * M.bookPalette.length)], x + (rr() - 0.5) * 0.03, yy + t / 2, z, { parent: g, ry: ry + (rr() - 0.5) * 0.3, cast: false });
      yy += t;
    }
    return yy;
  }

  function makeBranches({ n = 5, len = 0.5, spread = 0.3, leafLen = 0.11, leafW = 0.055, seed = 1, leafMats = [M.leafOlive], flowerMat = null }) {
    const g = new THREE.Group();
    const rr = rng(seed);
    const lg = leafGeo(leafLen, leafW);
    const Y = V(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rr() * 0.8;
      const l = len * (0.7 + rr() * 0.4);
      const tip = V(Math.cos(a) * spread * (0.4 + rr() * 0.7), l, Math.sin(a) * spread * (0.4 + rr() * 0.7));
      cylBetween(V(0, 0, 0), tip, 0.006, M.stem, g, 5);
      const dir = tip.clone().normalize();
      if (flowerMat) {
        const fl = sphMesh(leafLen * 0.42, flowerMat, tip.x, tip.y, tip.z, { parent: g, cast: false, ws: 10, hs: 8 });
        fl.scale.set(1, 0.8, 1);
      }
      const nl = 6;
      for (let k = 1; k <= nl; k++) {
        const p = V(0, 0, 0).lerp(tip, k / (nl + 0.5));
        const off = V(Math.cos(a + k * 1.9) * leafLen * 0.9, -leafLen * 0.25, Math.sin(a + k * 1.9) * leafLen * 0.9);
        const lp = p.clone().add(off.clone().multiplyScalar(0.55));
        const leaf = new THREE.Mesh(lg, flowerMat ? leafMats[(i + k) % leafMats.length] : leafMats[(i + k) % leafMats.length]);
        leaf.position.copy(lp);
        const d2 = V(off.x, off.y + 0.25, off.z).normalize();
        leaf.quaternion.setFromUnitVectors(Y, d2);
        leaf.scale.setScalar(0.6 + rr() * 0.3);
        leaf.castShadow = false;
        g.add(leaf);
      }
      void dir;
    }
    return g;
  }

  function makeVase({ r = 0.075, h = 0.3, mat = M.ceramicCream, neck = 0.42 }) {
    const g = new THREE.Group();
    const prof = [[0.001, 0], [r * 0.62, 0], [r * 0.82, h * 0.12], [r, h * 0.42], [r * 0.94, h * 0.7], [r * neck, h * 0.9], [r * neck * 1.15, h], [r * neck * 0.85, h], [r * neck * 0.8, h * 0.94], [0.001, h * 0.94]];
    latheMesh(prof, mat, 26, { parent: g });
    return g;
  }

  function makeSofa({ w = 2.6, d = 0.95, fabric, accentA, accentB }) {
    const g = new THREE.Group();
    const legH = 0.1, armW = 0.22, armH = 0.62, backT = 0.22;
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      cylMesh(0.024, 0.018, legH, M.blackMetal, sx * (w / 2 - 0.12), legH / 2, sz * (d / 2 - 0.12), { parent: g, radial: 10 });
    rboxMesh(w, 0.2, d, 0.05, fabric, 0, legH + 0.1, 0, { parent: g });
    const innerW = w - armW * 2;
    rboxMesh(innerW, 0.52, backT, 0.07, fabric, 0, legH + 0.2 + 0.24, -(d / 2 - backT / 2), { parent: g });
    const n = 3, cw = innerW / n, cd = d - backT - 0.05;
    for (let i = 0; i < n; i++) {
      rboxMesh(cw - 0.025, 0.42, 0.16, 0.07, fabric, -innerW / 2 + cw * (i + 0.5), legH + 0.2 + 0.22, -(d / 2 - backT - 0.06), { parent: g, rx: -0.17 });
      rboxMesh(cw - 0.02, 0.17, cd, 0.065, fabric, -innerW / 2 + cw * (i + 0.5), legH + 0.2 + 0.075, d / 2 - 0.025 - cd / 2, { parent: g });
    }
    for (const s of [-1, 1]) rboxMesh(armW, armH, d, 0.075, fabric, s * (w / 2 - armW / 2), legH + armH / 2 + 0.02, 0, { parent: g });
    rboxMesh(0.44, 0.44, 0.14, 0.075, accentA, -(w / 2 - armW - 0.3), 0.62, -0.11, { parent: g, rx: -0.38, ry: 0.28, rz: -0.12 });
    rboxMesh(0.44, 0.44, 0.14, 0.075, accentB, w / 2 - armW - 0.3, 0.62, -0.11, { parent: g, rx: -0.38, ry: -0.3, rz: 0.12 });
    return g;
  }

  function makeArmchair({ fabric, accent, w = 0.86, d = 0.84, woodLegs = false }) {
    const g = new THREE.Group();
    const legH = 0.14, armW = 0.17, armH = 0.5, backT = 0.18;
    const legMat = woodLegs ? M.walnut : M.blackMetal;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (woodLegs) boxMesh(0.05, legH, 0.05, legMat, sx * (w / 2 - 0.08), legH / 2, sz * (d / 2 - 0.08), { parent: g });
      else cylMesh(0.022, 0.016, legH, legMat, sx * (w / 2 - 0.08), legH / 2, sz * (d / 2 - 0.08), { parent: g, radial: 10 });
    }
    rboxMesh(w, 0.18, d, 0.05, fabric, 0, legH + 0.09, 0, { parent: g });
    rboxMesh(w - armW * 2, 0.5, backT, 0.07, fabric, 0, legH + 0.18 + 0.22, -(d / 2 - backT / 2), { parent: g, rx: -0.08 });
    rboxMesh(w - armW * 2 - 0.03, 0.15, d - backT - 0.04, 0.06, fabric, 0, legH + 0.18 + 0.06, 0.03, { parent: g });
    for (const s of [-1, 1]) rboxMesh(armW, armH, d, 0.07, fabric, s * (w / 2 - armW / 2), legH + 0.18 + armH / 2 - 0.02, 0, { parent: g });
    rboxMesh(0.36, 0.34, 0.12, 0.06, accent, 0, legH + 0.18 + 0.15 + 0.17, -0.11, { parent: g, rx: -0.3 });
    return g;
  }

  function makeChair({ fabric, frameMat = M.blackMetal, w = 0.45, d = 0.46, seatH = 0.46, backH = 0.36 }) {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      cylBetween(V(sx * (w / 2 - 0.045), seatH - 0.04, sz * (d / 2 - 0.05)), V(sx * (w / 2 + 0.015), 0, sz * (d / 2 + 0.01)), 0.013, frameMat, g, 8);
    }
    rboxMesh(w, 0.065, d, 0.03, fabric, 0, seatH, 0, { parent: g });
    for (const sx of [-1, 1]) cylBetween(V(sx * (w / 2 - 0.03), seatH - 0.02, -(d / 2 - 0.02)), V(sx * (w / 2 - 0.04), seatH + backH, -(d / 2 + 0.02)), 0.012, frameMat, g, 8);
    rboxMesh(w - 0.02, backH, 0.055, 0.026, fabric, 0, seatH + backH * 0.55, -(d / 2 + 0.005), { parent: g, rx: 0.1 });
    return g;
  }

  function makeStool({ fabric = M.leatherCream, frameMat = M.blackMetal, h = 0.66, r = 0.17 }) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      cylBetween(V(Math.cos(a) * (r - 0.02), h - 0.06, Math.sin(a) * (r - 0.02)), V(Math.cos(a) * (r + 0.06), 0, Math.sin(a) * (r + 0.06)), 0.012, frameMat, g, 8);
    }
    torusMesh(r * 0.88, 0.011, frameMat, 0, 0.24, 0, { parent: g, rx: Math.PI / 2, rs: 8, ts: 28 });
    cylMesh(r, r, 0.045, M.darkWood, 0, h - 0.035, 0, { parent: g, radial: 24 });
    cylMesh(r, r, 0.075, fabric, 0, h + 0.02, 0, { parent: g, radial: 24 });
    return g;
  }

  function addPendant({ x, z, y = 1.95, r = 0.125, topY = 3.0 }) {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const capY = y + r + 0.02;
    cylMesh(0.006, 0.006, Math.max(0.05, topY - (capY + 0.03)), M.blackMetal, 0, (topY + capY + 0.03) / 2, 0, { parent: g, radial: 6, cast: false });
    cylMesh(r * 0.32, r * 0.4, 0.075, M.brass, 0, capY, 0, { parent: g, radial: 20 });
    sphMesh(r, M.globeOn, 0, y, 0, { parent: g, ws: 24, hs: 18 });
    return g;
  }

  function addFlush(x, z, y = 3.0) {
    cylMesh(0.17, 0.19, 0.05, M.flushWhite, x, y - 0.045, z, { parent, radial: 28, cast: false });
    torusMesh(0.185, 0.012, M.brass, x, y - 0.065, z, { parent, rx: Math.PI / 2, cast: false });
  }

  function makeTableLamp(scale = 1) {
    const g = new THREE.Group();
    latheMesh([[0.001, 0], [0.055, 0], [0.075, 0.05], [0.08, 0.14], [0.05, 0.22], [0.022, 0.27], [0.022, 0.3], [0.001, 0.3]], M.ceramicCream, 20, { parent: g });
    cylMesh(0.008, 0.008, 0.18, M.brass, 0, 0.38, 0, { parent: g, radial: 8 });
    cylMesh(0.085, 0.135, 0.2, M.shadeOn, 0, 0.53, 0, { parent: g, radial: 24, open: true, cast: false });
    sphMesh(0.03, M.globeOn, 0, 0.5, 0, { parent: g, cast: false });
    g.scale.setScalar(scale);
    return g;
  }

  function addFloorLamp(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    cylMesh(0.15, 0.16, 0.025, M.blackMetal, 0, 0.0125, 0, { parent: g });
    cylMesh(0.013, 0.013, 1.5, M.brass, 0, 0.77, 0, { parent: g, radial: 12 });
    cylMesh(0.13, 0.2, 0.3, M.shadeOn, 0, 1.62, 0, { parent: g, radial: 28, open: true, cast: false });
    sphMesh(0.035, M.globeOn, 0, 1.57, 0, { parent: g, cast: false });
    return g;
  }

  function makeBed({ w = 1.8, len = 2.05, headMat, frameMat, duvetMat, sheetMat = M.sheetWhite, throwMat, pillowA, pillowB, headH = 1.15 }) {
    const g = new THREE.Group();
    // legs
    for (const sx of [-1, 1]) for (const sz of [0.12, len]) cylMesh(0.025, 0.02, 0.10, M.blackMetal, sx * (w / 2 + 0.02), 0.05, sz, { parent: g, radial: 10 });
    // frame / base
    rboxMesh(w + 0.10, 0.24, len + 0.06, 0.045, frameMat, 0, 0.21, len / 2 + 0.02, { parent: g });
    // mattress
    rboxMesh(w, 0.24, len - 0.04, 0.08, sheetMat, 0, 0.44, len / 2 + 0.05, { parent: g });
    // duvet
    const dLen = len * 0.72;
    rboxMesh(w + 0.07, 0.11, dLen, 0.055, duvetMat, 0, 0.565, len * 0.985 - dLen / 2 + 0.05, { parent: g });
    // folded top edge
    rboxMesh(w + 0.08, 0.05, 0.17, 0.024, duvetMat, 0, 0.617, len * 0.985 - dLen + 0.03, { parent: g });
    // throw blanket across foot
    rboxMesh(w + 0.12, 0.04, 0.48, 0.02, throwMat, 0, 0.632, len * 0.87, { parent: g });
    for (const s of [-1, 1]) boxMesh(0.028, 0.3, 0.46, throwMat, s * (w / 2 + 0.07), 0.49, len * 0.87, { parent: g });
    // sleeping pillows
    for (const s of [-1, 1]) {
      rboxMesh(w * 0.41, 0.42, 0.15, 0.07, M.linenWhite, s * w * 0.23, 0.79, 0.21, { parent: g, rx: -0.42, ry: s * -0.04 });
    }
    // accent pillows
    for (const s of [-1, 1]) {
      rboxMesh(0.42, 0.4, 0.13, 0.065, s < 0 ? pillowA : pillowB, s * 0.33, 0.73, 0.4, { parent: g, rx: -0.25, ry: s * 0.12 });
    }
    // channel-tufted headboard
    const hw = w + 0.12, n = 5, pw = hw / n;
    for (let i = 0; i < n; i++) {
      rboxMesh(pw - 0.018, headH - 0.25, 0.095, 0.04, headMat, -hw / 2 + pw * (i + 0.5), 0.25 + (headH - 0.25) / 2, 0.085, { parent: g });
    }
    rboxMesh(hw - 0.02, headH - 0.22, 0.035, 0.015, M.darkWood, 0, 0.24 + (headH - 0.22) / 2, 0.03, { parent: g });
    return g;
  }

  function makeWardrobe({ w = 3.9, h = 2.35, d = 0.6, doors = 4, mat = M.oak, bodyMat = M.oakBody }) {
    const g = new THREE.Group();
    boxMesh(w - 0.05, 0.08, d - 0.05, M.darkWood, 0, 0.04, 0, { parent: g });
    boxMesh(w, h - 0.08, d, bodyMat, 0, 0.08 + (h - 0.08) / 2, 0, { parent: g });
    const step = w / doors, dw = step - 0.03, dh = h - 0.14;
    for (let i = 0; i < doors; i++) {
      const cx = -w / 2 + step * (i + 0.5);
      rboxMesh(dw, dh, 0.024, 0.008, mat, cx, 0.11 + dh / 2, d / 2 + 0.012, { parent: g });
      const hx = cx + (i % 2 === 0 ? 1 : -1) * (dw / 2 - 0.055);
      boxMesh(0.018, 0.4, 0.022, M.brass, hx, 1.18, d / 2 + 0.036, { parent: g });
    }
    return g;
  }

  function makeNightstand({ mat = M.walnut } = {}) {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.03, 0.12, 0.03, M.blackMetal, sx * 0.2, 0.06, sz * 0.17, { parent: g });
    rboxMesh(0.5, 0.36, 0.42, 0.02, mat, 0, 0.30, 0, { parent: g });
    boxMesh(0.56 - 0.06, 0.028, 0.46, M.darkWood, 0, 0.494, 0, { parent: g });
    for (const yy of [0.24, 0.37]) {
      boxMesh(0.43, 0.105, 0.018, M.walnutDark, 0, yy, 0.216, { parent: g });
      sphMesh(0.016, M.brass, 0, yy, 0.232, { parent: g, ws: 12, hs: 8 });
    }
    return g;
  }

  function makeDresser({ w = 2.0, h = 0.78, d = 0.44 } = {}) {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.035, 0.14, 0.035, M.blackMetal, sx * (w / 2 - 0.1), 0.07, sz * (d / 2 - 0.08), { parent: g });
    rboxMesh(w, h - 0.2, d, 0.02, M.oakBody, 0, 0.14 + (h - 0.2) / 2, 0, { parent: g });
    boxMesh(w + 0.04, 0.035, d + 0.04, M.darkWood, 0, h + 0.002, 0, { parent: g });
    const rows = 3, rh = (h - 0.26) / rows;
    for (let r = 0; r < rows; r++) {
      const yy = 0.18 + rh * (r + 0.5);
      rboxMesh(w - 0.1, rh - 0.025, 0.022, 0.008, M.oak, 0, yy, d / 2 + 0.012, { parent: g });
      for (const sx of [-1, 1]) sphMesh(0.017, M.brass, sx * (w * 0.22), yy, d / 2 + 0.034, { parent: g, ws: 12, hs: 8 });
    }
    return g;
  }

  function makeVanity(w = 1.2) {
    const g = new THREE.Group();
    rboxMesh(w, 0.48, 0.45, 0.02, M.oak, 0, 0.57, 0.235, { parent: g });
    for (const s of [-1, 1]) {
      boxMesh(0.012, 0.44, 0.006, M.groove, s * 0.01, 0.57, 0.462, { parent: g, cast: false });
      boxMesh(0.02, 0.07, 0.02, M.brass, s * 0.055, 0.68, 0.475, { parent: g });
    }
    boxMesh(w + 0.05, 0.045, 0.49, M.quartz, 0, 0.845, 0.245, { parent: g });
    latheMesh([[0.001, 0], [0.12, 0], [0.175, 0.04], [0.185, 0.13], [0.17, 0.13], [0.16, 0.05], [0.1, 0.02], [0.001, 0.02]], M.ceramic, 28, { x: 0, y: 0.868, z: 0.26, parent: g });
    cylMesh(0.045, 0.05, 0.02, M.brass, 0, 0.878, 0.09, { parent: g, radial: 16 });
    cylMesh(0.014, 0.014, 0.26, M.brass, 0, 1.0, 0.09, { parent: g, radial: 12 });
    cylBetween(V(0, 1.13, 0.09), V(0, 1.13, 0.24), 0.014, M.brass, g, 12);
    cylBetween(V(0, 1.13, 0.24), V(0, 1.07, 0.26), 0.014, M.brass, g, 12);
    // soap bottle & small plant
    cylMesh(0.028, 0.03, 0.11, M.sageCeramic, 0.4, 0.925, 0.14, { parent: g, radial: 16 });
    cylMesh(0.008, 0.008, 0.04, M.brass, 0.4, 1.0, 0.14, { parent: g, radial: 8 });
    cylMesh(0.022, 0.028, 0.07, M.ceramicCream, -0.4, 0.905, 0.13, { parent: g, radial: 16 });
    return g;
  }

  const makeMirror = (r = 0.38) => {
    const g = new THREE.Group();
    mesh(new THREE.CircleGeometry(r, 48), M.mirror, 0, 0, 0.022, { parent: g, cast: false });
    torusMesh(r + 0.012, 0.016, M.brass, 0, 0, 0.02, { parent: g, cast: false });
    torusMesh(r + 0.05, 0.012, M.ledStrip, 0, 0, 0.004, { parent: g, cast: false });
    return g;
  };

  function makeWC() {
    const g = new THREE.Group();
    rboxMesh(0.4, 0.4, 0.17, 0.045, M.ceramic, 0, 0.6, 0.09, { parent: g });
    rboxMesh(0.42, 0.03, 0.19, 0.012, M.ceramic, 0, 0.815, 0.09, { parent: g });
    cylMesh(0.022, 0.022, 0.014, M.brass, 0, 0.835, 0.09, { parent: g, radial: 16 });
    rboxMesh(0.26, 0.4, 0.42, 0.09, M.ceramic, 0, 0.2, 0.41, { parent: g });
    rboxMesh(0.37, 0.12, 0.5, 0.06, M.ceramic, 0, 0.43, 0.42, { parent: g });
    rboxMesh(0.39, 0.035, 0.5, 0.017, M.ceramic, 0, 0.505, 0.42, { parent: g });
    return g;
  }

  function makeArt(tex, w, h) {
    const g = new THREE.Group();
    boxMesh(w + 0.07, h + 0.07, 0.035, M.blackMetal, 0, 0, 0, { parent: g, cast: false });
    planeMesh(w, h, M.S(0xffffff, 0.9, 0, { map: tex }), 0, 0, 0.019, { parent: g, cast: false });
    return g;
  }

  function addShowerSet(wallX, wallZ, nx, nz, { len = 0.32, y = 2.08, mixY = 1.13 } = {}) {
    // arm
    const a = V(wallX + nx * 0.005, y, wallZ + nz * 0.005);
    const b = V(wallX + nx * (0.05 + len), y, wallZ + nz * (0.05 + len));
    cylBetween(a, b, 0.013, M.chrome, parent, 10);
    cylMesh(0.045, 0.05, 0.016, M.chrome, a.x, a.y, a.z, { parent, cast: false });
    cylMesh(0.13, 0.14, 0.02, M.chrome, b.x, y - 0.035, b.z, { parent, radial: 24 });
    cylMesh(0.028, 0.03, 0.025, M.chrome, b.x, y - 0.012, b.z, { parent, radial: 14 });
    // mixer
    cylBetween(V(wallX, mixY, wallZ), V(wallX + nx * 0.045, mixY, wallZ + nz * 0.045), 0.065, M.chrome, parent, 24);
    cylBetween(V(wallX + nx * 0.05, mixY, wallZ + nz * 0.05), V(wallX + nx * 0.11, mixY + 0.075, wallZ + nz * 0.11), 0.013, M.chrome, parent, 10);
  }

  const tileMat = (w, h) => M.S(0xffffff, 0.32, 0, { map: cloneTex(T.wallTile, w / 0.6, h / 1.2) });

  const tileMatBath = (w, h) => M.S(0xe8e3db, 0.42, 0, { map: cloneTex(T.wallTile, w / 0.6, h / 1.2) });

  /* ============================================================
     HALL  (x 0.12..7.93, z 0.12..10.88)
     ============================================================ */
  // rug
  planeMesh(3.2, 3.0, M.rugLiving, 4.95, 0.011, 7.6, { rx: -Math.PI / 2, cast: false, parent });

  // sofa facing east
  parent.add(place(makeSofa({ w: 2.6, d: 0.95, fabric: M.sofaTeal, accentA: M.mustard, accentB: M.cream }), 3.48, 7.55, Math.PI / 2));

  // coffee table
  {
    const g = new THREE.Group();
    rboxMesh(1.1, 0.045, 0.62, 0.02, M.walnut, 0, 0.42, 0, { parent: g });
    rboxMesh(0.95, 0.03, 0.5, 0.015, M.darkWood, 0, 0.16, 0, { parent: g });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.035, 0.4, 0.035, M.blackMetal, sx * 0.5, 0.21, sz * 0.26, { parent: g });
    addFlatBooks(g, 0.24, 0.445, 0.02, { n: 2, seed: 5 });
    const v = makeVase({ r: 0.055, h: 0.16, mat: M.ceramicCream }); v.position.set(-0.26, 0.445, -0.04); g.add(v);
    const br = makeBranches({ n: 2, len: 0.26, spread: 0.1, leafLen: 0.09, leafW: 0.045, seed: 3, leafMats: [M.leafOlive] }); br.position.set(-0.26, 0.59, -0.04); g.add(br);
    latheMesh([[0.001, 0], [0.06, 0], [0.11, 0.035], [0.115, 0.05], [0.1, 0.05], [0.05, 0.018], [0.001, 0.018]], M.brass, 24, { x: 0.0, y: 0.445, z: 0.12, parent: g });
    parent.add(place(g, 5.15, 7.55, Math.PI / 2));
  }

  // armchair + side table + floor lamp
  parent.add(place(makeArmchair({ fabric: M.cream, accent: M.rust, woodLegs: true }), 1.75, 6.9, 1.15));
  {
    const g = new THREE.Group(); place(g, 2.48, 6.35); parent.add(g);
    cylMesh(0.21, 0.21, 0.028, M.walnut, 0, 0.5, 0, { parent: g, radial: 28 });
    cylMesh(0.018, 0.018, 0.48, M.blackMetal, 0, 0.25, 0, { parent: g, radial: 12 });
    cylMesh(0.14, 0.15, 0.02, M.blackMetal, 0, 0.01, 0, { parent: g, radial: 24 });
    const mug = new THREE.Group(); place(mug, 0.05, 0.03, 0.6, 0.515); g.add(mug);
    cylMesh(0.038, 0.033, 0.09, M.ceramicCream, 0, 0.045, 0, { parent: mug, radial: 18 });
    torusMesh(0.026, 0.007, M.ceramicCream, 0.045, 0.045, 0, { parent: mug, arc: Math.PI, rz: -Math.PI / 2, cast: false });
    addFlatBooks(g, -0.04, 0.515, -0.06, { n: 1, seed: 8 });
  }
  addFloorLamp(2.86, 5.92);
  addLight(2.86, 1.64, 5.92, 3.3, 0xffcf96, 6);

  // TV wall
  {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.035, 0.1, 0.035, M.blackMetal, sx * 1.1, 0.05, sz * 0.16, { parent: g });
    rboxMesh(2.4, 0.34, 0.42, 0.02, M.walnut, 0, 0.27, 0, { parent: g });
    boxMesh(2.42, 0.03, 0.44, M.darkWood, 0, 0.455, 0, { parent: g });
    for (const s of [-1, 1]) rboxMesh(1.14, 0.26, 0.016, 0.008, M.walnutDark, s * 0.585, 0.27, 0.214, { parent: g });
    boxMesh(0.012, 0.26, 0.02, M.blackMetal, 0, 0.27, 0.214, { parent: g, cast: false });
    parent.add(place(g, 7.69, 7.6, -Math.PI / 2));
  }
  boxMesh(0.05, 0.86, 1.52, M.blackMetal, 7.885, 1.56, 7.6, { parent });
  planeMesh(1.44, 0.78, M.screen, 7.858, 1.56, 7.6, { ry: -Math.PI / 2, cast: false, parent });
  // console top decor
  boxMesh(0.09, 0.055, 1.1, M.blackMetal, 7.66, 0.497, 7.6, { parent });
  addFlatBooks(parent, 7.68, 0.47, 6.72, { n: 3, seed: 4 });
  torusMesh(0.085, 0.028, M.brass, 7.66, 0.585, 7.05, { ry: Math.PI / 2, parent });
  parent.add(place(makePlant({ h: 0.58, potR: 0.055, potMat: M.potWhite, leafLen: 0.15, leafW: 0.07, count: 8, seed: 22, maxR: 0.16 }), 7.69, 8.45, 0, 0.47));

  // dining set
  {
    const t = new THREE.Group();
    rboxMesh(1.05, 0.055, 2.1, 0.025, M.walnut, 0, 0.76, 0, { parent: t });
    boxMesh(0.9, 0.07, 1.9, M.darkWood, 0, 0.708, 0, { parent: t });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.06, 0.73, 0.06, M.walnut, sx * 0.45, 0.365, sz * 0.95, { parent: t });
    // centerpiece
    const v = makeVase({ r: 0.075, h: 0.27, mat: M.ceramicCream }); v.position.set(0, 0.79, 0); t.add(v);
    const br = makeBranches({ n: 5, len: 0.44, spread: 0.28, leafLen: 0.12, leafW: 0.06, seed: 7, leafMats: [M.leafOlive, M.leaf2] }); br.position.set(0, 1.05, 0); t.add(br);
    for (const sz of [-0.62, 0.62]) {
      cylMesh(0.035, 0.04, 0.03, M.brass, 0, 0.802, sz, { parent: t, radial: 18 });
      cylMesh(0.022, 0.022, 0.16, M.ceramicCream, 0, 0.885, sz, { parent: t, radial: 14 });
    }
    latheMesh([[0.001, 0], [0.07, 0], [0.13, 0.045], [0.135, 0.06], [0.12, 0.06], [0.06, 0.02], [0.001, 0.02]], M.walnut, 24, { x: 0.0, y: 0.79, z: 0.38, parent: t });
    for (const [ox, oz] of [[0, 0], [0.045, 0.02], [-0.04, 0.03], [0.01, -0.045]]) sphMesh(0.042, ox === 0 ? M.S(0xe0912f, 0.6) : M.S(0xd8c04a, 0.6), ox, 0.885, 0.38 + oz, { parent: t, ws: 14, hs: 10 });
    parent.add(place(t, 3.55, 3.3));
  }
  for (const zz of [2.62, 3.3, 3.98]) {
    parent.add(place(makeChair({ fabric: M.boucle }), 2.76, zz, Math.PI / 2));
    parent.add(place(makeChair({ fabric: M.boucle }), 4.35, zz, -Math.PI / 2));
  }
  for (const zz of [2.72, 3.3, 3.88]) addPendant({ x: 3.55, z: zz, y: 1.95, r: 0.13 });
  addLight(3.55, 2.12, 3.3, 3.7, 0xffd6a0, 6.5);

  // sideboard with fluted front (west wall, under dining window)
  {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.035, 0.16, 0.035, M.blackMetal, sx * 1.18, 0.08, sz * 0.15, { parent: g });
    rboxMesh(2.6, 0.62, 0.42, 0.02, M.walnut, 0, 0.47, 0, { parent: g });
    boxMesh(2.64, 0.035, 0.45, M.darkWood, 0, 0.795, 0, { parent: g });
    for (let i = 0; i < 33; i++) {
      const x = -1.24 + i * 0.0775;
      cylMesh(0.027, 0.027, 0.58, M.oak, x, 0.47, 0.213, { parent: g, radial: 12, cast: false });
    }
    // top decor
    const v = makeVase({ r: 0.08, h: 0.34, mat: M.terracotta }); v.position.set(-0.86, 0.813, 0); g.add(v);
    const br = makeBranches({ n: 4, len: 0.42, spread: 0.24, leafLen: 0.11, leafW: 0.05, seed: 13, leafMats: [M.leafOlive] }); br.position.set(-0.86, 1.14, 0); g.add(br);
    addFlatBooks(g, 0.12, 0.813, 0, { n: 3, seed: 14, ry: Math.PI / 2 });
    latheMesh([[0.001, 0], [0.06, 0], [0.11, 0.04], [0.115, 0.055], [0.1, 0.055], [0.05, 0.02], [0.001, 0.02]], M.sageCeramic, 24, { x: 0.78, y: 0.813, z: 0, parent: g });
    parent.add(place(g, 0.5, 2.6, Math.PI / 2));
  }

  // (north wall of the first floor is fitted with white shelf racks + a gaming/PC corner in pc.js)

  // reading chair + side table (first floor reading corner, south-west by the floor lamp)
  parent.add(place(makeArmchair({ fabric: M.cream, accent: M.mustard, woodLegs: true }), 0.92, 4.58, 1.95, UY));
  {
    const g = new THREE.Group(); place(g, 1.82, 4.95, 0, UY); parent.add(g);
    cylMesh(0.2, 0.2, 0.026, M.walnut, 0, 0.5, 0, { parent: g, radial: 26 });
    cylMesh(0.016, 0.016, 0.48, M.blackMetal, 0, 0.25, 0, { parent: g, radial: 10 });
    cylMesh(0.13, 0.14, 0.02, M.blackMetal, 0, 0.01, 0, { parent: g, radial: 22 });
    addFlatBooks(g, 0.02, 0.513, 0.02, { n: 2, seed: 41 });
    const mug = new THREE.Group(); place(mug, -0.06, 0.11, 0.4, 0.513); g.add(mug);
    cylMesh(0.035, 0.03, 0.085, M.ceramicCream, 0, 0.043, 0, { parent: mug, radial: 16 });
  }

  // hall wall art + plants
  parent.add(place(makeArt(T.makeArt(101, ['#2f5a5e', '#c9963f', '#b4613f', '#e7dcc8', '#1f2d33']), 1.35, 1.0), 7.905, 4.35, -Math.PI / 2, 1.7));
  parent.add(place(makePlant({ h: 1.95, potR: 0.19, potMat: M.potClay, leafLen: 0.42, leafW: 0.2, count: 13, seed: 2, maxR: 0.42 }), 0.56, 10.34));
  parent.add(place(makePlant({ h: 1.8, potR: 0.18, potMat: M.potWhite, leafLen: 0.4, leafW: 0.19, count: 12, seed: 4, leafMats: [M.leaf1, M.leafOlive], maxR: 0.44 }), 0.58, 0.62));
  parent.add(place(makePlant({ h: 1.3, potR: 0.16, potMat: M.potDark, leafLen: 0.32, leafW: 0.15, count: 10, seed: 6, maxR: 0.38 }), 7.5, 5.55));
  // plant tucked under the high end of the staircase
  parent.add(place(makePlant({ h: 1.42, potR: 0.17, potMat: M.potCreamb, leafLen: 0.34, leafW: 0.16, count: 11, seed: 14, maxR: 0.36 }), 4.15, 0.62));

  // foyer: round jute rug, console + mirror
  mesh(new THREE.CircleGeometry(0.62, 48), M.rugJute, 3.5, 0.013, 9.95, { rx: -Math.PI / 2, cast: false, parent });
  {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.03, 0.28, 0.03, M.blackMetal, sx * 0.39, 0.14, sz * 0.12, { parent: g });
    rboxMesh(0.86, 0.48, 0.32, 0.02, M.walnut, 0, 0.52, 0, { parent: g });
    boxMesh(0.9, 0.03, 0.35, M.darkWood, 0, 0.775, 0, { parent: g });
    for (const s of [-1, 1]) {
      rboxMesh(0.405, 0.4, 0.016, 0.008, M.walnutDark, s * 0.21, 0.52, 0.165, { parent: g });
      sphMesh(0.015, M.brass, s * 0.035, 0.52, 0.182, { parent: g, ws: 12, hs: 8 });
    }
    const v = makeVase({ r: 0.065, h: 0.24, mat: M.ceramicCream }); v.position.set(-0.26, 0.79, 0.0); g.add(v);
    const br = makeBranches({ n: 5, len: 0.48, spread: 0.1, leafLen: 0.16, leafW: 0.035, seed: 17, leafMats: [M.leafOlive, M.leaf1], flowerMat: M.flowerWhite }); br.position.set(-0.26, 1.0, 0); g.add(br);
    addFlatBooks(g, 0.18, 0.79, 0, { n: 2, seed: 19 });
    parent.add(place(g, 4.45, 10.7, Math.PI));
  }
  parent.add(place(makeMirror(0.28), 4.45, 10.855, Math.PI, 1.75));

  // hall lights & curtains
  addFlush(4.55, 7.7);
  addLight(4.3, 2.3, 7.45, 7.4, 0xfff0dc, 11);
  addFlush(5.9, 2.05);
  addLight(5.9, 2.32, 2.15, 4.6, 0xfff0dc, 9);
  addCurtains(parent, M, { axis: 'z', at: 0, from: 1.8, to: 3.6, side: 1, mat: M.linenCream, top: 2.82, panelW: 0.4 });
  addCurtains(parent, M, { axis: 'z', at: 0, from: 6.3, to: 7.7, side: 1, mat: M.linenWhite, top: 2.84, panelW: 0.36 });
  addCurtains(parent, M, { axis: 'z', at: 0, from: 8.5, to: 9.9, side: 1, mat: M.linenWhite, top: 2.84, panelW: 0.36 });
  addCurtains(parent, M, { axis: 'x', at: 11, from: 5.0, to: 7.2, side: -1, mat: M.linenWhite, top: 2.84, panelW: 0.4 });

  /* ============================================================
     KITCHEN (x 8.07..15.88, z 0.12..3.53)
     ============================================================ */
  const backMat = (w, h) => M.S(0xffffff, 0.28, 0, { map: cloneTex(T.subway, w / 0.8, h / 0.4) });
  planeMesh(1.32, 0.64, backMat(1.32, 0.64), 9.92, 1.22, 0.126, { parent });
  planeMesh(2.44, 0.64, backMat(2.44, 0.64), 14.64, 1.22, 0.126, { parent });
  planeMesh(2.84, 0.14, backMat(2.84, 0.14), 12.0, 0.975, 0.126, { parent });
  planeMesh(2.70, 0.64, backMat(2.70, 0.64), 15.868, 1.22, 2.09, { ry: -Math.PI / 2, parent });

  // base cabinets — north run
  boxMesh(6.6, 0.1, 0.52, M.blackMetal, 13.56, 0.05, 0.39, { parent });
  boxMesh(6.6, 0.76, 0.54, M.oakBody, 13.56, 0.48, 0.41, { parent });
  boxMesh(6.64, 0.05, 0.62, M.quartz, 13.565, 0.885, 0.43, { parent });
  for (let i = 0; i < 10; i++) {
    const cx = 9.26 + 0.66 * (i + 0.5);
    boxMesh(0.644, 0.19, 0.02, M.oak, cx, 0.745, 0.69, { parent });
    boxMesh(0.644, 0.47, 0.02, M.oak, cx, 0.365, 0.69, { parent });
    boxMesh(0.17, 0.014, 0.022, M.brass, cx, 0.775, 0.712, { parent, cast: false });
    boxMesh(0.014, 0.14, 0.022, M.brass, cx + 0.22, 0.56, 0.712, { parent, cast: false });
  }

  // base cabinets — east run
  boxMesh(0.5, 0.1, 2.6, M.blackMetal, 15.6, 0.05, 2.09, { parent });
  boxMesh(0.56, 0.76, 2.66, M.oakBody, 15.58, 0.48, 2.09, { parent });
  boxMesh(0.64, 0.05, 2.7, M.quartz, 15.56, 0.885, 2.09, { parent });
  for (const [zc, w] of [[1.27, 0.98], [2.92, 0.96]]) {
    boxMesh(0.02, 0.19, w, M.oak, 15.289, 0.745, zc, { parent });
    boxMesh(0.02, 0.47, w, M.oak, 15.289, 0.365, zc, { parent });
    boxMesh(0.022, 0.014, 0.17, M.brass, 15.268, 0.775, zc, { parent, cast: false });
    boxMesh(0.022, 0.14, 0.014, M.brass, 15.268, 0.56, zc + (zc < 2 ? 0.36 : -0.36), { parent, cast: false });
  }
  // oven + control strip
  boxMesh(0.022, 0.6, 0.62, M.blackGloss, 15.288, 0.47, 2.1, { parent });
  cylMesh(0.013, 0.013, 0.54, M.steel, 15.245, 0.72, 2.1, { parent, rx: Math.PI / 2, radial: 12 });
  boxMesh(0.022, 0.085, 0.62, M.steelDark, 15.288, 0.82, 2.1, { parent });
  for (const zz of [1.9, 2.1, 2.3]) cylMesh(0.022, 0.022, 0.02, M.blackMetal, 15.27, 0.82, zz, { parent, rz: Math.PI / 2, radial: 16 });

  // upper cabinets (sage)
  function upperNorth(x0, x1, doors) {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    boxMesh(w, 0.75, 0.35, M.sageCab, cx, 1.925, 0.305, { parent });
    const step = w / doors;
    for (let i = 0; i < doors; i++) {
      const dx = x0 + step * (i + 0.5);
      rboxMesh(step - 0.025, 0.715, 0.02, 0.008, M.sageCab, dx, 1.925, 0.49, { parent });
      sphMesh(0.017, M.brass, dx, 1.61, 0.512, { parent, ws: 14, hs: 10 });
    }
  }
  upperNorth(9.3, 10.56, 2);
  upperNorth(13.44, 15.5, 3);
  function upperEast(z0, z1, doors) {
    const w = z1 - z0, cz = (z0 + z1) / 2;
    boxMesh(0.35, 0.75, w, M.sageCab, 15.705, 1.925, cz, { parent });
    const step = w / doors;
    for (let i = 0; i < doors; i++) {
      const dz = z0 + step * (i + 0.5);
      rboxMesh(0.02, 0.715, step - 0.025, 0.008, M.sageCab, 15.519, 1.925, dz, { parent });
      sphMesh(0.017, M.brass, 15.497, 1.61, dz, { parent, ws: 14, hs: 10 });
    }
  }
  upperEast(0.76, 1.74, 2);
  upperEast(2.46, 3.34, 2);

  // hood + cooktop
  boxMesh(0.56, 0.06, 0.62, M.steel, 15.6, 1.68, 2.1, { parent });
  boxMesh(0.42, 0.025, 0.5, M.blackMetal, 15.6, 1.645, 2.1, { parent });
  boxMesh(0.26, 1.27, 0.28, M.steel, 15.74, 2.345, 2.1, { parent });
  boxMesh(0.5, 0.012, 0.56, M.blackGloss, 15.56, 0.917, 2.1, { parent });
  for (const [bx, bz, br] of [[15.46, 1.92, 0.075], [15.66, 1.92, 0.065], [15.46, 2.28, 0.065], [15.66, 2.28, 0.085]]) {
    cylMesh(br, br, 0.004, M.hobRing, bx, 0.926, bz, { parent, radial: 24, cast: false });
  }
  // LED strips
  for (const [x, z, w, d] of [[9.93, 0.36, 1.18, 0.025], [14.47, 0.36, 1.96, 0.025], [15.62, 1.25, 0.025, 0.9], [15.62, 2.9, 0.025, 0.8]]) {
    boxMesh(w, 0.012, d, M.ledStrip, x, 1.542, z, { parent, cast: false });
  }

  // sink + faucet
  boxMesh(0.76, 0.012, 0.44, M.steelDark, 12.0, 0.916, 0.43, { parent });
  boxMesh(0.66, 0.008, 0.34, M.S(0x2f3438, 0.25, 0.85), 12.0, 0.925, 0.43, { parent, cast: false });
  cylMesh(0.05, 0.055, 0.018, M.brass, 12.0, 0.923, 0.25, { parent, radial: 18 });
  cylMesh(0.015, 0.015, 0.3, M.brass, 12.0, 1.075, 0.25, { parent, radial: 12 });
  cylBetween(V(12.0, 1.215, 0.25), V(12.0, 1.215, 0.45), 0.015, M.brass, parent, 12);
  cylBetween(V(12.0, 1.215, 0.45), V(12.0, 1.15, 0.45), 0.015, M.brass, parent, 12);
  // dish soap
  cylMesh(0.03, 0.032, 0.16, M.amberMat || M.terracotta, 12.32, 0.998, 0.27, { parent, radial: 16 });
  cylMesh(0.008, 0.008, 0.06, M.brass, 12.32, 1.1, 0.27, { parent, radial: 8 });
  parent.add(place(makePlant({ h: 0.24, potR: 0.045, potMat: M.potWhite, leafLen: 0.11, leafW: 0.05, count: 7, seed: 28, maxR: 0.13 }), 12.72, 0.36, 0, 0.91));
  parent.add(place(makePlant({ h: 0.26, potR: 0.05, potMat: M.potClay, leafLen: 0.12, leafW: 0.055, count: 7, seed: 29, maxR: 0.14 }), 11.2, 0.36, 0, 0.91));

  // fridge
  rboxMesh(0.88, 1.94, 0.7, 0.028, M.steel, 8.78, 1.01, 0.55, { parent });
  rboxMesh(0.42, 1.12, 0.03, 0.014, M.steel, 8.56, 1.38, 0.9, { parent });
  rboxMesh(0.42, 1.12, 0.03, 0.014, M.steel, 9.0, 1.38, 0.9, { parent });
  rboxMesh(0.84, 0.68, 0.03, 0.014, M.steel, 8.78, 0.43, 0.9, { parent });
  for (const hx of [8.755, 8.805]) cylMesh(0.013, 0.013, 0.5, M.blackMetal, hx, 1.36, 0.935, { parent, radial: 10 });
  cylMesh(0.013, 0.013, 0.5, M.blackMetal, 8.78, 0.69, 0.935, { parent, rz: Math.PI / 2, radial: 10 });
  // kettle
  {
    const g = new THREE.Group(); place(g, 9.62, 0.42, 0, 0.91); parent.add(g);
    latheMesh([[0.001, 0], [0.085, 0], [0.09, 0.03], [0.085, 0.14], [0.06, 0.17], [0.03, 0.18], [0.001, 0.18]], M.blackMetal, 24, { parent: g });
    sphMesh(0.02, M.brass, 0, 0.195, 0, { parent: g, ws: 12, hs: 8 });
    torusMesh(0.075, 0.011, M.brass, 0, 0.135, -0.035, { parent: g, arc: Math.PI, rz: Math.PI / 2, cast: false });
  }

  // island
  boxMesh(2.15, 0.1, 0.72, M.blackMetal, 12.775, 0.05, 2.12, { parent });
  boxMesh(2.25, 0.76, 0.8, M.oakBody, 12.775, 0.48, 2.12, { parent });
  boxMesh(2.45, 0.06, 1.18, M.quartz, 12.775, 0.89, 2.21, { parent });
  for (let i = 0; i < 4; i++) {
    const cx = 11.65 + 0.5625 * (i + 0.5);
    rboxMesh(0.54, 0.68, 0.02, 0.008, M.oak, cx, 0.48, 2.535, { parent });
    boxMesh(0.17, 0.014, 0.022, M.brass, cx, 0.74, 2.557, { parent, cast: false });
  }
  // island decor: fruit bowl
  latheMesh([[0.001, 0], [0.07, 0], [0.15, 0.05], [0.165, 0.075], [0.155, 0.075], [0.14, 0.052], [0.06, 0.022], [0.001, 0.022]], M.walnut, 28, { x: 12.15, y: 0.92, z: 2.12, parent });
  for (const [ox, oy, oz, col] of [[0, 0.055, 0, 0xe0912f], [0.07, 0.045, 0.03, 0xd9c24c], [-0.065, 0.045, 0.02, 0xc9553d], [0.02, 0.045, -0.065, 0xd9c24c], [-0.025, 0.09, 0.0, 0xe0912f]]) {
    sphMesh(0.044, M.S(col, 0.6), 12.15 + ox, 0.92 + 0.028 + oy, 2.12 + oz, { parent, ws: 14, hs: 10 });
  }
  // flowers vase
  {
    const g = new THREE.Group(); place(g, 13.46, 2.06, 0, 0.92); parent.add(g);
    latheMesh([[0.001, 0], [0.055, 0], [0.075, 0.06], [0.065, 0.14], [0.042, 0.2], [0.05, 0.24], [0.042, 0.24], [0.03, 0.2], [0.001, 0.2]], M.ceramicCream, 24, { parent: g });
    const br = makeBranches({ n: 4, len: 0.3, spread: 0.18, leafLen: 0.1, leafW: 0.045, seed: 44, leafMats: [M.leafOlive, M.leaf2], flowerMat: M.flowerPink }); br.position.set(0, 0.23, 0); g.add(br);
  }
  // cutting board + bread
  {
    const g = new THREE.Group(); place(g, 12.82, 2.38, 0.18, 0.92); parent.add(g);
    rboxMesh(0.36, 0.02, 0.24, 0.01, M.walnut, 0, 0.012, 0, { parent: g });
    const loaf = sphMesh(0.06, M.S(0xc98f4e, 0.8), 0, 0.07, 0.01, { parent: g, ws: 16, hs: 12, rz: 0.25 });
    loaf.scale.set(2.1, 0.85, 1.0);
  }
  // canisters (north counter right)
  for (const [cx, hh, mat] of [[14.22, 0.15, M.ceramicCream], [14.39, 0.18, M.terracotta], [14.56, 0.21, M.sageCeramic]]) {
    cylMesh(0.052, 0.052, hh, mat, cx, 0.91 + hh / 2, 0.37, { parent, radial: 22 });
    cylMesh(0.055, 0.055, 0.02, M.walnut, cx, 0.91 + hh + 0.01, 0.37, { parent, radial: 22 });
  }
  // cutting board leaning + tea towel on oven handle
  boxMesh(0.34, 0.4, 0.025, M.walnut, 15.02, 1.1, 0.17, { parent, rx: -0.14 });
  boxMesh(0.035, 0.3, 0.2, M.rust, 15.212, 0.57, 1.98, { parent, cast: false });

  // stools
  for (const sx of [12.15, 12.775, 13.4]) {
    const st = makeStool({ fabric: M.boucle, h: 0.66 });
    place(st, sx, 3.1, Math.PI);
    parent.add(st);
  }
  // pendants + lights
  for (const sx of [12.15, 12.775, 13.4]) addPendant({ x: sx, z: 2.15, y: 1.92, r: 0.115 });
  // south wall dressing: framed print + floating oak shelf with tableware
  parent.add(place(makeArt(T.makeArt(303, ['#5f7d68', '#d9a441', '#c9614a', '#e9dfcf', '#2e4a45']), 0.62, 0.84), 11.72, 3.512, Math.PI, 1.64));
  boxMesh(1.28, 0.045, 0.22, M.oak, 14.35, 1.42, 3.41, { parent });
  boxMesh(0.04, 0.16, 0.04, M.blackMetal, 13.82, 1.34, 3.44, { parent, cast: false });
  boxMesh(0.04, 0.16, 0.04, M.blackMetal, 14.88, 1.34, 3.44, { parent, cast: false });
  cylMesh(0.07, 0.07, 0.2, M.ceramicCream, 13.9, 1.545, 3.41, { parent, radial: 18 });
  cylMesh(0.055, 0.06, 0.14, M.terracotta, 14.09, 1.515, 3.41, { parent, radial: 18 });
  cylMesh(0.05, 0.05, 0.11, M.sageCeramic, 14.24, 1.5, 3.41, { parent, radial: 18 });
  cylMesh(0.13, 0.13, 0.012, M.ceramic, 14.62, 1.565, 3.43, { parent, rz: Math.PI / 2 - 0.18, radial: 24 });
  for (let i = 0; i < 3; i++) boxMesh(0.035, 0.2 - i * 0.02, 0.15, [M.rust, M.sage, M.mustard][i], 14.83 + i * 0.04, 1.545 - i * 0.01, 3.41, { parent, cast: false });
  addLight(12.78, 2.08, 2.2, 4.4, 0xffd6a0, 7);
  addFlush(11.9, 1.55);
  addLight(11.9, 2.32, 1.85, 7.6, 0xfff0dc, 10);

  /* ============================================================
     MASTER BEDROOM (x 8.07..15.88, z 3.67..7.33)
     ============================================================ */
  boxMesh(5.52, 3.0, 0.016, M.accentTeal, 13.12, 1.5, 3.682, { parent });
  parent.add(place(makeBed({ w: 1.8, len: 2.05, headMat: M.mustard, frameMat: M.woolGrey, duvetMat: M.duvet, throwMat: M.sofaTeal, pillowA: M.rust, pillowB: M.cream }), 12.15, 3.7, 0));

  for (const nx of [10.64, 13.66]) {
    const ns = makeNightstand({ mat: M.walnut });
    const lamp = makeTableLamp(0.88); lamp.position.set(0, 0.51, 0); ns.add(lamp);
    parent.add(place(ns, nx, 4.05, 0));
  }
  addLight(10.64, 1.03, 4.03, 1.9, 0xffc17d, 4.5);
  addLight(13.66, 1.03, 4.03, 1.9, 0xffc17d, 4.5);

  planeMesh(3.4, 2.6, M.rugMaster, 12.45, 0.011, 5.25, { rx: -Math.PI / 2, cast: false, parent });

  parent.add(place(makeWardrobe({ w: 3.9, h: 2.35, d: 0.6, doors: 4, mat: M.oak }), 11.35, 7.02, Math.PI));

  // dresser + mirror
  {
    const dg = makeDresser({ w: 2.0, h: 0.78, d: 0.44 });
    // top decor (local coords, front +Z)
    const tray = new THREE.Group(); tray.position.set(-0.5, 0.797, 0); dg.add(tray);
    rboxMesh(0.34, 0.02, 0.2, 0.01, M.brass, 0, 0.01, 0, { parent: tray });
    for (const [bx, bz, bh, bm] of [[-0.1, 0.02, 0.09, M.ceramicCream], [0.0, -0.03, 0.12, M.glassBottle || M.S(0xd9c9a8, 0.2, 0)], [0.09, 0.03, 0.075, M.terracotta]]) {
      cylMesh(0.025, 0.028, bh, bm, bx, 0.02 + bh / 2, bz, { parent: tray, radial: 14 });
      cylMesh(0.014, 0.016, 0.025, M.brass, bx, 0.02 + bh + 0.012, bz, { parent: tray, radial: 12 });
    }
    const v = makeVase({ r: 0.065, h: 0.22, mat: M.ceramicCream }); v.position.set(0.45, 0.797, -0.02); dg.add(v);
    const br = makeBranches({ n: 4, len: 0.32, spread: 0.09, leafLen: 0.1, leafW: 0.05, seed: 47, leafMats: [M.leafOlive, M.leaf2], flowerMat: M.flowerPink }); br.position.set(0.45, 1.01, -0.02); dg.add(br);
    addFlatBooks(dg, 0.78, 0.797, 0.0, { n: 2, seed: 48, ry: Math.PI / 2 });
    parent.add(place(dg, 14.65, 7.11, Math.PI));
  }
  parent.add(place(makeMirror(0.38), 14.65, 7.325, Math.PI, 1.66));

  // accent armchair + plant
  parent.add(place(makeArmchair({ fabric: M.fabGrey, accent: M.mustard }), 15.0, 5.82, -1.05));
  parent.add(place(makePlant({ h: 1.15, potR: 0.13, potH: 0.32, potMat: M.potWhite, leafLen: 0.55, leafW: 0.075, count: 12, seed: 51, droop: 0.2, maxR: 0.42 }), 15.42, 4.82));

  addFlush(12.15, 5.35);
  addLight(12.15, 2.32, 5.3, 6.9, 0xfff0dc, 10);
  addCurtains(parent, M, { axis: 'z', at: 16, from: 4.3, to: 6.5, side: -1, mat: M.fabGrey, top: 2.84, panelW: 0.42 });

  /* ============================================================
     BEDROOM 2 (x 8.07..15.88, z 7.47..10.88)
     ============================================================ */
  boxMesh(4.23, 3.0, 0.016, M.accentBlush, 10.185, 1.5, 10.87, { parent });
  parent.add(place(makeBed({ w: 1.8, len: 2.05, headMat: M.fabSage, frameMat: M.woolGrey, duvetMat: M.duvet, throwMat: M.rust, pillowA: M.fabSage, pillowB: M.cream }), 10.5, 10.875, Math.PI));

  for (const nx of [9.22, 11.78]) {
    const ns = makeNightstand({ mat: M.oakBody });
    const lamp = makeTableLamp(0.78); lamp.position.set(0, 0.51, 0); ns.add(lamp);
    parent.add(place(ns, nx, 10.53, Math.PI));
  }
  addLight(9.22, 0.97, 10.5, 1.45, 0xffc17d, 4);
  addLight(11.78, 0.97, 10.5, 1.45, 0xffc17d, 4);

  planeMesh(2.9, 2.35, M.rugBed2, 10.8, 0.011, 9.5, { rx: -Math.PI / 2, cast: false, parent });

  parent.add(place(makeWardrobe({ w: 3.4, h: 2.3, d: 0.6, doors: 3, mat: M.oak }), 10.65, 7.77, 0));

  // study desk
  {
    boxMesh(1.4, 0.045, 0.46, M.walnut, 13.42, 0.745, 10.51, { parent });
    for (const sx of [12.76, 14.08]) boxMesh(0.035, 0.745, 0.42, M.blackMetal, sx, 0.3725, 10.51, { parent });
    rboxMesh(0.46, 0.1, 0.34, 0.015, M.walnut, 13.42, 0.67, 10.54, { parent });
    // laptop
    rboxMesh(0.32, 0.014, 0.22, 0.006, M.steel, 13.24, 0.775, 10.55, { parent });
    const scr = new THREE.Group(); scr.position.set(13.24, 0.785, 10.44); scr.rotation.x = -0.28; parent.add(scr);
    rboxMesh(0.32, 0.21, 0.012, 0.005, M.steel, 0, 0.1, 0, { parent: scr });
    planeMesh(0.29, 0.18, M.screen, 0, 0.1, 0.008, { parent: scr, cast: false });
    // desk lamp
    const dl = new THREE.Group(); place(dl, 14.02, 10.56, 0, 0.768); parent.add(dl);
    cylMesh(0.06, 0.065, 0.016, M.brass, 0, 0.008, 0, { parent: dl, radial: 20 });
    cylBetween(V(0, 0.016, 0), V(0.02, 0.3, -0.03), 0.008, M.brass, dl, 8);
    cylBetween(V(0.02, 0.3, -0.03), V(-0.08, 0.34, 0.08), 0.008, M.brass, dl, 8);
    cylMesh(0.055, 0.075, 0.09, M.brass, -0.09, 0.32, 0.09, { parent: dl, radial: 20, rx: 0.5 });
    sphMesh(0.022, M.globeOn, -0.088, 0.3, 0.088, { parent: dl, cast: false });
    // books + pen cup
    addFlatBooks(parent, 13.74, 0.768, 10.62, { n: 2, seed: 53 });
    cylMesh(0.04, 0.04, 0.1, M.sageCeramic, 14.11, 0.818, 10.32, { parent, radial: 18 });
    for (const [px, pz] of [[0.015, 0.01], [-0.015, 0.012], [0.0, -0.018]]) {
      cylBetween(V(14.11 + px, 0.83, 10.32 + pz), V(14.11 + px * 2, 0.96, 10.32 + pz * 2), 0.004, px > 0 ? M.terracotta : M.walnut, parent, 6);
    }
  }
  parent.add(place(makeChair({ fabric: M.fabSage }), 13.35, 9.92, 0));

  parent.add(place(makePlant({ h: 1.56, potR: 0.17, potMat: M.potCreamb, leafLen: 0.36, leafW: 0.17, count: 11, seed: 57, maxR: 0.42 }), 15.42, 10.4));
  parent.add(place(makeArt(T.makeArt(202, ['#7d9179', '#cf8f7a', '#2f4b45', '#e9dfd0']), 0.5, 0.68), 8.085, 8.55, Math.PI / 2, 1.62));

  addFlush(11.6, 9.1);
  addLight(11.6, 2.32, 9.15, 6.4, 0xfff0dc, 9.5);
  addCurtains(parent, M, { axis: 'x', at: 11, from: 12.7, to: 14.5, side: -1, mat: M.fabSage, top: 2.84, panelW: 0.36 });

  /* ============================================================
     MASTER BATH (x 8.07..10.24, z 3.67..5.64)
     ============================================================ */
  // floor tile overlay already placed by shell. wall tiles:
  planeMesh(2.17, 2.4, tileMatBath(2.17, 2.4), 9.155, 1.207, 3.674, { parent });
  planeMesh(1.97, 2.4, tileMatBath(1.97, 2.4), 8.073, 1.207, 4.655, { ry: Math.PI / 2, parent });
  planeMesh(2.17, 2.4, tileMatBath(2.17, 2.4), 9.155, 1.207, 5.638, { ry: Math.PI, parent });
  planeMesh(1.06, 2.4, tileMatBath(1.06, 2.4), 10.238, 1.207, 4.2, { ry: -Math.PI / 2, parent });
  boxMesh(0.16, 0.024, 0.78, M.quartz, 10.3, 0.012, 5.125, { parent });
  parent.add(place(makeVanity(1.2), 8.86, 3.695, 0));
  parent.add(place(makeMirror(0.36), 8.86, 3.682, 0, 1.64));
  boxMesh(0.72, 0.025, 0.04, M.ledStrip, 8.86, 2.16, 3.7, { parent, cast: false });
  parent.add(place(makeWC(), 8.075, 4.42, Math.PI / 2));
  // shower
  boxMesh(0.012, 2.0, 0.52, M.glassShower, 9.34, 1.02, 4.9, { parent, cast: false });
  boxMesh(0.024, 0.024, 0.55, M.chrome, 9.34, 2.03, 4.9, { parent, cast: false });
  boxMesh(0.032, 0.012, 0.52, M.chrome, 9.34, 0.014, 4.9, { parent, cast: false });
  addShowerSet(8.72, 5.632, 0, -1, { len: 0.22, y: 2.08, mixY: 1.12 });
  boxMesh(0.6, 0.006, 0.045, M.steelDark, 8.7, 0.014, 5.49, { parent, cast: false });
  {
    const g = new THREE.Group(); place(g, 8.28, 5.5, 0, 0.0); parent.add(g);
    boxMesh(0.05, 0.44, 0.05, M.walnut, -0.12, 0.22, 0, { parent: g });
    boxMesh(0.05, 0.44, 0.05, M.walnut, 0.12, 0.22, 0, { parent: g });
    boxMesh(0.34, 0.035, 0.22, M.oak, 0, 0.44, 0, { parent: g });
    for (const [bx, bh, bm] of [[-0.09, 0.15, M.sageCeramic], [0.0, 0.19, M.terracotta], [0.09, 0.13, M.ceramic]]) {
      cylMesh(0.028, 0.03, bh, bm, bx, 0.457 + bh / 2, 0.0, { parent: g, radial: 16 });
      cylMesh(0.012, 0.014, 0.025, M.brass, bx, 0.457 + bh + 0.012, 0, { parent: g, radial: 10 });
    }
  }
  // towel ring + towel + paper
  torusMesh(0.085, 0.012, M.chrome, 10.215, 1.33, 4.3, { ry: Math.PI / 2, parent });
  boxMesh(0.03, 0.44, 0.24, M.linenWhite, 10.195, 1.09, 4.3, { parent, cast: false });
  cylMesh(0.05, 0.05, 0.1, M.ceramicCream, 10.17, 0.78, 4.52, { rz: Math.PI / 2, parent, radial: 18 });
  addFlush(9.15, 4.62);
  addLight(9.15, 2.34, 4.62, 3.2, 0xfff0dc, 5.5);

  /* ============================================================
     BATH 2 (x 13.66..15.88, z 7.47..9.54)
     ============================================================ */
  planeMesh(2.22, 2.4, tileMatBath(2.22, 2.4), 14.77, 1.207, 7.474, { parent });
  // east wall tiles split around the high window (z 8.95..9.42, y 1.35..2.20)
  planeMesh(2.07, 1.35, tileMatBath(2.07, 1.35), 15.878, 0.675, 8.505, { ry: -Math.PI / 2, parent });
  planeMesh(2.07, 0.2, tileMatBath(2.07, 0.2), 15.878, 2.3, 8.505, { ry: -Math.PI / 2, parent });
  planeMesh(1.48, 0.85, tileMatBath(1.48, 0.85), 15.878, 1.775, 8.21, { ry: -Math.PI / 2, parent });
  planeMesh(0.12, 0.85, tileMatBath(0.12, 0.85), 15.878, 1.775, 9.48, { ry: -Math.PI / 2, parent });
  planeMesh(2.34, 2.4, tileMatBath(2.34, 2.4), 14.83, 1.207, 9.538, { ry: Math.PI, parent });
  planeMesh(0.57, 2.4, tileMatBath(0.57, 2.4), 13.662, 1.207, 7.755, { ry: Math.PI / 2, parent });
  boxMesh(0.16, 0.024, 0.8, M.quartz, 13.6, 0.012, 8.425, { parent });
  parent.add(place(makeVanity(1.2), 15.16, 7.495, 0));
  parent.add(place(makeMirror(0.36), 15.16, 7.482, 0, 1.64));
  boxMesh(0.72, 0.025, 0.04, M.ledStrip, 15.16, 2.16, 7.5, { parent, cast: false });
  parent.add(place(makeWC(), 15.875, 8.38, -Math.PI / 2));
  // shower
  boxMesh(0.012, 2.0, 0.74, M.glassShower, 14.64, 1.02, 9.17, { parent, cast: false });
  boxMesh(0.7, 2.0, 0.012, M.glassShower, 14.99, 1.02, 8.82, { parent, cast: false });
  boxMesh(0.024, 0.024, 0.76, M.chrome, 14.64, 2.03, 9.17, { parent, cast: false });
  boxMesh(0.72, 0.024, 0.024, M.chrome, 14.99, 2.03, 8.82, { parent, cast: false });
  addShowerSet(15.25, 9.532, 0, -1, { len: 0.22, y: 2.08, mixY: 1.12 });
  boxMesh(0.5, 0.006, 0.045, M.steelDark, 15.3, 0.014, 9.44, { parent, cast: false });
  {
    const g = new THREE.Group(); place(g, 15.62, 9.38, 0, 0.0); parent.add(g);
    boxMesh(0.3, 0.035, 0.2, M.oak, 0, 0.44, 0, { parent: g });
    for (const [ox, oz] of [[-0.1, 0], [0.1, 0], [0, 0.08]]) boxMesh(0.035, 0.44, 0.035, M.walnut, ox, 0.22, oz, { parent: g });
    for (const [bx, bz, bh, bm] of [[-0.08, -0.02, 0.14, M.sageCeramic], [0.02, 0.03, 0.18, M.terracotta], [0.09, -0.03, 0.12, M.ceramic]]) {
      cylMesh(0.026, 0.028, bh, bm, bx, 0.457 + bh / 2, bz, { parent: g, radial: 14 });
    }
  }
  torusMesh(0.085, 0.012, M.chrome, 13.705, 1.33, 7.78, { ry: Math.PI / 2, parent });
  boxMesh(0.03, 0.42, 0.22, M.linenWhite, 13.725, 1.1, 7.78, { parent, cast: false });
  addFlush(14.77, 8.5);
  addLight(14.77, 2.34, 8.5, 3.2, 0xfff0dc, 5.5);

  /* ============================================================
     FIRST FLOOR — GUEST LOUNGE + BALCONY
     ============================================================ */
  // lounge rug
  planeMesh(2.7, 3.1, M.rugMaster, 1.9, UY + 0.012, 3.65, { rx: -Math.PI / 2, cast: false, parent });

  // media console (west wall) + wall-mounted TV
  {
    const g = new THREE.Group(); place(g, 0.36, 3.65, Math.PI / 2, UY); parent.add(g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.035, 0.12, 0.035, M.blackMetal, sx * 0.86, 0.06, sz * 0.16, { parent: g });
    rboxMesh(1.84, 0.34, 0.4, 0.02, M.walnut, 0, 0.29, 0, { parent: g });
    boxMesh(1.86, 0.03, 0.42, M.darkWood, 0, 0.475, 0, { parent: g });
    for (const s of [-1, 1]) {
      rboxMesh(0.86, 0.26, 0.016, 0.008, M.walnutDark, s * 0.445, 0.29, 0.204, { parent: g });
      boxMesh(0.012, 0.26, 0.02, M.blackMetal, s * 0.02, 0.29, 0.204, { parent: g, cast: false });
      boxMesh(0.14, 0.014, 0.022, M.brass, s * 0.36, 0.36, 0.218, { parent: g, cast: false });
    }
    addFlatBooks(g, -0.55, 0.49, 0.0, { n: 3, seed: 67 });
    const v = makeVase({ r: 0.07, h: 0.24, mat: M.terracotta }); v.position.set(0.55, 0.49, 0.0); g.add(v);
    const br = makeBranches({ n: 4, len: 0.34, spread: 0.16, leafLen: 0.1, leafW: 0.05, seed: 68, leafMats: [M.leafOlive], flowerMat: M.flowerWhite }); br.position.set(0.55, 0.72, 0); g.add(br);
    const pl = makePlant({ h: 0.42, potR: 0.07, potMat: M.potWhite, leafLen: 0.16, leafW: 0.075, count: 8, seed: 66, maxR: 0.18 }); pl.position.set(-0.12, 0.49, 0.02); g.add(pl);
  }
  boxMesh(0.05, 0.82, 1.42, M.blackMetal, 0.155, UY + 1.55, 3.65, { parent });
  planeMesh(1.36, 0.76, M.screen, 0.183, UY + 1.55, 3.65, { ry: Math.PI / 2, cast: false, parent });
  boxMesh(0.09, 0.045, 0.5, M.blackMetal, 0.3, UY + 1.08, 3.65, { parent });

  // lounge sofa facing TV, coffee table, armchair by the glazing
  parent.add(place(makeSofa({ w: 1.96, d: 0.92, fabric: M.fabSage, accentA: M.rust, accentB: M.cream }), 2.72, 3.65, -Math.PI / 2, UY));
  {
    const g = new THREE.Group(); place(g, 1.74, 3.65, Math.PI / 2, UY); parent.add(g);
    rboxMesh(0.95, 0.04, 0.52, 0.02, M.oak, 0, 0.42, 0, { parent: g });
    rboxMesh(0.8, 0.025, 0.42, 0.012, M.walnut, 0, 0.15, 0, { parent: g });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.03, 0.4, 0.03, M.blackMetal, sx * 0.43, 0.2, sz * 0.21, { parent: g });
    addFlatBooks(g, -0.2, 0.44, 0.02, { n: 2, seed: 69 });
    latheMesh([[0.001, 0], [0.06, 0], [0.12, 0.04], [0.125, 0.06], [0.11, 0.06], [0.05, 0.02], [0.001, 0.02]], M.ceramicCream, 24, { x: 0.18, y: 0.44, z: 0, parent: g });
    cylMesh(0.035, 0.035, 0.07, M.sageCeramic, 0.32, 0.475, -0.06, { parent: g, radial: 16 });
  }
  parent.add(place(makeArmchair({ fabric: M.cream, accent: M.rust, woodLegs: true }), 4.76, 4.96, -2.35, UY));
  {
    const fl = addFloorLamp(0.58, 5.52); place(fl, 0.58, 5.52, 0, UY);
    parent.add(place(makePlant({ h: 1.68, potR: 0.18, potMat: M.potCreamb, leafLen: 0.36, leafW: 0.17, count: 12, seed: 71, maxR: 0.4 }), 5.82, 5.74, 0, UY));
  }

  // bedroom zone (east wall)
  planeMesh(2.3, 1.9, M.rugBed2, 6.5, UY + 0.008, 4.65, { rx: -Math.PI / 2, cast: false, parent });
  parent.add(place(makeWardrobe({ w: 1.7, h: 2.3, d: 0.6, doors: 3, mat: M.oak }), 7.57, 2.46, -Math.PI / 2, UY));
  parent.add(place(makeBed({ w: 1.5, len: 2.0, headMat: M.mustard, frameMat: M.woolGrey, duvetMat: M.duvetSage, throwMat: M.mustard, pillowA: M.rust, pillowB: M.cream }), 7.86, 4.65, -Math.PI / 2, UY));
  {
    const ns = makeNightstand({ mat: M.walnut });
    const lamp = makeTableLamp(0.78); lamp.position.set(0, 0.51, 0); ns.add(lamp);
    parent.add(place(ns, 7.6, 3.62, -Math.PI / 2, UY));
  }
  // gallery wall above the bed — set of 3 small aesthetic frames: Kohli in ODI, Test & IPL
  {
    const gx = 7.88, gy = UY + 1.76, gz = 4.65, gap = 0.09;
    const prints = [M.posterODI, M.posterTest, M.posterIPL];
    const artW = 0.285, artH = 0.38;
    const matOW = 0.365, matOH = 0.46, matIW = 0.315, matIH = 0.41;
    const fOW = 0.401, fOH = 0.496, bar = 0.02, fD = 0.036;
    for (let i = 0; i < 3; i++) {
      const cz = gz + (i - 1) * (fOW + gap);
      // warm walnut frame
      const fx = gx - fD / 2;
      boxMesh(fD, fOH, bar, M.walnut, fx, gy, cz - (fOW - bar) / 2, { parent });
      boxMesh(fD, fOH, bar, M.walnut, fx, gy, cz + (fOW - bar) / 2, { parent });
      boxMesh(fD, bar, fOW - bar * 2, M.walnut, fx, gy + (fOH - bar) / 2, cz, { parent });
      boxMesh(fD, bar, fOW - bar * 2, M.walnut, fx, gy - (fOH - bar) / 2, cz, { parent });
      // slim brass inlay line on the frame face
      const bx = gx - fD - 0.0015;
      boxMesh(0.003, fOH - 0.024, 0.005, M.brass, bx, gy, cz - (fOW / 2 - 0.011), { parent, cast: false });
      boxMesh(0.003, fOH - 0.024, 0.005, M.brass, bx, gy, cz + (fOW / 2 - 0.011), { parent, cast: false });
      boxMesh(0.003, 0.005, fOW - 0.03, M.brass, bx, gy + (fOH / 2 - 0.011), cz, { parent, cast: false });
      boxMesh(0.003, 0.005, fOW - 0.03, M.brass, bx, gy - (fOH / 2 - 0.011), cz, { parent, cast: false });
      // double mat — cream outer, white inner
      boxMesh(0.008, matOH, matOW, M.linenCream, gx - 0.011, gy, cz, { parent, cast: false });
      boxMesh(0.004, matIH, matIW, M.trim, gx - 0.017, gy, cz, { parent, cast: false });
      // format print (ODI / TEST / IPL)
      planeMesh(artW, artH, prints[i], gx - 0.0195, gy, cz, { ry: -Math.PI / 2, cast: false, parent });
    }
  }

  // ceiling fan with light (lounge)
  {
    const g = new THREE.Group(); parent.add(g);
    const fx = 1.95, fz = 3.55;
    cylMesh(0.012, 0.012, 0.24, M.blackMetal, fx, UTOP - 0.12, fz, { parent: g, radial: 10, cast: false });
    cylMesh(0.075, 0.1, 0.11, M.blackMetal, fx, UTOP - 0.3, fz, { parent: g, radial: 24 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      rboxMesh(0.98, 0.022, 0.15, 0.012, M.walnut, fx + Math.cos(a) * 0.55, UTOP - 0.34, fz + Math.sin(a) * 0.55, { parent: g, ry: -a });
    }
    sphMesh(0.078, M.globeOn, fx, UTOP - 0.4, fz, { parent: g, ws: 18, hs: 12 });
  }
  addFlush(5.75, 4.3, UTOP);
  addFlush(4.2, 1.85, UTOP);
  addLight(4.4, UY + 2.36, 3.7, 6.4, 0xfff0dc, 11);
  addLight(0.64, UY + 1.62, 5.52, 2.3, 0xffcf96, 5.5);
  addLight(7.56, UY + 1.0, 3.62, 1.4, 0xffc17d, 4.2);

  // ---------- balcony furnishing ----------
  planeMesh(1.9, 1.2, M.rugJute, 1.55, UY + 0.008, 8.02, { rx: -Math.PI / 2, cast: false, parent });
  // lounge chair facing the street view + side table
  parent.add(place(makeArmchair({ fabric: M.fabGrey, accent: M.mustard, woodLegs: true }), 1.55, 7.98, 0.12, UY));
  {
    const g = new THREE.Group(); place(g, 2.36, 8.2, 0, UY); parent.add(g);
    cylMesh(0.2, 0.2, 0.028, M.walnut, 0, 0.46, 0, { parent: g, radial: 26 });
    cylMesh(0.016, 0.016, 0.44, M.blackMetal, 0, 0.23, 0, { parent: g, radial: 10 });
    cylMesh(0.13, 0.14, 0.02, M.blackMetal, 0, 0.01, 0, { parent: g, radial: 22 });
    addFlatBooks(g, 0.02, 0.474, 0.0, { n: 2, seed: 73 });
    const mug = new THREE.Group(); place(mug, -0.08, 0.09, 0.5, 0.475); g.add(mug);
    cylMesh(0.038, 0.033, 0.09, M.ceramicCream, 0, 0.045, 0, { parent: mug, radial: 18 });
  }
  // bistro table + 2 chairs
  {
    const g = new THREE.Group(); place(g, 6.2, 8.05, 0, UY); parent.add(g);
    cylMesh(0.36, 0.36, 0.035, M.oak, 0, 0.72, 0, { parent: g, radial: 28 });
    cylMesh(0.025, 0.03, 0.7, M.blackMetal, 0, 0.36, 0, { parent: g, radial: 14 });
    cylMesh(0.2, 0.22, 0.025, M.blackMetal, 0, 0.0125, 0, { parent: g, radial: 26 });
    cylMesh(0.035, 0.03, 0.07, M.ceramicCream, 0.12, 0.775, 0.08, { parent: g, radial: 16 });
    const pl = makePlant({ h: 0.3, potR: 0.055, potMat: M.potClay, leafLen: 0.13, leafW: 0.06, count: 7, seed: 75, maxR: 0.15 }); pl.position.set(-0.12, 0.74, -0.04); g.add(pl);
  }
  parent.add(place(makeChair({ fabric: M.fabSage, seatH: 0.45 }), 5.58, 8.06, Math.PI / 2, UY));
  parent.add(place(makeChair({ fabric: M.fabSage, seatH: 0.45 }), 6.8, 8.06, -Math.PI / 2, UY));
  // potted plants
  parent.add(place(makePlant({ h: 1.32, potR: 0.19, potMat: M.potDark, leafLen: 0.38, leafW: 0.17, count: 12, seed: 77, maxR: 0.38 }), 0.5, 8.5, 0, UY));
  parent.add(place(makePlant({ h: 1.1, potR: 0.18, potMat: M.potWhite, leafLen: 0.34, leafW: 0.15, count: 11, seed: 78, leafMats: [M.leaf2, M.leafOlive], maxR: 0.36 }), 7.68, 8.52, 0, UY));
  parent.add(place(makePlant({ h: 0.82, potR: 0.14, potMat: M.potCreamb, leafLen: 0.27, leafW: 0.13, count: 10, seed: 79, maxR: 0.3 }), 0.42, 6.78, 0, UY));

  // festoon string lights
  {
    const g = new THREE.Group(); parent.add(g);
    const topY = UY + 2.32;
    for (const px of [0.12, 7.98]) {
      cylMesh(0.022, 0.026, 2.32, M.blackMetal, px, UY + 1.16, 8.93, { parent: g, radial: 10, cast: false });
      sphMesh(0.045, M.brass, px, UY + 2.34, 8.93, { parent: g, ws: 12, hs: 8, cast: false });
    }
    const WL = new THREE.Vector3(0.3, UY + 2.22, 6.46), WR = new THREE.Vector3(7.82, UY + 2.22, 6.46);
    const SL = new THREE.Vector3(0.12, topY, 8.93), SR = new THREE.Vector3(7.98, topY, 8.93);
    const strands = [[WL, SL, 0.26], [SL, SR, 0.55], [SR, WR, 0.26]];
    for (const [a, b, sag] of strands) {
      const pts = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.008, 5, false), M.wireDark);
      tube.castShadow = false; tube.receiveShadow = false; g.add(tube);
      const nb = Math.max(4, Math.round(a.distanceTo(b) / 0.42));
      for (let i = 0; i <= nb; i++) {
        const t = (i + 0.5) / (nb + 1);
        const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag;
        cylMesh(0.012, 0.012, 0.03, M.blackMetal, p.x, p.y - 0.02, p.z, { parent: g, radial: 8, cast: false });
        sphMesh(0.036, M.stringBulb, p.x, p.y - 0.058, p.z, { parent: g, ws: 10, hs: 8, cast: false, recv: false });
      }
    }
  }
  addLight(4.0, UY + 1.9, 7.9, 2.2, 0xffc98a, 7.5);

  /* ============================================================
     EXTERIOR planters
     ============================================================ */
  parent.add(place(makePlant({ h: 1.05, potR: 0.22, potH: 0.46, potMat: M.potDark, leafLen: 0.5, leafW: 0.1, count: 11, seed: 61, leafMats: [M.leafOlive, M.leaf1], droop: 0.3, maxR: 0.58 }), 1.95, 11.85, 0, -0.01));
  parent.add(place(makePlant({ h: 1.0, potR: 0.22, potH: 0.46, potMat: M.potDark, leafLen: 0.48, leafW: 0.1, count: 11, seed: 62, leafMats: [M.leaf1, M.leaf2], droop: 0.3, maxR: 0.58 }), 4.65, 11.85, 0, -0.01));
}
