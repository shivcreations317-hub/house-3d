import * as THREE from 'three';
import {
  rng, boxMesh, rboxMesh, mesh, planeMesh, cylMesh, sphMesh, latheMesh, torusMesh,
  cylBetween, place, leafGeo, cloneTex, canvasTex,
} from './lib.js';
import { addCurtains } from './shell.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildInteriors(parent, M, T, lamps, screens = {}) {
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
  // row of upright books along Z (spines facing ±X); x = book centre, shelf sits under y
  function addBooksZ(g, { x, z0, z1, y, depth = 0.2, seed = 1, maxH = 0.28, lean = 0 }) {
    const rr = rng(seed);
    let z = z0;
    while (z < z1 - 0.035) {
      const w = 0.022 + rr() * 0.034, h = maxH * (0.6 + rr() * 0.4);
      if (z + w > z1) break;
      const mat = M.bookPalette[Math.floor(rr() * M.bookPalette.length)];
      const b = boxMesh(depth * (0.8 + rr() * 0.2), h, w, mat, x + (rr() - 0.5) * 0.014, y + h / 2, z + w / 2, { parent: g, cast: false });
      if (lean && rr() < 0.12) b.rotation.x = (rr() - 0.5) * lean;
      z += w + 0.0045;
      if (rr() < 0.08) z += 0.035 + rr() * 0.05;
    }
  }
  // procedural emissive flame strip (transparent additive plane; cheap, one quad)
  function makeFlameMat(seed = 5) {
    const tex = canvasTex(512, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const rr = rng(seed);
      g.globalCompositeOperation = 'lighter';
      const tongue = (cx, base, wid, hgt, hueA, hueB, a) => {
        const gr = g.createLinearGradient(0, base, 0, base - hgt);
        gr.addColorStop(0, hueA); gr.addColorStop(0.55, hueB); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = a; g.fillStyle = gr;
        g.beginPath();
        g.moveTo(cx - wid, base);
        g.bezierCurveTo(cx - wid * 1.05, base - hgt * 0.42, cx - wid * 0.2 + (rr() - 0.5) * wid * 0.8, base - hgt * 0.72, cx + (rr() - 0.5) * wid * 1.3, base - hgt);
        g.bezierCurveTo(cx + wid * 0.55, base - hgt * 0.62, cx + wid * 1.05, base - hgt * 0.36, cx + wid, base);
        g.closePath(); g.fill();
      };
      for (let i = 0; i < 26; i++) tongue(16 + rr() * (w - 32), h - 6, 10 + rr() * 16, 50 + rr() * 68, 'rgba(255,96,16,0.95)', 'rgba(255,120,20,0.55)', 0.75);
      for (let i = 0; i < 30; i++) tongue(14 + rr() * (w - 28), h - 5, 7 + rr() * 12, 30 + rr() * 62, 'rgba(255,190,60,0.95)', 'rgba(255,150,30,0.5)', 0.8);
      for (let i = 0; i < 24; i++) tongue(12 + rr() * (w - 24), h - 4, 4 + rr() * 8, 16 + rr() * 30, 'rgba(255,244,200,0.95)', 'rgba(255,220,120,0.4)', 0.85);
      // glowing ember bed along the bottom
      const eb = g.createLinearGradient(0, h - 22, 0, h);
      eb.addColorStop(0, 'rgba(255,120,20,0)'); eb.addColorStop(0.65, 'rgba(255,140,36,0.85)'); eb.addColorStop(1, 'rgba(255,210,110,0.95)');
      g.globalAlpha = 1; g.fillStyle = eb; g.fillRect(0, h - 22, w, 22);
    });
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  }
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff8a2e, toneMapped: false });
  const flameMat = makeFlameMat(5);
  const ropeMat = M.S(0xb99b73, 0.95);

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
  // skirting boards: run along X at z (side = ±1 picks the room side), or along Z at x
  const baseX = (x1, x2, z, side, fy = UY) => boxMesh(x2 - x1, 0.09, 0.018, M.trim, (x1 + x2) / 2, fy + 0.045, z + side * 0.009, { parent, cast: false });
  const baseZ = (z1, z2, x, side, fy = UY) => boxMesh(0.018, 0.09, z2 - z1, M.trim, x + side * 0.009, fy + 0.045, (z1 + z2) / 2, { parent, cast: false });

  function makeTableLamp(scale = 1) {
    const g = new THREE.Group();
    latheMesh([[0.001, 0], [0.055, 0], [0.075, 0.05], [0.08, 0.14], [0.05, 0.22], [0.022, 0.27], [0.022, 0.3], [0.001, 0.3]], M.ceramicCream, 20, { parent: g });
    cylMesh(0.008, 0.008, 0.18, M.brass, 0, 0.38, 0, { parent: g, radial: 8 });
    cylMesh(0.085, 0.135, 0.2, M.shadeOn, 0, 0.53, 0, { parent: g, radial: 24, open: true, cast: false });
    sphMesh(0.03, M.globeOn, 0, 0.5, 0, { parent: g, cast: false });
    g.scale.setScalar(scale);
    return g;
  }

  function addFloorLamp(x, z, floorY = 0) {
    const g = new THREE.Group(); g.position.set(x, floorY, z); parent.add(g);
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

  /* open bookcase with seeded books + shelf decor (local front = +z, back at z=0) */
  function makeBookcase({ w = 1.6, h = 2.2, d = 0.34, shelves = 5, mat = M.oakBody, seed = 1, plinthH = 0.08 }) {
    const g = new THREE.Group();
    const t = 0.032, backT = 0.014;
    const innerW = w - 2 * t;
    boxMesh(w - 0.06, plinthH, d - 0.05, M.darkWood, 0, plinthH / 2, d / 2 - 0.025, { parent: g });
    boxMesh(w, h - plinthH, backT, mat, 0, plinthH + (h - plinthH) / 2, backT / 2, { parent: g, cast: false });
    for (const sx of [-1, 1]) boxMesh(t, h - plinthH, d, mat, sx * (w / 2 - t / 2), plinthH + (h - plinthH) / 2, d / 2, { parent: g });
    boxMesh(w, t, d, mat, 0, h - t / 2, d / 2, { parent: g });
    boxMesh(w, t, d, mat, 0, plinthH + t / 2, d / 2, { parent: g });
    const y0 = plinthH + t;
    const bayH = (h - t - y0) / shelves;
    for (let i = 1; i < shelves; i++) boxMesh(innerW, t * 0.8, d - 0.03, mat, 0, y0 + i * bayH, d / 2 - 0.015, { parent: g });
    const rr = rng(seed * 13 + 7);
    const xL = -w / 2 + t + 0.015, xR = w / 2 - t - 0.015;
    const bookZ = d - 0.04;
    for (let i = 0; i < shelves; i++) {
      const sy = y0 + i * bayH + (i ? t * 0.4 : 0);
      const avail = bayH - 0.075;
      const maxH = Math.min(0.32, avail);
      const mode = Math.floor(rr() * 4);
      if (mode === 0) {
        const split = xL + innerW * (0.52 + rr() * 0.1);
        addBooks(g, { x0: xL, x1: split, y: sy, z: bookZ, depth: 0.2, seed: seed * 31 + i * 7, maxH });
        const bw = Math.min(0.34, xR - split - 0.08), bh = Math.min(0.24, avail - 0.04);
        rboxMesh(bw, bh, 0.27, 0.03, i % 2 ? ropeMat : M.fabSage, (split + xR) / 2, sy + bh / 2, bookZ + 0.01, { parent: g });
        boxMesh(bw * 0.34, 0.02, 0.02, M.soilDark, (split + xR) / 2, sy + bh - 0.05, bookZ + 0.15, { parent: g, cast: false });
      } else if (mode === 1) {
        const split = xL + innerW * (0.36 + rr() * 0.08);
        addFlatBooks(g, xL + 0.16, sy, bookZ + 0.02, { n: 2 + (i % 2), seed: seed * 17 + i });
        const v = makeVase({ r: 0.055, h: 0.2 + rr() * 0.06, mat: i % 2 ? M.sageCeramic : M.ceramicCream }); v.position.set(xL + 0.33, sy, bookZ + 0.01); g.add(v);
        addBooks(g, { x0: split, x1: xR, y: sy, z: bookZ, depth: 0.2, seed: seed * 37 + i * 5, maxH: Math.min(maxH, avail - 0.04) });
      } else if (mode === 2) {
        const split = xL + innerW * (0.6 + rr() * 0.08);
        addBooks(g, { x0: xL, x1: split, y: sy, z: bookZ, depth: 0.2, seed: seed * 41 + i * 3, maxH });
        const p = makePlant({ h: Math.min(0.4, avail - 0.01), potR: 0.062, potMat: i % 2 ? M.potWhite : M.potClay, leafLen: 0.12, leafW: 0.055, count: 8, seed: seed * 5 + i, maxR: 0.15, droop: 0.3 });
        p.position.set((split + xR) / 2, sy, bookZ + 0.02); g.add(p);
      } else {
        const split = xL + innerW * (0.66 + rr() * 0.06);
        const v = makeVase({ r: 0.05, h: 0.22 + rr() * 0.05, mat: M.terracotta }); v.position.set(xL + 0.08, sy, bookZ + 0.01); g.add(v);
        addBooks(g, { x0: xL + 0.19, x1: split, y: sy, z: bookZ, depth: 0.2, seed: seed * 43 + i * 9, maxH: Math.min(maxH, avail - 0.04) });
        const bw = Math.min(0.3, xR - split - 0.03), bh = Math.min(0.2, avail - 0.06);
        if (bw > 0.12) rboxMesh(bw, bh, 0.25, 0.025, ropeMat, (split + xR) / 2, sy + bh / 2, bookZ + 0.01, { parent: g });
      }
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
  // ground-floor living room TV: overlay target (faces -x into the hall), with rough occluder boxes
  screens.gfTv = {
    cx: 7.856, cy: 1.56, cz: 7.6, w: 1.44, h: 0.78,
    right: [0, 0, 1], up: [0, 1, 0], normal: [-1, 0, 0],
    occluders: [
      { min: [2.96, 0, 6.18], max: [4.00, 1.02, 8.92] },   // sofa
      { min: [1.28, 0, 6.42], max: [2.22, 0.96, 7.38] },   // armchair
      { min: [4.82, 0, 6.98], max: [5.48, 0.50, 8.12] },   // coffee table
    ],
  };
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
     GF LOUNGE / LIBRARY (x 8.07..15.88, z 7.47..10.88)
     opened up to the hall on the west side (x=8 wall ends at z=8.6);
     north wall = built-in bookcases + slatted linear-fireplace media wall,
     centre = conversation seating, east = study desk under the high window + library shelves
     ============================================================ */
  // deep sage feature wall behind the joinery
  boxMesh(7.78, 2.86, 0.024, M.S(0x3a4a44, 0.93), 11.97, 1.52, 7.484, { parent });
  {
    // ----- built-in joinery: low oak cabinet + two bookcase towers + slatted media/fireplace panel -----
    const yTopCab = 0.75, x0 = 8.55, x1 = 14.65, cx = (x0 + x1) / 2, wAll = x1 - x0;
    boxMesh(wAll, 0.10, 0.44, M.blackMetal, cx, 0.05, 7.74, { parent });
    boxMesh(wAll, 0.62, 0.44, M.oakBody, cx, 0.41, 7.74, { parent });
    boxMesh(wAll + 0.04, 0.03, 0.46, M.walnut, cx, 0.735, 7.75, { parent });
    // 8 oak doors, groove + brass pulls
    for (let i = 0; i < 8; i++) {
      const dx = x0 + (wAll / 8) * (i + 0.5);
      rboxMesh(0.72, 0.54, 0.022, 0.011, M.oak, dx, 0.42, 7.972, { parent });
      boxMesh(0.6, 0.006, 0.004, M.groove, dx, 0.42, 7.986, { parent, cast: false });
      boxMesh(0.013, 0.15, 0.022, M.brass, dx + 0.285, 0.43, 7.996, { parent, cast: false });
    }
    // bookcase towers x 8.55..10.10 and 13.10..14.65, y 0.75..2.72, depth 0.44
    for (const [tx0, tx1, seed] of [[8.55, 10.10, 201], [13.10, 14.65, 202]]) {
      const tw = tx1 - tx0, tcx = (tx0 + tx1) / 2;
      boxMesh(tw, 0.045, 0.44, M.oakBody, tcx, 2.6975, 7.74, { parent });
      for (const sx of [tx0, tx1]) boxMesh(0.035, 1.97, 0.44, M.oakBody, sx, 1.735, 7.74, { parent });
      boxMesh(tw - 0.07, 1.97, 0.016, M.oakBody, tcx, 1.735, 7.528, { parent, cast: false });
      for (const sy of [1.235, 1.735, 2.235]) boxMesh(tw - 0.07, 0.032, 0.41, M.oakBody, tcx, sy, 7.745, { parent });
      const bx0 = tx0 + 0.045, bx1 = tx1 - 0.045;
      // shelf 0 (on the cabinet top): books + rope bin
      addBooks(parent, { x0: bx0, x1: bx0 + 0.84, y: 0.755, z: 7.84, depth: 0.21, seed, maxH: 0.31 });
      rboxMesh(0.46, 0.31, 0.29, 0.035, ropeMat, bx1 - 0.27, 0.91, 7.82, { parent });
      boxMesh(0.15, 0.022, 0.022, M.soilDark, bx1 - 0.27, 1.012, 7.962, { parent, cast: false });
      // shelf 1: flat stack + vase + books
      addFlatBooks(parent, bx0 + 0.16, 1.251, 7.84, { n: 3, seed: seed + 1 });
      { const v = makeVase({ r: 0.06, h: 0.25, mat: seed === 201 ? M.sageCeramic : M.ceramicCream }); parent.add(place(v, bx0 + 0.35, 7.83, 0, 1.251)); }
      addBooks(parent, { x0: bx0 + 0.45, x1: bx1 - 0.04, y: 1.251, z: 7.84, depth: 0.21, seed: seed + 2, maxH: 0.3 });
      // shelf 2: books + small plant (left tower) / flat stack + vase + books (right tower)
      if (seed === 201) {
        addBooks(parent, { x0: bx0, x1: bx0 + 0.9, y: 1.751, z: 7.84, depth: 0.21, seed: seed + 3, maxH: 0.3 });
        parent.add(place(makePlant({ h: 0.4, potR: 0.07, potMat: M.potWhite, leafLen: 0.14, leafW: 0.06, count: 9, seed: 203, maxR: 0.17, droop: 0.34 }), bx1 - 0.2, 7.84, 0, 1.751));
      } else {
        addFlatBooks(parent, bx0 + 0.17, 1.751, 7.84, { n: 2, seed: seed + 4 });
        { const v = makeVase({ r: 0.055, h: 0.2, mat: M.terracotta }); parent.add(place(v, bx0 + 0.36, 7.83, 0, 1.751)); }
        addBooks(parent, { x0: bx0 + 0.5, x1: bx1 - 0.04, y: 1.751, z: 7.84, depth: 0.21, seed: seed + 5, maxH: 0.29 });
      }
      // shelf 3: flat stack + vase + books
      addFlatBooks(parent, bx0 + 0.17, 2.251, 7.84, { n: 2, seed: seed + 6 });
      { const v = makeVase({ r: 0.055, h: 0.21, mat: seed === 201 ? M.ceramicCream : M.sageCeramic }); parent.add(place(v, bx0 + 0.36, 7.83, 0, 2.251)); }
      addBooks(parent, { x0: bx0 + 0.48, x1: bx1 - 0.03, y: 2.251, z: 7.84, depth: 0.21, seed: seed + 7, maxH: 0.28 });
      // tower top: small plant + flat books
      parent.add(place(makePlant({ h: 0.2, potR: 0.055, potMat: M.potCreamb, leafLen: 0.12, leafW: 0.055, count: 8, seed: seed + 8, maxR: 0.15, droop: 0.4 }), tcx - 0.42, 7.78, 0, 2.72));
      addFlatBooks(parent, tcx + 0.34, 2.72, 7.8, { n: 2, seed: seed + 9 });
    }
    // slatted panel + linear fireplace + art in the centre bay (x 10.12..13.08, y 0.76..2.66)
    boxMesh(2.96, 1.90, 0.024, M.slatMatTall, 11.60, 1.71, 7.508, { parent, cast: false });
    boxMesh(2.02, 0.56, 0.06, M.blackMetal, 11.60, 1.09, 7.56, { parent });
    boxMesh(1.86, 0.40, 0.02, M.blackGloss, 11.60, 1.08, 7.60, { parent, cast: false });
    boxMesh(1.78, 0.05, 0.03, emberMat, 11.60, 0.905, 7.612, { parent, cast: false, recv: false });
    planeMesh(1.78, 0.36, flameMat, 11.60, 1.06, 7.614, { parent, cast: false, recv: false });
    boxMesh(2.02, 0.012, 0.03, M.brass, 11.60, 0.805, 7.594, { parent, cast: false });
    parent.add(place(makeArt(T.makeArt(402, ['#27413c', '#d9a441', '#c9653f', '#e9dfcf', '#16282a']), 1.92, 0.96), 11.60, 7.542, 0, 1.90));
    addLight(11.60, 1.0, 8.25, 1.8, 0xff9a4a, 4.8);
    // styling on the low cabinet top
    addFlatBooks(parent, 10.42, yTopCab, 7.76, { n: 2, seed: 221 });
    { const v = makeVase({ r: 0.065, h: 0.24, mat: M.ceramicCream }); parent.add(place(v, 12.95, 7.76, 0, yTopCab)); }
    parent.add(place(makePlant({ h: 0.36, potR: 0.06, potMat: M.potClay, leafLen: 0.13, leafW: 0.06, count: 8, seed: 222, maxR: 0.16 }), 8.86, 7.74, 0, yTopCab));
    parent.add(place(makePlant({ h: 0.32, potR: 0.055, potMat: M.potWhite, leafLen: 0.12, leafW: 0.055, count: 8, seed: 223, maxR: 0.15 }), 14.34, 7.74, 0, yTopCab));
  }

  // ----- conversation seating on a master-size rug -----
  planeMesh(3.8, 2.8, M.rugMaster, 11.35, 0.011, 9.35, { rx: -Math.PI / 2, cast: false, parent });
  parent.add(place(makeSofa({ w: 2.5, d: 0.92, fabric: M.linenCream, accentA: M.rust, accentB: M.fabSage }), 11.20, 10.08, Math.PI));
  // coffee table
  {
    const g = new THREE.Group(); parent.add(g);
    rboxMesh(1.16, 0.045, 0.62, 0.02, M.walnut, 0, 0.425, 0, { parent: g });
    rboxMesh(1.0, 0.03, 0.5, 0.015, M.darkWood, 0, 0.165, 0, { parent: g });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.035, 0.4, 0.035, M.blackMetal, sx * 0.53, 0.21, sz * 0.26, { parent: g });
    addFlatBooks(g, 0.26, 0.448, 0.02, { n: 2, seed: 301 });
    const v = makeVase({ r: 0.06, h: 0.18, mat: M.sageCeramic }); v.position.set(-0.24, 0.448, -0.04); g.add(v);
    const br = makeBranches({ n: 4, len: 0.3, spread: 0.12, leafLen: 0.1, leafW: 0.05, seed: 302, leafMats: [M.leafOlive, M.leaf2] }); br.position.set(-0.24, 0.63, -0.04); g.add(br);
    latheMesh([[0.001, 0], [0.06, 0], [0.11, 0.035], [0.115, 0.05], [0.1, 0.05], [0.05, 0.018], [0.001, 0.018]], M.brass, 24, { x: 0.02, y: 0.448, z: 0.1, parent: g });
    for (const [ox, oz] of [[0.02, 0.1], [-0.03, 0.13], [0.06, 0.12]]) sphMesh(0.038, M.S(0xd8a03a, 0.6), ox, 0.5, oz, { parent: g, ws: 12, hs: 9 });
    place(g, 11.15, 9.18, 0);
  }
  parent.add(place(makeArmchair({ fabric: M.leatherCream, accent: M.mustard, woodLegs: true }), 9.72, 9.18, Math.PI / 2));
  parent.add(place(makeArmchair({ fabric: M.fabGrey, accent: M.rust, woodLegs: true }), 12.70, 9.18, -Math.PI / 2));
  // round side table + floor lamp in the south-east corner of the group
  {
    const g = new THREE.Group(); place(g, 13.25, 10.34); parent.add(g);
    cylMesh(0.2, 0.2, 0.026, M.walnut, 0, 0.5, 0, { parent: g, radial: 26 });
    cylMesh(0.016, 0.016, 0.48, M.blackMetal, 0, 0.25, 0, { parent: g, radial: 10 });
    cylMesh(0.13, 0.14, 0.02, M.blackMetal, 0, 0.01, 0, { parent: g, radial: 22 });
    addFlatBooks(g, 0.02, 0.513, 0.02, { n: 2, seed: 311 });
    const mug = new THREE.Group(); place(mug, -0.06, 0.11, 0.4, 0.513); g.add(mug);
    cylMesh(0.035, 0.03, 0.085, M.ceramicCream, 0, 0.043, 0, { parent: mug, radial: 16 });
  }
  addFloorLamp(13.92, 10.36);
  addLight(13.92, 1.64, 10.36, 2.4, 0xffcf96, 6.2);

  // ----- study / work nook under the high east window -----
  {
    rboxMesh(0.62, 0.045, 1.70, 0.018, M.walnut, 15.54, 0.755, 9.55, { parent });
    for (const lz of [8.77, 10.33]) {
      boxMesh(0.56, 0.04, 0.045, M.blackMetal, 15.54, 0.715, lz, { parent });
      for (const lx of [15.29, 15.79]) boxMesh(0.04, 0.70, 0.045, M.blackMetal, lx, 0.35, lz, { parent });
      boxMesh(0.52, 0.035, 0.035, M.blackMetal, 15.54, 0.10, lz, { parent });
    }
    // 2-drawer unit hanging under the desk
    rboxMesh(0.5, 0.27, 0.52, 0.015, M.oakBody, 15.58, 0.60, 9.79, { parent });
    for (const dy of [0.665, 0.545]) {
      rboxMesh(0.02, 0.105, 0.47, 0.008, M.oak, 15.325, dy, 9.79, { parent });
      boxMesh(0.022, 0.016, 0.15, M.brass, 15.308, dy, 9.79, { parent, cast: false });
    }
    // laptop (screen faces west toward the chair)
    rboxMesh(0.24, 0.014, 0.34, 0.006, M.steel, 15.42, 0.79, 9.55, { parent });
    const lid = new THREE.Group(); lid.position.set(15.545, 0.79, 9.55); lid.rotation.z = -0.24; parent.add(lid);
    rboxMesh(0.012, 0.25, 0.34, 0.005, M.steel, 0, 0.125, 0, { parent: lid });
    planeMesh(0.31, 0.215, M.screen, -0.0075, 0.135, 0, { ry: -Math.PI / 2, parent: lid, cast: false });
    // books, pen cup, small plant, desk lamp
    addFlatBooks(parent, 15.38, 0.778, 10.13, { n: 2, seed: 321 });
    cylMesh(0.042, 0.045, 0.1, M.sageCeramic, 15.66, 0.828, 9.08, { parent, radial: 18 });
    for (const [px, pz] of [[0.015, 0.01], [-0.015, 0.012], [0.0, -0.018]]) {
      cylBetween(V(15.66 + px, 0.84, 9.08 + pz), V(15.66 + px * 2, 0.97, 9.08 + pz * 2), 0.004, px > 0 ? M.terracotta : M.walnut, parent, 6);
    }
    parent.add(place(makePlant({ h: 0.34, potR: 0.055, potMat: M.potWhite, leafLen: 0.13, leafW: 0.06, count: 8, seed: 322, maxR: 0.15 }), 15.42, 8.98, 0, 0.778));
    const dl = new THREE.Group(); place(dl, 15.56, 10.18, 0, 0.778); parent.add(dl);
    cylMesh(0.06, 0.065, 0.016, M.brass, 0, 0.008, 0, { parent: dl, radial: 20 });
    cylBetween(V(0, 0.016, 0), V(0.02, 0.3, -0.03), 0.008, M.brass, dl, 8);
    cylBetween(V(0.02, 0.3, -0.03), V(-0.08, 0.34, 0.08), 0.008, M.brass, dl, 8);
    cylMesh(0.055, 0.075, 0.09, M.brass, -0.09, 0.32, 0.09, { parent: dl, radial: 20, rx: 0.5 });
    sphMesh(0.022, M.globeOn, -0.088, 0.3, 0.088, { parent: dl, cast: false });
    addLight(15.48, 1.0, 10.1, 1.4, 0xffc17d, 4.4);
  }
  parent.add(place(makeChair({ fabric: M.leatherCream }), 14.86, 9.50, Math.PI / 2));

  // floating oak shelves either side of the high window, with books + decor
  {
    const shelf = (zc, sw, sy, fn) => {
      boxMesh(0.25, 0.045, sw, M.oak, 15.745, sy, zc, { parent });
      fn(sy + 0.0225, zc - sw / 2, zc + sw / 2);
    };
    shelf(8.36, 1.02, 1.62, (y, z0, z1) => {
      addBooksZ(parent, { x: 15.72, z0: z0 + 0.04, z1: z0 + 0.6, y, depth: 0.18, seed: 331, maxH: 0.27 });
      const v = makeVase({ r: 0.055, h: 0.2, mat: M.ceramicCream }); parent.add(place(v, 15.73, z1 - 0.2, 0, y));
    });
    shelf(8.36, 1.02, 2.06, (y, z0, z1) => {
      addFlatBooks(parent, 15.72, y, z0 + 0.18, { n: 2, seed: 332, ry: Math.PI / 2 });
      addBooksZ(parent, { x: 15.72, z0: z0 + 0.38, z1: z1 - 0.04, y, depth: 0.18, seed: 333, maxH: 0.25 });
    });
    shelf(10.06, 1.18, 1.62, (y, z0, z1) => {
      addFlatBooks(parent, 15.72, y, z0 + 0.16, { n: 3, seed: 334, ry: Math.PI / 2 });
      addBooksZ(parent, { x: 15.72, z0: z0 + 0.38, z1: z0 + 0.95, y, depth: 0.18, seed: 335, maxH: 0.27 });
      parent.add(place(makePlant({ h: 0.3, potR: 0.05, potMat: M.potClay, leafLen: 0.11, leafW: 0.05, count: 8, seed: 336, maxR: 0.13 }), 15.72, z1 - 0.16, 0, y));
    });
    shelf(10.06, 1.18, 2.06, (y, z0, z1) => {
      addBooksZ(parent, { x: 15.72, z0: z0 + 0.05, z1: z0 + 0.66, y, depth: 0.18, seed: 337, maxH: 0.25 });
      const v = makeVase({ r: 0.05, h: 0.2, mat: M.terracotta }); parent.add(place(v, 15.73, z0 + 0.84, 0, y));
      addFlatBooks(parent, 15.72, y, z1 - 0.16, { n: 2, seed: 338, ry: Math.PI / 2 });
    });
  }

  // curtains, plants, lights + skirting
  addCurtains(parent, M, { axis: 'x', at: 11, from: 9.0, to: 10.8, side: -1, mat: M.linenCream, top: 2.86, panelW: 0.38 });
  addCurtains(parent, M, { axis: 'x', at: 11, from: 12.7, to: 14.5, side: -1, mat: M.fabSage, top: 2.86, panelW: 0.38 });
  parent.add(place(makePlant({ h: 1.85, potR: 0.2, potMat: M.potDark, leafLen: 0.4, leafW: 0.18, count: 13, seed: 341, maxR: 0.44 }), 8.42, 10.48));
  parent.add(place(makePlant({ h: 1.6, potR: 0.18, potMat: M.potCreamb, leafLen: 0.36, leafW: 0.17, count: 12, seed: 342, maxR: 0.4 }), 15.35, 7.78));
  addFlush(11.15, 9.1);
  addLight(11.15, 2.32, 9.0, 7.2, 0xfff0dc, 11);
  addFlush(14.3, 8.0);
  addLight(14.3, 2.32, 8.35, 4.2, 0xfff0dc, 8.5);
  baseX(8.07, 15.88, 7.47, 1, 0); baseZ(7.47, 8.58, 8.07, 1, 0); baseZ(7.47, 10.88, 15.88, -1, 0); baseX(8.07, 15.88, 10.88, -1, 0);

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
     FIRST FLOOR — TWO BEDROOMS + COMMON BATH + SHARED LANDING
     stair arrival x<=3.34, z 0.12..1.07 -> shared landing corridor x 2.20..3.34 + lobby x 3.34..4.64
     (PC corner + Kohli gallery above the desk are built in pc.js inside Bedroom 2)
     ============================================================ */

  /* ---------- upper-floor detail helpers (skirting, split AC) ---------- */
  const acMat = M.S(0xf1efe9, 0.45);
  const acVent = M.S(0x3a3d42, 0.62);
  function addAC(faceX, side, z, y = UY + 2.63) {
    // side +1: mounted on an east-facing wall (unit projects +x); side -1: west-facing wall (projects -x)
    rboxMesh(0.22, 0.26, 0.9, 0.035, acMat, faceX + side * 0.11, y, z, { parent });
    boxMesh(0.022, 0.05, 0.78, acVent, faceX + side * 0.216, y - 0.085, z, { parent, cast: false });
    boxMesh(0.026, 0.012, 0.16, acVent, faceX + side * 0.214, y + 0.065, z + 0.3, { parent, cast: false });
    sphMesh(0.01, M.ledStrip, faceX + side * 0.224, y + 0.02, z - 0.31, { parent, ws: 8, hs: 6, cast: false });
  }

  /* ---------- UPPER MASTER SUITE (x 4.76..15.88, z 1.15..10.88) ----------
     sleeping area west of the slatted feature wall (x 7.81) + east wing:
     north office, central lounge, east-wall vanity, SE dressing room, south transition */
  // ===== sleeping area =====
  planeMesh(2.3, 1.9, M.rugBed2, 6.5, UY + 0.012, 4.65, { rx: -Math.PI / 2, cast: false, parent });
  for (const nz of [3.50, 5.80]) {
    const ns = makeNightstand({ mat: M.walnut });
    const lamp = makeTableLamp(0.78); lamp.position.set(0, 0.51, 0); ns.add(lamp);
    parent.add(place(ns, 7.57, nz, -Math.PI / 2, UY));
  }
  addLight(7.55, UY + 1.0, 3.52, 1.4, 0xffc17d, 4.2);
  addLight(7.55, UY + 1.0, 5.78, 1.4, 0xffc17d, 4.2);
  parent.add(place(makeBed({ w: 1.5, len: 2.0, headMat: M.mustard, frameMat: M.woolGrey, duvetMat: M.duvetSage, throwMat: M.mustard, pillowA: M.rust, pillowB: M.cream }), 7.795, 4.65, -Math.PI / 2, UY));
  parent.add(place(makePlant({ h: 1.35, potR: 0.16, potMat: M.potWhite, leafLen: 0.32, leafW: 0.15, count: 12, seed: 81, leafMats: [M.leaf1, M.leafOlive], maxR: 0.31 }), 5.14, 6.42, 0, UY));
  addFlush(6.25, 4.65, UTOP);
  addLight(6.25, UY + 2.36, 4.65, 5.8, 0xfff0dc, 10);
  // wall-mounted master TV on Wall B east face (faces the bed) + floating walnut media console
  {
    boxMesh(0.07, 0.80, 1.36, M.blackMetal, 4.795, UY + 1.32, 4.65, { parent });
    planeMesh(1.28, 0.72, M.screen, 4.831, UY + 1.32, 4.65, { ry: Math.PI / 2, cast: false, parent });
    screens.ffTv = {
      cx: 4.833, cy: UY + 1.32, cz: 4.65, w: 1.28, h: 0.72,
      right: [0, 0, -1], up: [0, 1, 0], normal: [1, 0, 0],
      occluders: [
        { min: [5.74, UY, 3.86], max: [7.81, UY + 0.78, 5.44] },    // bed base
        { min: [7.65, UY, 3.80], max: [7.81, UY + 1.18, 5.50] },    // headboard
        { min: [7.81, UY, 2.95], max: [7.96, UY + 3.0, 6.22] },     // feature wall (blocks east-wing views)
      ],
    };
    // floating walnut media console on the same wall
    rboxMesh(0.34, 0.24, 1.46, 0.02, M.walnut, 4.96, UY + 0.44, 4.65, { parent });
    boxMesh(0.36, 0.03, 1.50, M.darkWood, 4.96, UY + 0.575, 4.65, { parent });
    for (let i = 0; i < 2; i++) {
      const dz = 4.65 + (i - 0.5) * 0.72;
      rboxMesh(0.016, 0.18, 0.68, 0.008, M.walnutDark, 5.138, UY + 0.44, dz, { parent });
      boxMesh(0.022, 0.02, 0.16, M.brass, 5.16, UY + 0.48, dz, { parent, cast: false });
    }
    boxMesh(0.022, 0.012, 1.38, M.ledStrip, 4.98, UY + 0.312, 4.65, { parent, cast: false });
    // soundbar + books + plant on the console top
    rboxMesh(0.085, 0.06, 0.92, 0.02, M.fabricDark, 4.92, UY + 0.62, 4.65, { parent, cast: false });
    addFlatBooks(parent, 5.0, UY + 0.59, 4.12, { n: 2, seed: 96 });
    parent.add(place(makePlant({ h: 0.36, potR: 0.06, potMat: M.potWhite, leafLen: 0.14, leafW: 0.065, count: 7, seed: 95, maxR: 0.15 }), 5.0, 5.20, 0, UY + 0.59));
  }
  // feature-wall east face media wall (slatted panel built in shell): floating console, linear fireplace, art
  {
    rboxMesh(0.36, 0.24, 1.86, 0.02, M.walnut, 8.16, UY + 0.40, 4.85, { parent });
    boxMesh(0.38, 0.03, 1.90, M.darkWood, 8.16, UY + 0.535, 4.85, { parent });
    for (let i = 0; i < 3; i++) {
      const dz = 4.85 + (i - 1) * 0.60;
      rboxMesh(0.016, 0.18, 0.56, 0.008, M.walnutDark, 8.338, UY + 0.40, dz, { parent });
      boxMesh(0.022, 0.02, 0.16, M.brass, 8.36, UY + 0.44, dz, { parent, cast: false });
    }
    boxMesh(0.022, 0.012, 1.76, M.ledStrip, 8.20, UY + 0.272, 4.85, { parent, cast: false });
    rboxMesh(0.085, 0.06, 0.92, 0.02, M.fabricDark, 8.18, UY + 0.58, 4.85, { parent, cast: false });
    addFlatBooks(parent, 8.18, UY + 0.55, 4.12, { n: 2, seed: 97 });
    parent.add(place(makePlant({ h: 0.34, potR: 0.055, potMat: M.potWhite, leafLen: 0.13, leafW: 0.06, count: 7, seed: 98, maxR: 0.14 }), 8.18, 5.62, 0, UY + 0.55));
    // linear fireplace with procedural flames on the slatted panel
    boxMesh(0.06, 0.50, 1.94, M.blackMetal, 7.996, UY + 1.05, 4.85, { parent });
    boxMesh(0.02, 0.36, 1.80, M.blackGloss, 8.032, UY + 1.05, 4.85, { parent, cast: false });
    boxMesh(0.03, 0.05, 1.76, emberMat, 8.046, UY + 0.895, 4.85, { parent, cast: false, recv: false });
    planeMesh(1.70, 0.30, flameMat, 8.05, UY + 1.045, 4.85, { ry: Math.PI / 2, cast: false, recv: false, parent });
    addLight(8.48, UY + 1.0, 4.85, 1.7, 0xff9a4a, 6.0);
    parent.add(place(makeArt(T.makeArt(402, ['#1e2a2a', '#d9a441', '#c9653f', '#e9dfcf', '#3c5a52']), 1.86, 0.90), 7.986, 4.85, Math.PI / 2, UY + 1.82));
  }

  // ===== north office =====
  {
    // walnut desk along the north wall with two oak drawer pedestals
    rboxMesh(3.25, 0.05, 0.68, 0.02, M.walnut, 11.70, UY + 0.755, 0.50, { parent });
    for (const px of [10.38, 13.02]) {
      rboxMesh(0.50, 0.62, 0.58, 0.015, M.oakBody, px, UY + 0.31, 0.50, { parent });
      for (let r = 0; r < 3; r++) {
        const dy = UY + 0.17 + r * 0.20;
        rboxMesh(0.45, 0.175, 0.018, 0.008, M.oak, px, dy, 0.798, { parent });
        boxMesh(0.16, 0.016, 0.022, M.brass, px, dy + 0.02, 0.817, { parent, cast: false });
      }
    }
    // wall-mounted screen on the north pier
    boxMesh(1.10, 0.62, 0.05, M.blackMetal, 11.70, UY + 1.32, 0.152, { parent });
    planeMesh(1.04, 0.56, M.screen, 11.70, UY + 1.32, 0.180, { parent, cast: false });
    // accessories: laptop, keyboard, mouse, notebook, mug, lamp, books, pen cup, small plant
    rboxMesh(0.34, 0.012, 0.24, 0.006, M.steel, 10.78, UY + 0.787, 0.50, { parent });
    {
      const lid = new THREE.Group();
      lid.position.set(10.78, UY + 0.79, 0.375);
      lid.rotation.x = -0.28;
      parent.add(lid);
      rboxMesh(0.34, 0.22, 0.012, 0.006, M.steel, 0, 0.11, 0, { parent: lid });
      planeMesh(0.31, 0.19, M.screen, 0, 0.11, 0.007, { parent: lid, cast: false });
    }
    rboxMesh(0.42, 0.014, 0.14, 0.006, M.darkWood, 11.36, UY + 0.787, 0.66, { parent });
    rboxMesh(0.065, 0.022, 0.10, 0.012, M.blackMetal, 11.68, UY + 0.791, 0.66, { parent });
    addFlatBooks(parent, 12.02, UY + 0.78, 0.46, { n: 2, seed: 401 });
    cylMesh(0.035, 0.03, 0.085, M.ceramicCream, 12.14, UY + 0.8225, 0.68, { parent, radial: 16 });
    {
      const dl = new THREE.Group(); place(dl, 12.35, 0.60, 0, UY + 0.78); parent.add(dl);
      cylMesh(0.06, 0.065, 0.016, M.brass, 0, 0.008, 0, { parent: dl, radial: 20 });
      cylBetween(V(0, 0.016, 0), V(-0.02, 0.32, -0.03), 0.008, M.brass, dl, 8);
      cylBetween(V(-0.02, 0.32, -0.03), V(-0.14, 0.36, 0.08), 0.008, M.brass, dl, 8);
      cylMesh(0.055, 0.075, 0.09, M.brass, -0.15, 0.34, 0.09, { parent: dl, radial: 20, rx: 0.5 });
      sphMesh(0.022, M.globeOn, -0.148, 0.32, 0.088, { parent: dl, cast: false });
    }
    addLight(12.35, UY + 0.98, 0.62, 1.5, 0xffc17d, 4.5);
    cylMesh(0.042, 0.045, 0.1, M.sageCeramic, 12.94, UY + 0.83, 0.68, { parent, radial: 18 });
    for (const [px, pz] of [[0.015, 0.01], [-0.015, 0.012], [0.0, -0.018]]) {
      cylBetween(V(12.94 + px, UY + 0.84, 0.68 + pz), V(12.94 + px * 2, UY + 0.97, 0.68 + pz * 2), 0.004, px > 0 ? M.terracotta : M.walnut, parent, 6);
    }
    parent.add(place(makePlant({ h: 0.34, potR: 0.055, potMat: M.potWhite, leafLen: 0.13, leafW: 0.06, count: 8, seed: 402, maxR: 0.15 }), 10.26, 0.64, 0, UY + 0.78));
    // task chair on a round jute rug
    parent.add(place(makeChair({ fabric: M.fabSage }), 11.35, 1.12, Math.PI, UY));
    mesh(new THREE.CircleGeometry(0.62, 40), M.rugJute, 11.35, UY + 0.012, 1.72, { rx: -Math.PI / 2, cast: false, parent });
    // NE tall bookcase on the east wall (faces -x)
    parent.add(place(makeBookcase({ w: 1.86, h: 2.3, d: 0.34, shelves: 5, mat: M.oakBody, seed: 411 }), 15.88, 1.35, -Math.PI / 2, UY));
    addFlush(11.7, 1.75, UTOP);
    addLight(11.7, UY + 2.36, 1.95, 6.0, 0xfff0dc, 10.5);
  }

  // ===== central lounge =====
  planeMesh(3.4, 2.9, M.rugMaster, 10.85, UY + 0.012, 4.85, { rx: -Math.PI / 2, cast: false, parent });
  parent.add(place(makeSofa({ w: 2.4, d: 0.95, fabric: M.linenCream, accentA: M.rust, accentB: M.fabSage }), 11.55, 4.85, -Math.PI / 2, UY));
  // coffee table (long axis along z) with lower shelf + styling
  {
    const g = new THREE.Group(); parent.add(g);
    rboxMesh(0.60, 0.045, 1.12, 0.02, M.walnut, 0, 0.425, 0, { parent: g });
    rboxMesh(0.48, 0.03, 0.96, 0.015, M.darkWood, 0, 0.165, 0, { parent: g });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.035, 0.4, 0.035, M.blackMetal, sx * 0.25, 0.21, sz * 0.51, { parent: g });
    addFlatBooks(g, 0.02, 0.448, 0.24, { n: 2, seed: 421, ry: Math.PI / 2 });
    const v = makeVase({ r: 0.06, h: 0.18, mat: M.sageCeramic }); v.position.set(0.04, 0.448, -0.24); g.add(v);
    const br = makeBranches({ n: 4, len: 0.3, spread: 0.12, leafLen: 0.1, leafW: 0.05, seed: 422, leafMats: [M.leafOlive, M.leaf2] }); br.position.set(0.04, 0.63, -0.24); g.add(br);
    latheMesh([[0.001, 0], [0.06, 0], [0.11, 0.035], [0.115, 0.05], [0.1, 0.05], [0.05, 0.018], [0.001, 0.018]], M.brass, 24, { x: -0.08, y: 0.448, z: 0.0, parent: g });
    for (const [ox, oz] of [[-0.08, 0.0], [-0.02, 0.05], [-0.1, -0.06]]) sphMesh(0.038, M.S(0xd8a03a, 0.6), ox, 0.5, oz, { parent: g, ws: 12, hs: 9 });
    place(g, 10.35, 4.85, 0);
  }
  parent.add(place(makeArmchair({ fabric: M.leatherCream, accent: M.rust, woodLegs: true }), 8.98, 4.12, Math.PI / 2 - 0.32, UY));
  parent.add(place(makeArmchair({ fabric: M.fabGrey, accent: M.mustard, woodLegs: true }), 8.98, 5.58, Math.PI / 2 + 0.32, UY));
  // round side table between the armchairs
  {
    const g = new THREE.Group(); place(g, 9.10, 4.85, 0, UY); parent.add(g);
    cylMesh(0.19, 0.19, 0.026, M.walnut, 0, 0.48, 0, { parent: g, radial: 26 });
    cylMesh(0.016, 0.016, 0.46, M.blackMetal, 0, 0.24, 0, { parent: g, radial: 10 });
    cylMesh(0.13, 0.14, 0.02, M.blackMetal, 0, 0.01, 0, { parent: g, radial: 22 });
    addFlatBooks(g, 0.02, 0.493, 0.0, { n: 2, seed: 423 });
    const mug = new THREE.Group(); place(mug, -0.06, 0.10, 0.5, 0.494); g.add(mug);
    cylMesh(0.035, 0.03, 0.085, M.ceramicCream, 0, 0.043, 0, { parent: mug, radial: 16 });
  }
  // slim sofa-back console with books, table lamp, vase
  {
    const cx = 12.32, cz = 4.85;
    for (const sx of [-0.10, 0.10]) for (const sz of [-0.97, 0.97]) boxMesh(0.03, 0.57, 0.03, M.blackMetal, cx + sx, UY + 0.285, cz + sz, { parent });
    rboxMesh(0.30, 0.18, 2.06, 0.015, M.walnut, cx, UY + 0.66, cz, { parent });
    boxMesh(0.32, 0.03, 2.10, M.darkWood, cx, UY + 0.765, cz, { parent });
    addFlatBooks(parent, cx, UY + 0.78, 3.98, { n: 2, seed: 425, ry: Math.PI / 2 });
    {
      const v = makeVase({ r: 0.055, h: 0.2, mat: M.sageCeramic }); parent.add(place(v, cx, 4.62, 0, UY + 0.78));
      const br = makeBranches({ n: 4, len: 0.32, spread: 0.11, leafLen: 0.1, leafW: 0.05, seed: 426, leafMats: [M.leafOlive, M.leaf2], flowerMat: M.flowerWhite });
      parent.add(place(br, cx, 4.62, 0, UY + 0.96));
    }
    const lamp = makeTableLamp(0.7); parent.add(place(lamp, cx, 5.58, 0, UY + 0.78));
  }
  addFloorLamp(12.42, 6.28, UY);
  addLight(12.42, UY + 1.64, 6.28, 2.2, 0xffcf96, 6.2);
  addFlush(10.5, 4.9, UTOP);
  addLight(10.5, UY + 2.36, 4.9, 6.4, 0xfff0dc, 10.5);

  // ===== east-wall vanity between the two east windows =====
  parent.add(place(makeDresser({ w: 1.75, h: 0.78, d: 0.44 }), 15.65, 5.20, -Math.PI / 2, UY));
  {
    const yT = UY + 0.80;
    rboxMesh(0.28, 0.02, 0.42, 0.012, M.brass, 15.57, yT + 0.01, 4.62, { parent });
    for (const [bz, br, bh, bm] of [[4.50, 0.03, 0.12, M.sageCeramic], [4.62, 0.024, 0.09, M.ceramicCream], [4.74, 0.028, 0.10, M.terracotta]]) {
      cylMesh(br, br, bh, bm, 15.57, yT + 0.02 + bh / 2, bz, { parent, radial: 16 });
      cylMesh(br * 0.45, br * 0.45, 0.025, M.brass, 15.57, yT + 0.02 + bh + 0.012, bz, { parent, radial: 12 });
    }
    const v = makeVase({ r: 0.065, h: 0.24, mat: M.sageCeramic }); parent.add(place(v, 15.56, 5.66, 0, yT));
    const br = makeBranches({ n: 5, len: 0.38, spread: 0.14, leafLen: 0.1, leafW: 0.05, seed: 431, leafMats: [M.leafOlive, M.leaf2], flowerMat: M.flowerPink });
    parent.add(place(br, 15.56, 5.66, 0, yT + 0.22));
    addFlatBooks(parent, 15.55, yT, 5.18, { n: 2, seed: 432, ry: Math.PI / 2 });
    latheMesh([[0.001, 0], [0.05, 0], [0.09, 0.03], [0.095, 0.045], [0.08, 0.045], [0.04, 0.02], [0.001, 0.02]], M.brass, 22, { x: 15.64, y: yT, z: 4.94, parent });
  }
  parent.add(place(makeMirror(0.38), 15.86, 5.20, -Math.PI / 2, UY + 1.66));
  boxMesh(0.03, 0.025, 0.7, M.ledStrip, 15.858, UY + 2.14, 5.2, { parent, cast: false });
  parent.add(place(makeStool({ fabric: M.leatherCream }), 14.95, 5.20, 0, UY));

  // ===== SE dressing room =====
  parent.add(place(makeWardrobe({ w: 1.72, h: 2.3, d: 0.6, doors: 3, mat: M.oak }), 15.57, 9.74, -Math.PI / 2, UY));
  parent.add(place(makeWardrobe({ w: 1.28, h: 2.2, d: 0.42, doors: 2, mat: M.oak }), 11.90, 10.64, Math.PI, UY));
  parent.add(place(makeMirror(0.34), 15.86, 8.44, -Math.PI / 2, UY + 1.24));
  // dressing island (2.56 x 0.96 footprint, 0.94 high) with two rows of drawers
  {
    const cx = 11.05;
    boxMesh(2.30, 0.08, 0.66, M.darkWood, cx, UY + 0.04, 8.82, { parent });
    boxMesh(2.46, 0.80, 0.86, M.oakBody, cx, UY + 0.48, 8.82, { parent });
    boxMesh(2.56, 0.06, 0.96, M.walnut, cx, UY + 0.91, 8.82, { parent });
    for (const col of [-0.82, 0, 0.82]) {
      for (const [dy, zf, zs] of [[0.28, 8.381, -1], [0.66, 8.381, -1], [0.28, 9.259, 1], [0.66, 9.259, 1]]) {
        rboxMesh(0.72, 0.33, 0.018, 0.01, M.oak, cx + col, UY + dy, zf, { parent });
        boxMesh(0.16, 0.016, 0.022, M.brass, cx + col, UY + dy + 0.03, zf + zs * 0.014, { parent, cast: false });
      }
    }
    const yT = UY + 0.94;
    // jewelry tray + perfume bottles
    rboxMesh(0.38, 0.022, 0.28, 0.012, M.brass, 9.98, yT + 0.011, 8.72, { parent });
    for (const [bx, bz, br, bh, bm] of [[9.90, 8.66, 0.028, 0.10, M.sageCeramic], [9.98, 8.78, 0.024, 0.085, M.ceramicCream], [10.06, 8.68, 0.026, 0.09, M.terracotta]]) {
      cylMesh(br, br, bh, bm, bx, yT + 0.02 + bh / 2, bz, { parent, radial: 16 });
      cylMesh(br * 0.45, br * 0.45, 0.024, M.brass, bx, yT + 0.02 + bh + 0.012, bz, { parent, radial: 12 });
    }
    // folded scarves / knitwear stack
    for (const [i, m] of [[0, M.rust], [1, M.cream], [2, M.fabSage]]) {
      rboxMesh(0.36, 0.04, 0.26, 0.018, m, 10.54 + i * 0.008, yT + 0.02 + i * 0.04, 8.80 + i * 0.004, { parent, ry: (i - 1) * 0.06 });
    }
    // flat books + brass bowl + vase with branches
    addFlatBooks(parent, 11.04, yT, 8.74, { n: 3, seed: 441 });
    latheMesh([[0.001, 0], [0.06, 0], [0.11, 0.03], [0.115, 0.05], [0.1, 0.05], [0.05, 0.015], [0.001, 0.015]], M.brass, 24, { x: 11.60, y: yT, z: 8.96, parent });
    const v = makeVase({ r: 0.07, h: 0.26, mat: M.sageCeramic }); parent.add(place(v, 11.92, 8.74, 0, yT));
    const br = makeBranches({ n: 5, len: 0.42, spread: 0.15, leafLen: 0.11, leafW: 0.055, seed: 442, leafMats: [M.leafOlive, M.leaf2] });
    parent.add(place(br, 11.92, 8.74, 0, yT + 0.24));
  }
  // pendants over the island
  addPendant({ x: 10.45, z: 8.82, y: UY + 1.95, r: 0.085, topY: UTOP });
  addPendant({ x: 11.65, z: 8.82, y: UY + 1.95, r: 0.085, topY: UTOP });
  addLight(10.45, UY + 1.88, 8.82, 1.3, 0xffd6a0, 4);
  addLight(11.65, UY + 1.88, 8.82, 1.3, 0xffd6a0, 4);
  // runner rug in the east aisle + plants at the feature-wall end & SW corner
  planeMesh(0.9, 2.3, M.rugJute, 13.5, UY + 0.011, 9.45, { rx: -Math.PI / 2, cast: false, parent });
  parent.add(place(makePlant({ h: 1.5, potR: 0.17, potMat: M.potDark, leafLen: 0.34, leafW: 0.16, count: 12, seed: 443, leafMats: [M.leaf1, M.leafOlive], maxR: 0.38 }), 8.35, 6.72, 0, UY));
  parent.add(place(makePlant({ h: 1.35, potR: 0.16, potMat: M.potCreamb, leafLen: 0.32, leafW: 0.15, count: 11, seed: 444, leafMats: [M.leaf2, M.leafOlive], maxR: 0.35 }), 8.56, 10.38, 0, UY));
  addFlush(11.2, 8.75, UTOP);
  addLight(11.2, UY + 2.36, 8.75, 5.6, 0xfff0dc, 10);
  addFlush(6.3, 8.35, UTOP);
  addLight(6.3, UY + 2.36, 8.35, 5.2, 0xfff0dc, 9.5);

  // split ACs + skirting for the master suite
  addAC(4.76, 1, 4.65);
  addAC(15.88, -1, 5.85);
  baseX(4.76, 6.92, 1.15, 1); baseZ(1.15, 1.69, 6.92, -1); baseX(6.92, 7.88, 1.69, 1);
  baseZ(1.15, 1.55, 4.76, 1); baseZ(2.39, 10.86, 4.76, 1);
  baseZ(2.95, 6.22, 7.789, -1);
  baseZ(2.95, 3.75, 7.95, 1); baseZ(5.95, 6.22, 7.95, 1);
  baseX(7.96, 15.88, 0.12, 1); baseZ(0.12, 10.88, 15.88, -1);
  baseX(7.72, 15.88, 10.88, -1); baseX(4.76, 5.28, 10.88, -1);

  /* ---------- UPPER BEDROOM 2 (x 0.12..4.64, z 2.98..10.88) ----------
     PC corner + Kohli gallery on the north wall (built in pc.js), bed on the east wall,
     TV + media console on the west pier between the west windows, south study + reading nook */
  planeMesh(2.6, 2.2, M.rugBed2, 3.0, UY + 0.011, 6.7, { rx: -Math.PI / 2, cast: false, parent });
  for (const nz of [5.60, 7.80]) {
    const ns = makeNightstand({ mat: M.walnut });
    const lamp = makeTableLamp(0.78); lamp.position.set(0, 0.51, 0); ns.add(lamp);
    parent.add(place(ns, 4.41, nz, -Math.PI / 2, UY));
  }
  addLight(4.30, UY + 1.0, 5.58, 1.4, 0xffc17d, 4.2);
  addLight(4.30, UY + 1.0, 7.82, 1.4, 0xffc17d, 4.2);
  parent.add(place(makeBed({ w: 1.5, len: 2.05, headMat: M.fabSage, frameMat: M.woolGrey, duvetMat: M.duvet, throwMat: M.rust, pillowA: M.mustard, pillowB: M.fabSage }), 4.655, 6.70, -Math.PI / 2, UY));
  // wall-mounted Bedroom 2 TV (#3) on the west pier + floating walnut media console
  {
    boxMesh(0.07, 0.76, 1.30, M.blackMetal, 0.155, UY + 1.36, 6.70, { parent });
    planeMesh(1.24, 0.70, M.screen, 0.196, UY + 1.36, 6.70, { ry: Math.PI / 2, cast: false, parent });
    screens.ff2Tv = {
      cx: 0.198, cy: UY + 1.36, cz: 6.70, w: 1.24, h: 0.70,
      right: [0, 0, -1], up: [0, 1, 0], normal: [1, 0, 0],
      occluders: [
        { min: [2.55, UY, 5.88], max: [4.66, UY + 0.80, 7.52] },    // bed
        { min: [4.52, UY, 5.88], max: [4.66, UY + 1.18, 7.52] },    // headboard
        { min: [4.20, UY, 5.35], max: [4.64, UY + 1.02, 5.85] },    // nightstand north
        { min: [4.20, UY, 7.55], max: [4.64, UY + 1.02, 8.05] },    // nightstand south
        { min: [1.25, UY, 10.27], max: [2.75, UY + 0.80, 10.86] },  // desk
        { min: [1.70, UY, 9.55], max: [2.30, UY + 0.98, 10.16] },   // desk chair
        { min: [0.12, UY, 9.00], max: [0.47, UY + 2.25, 10.68] },   // bookcase
        { min: [3.45, UY, 9.20], max: [4.45, UY + 0.95, 10.30] },   // armchair
        { min: [4.12, UY, 10.22], max: [4.52, UY + 1.82, 10.62] },  // floor lamp
        { min: [0.12, UY, 5.95], max: [0.50, UY + 0.64, 7.45] },    // tv console
        { min: [2.82, UY, 3.58], max: [3.54, UY + 1.62, 4.36] },    // PC chair
      ],
    };
    rboxMesh(0.36, 0.24, 1.48, 0.02, M.walnut, 0.32, UY + 0.44, 6.70, { parent });
    boxMesh(0.38, 0.03, 1.52, M.darkWood, 0.32, UY + 0.575, 6.70, { parent });
    for (const dz of [6.23, 6.70, 7.17]) {
      rboxMesh(0.016, 0.18, 0.44, 0.008, M.walnutDark, 0.508, UY + 0.44, dz, { parent });
      boxMesh(0.022, 0.02, 0.15, M.brass, 0.528, UY + 0.48, dz, { parent, cast: false });
    }
    boxMesh(0.022, 0.012, 1.42, M.ledStrip, 0.40, UY + 0.312, 6.70, { parent, cast: false });
    rboxMesh(0.085, 0.06, 0.92, 0.02, M.fabricDark, 0.30, UY + 0.62, 6.70, { parent, cast: false });
    addFlatBooks(parent, 0.32, UY + 0.59, 6.10, { n: 2, seed: 511, ry: Math.PI / 2 });
    parent.add(place(makePlant({ h: 0.34, potR: 0.055, potMat: M.potWhite, leafLen: 0.13, leafW: 0.06, count: 7, seed: 512, maxR: 0.14 }), 0.32, 7.30, 0, UY + 0.59));
    const v = makeVase({ r: 0.05, h: 0.17, mat: M.sageCeramic }); parent.add(place(v, 0.42, 7.10, 0, UY + 0.59));
  }
  // ===== south study / sitting nook =====
  {
    // desk under the south window
    rboxMesh(1.5, 0.045, 0.56, 0.018, M.walnut, 2.0, UY + 0.755, 10.56, { parent });
    for (const lx of [1.32, 2.68]) boxMesh(0.045, 0.733, 0.48, M.blackMetal, lx, UY + 0.3665, 10.56, { parent });
    // 2-drawer unit on the right (fronts facing north)
    rboxMesh(0.42, 0.32, 0.46, 0.015, M.oakBody, 2.36, UY + 0.55, 10.58, { parent });
    for (const dy of [0.47, 0.625]) {
      rboxMesh(0.40, 0.14, 0.018, 0.008, M.oak, 2.36, UY + dy, 10.342, { parent });
      boxMesh(0.15, 0.016, 0.022, M.brass, 2.36, UY + dy + 0.02, 10.326, { parent, cast: false });
    }
    // laptop (screen faces north toward the chair)
    rboxMesh(0.34, 0.014, 0.24, 0.006, M.steel, 1.92, UY + 0.785, 10.60, { parent });
    {
      const lid = new THREE.Group();
      lid.position.set(1.92, UY + 0.79, 10.72);
      lid.rotation.order = 'YXZ'; lid.rotation.y = Math.PI; lid.rotation.x = -0.26;
      parent.add(lid);
      rboxMesh(0.34, 0.22, 0.012, 0.006, M.steel, 0, 0.11, 0, { parent: lid });
      planeMesh(0.31, 0.19, M.screen, 0, 0.11, 0.007, { parent: lid, cast: false });
    }
    // books, mug, pen cup, small plant
    addFlatBooks(parent, 1.46, UY + 0.778, 10.62, { n: 2, seed: 521 });
    cylMesh(0.035, 0.03, 0.085, M.ceramicCream, 2.22, UY + 0.8205, 10.62, { parent, radial: 16 });
    cylMesh(0.042, 0.045, 0.1, M.sageCeramic, 2.62, UY + 0.828, 10.40, { parent, radial: 18 });
    for (const [px, pz] of [[0.015, 0.01], [-0.015, 0.012], [0.0, -0.018]]) {
      cylBetween(V(2.62 + px, UY + 0.84, 10.40 + pz), V(2.62 + px * 2, UY + 0.97, 10.40 + pz * 2), 0.004, px > 0 ? M.terracotta : M.walnut, parent, 6);
    }
    parent.add(place(makePlant({ h: 0.34, potR: 0.055, potMat: M.potWhite, leafLen: 0.13, leafW: 0.06, count: 8, seed: 522, maxR: 0.15 }), 1.40, 10.40, 0, UY + 0.778));
    // desk lamp
    {
      const dl = new THREE.Group(); place(dl, 2.56, 10.68, 0, UY + 0.778); parent.add(dl);
      cylMesh(0.06, 0.065, 0.016, M.brass, 0, 0.008, 0, { parent: dl, radial: 20 });
      cylBetween(V(0, 0.016, 0), V(-0.02, 0.30, -0.05), 0.008, M.brass, dl, 8);
      cylBetween(V(-0.02, 0.30, -0.05), V(-0.12, 0.34, -0.16), 0.008, M.brass, dl, 8);
      cylMesh(0.055, 0.075, 0.09, M.brass, -0.13, 0.32, -0.17, { parent: dl, radial: 20, rx: 0.55 });
      sphMesh(0.022, M.globeOn, -0.128, 0.30, -0.168, { parent: dl, cast: false });
    }
    addLight(2.55, UY + 0.98, 10.58, 1.3, 0xffc17d, 4.2);
  }
  parent.add(place(makeChair({ fabric: M.fabSage }), 2.0, 9.87, 0, UY));
  // reading nook: armchair, side table, round jute rug, floor lamp
  mesh(new THREE.CircleGeometry(0.85, 40), M.rugJute, 3.60, UY + 0.012, 9.80, { rx: -Math.PI / 2, cast: false, parent });
  parent.add(place(makeArmchair({ fabric: M.leatherCream, accent: M.rust, woodLegs: true }), 3.95, 9.75, -Math.PI / 2 - 0.2, UY));
  {
    const g = new THREE.Group(); place(g, 3.28, 10.28, 0, UY); parent.add(g);
    cylMesh(0.19, 0.19, 0.026, M.walnut, 0, 0.48, 0, { parent: g, radial: 26 });
    cylMesh(0.016, 0.016, 0.46, M.blackMetal, 0, 0.24, 0, { parent: g, radial: 10 });
    cylMesh(0.13, 0.14, 0.02, M.blackMetal, 0, 0.01, 0, { parent: g, radial: 22 });
    addFlatBooks(g, 0.02, 0.493, 0.0, { n: 2, seed: 523 });
    const mug = new THREE.Group(); place(mug, -0.06, 0.10, 0.5, 0.493); g.add(mug);
    cylMesh(0.035, 0.03, 0.085, M.ceramicCream, 0, 0.043, 0, { parent: mug, radial: 16 });
  }
  addFloorLamp(4.32, 10.42, UY);
  addLight(4.32, UY + 1.64, 10.42, 2.2, 0xffcf96, 6.2);
  // bookcase on the west wall, south of the west windows (faces +x)
  parent.add(place(makeBookcase({ w: 1.66, h: 2.2, d: 0.34, shelves: 5, mat: M.oakBody, seed: 531 }), 0.12, 9.84, Math.PI / 2, UY));
  // tall plant between bed and nook
  parent.add(place(makePlant({ h: 1.5, potR: 0.16, potMat: M.potDark, leafLen: 0.34, leafW: 0.16, count: 12, seed: 532, leafMats: [M.leaf1, M.leafOlive], maxR: 0.36 }), 4.25, 8.45, 0, UY));
  // ceiling fan + flush light + ACs + skirting
  {
    const g = new THREE.Group(); parent.add(g);
    const fx = 2.75, fz = 4.6;
    cylMesh(0.012, 0.012, 0.24, M.blackMetal, fx, UTOP - 0.12, fz, { parent: g, radial: 10, cast: false });
    cylMesh(0.075, 0.1, 0.11, M.blackMetal, fx, UTOP - 0.3, fz, { parent: g, radial: 24 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      rboxMesh(0.98, 0.022, 0.15, 0.012, M.walnut, fx + Math.cos(a) * 0.55, UTOP - 0.34, fz + Math.sin(a) * 0.55, { parent: g, ry: -a });
    }
    sphMesh(0.078, M.globeOn, fx, UTOP - 0.4, fz, { parent: g, ws: 18, hs: 12 });
  }
  addFlush(2.0, 8.45, UTOP);
  addLight(2.2, UY + 2.36, 8.3, 6.0, 0xfff0dc, 10.5);
  addAC(4.64, -1, 4.95);
  addAC(4.64, -1, 8.9);
  baseX(0.12, 3.72, 2.98, 1); baseX(4.56, 4.64, 2.98, 1);
  baseZ(2.98, 10.88, 0.12, 1); baseZ(2.98, 10.88, 4.64, -1);
  baseX(0.12, 4.64, 10.88, -1);

  /* ---------- COMMON BATHROOM (north-west: x 0.12..2.08, z 0.12..2.86) ---------- */
  // wall tiles (north / west split around the slot window / south / east split around the door)
  planeMesh(1.96, 2.4, tileMatBath(1.96, 2.4), 1.10, UY + 1.207, 0.124, { parent });
  planeMesh(1.38, 2.4, tileMatBath(1.38, 2.4), 0.124, UY + 1.207, 0.81, { ry: Math.PI / 2, parent });
  planeMesh(0.76, 2.4, tileMatBath(0.76, 2.4), 0.124, UY + 1.207, 2.48, { ry: Math.PI / 2, parent });
  planeMesh(0.60, 0.90, tileMatBath(0.60, 0.90), 0.124, UY + 0.45, 1.80, { ry: Math.PI / 2, parent });   // apron beneath slot window
  planeMesh(1.96, 2.4, tileMatBath(1.96, 2.4), 1.10, UY + 1.207, 2.856, { ry: Math.PI, parent });
  planeMesh(1.80, 2.4, tileMatBath(1.80, 2.4), 2.076, UY + 1.207, 1.02, { ry: -Math.PI / 2, parent });
  planeMesh(0.74, 0.30, tileMatBath(0.74, 0.30), 2.076, UY + 2.25, 2.29, { ry: -Math.PI / 2, parent });
  planeMesh(0.20, 2.4, tileMatBath(0.20, 2.4), 2.076, UY + 1.207, 2.76, { ry: -Math.PI / 2, parent });
  // walk-in shower in the north-east corner (glass screen on the west side, entry from the south)
  boxMesh(0.012, 2.0, 0.90, M.glassShower, 1.14, UY + 1.02, 0.57, { parent, cast: false });
  boxMesh(0.024, 0.024, 0.92, M.chrome, 1.14, UY + 2.03, 0.57, { parent, cast: false });
  boxMesh(0.032, 0.012, 0.90, M.chrome, 1.14, UY + 0.014, 0.57, { parent, cast: false });
  addShowerSet(1.62, 0.12, 0, 1, { len: 0.24, y: UY + 2.08, mixY: UY + 1.12 });
  boxMesh(0.5, 0.006, 0.045, M.steelDark, 1.62, UY + 0.014, 0.86, { parent, cast: false });
  // vanity + round mirror + LED bar on the south wall
  parent.add(place(makeVanity(1.0), 0.70, 2.84, Math.PI));
  parent.add(place(makeMirror(0.30), 0.70, 2.852, Math.PI, UY + 1.64));
  boxMesh(0.70, 0.025, 0.04, M.ledStrip, 0.70, UY + 2.04, 2.835, { parent, cast: false });
  // WC on the west wall, clear of the slot window
  parent.add(place(makeWC(), 0.20, 1.26, Math.PI / 2));
  // towel ring + towel on the east wall beside the door
  torusMesh(0.085, 0.012, M.chrome, 2.055, UY + 1.32, 1.52, { ry: Math.PI / 2, parent });
  boxMesh(0.03, 0.42, 0.22, M.linenWhite, 2.035, UY + 1.08, 1.52, { parent, cast: false });
  // shower glass handle, corner shelves with bottles and a soft bath mat
  cylMesh(0.012, 0.012, 0.32, M.chrome, 1.175, UY + 1.06, 0.93, { parent, radial: 12, cast: false });
  for (const hy of [UY + 0.92, UY + 1.20]) boxMesh(0.045, 0.014, 0.014, M.chrome, 1.155, hy, 0.93, { parent, cast: false });
  for (const sy of [UY + 1.12, UY + 1.54]) boxMesh(0.2, 0.015, 0.2, M.oak, 1.975, sy, 0.225, { parent, cast: false });
  cylMesh(0.025, 0.03, 0.15, M.sageCeramic, 1.93, UY + 1.62, 0.20, { parent, radial: 12, cast: false });
  cylMesh(0.023, 0.028, 0.12, M.ceramicCream, 2.0, UY + 1.605, 0.27, { parent, radial: 12, cast: false });
  cylMesh(0.028, 0.03, 0.19, M.terracotta, 1.96, UY + 1.24, 0.24, { parent, radial: 12, cast: false });
  planeMesh(0.6, 0.4, M.linenWhite, 1.42, UY + 0.012, 2.30, { rx: -Math.PI / 2, cast: false, parent });
  addFlush(1.08, 1.45, UTOP);
  addLight(1.08, UY + 2.35, 1.5, 3.2, 0xfff0dc, 5.2);

  /* ---------- SHARED LANDING / STAIR HALL ---------- */
  planeMesh(0.9, 2.0, M.rugJute, 2.78, UY + 0.01, 1.45, { rx: -Math.PI / 2, cast: false, parent });
  // slim console + round mirror + decor on the Wall A face between the bath and bedroom 2 doors
  {
    const g = new THREE.Group(); place(g, 3.0, 2.70, Math.PI, UY); parent.add(g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.03, 0.3, 0.03, M.blackMetal, sx * 0.39, 0.15, sz * 0.1, { parent: g });
    rboxMesh(0.86, 0.46, 0.28, 0.02, M.walnut, 0, 0.51, 0, { parent: g });
    boxMesh(0.9, 0.03, 0.31, M.darkWood, 0, 0.755, 0, { parent: g });
    for (const s of [-1, 1]) {
      rboxMesh(0.405, 0.36, 0.016, 0.008, M.walnutDark, s * 0.21, 0.51, 0.145, { parent: g });
      sphMesh(0.015, M.brass, s * 0.04, 0.53, 0.162, { parent: g, ws: 12, hs: 8 });
    }
    const v = makeVase({ r: 0.055, h: 0.2, mat: M.ceramicCream }); v.position.set(-0.26, 0.77, 0.0); g.add(v);
    const br = makeBranches({ n: 4, len: 0.34, spread: 0.1, leafLen: 0.1, leafW: 0.045, seed: 87, leafMats: [M.leafOlive, M.leaf2], flowerMat: M.flowerWhite }); br.position.set(-0.26, 0.94, 0); g.add(br);
    addFlatBooks(g, 0.16, 0.77, 0.0, { n: 2, seed: 89 });
    latheMesh([[0.001, 0], [0.05, 0], [0.09, 0.035], [0.095, 0.05], [0.08, 0.05], [0.04, 0.02], [0.001, 0.02]], M.brass, 22, { x: 0.36, y: 0.77, z: 0.02, parent: g });
  }
  parent.add(place(makeMirror(0.30), 3.0, 2.852, Math.PI, UY + 1.66));
  // small framed print on Wall B north of the landing + skirting around the shared landing
  parent.add(place(makeArt(T.makeArt(312, ['#5f7d68', '#d9a441', '#c9614a', '#e9dfcf', '#33453f']), 0.30, 0.40), 4.622, 2.625, -Math.PI / 2, UY + 1.64));
  baseX(2.20, 3.72, 2.86, -1); baseX(4.56, 4.70, 2.86, -1);
  baseZ(1.15, 1.55, 4.64, -1); baseZ(2.39, 2.86, 4.64, -1);
  baseZ(0.12, 1.92, 2.20, 1); baseZ(2.66, 2.86, 2.20, 1);
  baseX(2.20, 3.34, 0.12, 1);
  addFlush(2.95, 1.65, UTOP);
  addLight(2.95, UY + 2.36, 1.65, 4.2, 0xfff0dc, 7.5);

  // ---------- upper balcony furnishing (cantilevered deck off the master, x 4.93..8.67, z 11.12..12.79) ----------
  planeMesh(2.0, 1.1, M.rugJute, 6.50, UY + 0.012, 11.95, { rx: -Math.PI / 2, cast: false, parent });
  // lounge chair facing the street view + round side table
  parent.add(place(makeArmchair({ fabric: M.fabGrey, accent: M.mustard, woodLegs: true }), 8.05, 11.82, -0.25, UY));
  {
    const g = new THREE.Group(); place(g, 8.25, 12.42, 0, UY); parent.add(g);
    cylMesh(0.19, 0.19, 0.026, M.walnut, 0, 0.48, 0, { parent: g, radial: 26 });
    cylMesh(0.016, 0.016, 0.46, M.blackMetal, 0, 0.24, 0, { parent: g, radial: 10 });
    cylMesh(0.13, 0.14, 0.02, M.blackMetal, 0, 0.01, 0, { parent: g, radial: 22 });
    addFlatBooks(g, 0.02, 0.493, 0.0, { n: 2, seed: 73 });
    const mug = new THREE.Group(); place(mug, -0.08, 0.09, 0.5, 0.494); g.add(mug);
    cylMesh(0.036, 0.031, 0.088, M.ceramicCream, 0, 0.044, 0, { parent: mug, radial: 18 });
  }
  // potted plants in the west corner
  parent.add(place(makePlant({ h: 1.25, potR: 0.19, potMat: M.potDark, leafLen: 0.36, leafW: 0.16, count: 12, seed: 77, maxR: 0.32 }), 5.32, 11.55, 0, UY));
  parent.add(place(makePlant({ h: 1.05, potR: 0.17, potMat: M.potWhite, leafLen: 0.32, leafW: 0.14, count: 11, seed: 78, leafMats: [M.leaf2, M.leafOlive], maxR: 0.30 }), 5.34, 12.32, 0, UY));
  // festoon string lights on two balcony posts, anchored back to the facade
  {
    const g = new THREE.Group(); parent.add(g);
    const postH = 2.32, postZ = 12.66, xL = 5.05, xR = 8.55;
    for (const px of [xL, xR]) {
      cylMesh(0.022, 0.026, postH, M.blackMetal, px, UY + postH / 2, postZ, { parent: g, radial: 10, cast: false });
      cylMesh(0.09, 0.10, 0.025, M.blackMetal, px, UY + 0.0125, postZ, { parent: g, radial: 20, cast: false });
      sphMesh(0.045, M.brass, px, UY + postH + 0.02, postZ, { parent: g, ws: 12, hs: 8, cast: false });
    }
    const ay = UY + 2.45, az = 11.14, ty = UY + postH;
    const WL = new THREE.Vector3(xL, ay, az), WR = new THREE.Vector3(xR, ay, az);
    const SL = new THREE.Vector3(xL, ty, postZ), SR = new THREE.Vector3(xR, ty, postZ);
    const strands = [[WL, SL, 0.26], [SL, SR, 0.50], [SR, WR, 0.26]];
    for (const [a, b, sag] of strands) {
      const pts = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.008, 5, false), M.wireDark);
      tube.castShadow = false; tube.receiveShadow = false; g.add(tube);
      const nb = Math.max(4, Math.round(a.distanceTo(b) / 0.38));
      for (let i = 0; i <= nb; i++) {
        const t = (i + 0.5) / (nb + 1);
        const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag;
        cylMesh(0.012, 0.012, 0.03, M.blackMetal, p.x, p.y - 0.02, p.z, { parent: g, radial: 8, cast: false });
        sphMesh(0.036, M.stringBulb, p.x, p.y - 0.058, p.z, { parent: g, ws: 10, hs: 8, cast: false, recv: false });
      }
    }
    // small brass wall hooks at the facade anchors
    for (const px of [xL, xR]) sphMesh(0.028, M.brass, px, ay, az, { parent: g, ws: 10, hs: 8, cast: false });
  }
  addLight(6.8, UY + 1.9, 11.95, 2.2, 0xffc98a, 7.5);

  /* ============================================================
     EXTERIOR planters
     ============================================================ */
  parent.add(place(makePlant({ h: 1.05, potR: 0.22, potH: 0.46, potMat: M.potDark, leafLen: 0.5, leafW: 0.1, count: 11, seed: 61, leafMats: [M.leafOlive, M.leaf1], droop: 0.3, maxR: 0.58 }), 1.95, 11.85, 0, -0.01));
  parent.add(place(makePlant({ h: 1.0, potR: 0.22, potH: 0.46, potMat: M.potDark, leafLen: 0.48, leafW: 0.1, count: 11, seed: 62, leafMats: [M.leaf1, M.leaf2], droop: 0.3, maxR: 0.58 }), 4.65, 11.85, 0, -0.01));
}
