import * as THREE from 'three';
import { boxMesh, rboxMesh, mesh, planeMesh, cylMesh, sphMesh, cylBetween, place, rng, canvasTex, cloneTex } from './lib.js';
import { addTree, addShrub } from './shell.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildStreet(parent, M, T, lamps) {
  const street = new THREE.Group(); street.name = 'street'; parent.add(street);

  /* ---------------- textures ---------------- */
  const asphaltTex = canvasTex(512, 512, (g, w, h) => {
    const rr = rng(501);
    g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${rr() < 0.5 ? 255 : 0},${rr() < 0.5 ? 255 : 0},${rr() < 0.5 ? 255 : 0},${(0.012 + rr() * 0.02).toFixed(3)})`;
      g.beginPath(); g.ellipse(rr() * w, rr() * h, 30 + rr() * 90, 14 + rr() * 40, rr() * 3, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 16000; i++) {
      const l = 90 + Math.floor(rr() * 80);
      g.fillStyle = `rgba(${l},${l},${l + 4},${(0.25 + rr() * 0.4).toFixed(2)})`;
      g.fillRect(rr() * w, rr() * h, 1 + rr() * 1.6, 1 + rr() * 1.6);
    }
  });
  const sidewalkTex = canvasTex(256, 256, (g, w, h) => {
    const rr = rng(503);
    g.fillStyle = '#b9b5ad'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const l = rr() < 0.5 ? 255 : 60;
      g.fillStyle = `rgba(${l},${l},${l},${(rr() * 0.05).toFixed(3)})`;
      g.fillRect(rr() * w, rr() * h, 2, 2);
    }
    g.fillStyle = 'rgba(70,66,60,0.45)';
    g.fillRect(0, 0, 4, h); g.fillRect(0, 0, w, 3);
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(4, 3, w - 4, 2);
  }, { repeat: [1, 1] });
  const roofTex = canvasTex(256, 256, (g, w, h) => {
    const rr = rng(505);
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows, cols = 8, cw = w / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + (r % 2 ? cw / 2 : 0), l = 196 + Math.floor((rr() - 0.5) * 36);
        g.fillStyle = `rgb(${l},${l},${l})`;
        g.fillRect(x + 1, r * rh + 2, cw - 2, rh - 4);
      }
      g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(0, r * rh - 2, w, 4);
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, r * rh + 2, w, 2);
    }
  });
  const sidingTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, w, h);
    const rows = 12, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(0, r * rh + rh - 3, w, 3);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, r * rh, w, 2);
    }
  });

  const asphaltMat = M.S(0xffffff, 0.95, 0, { map: cloneTex(asphaltTex, 48, 2.3) });
  const sidewalkMat = M.S(0xffffff, 0.93, 0, { map: cloneTex(sidewalkTex, 68, 1) });
  const driveMat = M.S(0xd0ccc3, 0.92);

  const flatCache = new Map();
  const flat = (hex, rough = 0.9, metal = 0) => {
    const k = hex + '|' + rough + '|' + metal;
    if (!flatCache.has(k)) flatCache.set(k, M.S(hex, rough, metal));
    return flatCache.get(k);
  };
  const wallCache = new Map();
  const wallOf = (hex, style) => {
    const k = hex + '|' + style;
    if (!wallCache.has(k)) {
      if (style === 'siding') wallCache.set(k, M.S(hex, 0.9, 0, { map: cloneTex(sidingTex, 2.2, 3) }));
      else if (style === 'brick') wallCache.set(k, M.S(hex, 0.93, 0, { map: cloneTex(T.wallTile, 1.4, 2.4) }));
      else if (style === 'stone') wallCache.set(k, M.S(hex, 0.94, 0, { map: cloneTex(T.bathTile, 2, 2) }));
      else wallCache.set(k, M.S(hex, 0.93));
    }
    return wallCache.get(k);
  };
  const roofCache = new Map();
  const roofOf = (hex) => {
    if (!roofCache.has(hex)) roofCache.set(hex, M.S(hex, 0.88, 0, { map: cloneTex(roofTex, 3.4, 2.2) }));
    return roofCache.get(hex);
  };
  const gGlass = M.S(0x2c3b48, 0.16, 0.35, { envMapIntensity: 1.2 });
  const whiteTrim = flat(0xf3efe6, 0.72);
  const markingW = flat(0xf1ecdf, 0.78);
  const markingY = flat(0xdfac33, 0.72);

  /* ---------------- road, sidewalks, curbs ---------------- */
  // road: z 22.2 .. 30.4
  planeMesh(176, 8.2, asphaltMat, 0, -0.202, 26.3, { rx: -Math.PI / 2, parent: street });
  // sidewalks + curbs
  boxMesh(176, 0.07, 1.55, sidewalkMat, 0, -0.185, 21.265, { parent: street });   // near: 20.49..22.04
  boxMesh(176, 0.07, 1.55, sidewalkMat, 0, -0.185, 31.335, { parent: street });   // far: 30.56..32.11
  boxMesh(176, 0.16, 0.16, M.concreteLight, 0, -0.18, 22.12, { parent: street });
  boxMesh(176, 0.16, 0.16, M.concreteLight, 0, -0.18, 30.48, { parent: street });
  // road markings
  const mk = (w, d, x, z, mat) => boxMesh(w, 0.012, d, mat, x, -0.195, z, { parent: street });
  for (let x = -72; x <= 80; x += 6.2) mk(2.7, 0.14, x, 26.3, markingY);            // centre dashes
  mk(176, 0.1, 0, 22.95, markingW); mk(176, 0.1, 0, 29.65, markingW);              // edge lines
  // zebra crossing in front of the house path (x ~ 3.3)
  for (let z = 23.05; z <= 29.7; z += 0.92) mk(2.5, 0.46, 3.3, z, markingW);
  mk(0.22, 3.9, 5.35, 24.45, markingW); mk(0.22, 3.9, 1.25, 28.05, markingW);      // stop lines

  /* ---------------- our front boundary wall, letterbox, hydrant, bins ---------------- */
  (function boundaryWall() {
    const z = 20.24;
    function run(x0, x1) {
      const L = x1 - x0, cx = (x0 + x1) / 2;
      boxMesh(L, 0.58, 0.18, M.wallExt, cx, 0.07, z, { parent: street });
      boxMesh(L + 0.06, 0.06, 0.24, M.concreteLight, cx, 0.39, z, { parent: street });
      const n = Math.max(2, Math.round(L / 2.6));
      for (let i = 0; i <= n; i++) {
        const px = x0 + (L * i) / n;
        boxMesh(0.28, 0.74, 0.28, M.wallExt, px, 0.15, z, { parent: street });
        boxMesh(0.34, 0.06, 0.34, M.concreteLight, px, 0.55, z, { parent: street });
      }
    }
    run(0.15, 2.45); run(4.15, 15.85);
  })();
  // letterbox
  {
    const g = new THREE.Group(); place(g, 4.85, 20.05); street.add(g);
    boxMesh(0.1, 1.05, 0.1, M.blackMetal, 0, 0.3, 0, { parent: g });
    rboxMesh(0.44, 0.27, 0.3, 0.04, M.fasciaDark, 0, 0.95, 0, { parent: g });
    boxMesh(0.3, 0.03, 0.02, M.brass, 0, 0.93, 0.155, { parent: g });
    boxMesh(0.2, 0.075, 0.02, M.brass, 0, 0.7, 0.06, { parent: g });
  }
  // fire hydrant
  {
    const g = new THREE.Group(); place(g, 10.4, 21.8, 0, -0.15); street.add(g);
    const red = flat(0xb23a30, 0.6, 0.15);
    cylMesh(0.13, 0.15, 0.09, red, 0, 0.045, 0, { parent: g, radial: 16 });
    cylMesh(0.095, 0.11, 0.52, red, 0, 0.34, 0, { parent: g, radial: 16 });
    cylMesh(0.12, 0.12, 0.05, M.brass, 0, 0.61, 0, { parent: g, radial: 16 });
    sphMesh(0.095, red, 0, 0.665, 0, { parent: g, ws: 16, hs: 10 });
    for (const s of [-1, 1]) cylMesh(0.05, 0.05, 0.14, red, s * 0.15, 0.42, 0, { parent: g, rz: Math.PI / 2, radial: 12 });
    cylMesh(0.06, 0.06, 0.13, red, 0, 0.42, -0.14, { parent: g, rx: Math.PI / 2, radial: 12 });
  }
  // wheelie bins
  for (const [bx, bz, col, ry] of [[1.35, 21.78, 0x2f4a3f, 0.12], [17.1, 21.78, 0x35455c, -0.1]]) {
    const g = new THREE.Group(); place(g, bx, bz, ry, -0.15); street.add(g);
    const bm = flat(col, 0.75);
    rboxMesh(0.52, 0.86, 0.58, 0.05, bm, 0, 0.5, 0, { parent: g });
    rboxMesh(0.58, 0.08, 0.64, 0.03, flat(col, 0.65), 0, 0.97, -0.02, { parent: g, rx: -0.06 });
    for (const s of [-1, 1]) cylMesh(0.09, 0.09, 0.05, M.blackMetal, s * 0.24, 0.09, -0.24, { parent: g, rz: Math.PI / 2, radial: 12 });
  }

  /* ---------------- neighbour houses ---------------- */
  const makeHouse = (o) => {
    const {
      x, z, w, d, ry = 0, floors = 2, fh = 2.82, body = 0xe3d7c3, style = 'stucco',
      roof = 'gable', ridge = 'x', roofColor = 0x4a4e54, roofH = floors > 1 ? 2.0 : 1.75,
      accent = 0x3c565d, shutters = false, doorX = -w * 0.16, doorColor = 0x5a3c28,
      garageX = null, yard = 6, balconyX = null, chimney = false, slat = false,
      winFront = [], winSide = [], winBack = [], door = true,
    } = o;
    const g = new THREE.Group(); place(g, x, z, ry, -0.22); street.add(g);
    const bodyMat = wallOf(body, style);
    const roofMat = roofOf(roofColor);
    const accentMat = flat(accent, 0.82);
    const doorMat = flat(doorColor, 0.6);
    const trimMat = whiteTrim;
    const wallH = floors * fh, base = 0.36, top = base + wallH;
    // plinth + walls + floor bands
    boxMesh(w + 0.26, 0.38, d + 0.26, M.concrete, 0, 0.19, 0, { parent: g });
    boxMesh(w, wallH, d, bodyMat, 0, base + wallH / 2, 0, { parent: g });
    for (let f = 1; f < floors; f++) boxMesh(w + 0.1, 0.13, d + 0.1, trimMat, 0, base + f * fh, 0, { parent: g });
    // corner boards
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.16, wallH, 0.16, trimMat, sx * (w / 2 - 0.02), base + wallH / 2, sz * (d / 2 - 0.02), { parent: g });

    function addWin(face, u, y, ww, wh, opt = {}) {
      const { mull = 1, shut = shutters, fm = trimMat, gm = gGlass, sill = true, head = style === 'classic' } = opt;
      const grp = new THREE.Group(); g.add(grp);
      if (face === 'front') grp.position.set(u, y, d / 2);
      else if (face === 'back') { grp.position.set(-u, y, -d / 2); grp.rotation.y = Math.PI; }
      else if (face === 'right') { grp.position.set(w / 2, y, -u); grp.rotation.y = Math.PI / 2; }
      else { grp.position.set(-w / 2, y, u); grp.rotation.y = -Math.PI / 2; }
      boxMesh(ww + 0.18, wh + 0.18, 0.08, fm, 0, 0, 0.03, { parent: grp });
      planeMesh(ww, wh, gm, 0, 0, 0.075, { parent: grp });
      for (let i = 1; i <= mull; i++) boxMesh(0.05, wh + 0.04, 0.035, fm, -ww / 2 + (ww * i) / (mull + 1), 0, 0.085, { parent: grp });
      if (wh > 1.15) boxMesh(ww + 0.04, 0.05, 0.035, fm, 0, wh * 0.2, 0.085, { parent: grp });
      if (sill) boxMesh(ww + 0.32, 0.075, 0.18, fm, 0, -wh / 2 - 0.1, 0.07, { parent: grp });
      if (shut) for (const s of [-1, 1]) {
        const sx = s * (ww / 2 + 0.17 + ww * 0.2);
        boxMesh(ww * 0.4, wh + 0.14, 0.055, accentMat, sx, 0, 0.05, { parent: grp });
        for (let k = 0; k < 3; k++) boxMesh(ww * 0.3, 0.025, 0.02, flat(0x1c1c1c, 0.9), sx, -wh * 0.26 + k * wh * 0.26, 0.082, { parent: grp });
      }
      if (head) boxMesh(ww + 0.38, 0.1, 0.14, fm, 0, wh / 2 + 0.15, 0.06, { parent: grp });
      return grp;
    }

    // door + porch
    if (door) {
      const px = doorX;
      boxMesh(2.1, 0.16, 1.1, M.concreteLight, px, 0.26, d / 2 + 0.55, { parent: g });
      boxMesh(2.1, 0.14, 0.4, M.concreteLight, px, 0.14, d / 2 + 1.28, { parent: g });
      boxMesh(1.18, 2.3, 0.09, trimMat, px, base + 1.15, d / 2 + 0.03, { parent: g });
      boxMesh(1.0, 2.14, 0.08, doorMat, px, base + 1.08, d / 2 + 0.07, { parent: g });
      boxMesh(0.16, 1.25, 0.02, gGlass, px + 0.26, base + 1.35, d / 2 + 0.115, { parent: g });
      boxMesh(0.07, 0.07, 0.07, M.brass, px - 0.36, base + 1.1, d / 2 + 0.13, { parent: g });
      if (style === 'classic' || style === 'brick') {
        boxMesh(2.5, 0.13, 1.25, roofMat, px, base + 2.45, d / 2 + 0.58, { parent: g });
        for (const s of [-1, 1]) boxMesh(0.14, 2.42, 0.14, trimMat, px + s * 1.15, base + 1.21, d / 2 + 1.1, { parent: g });
      } else {
        boxMesh(2.0, 0.1, 0.95, trimMat, px, base + 2.5, d / 2 + 0.45, { parent: g });
        for (const s of [-1, 1]) boxMesh(0.09, 0.09, 0.09, trimMat, px + s * 0.85, base + 2.44, d / 2 + 0.85, { parent: g });
      }
      boxMesh(0.11, 0.2, 0.09, M.blackMetal, px + 0.78, base + 1.9, d / 2 + 0.07, { parent: g });
      boxMesh(0.075, 0.11, 0.03, M.globeOn, px + 0.78, base + 1.9, d / 2 + 0.12, { parent: g });
      boxMesh(1.6, 0.1, 0.34, M.concreteLight, px, 0.07, d / 2 + 1.6, { parent: g });
      // walkway to sidewalk
      const wl = yard - 1.8;
      if (wl > 0.4) boxMesh(1.15, 0.04, wl, M.concreteLight, px, 0.02, d / 2 + 1.78 + wl / 2, { parent: g });
    }
    // garage
    if (garageX !== null) {
      const gx = garageX;
      boxMesh(2.95, 2.4, 0.08, trimMat, gx, base + 1.2, d / 2 + 0.02, { parent: g });
      boxMesh(2.72, 2.2, 0.1, flat(0xd6d4cc, 0.72), gx, base + 1.1, d / 2 + 0.06, { parent: g });
      for (let k = 1; k <= 4; k++) boxMesh(2.62, 0.03, 0.02, flat(0xb4b1a8, 0.75), gx, base + 0.3 + k * 0.42, d / 2 + 0.115, { parent: g });
      const dl = Math.max(0.3, yard - 0.12);
      boxMesh(2.9, 0.045, dl, driveMat, gx, 0.025, d / 2 + 0.12 + dl / 2, { parent: g });
      boxMesh(0.14, 0.16, 0.08, M.blackMetal, gx, base + 2.6, d / 2 + 0.07, { parent: g });
      boxMesh(0.1, 0.09, 0.03, M.globeOn, gx, base + 2.6, d / 2 + 0.12, { parent: g });
    }
    // balcony (upper floor, front)
    if (balconyX !== null) {
      const bw = w * 0.56, bx = balconyX, by = base + fh - 0.04, bz = d / 2 + 0.6;
      boxMesh(bw, 0.14, 1.2, trimMat, bx, by, bz, { parent: g });
      const ry0 = by + 0.07;
      boxMesh(bw - 0.12, 0.9, 0.05, style === 'modern' ? M.glassRail : trimMat, bx, ry0 + 0.5, bz + 0.55, { parent: g });
      boxMesh(bw, 0.07, 0.09, M.blackMetal, bx, ry0 + 0.99, bz + 0.55, { parent: g });
      for (let i = 0; i <= 4; i++) boxMesh(0.06, 1.0, 0.06, M.blackMetal, bx - bw / 2 + 0.05 + (i * (bw - 0.1)) / 4, ry0 + 0.5, bz + 0.55, { parent: g });
      for (const s of [-1, 1]) {
        boxMesh(0.05, 0.9, 1.08, style === 'modern' ? M.glassRail : trimMat, bx + s * (bw / 2 - 0.03), ry0 + 0.5, bz, { parent: g });
        boxMesh(0.07, 0.07, 1.14, M.blackMetal, bx + s * (bw / 2 - 0.03), ry0 + 0.99, bz, { parent: g });
      }
      addWin('front', bx, base + fh + 1.16, 0.95, 1.95, { mull: 1, sill: false, shut: false });
    }
    // timber slat accent
    if (slat) {
      boxMesh(1.7, wallH * 0.98, 0.07, M.slatMatTall, doorX, base + wallH / 2, d / 2 + 0.04, { parent: g });
    }
    // windows
    for (const [u, f, ww, wh, op] of winFront) addWin('front', u, base + (f - 1) * fh + 1.55, ww, wh, op || {});
    for (const [fc, u, f, ww, wh, op] of winSide) addWin(fc, u, base + (f - 1) * fh + 1.55, ww, wh, op || { mull: 1, shut: false });
    for (const [u, f, ww, wh] of winBack) addWin('back', u, base + (f - 1) * fh + 1.55, ww, wh, { mull: 1, shut: false });

    // roof
    if (roof === 'flat') {
      boxMesh(w + 0.34, 0.2, d + 0.34, roofMat, 0, top + 0.1, 0, { parent: g });
      const ph = 0.42, py = top + 0.1 + ph / 2;
      boxMesh(w + 0.5, ph, 0.18, bodyMat, 0, py, d / 2 + 0.16, { parent: g });
      boxMesh(w + 0.5, ph, 0.18, bodyMat, 0, py, -d / 2 - 0.16, { parent: g });
      boxMesh(0.18, ph, d + 0.5, bodyMat, w / 2 + 0.16, py, 0, { parent: g });
      boxMesh(0.18, ph, d + 0.5, bodyMat, -w / 2 - 0.16, py, 0, { parent: g });
      // coping
      boxMesh(w + 0.62, 0.06, 0.26, M.fasciaDark, 0, top + 0.1 + ph + 0.03, d / 2 + 0.16, { parent: g });
      boxMesh(w + 0.62, 0.06, 0.26, M.fasciaDark, 0, top + 0.1 + ph + 0.03, -d / 2 - 0.16, { parent: g });
      boxMesh(0.26, 0.06, d + 0.62, M.fasciaDark, w / 2 + 0.16, top + 0.1 + ph + 0.03, 0, { parent: g });
      boxMesh(0.26, 0.06, d + 0.62, M.fasciaDark, -w / 2 - 0.16, top + 0.1 + ph + 0.03, 0, { parent: g });
      boxMesh(0.9, 0.55, 0.7, M.steelDark, w * 0.22, top + 0.48, -d * 0.16, { parent: g });
      cylMesh(0.22, 0.22, 0.03, M.blackMetal, w * 0.22, top + 0.77, -d * 0.16, { parent: g, radial: 18 });
      // wood slat panel on roof edge for modern look
      boxMesh(w * 0.3, ph + 0.1, 0.05, M.slatMatTall, -w * 0.22, py, d / 2 + 0.27, { parent: g });
    } else if (roof === 'hip') {
      boxMesh(w + 0.95, 0.15, d + 0.95, trimMat, 0, top + 0.02, 0, { parent: g });
      const baseW = w + 0.95, baseD = d + 0.95;
      const geo = new THREE.CylinderGeometry(0.05, 1, 1, 4, 1);
      geo.rotateY(Math.PI / 4);
      // swap so rotateY(45deg) square aligns with x/z
      const m = new THREE.Mesh(geo, roofMat);
      m.scale.set(baseW / Math.SQRT2, roofH, baseD / Math.SQRT2);
      m.position.set(0, top + 0.09 + roofH / 2, 0);
      g.add(m);
    } else {
      const ov = 0.44;
      if (ridge === 'z') {
        const half = w / 2 + ov, slope = Math.hypot(half, roofH), ang = Math.atan2(roofH, half);
        for (const s of [-1, 1]) {
          const slab = boxMesh(slope + 0.14, 0.14, d + 2 * ov, roofMat, (s * half) / 2, top + roofH / 2, 0, { parent: g });
          slab.rotation.z = -s * ang;
        }
        boxMesh(0.18, 0.13, d + 2 * ov + 0.06, roofMat, 0, top + roofH + 0.04, 0, { parent: g });
        const shp = new THREE.Shape(); shp.moveTo(-w / 2, 0); shp.lineTo(w / 2, 0); shp.lineTo(0, roofH); shp.closePath();
        const tg = new THREE.ShapeGeometry(shp);
        for (const s of [1, -1]) {
          const m = new THREE.Mesh(tg, bodyMat); m.position.set(0, top, s * (d / 2 + 0.004)); if (s < 0) m.rotation.y = Math.PI; g.add(m);
        }
        // small attic vent
        boxMesh(0.6, 0.4, 0.06, trimMat, 0, top + roofH * 0.32, d / 2 + 0.05, { parent: g });
        boxMesh(0.46, 0.28, 0.05, flat(0x2c3a44, 0.3, 0.3), 0, top + roofH * 0.32, d / 2 + 0.08, { parent: g });
      } else {
        const half = d / 2 + ov, slope = Math.hypot(half, roofH), ang = Math.atan2(roofH, half);
        for (const s of [-1, 1]) {
          const slab = boxMesh(w + 2 * ov, 0.14, slope + 0.14, roofMat, 0, top + roofH / 2, (s * half) / 2, { parent: g });
          slab.rotation.x = s * ang;
        }
        boxMesh(w + 2 * ov + 0.06, 0.13, 0.18, roofMat, 0, top + roofH + 0.04, 0, { parent: g });
        const shp = new THREE.Shape(); shp.moveTo(-d / 2, 0); shp.lineTo(d / 2, 0); shp.lineTo(0, roofH); shp.closePath();
        const tg = new THREE.ShapeGeometry(shp);
        for (const s of [1, -1]) {
          const m = new THREE.Mesh(tg, bodyMat); m.position.set(s * (w / 2 + 0.004), top, 0); m.rotation.y = (s * Math.PI) / 2; g.add(m);
        }
      }
    }
    if (chimney) {
      const cx = w * 0.28, cz = -d * 0.14, ch = 1.5;
      const cy = top + roofH * 0.5;
      boxMesh(0.52, ch, 0.52, style === 'brick' ? bodyMat : wallOf(0x9a604c, 'brick'), cx, cy + 0.25, cz, { parent: g });
      boxMesh(0.66, 0.1, 0.66, M.concrete, cx, cy + 0.25 + ch / 2 + 0.05, cz, { parent: g });
      cylMesh(0.08, 0.09, 0.22, flat(0x3c3c3c, 0.8), cx - 0.12, cy + 0.25 + ch / 2 + 0.2, cz, { parent: g, radial: 10 });
      cylMesh(0.08, 0.09, 0.22, flat(0x3c3c3c, 0.8), cx + 0.12, cy + 0.25 + ch / 2 + 0.2, cz, { parent: g, radial: 10 });
    }
    return g;
  };

  const sideWins = (sides, floors, d) => {
    const arr = [];
    for (const s of sides) for (let f = 1; f <= floors; f++) {
      arr.push([s, 1.7, f, 1.15, 1.3, { shut: false }]);
      arr.push([s, -d * 0.22, f, 1.0, 1.3, { shut: false }]);
    }
    return arr;
  };

  // ----- same-side neighbours (face south, +z) -----
  makeHouse({
    x: -11.6, z: 6.3, w: 12, d: 10, yard: 9.19, floors: 2, style: 'classic', body: 0xdccbb2,
    roof: 'gable', ridge: 'x', roofColor: 0x8f4a35, shutters: true, accent: 0x3c575e,
    doorX: -3.4, garageX: 2.7, chimney: true,
    winFront: [[-0.8, 1, 1.25, 1.45], [5.0, 1, 1.05, 1.4], [-3.8, 2, 1.25, 1.35], [-0.8, 2, 1.35, 1.4], [2.0, 2, 1.25, 1.35], [5.0, 2, 1.05, 1.3]],
    winSide: sideWins(['left', 'right'], 2, 10),
  });
  makeHouse({
    x: 26.2, z: 5.3, w: 12.5, d: 10.4, yard: 9.99, floors: 2, style: 'modern', body: 0xe9e4d9,
    roof: 'flat', roofColor: 0x3a3e43, accent: 0x3a3e43, shutters: false,
    doorX: -2.9, garageX: 2.8, balconyX: 0.35, slat: true,
    winFront: [[-0.4, 1, 1.7, 1.75, { mull: 2, shut: false, head: false }], [5.2, 1, 1.8, 1.75, { mull: 2, shut: false, head: false }], [2.9, 2, 1.45, 1.5, { shut: false, head: false }], [-2.3, 2, 1.2, 1.85, { shut: false, sill: false, head: false }]],
    winSide: sideWins(['left', 'right'], 2, 10.4),
  });
  makeHouse({
    x: -32.5, z: 6.8, w: 11.5, d: 9.8, yard: 8.79, floors: 2, style: 'siding', body: 0xa9b5a6,
    roof: 'gable', ridge: 'z', roofColor: 0x3c4147, accent: 0x2f454b, shutters: false,
    doorX: -1.9, garageX: 2.7,
    winFront: [[-4.2, 1, 1.15, 1.4], [0.5, 1, 1.4, 1.45], [-3.4, 2, 1.1, 1.3], [0.0, 2, 1.35, 1.4], [3.3, 2, 0.95, 1.25]],
    winSide: sideWins(['right'], 2, 9.8),
  });
  makeHouse({
    x: 46.8, z: 6.0, w: 12, d: 10, yard: 9.49, floors: 2, style: 'stucco', body: 0xd6ad8f,
    roof: 'hip', roofColor: 0x5d5148, accent: 0x5b4638, shutters: true,
    doorX: -2.3, garageX: 2.7,
    winFront: [[0.3, 1, 1.4, 1.45], [5.0, 1, 1.05, 1.4], [-3.4, 2, 1.2, 1.3], [0.0, 2, 1.4, 1.4], [3.2, 2, 1.2, 1.3]],
    winSide: sideWins(['left'], 2, 10),
  });
  makeHouse({
    x: 62.5, z: 5.8, w: 11.5, d: 9.8, yard: 9.59, floors: 1, style: 'modern', body: 0xece6da,
    roof: 'flat', roofColor: 0x3a3e43, accent: 0x3a3e43, shutters: false, doorX: -2.4, garageX: 2.6, slat: true,
    winFront: [[0.4, 1, 1.8, 1.8, { mull: 2, shut: false, head: false }], [5.1, 1, 1.4, 1.8, { shut: false, head: false }]],
    winSide: sideWins(['left'], 1, 9.8),
  });

  // ----- across-the-street houses (face north, ry = PI) -----
  makeHouse({
    x: -25.5, z: 44.0, ry: Math.PI, w: 12.5, d: 10, yard: 6.89, floors: 2, style: 'classic', body: 0xe4d7c2,
    roof: 'gable', ridge: 'z', roofColor: 0x454a51, shutters: true, accent: 0x445b52,
    doorX: -2.4, garageX: 2.8, chimney: true,
    winFront: [[-4.3, 1, 1.15, 1.4], [-0.4, 1, 1.5, 1.45], [5.0, 1, 1.05, 1.4], [-3.8, 2, 1.15, 1.3], [-0.4, 2, 1.3, 1.4], [2.9, 2, 1.15, 1.3]],
    winSide: sideWins(['left', 'right'], 2, 10),
  });
  makeHouse({
    x: -9.5, z: 44.6, ry: Math.PI, w: 11.5, d: 9.6, yard: 7.69, floors: 2, style: 'modern', body: 0xece7dc,
    roof: 'flat', roofColor: 0x3b3f44, accent: 0x3b3f44, shutters: false,
    doorX: -2.3, garageX: 2.6, balconyX: 0.5, slat: true,
    winFront: [[-0.2, 1, 1.7, 1.75, { mull: 2, shut: false, head: false }], [5.0, 1, 1.3, 1.75, { shut: false, head: false }], [3.0, 2, 1.4, 1.5, { shut: false, head: false }], [-2.0, 2, 1.15, 1.8, { shut: false, sill: false, head: false }]],
    winSide: sideWins(['left', 'right'], 2, 9.6),
  });
  makeHouse({
    x: 7.4, z: 44.2, ry: Math.PI, w: 13, d: 10.4, yard: 6.89, floors: 2, style: 'classic', body: 0xa9bac2,
    roof: 'gable', ridge: 'x', roofColor: 0x9a5640, shutters: true, accent: 0x2f4850,
    doorX: -3.3, garageX: 2.9, chimney: true,
    winFront: [[-0.9, 1, 1.5, 1.5], [5.1, 1, 1.0, 1.4], [-4.2, 2, 1.15, 1.3], [-1.0, 2, 1.35, 1.4], [1.9, 2, 1.35, 1.4], [5.1, 2, 1.05, 1.3]],
    winSide: sideWins(['left', 'right'], 2, 10.4),
  });
  makeHouse({
    x: 25.0, z: 44.4, ry: Math.PI, w: 12.5, d: 10, yard: 7.29, floors: 2, style: 'stucco', body: 0xd9c3a3,
    roof: 'hip', roofColor: 0x5b4d43, accent: 0x4a3a30, shutters: false,
    doorX: -2.2, garageX: 2.8,
    winFront: [[-0.4, 1, 1.6, 1.45], [5.1, 1, 1.0, 1.4], [-3.8, 2, 1.15, 1.3], [-0.4, 2, 1.45, 1.4], [2.9, 2, 1.15, 1.3]],
    winSide: sideWins(['left', 'right'], 2, 10),
  });
  makeHouse({
    x: 42.2, z: 43.3, ry: Math.PI, w: 11.5, d: 9.6, yard: 6.39, floors: 1, style: 'siding', body: 0xb7c1ad,
    roof: 'gable', ridge: 'z', roofColor: 0x41464c, shutters: true, accent: 0x6d4b3b,
    doorX: -1.9, garageX: 2.6, roofH: 1.85,
    winFront: [[-4.2, 1, 1.15, 1.35], [0.3, 1, 1.4, 1.4], [4.9, 1, 1.0, 1.35]],
    winSide: sideWins(['left', 'right'], 1, 9.6),
  });
  makeHouse({
    x: -42.5, z: 43.8, ry: Math.PI, w: 11.8, d: 10, yard: 6.69, floors: 2, style: 'brick', body: 0xa9705a,
    roof: 'gable', ridge: 'z', roofColor: 0x4a4d52, shutters: false, accent: 0x2e3c42,
    doorX: -2.0, garageX: 2.8, chimney: true,
    winFront: [[-4.2, 1, 1.2, 1.4], [-0.1, 1, 1.4, 1.4], [4.9, 1, 1.0, 1.4], [-3.6, 2, 1.2, 1.3], [-0.4, 2, 1.35, 1.4], [2.9, 2, 1.2, 1.3]],
    winSide: sideWins(['left', 'right'], 2, 10),
  });
  makeHouse({
    x: 58.6, z: 44.0, ry: Math.PI, w: 11.5, d: 9.8, yard: 7.0, floors: 1, style: 'stucco', body: 0xe2d3bd,
    roof: 'hip', roofColor: 0x51463e, accent: 0x4a3a30, shutters: true, doorX: -2.0, garageX: 2.6, roofH: 1.9,
    winFront: [[0.2, 1, 1.5, 1.4], [5.0, 1, 1.0, 1.35]],
    winSide: sideWins(['left', 'right'], 1, 9.8),
  });

  /* ---------------- streetlights ---------------- */
  const nearLights = [-24, -3.8, 13.0, 30, 48, 66, -44];
  const farLights = [-31, -6.2, 15.2, 36, 55, 70, -52];
  function streetLight(x, z, toward) {
    const g = new THREE.Group(); place(g, x, z, toward > 0 ? 0 : Math.PI, -0.15); street.add(g);
    cylMesh(0.17, 0.21, 0.32, M.concreteLight, 0, 0.16, 0, { parent: g, radial: 12 });
    cylMesh(0.05, 0.085, 6.3, M.blackMetal, 0, 3.45, 0, { parent: g, radial: 12 });
    cylBetween(V(0, 6.55, 0), V(0, 6.9, 0.7), 0.045, M.blackMetal, g, 8);
    cylBetween(V(0, 6.9, 0.7), V(0, 6.86, 1.6), 0.04, M.blackMetal, g, 8);
    rboxMesh(0.3, 0.1, 0.62, 0.04, M.blackMetal, 0, 6.82, 1.66, { parent: g });
    boxMesh(0.22, 0.022, 0.5, M.streetGlow, 0, 6.765, 1.66, { parent: g });
  }
  for (const x of nearLights) streetLight(x, 21.92, 1);
  for (const x of farLights) streetLight(x, 30.62, -1);
  // two real point lights for evening street glow
  for (const [lx, ly, lz, base] of [[13.0, 6.55, 23.5, 1.15], [-6.2, 6.55, 29.1, 1.15]]) {
    const l = new THREE.PointLight(0xffd9a0, base, 19, 2);
    l.position.set(lx, ly, lz); street.add(l);
    lamps.push({ light: l, base });
  }

  /* ---------------- parked cars ---------------- */
  const tireMat = flat(0x121316, 0.92);
  function makeCar({ x, z, ry = 0, color = 0x2c4a6b, kind = 'sedan' }) {
    const paint = flat(color, 0.3, 0.45);
    const g = new THREE.Group(); place(g, x, z, ry, -0.2); street.add(g);
    const len = kind === 'suv' ? 4.5 : kind === 'hatch' ? 3.9 : 4.45;
    const wid = kind === 'suv' ? 1.86 : 1.78;
    const bodyH = kind === 'suv' ? 0.72 : 0.58;
    const bodyY = 0.32 + bodyH / 2;
    rboxMesh(len, bodyH, wid, 0.16, paint, 0, bodyY, 0, { parent: g });
    const cl = kind === 'suv' ? 2.7 : kind === 'hatch' ? 2.15 : 2.1;
    const cOff = kind === 'suv' ? -0.35 : kind === 'hatch' ? -0.55 : -0.22;
    const ch = kind === 'suv' ? 0.6 : 0.5;
    const cy = 0.32 + bodyH + ch / 2 - 0.06;
    rboxMesh(cl, ch, wid - 0.2, 0.14, gGlass, cOff, cy, 0, { parent: g });
    rboxMesh(cl - 0.45, 0.075, wid - 0.28, 0.03, paint, cOff - 0.03, cy + ch / 2 + 0.015, 0, { parent: g });
    // bonnet / boot shoulders
    if (kind === 'sedan') {
      rboxMesh(1.25, 0.12, wid - 0.12, 0.05, paint, len / 2 - 0.68, 0.32 + bodyH + 0.02, 0, { parent: g });
      rboxMesh(0.78, 0.1, wid - 0.12, 0.04, paint, -len / 2 + 0.42, 0.32 + bodyH + 0.01, 0, { parent: g });
    }
    // pillars (paint) at A & C positions
    for (const s of [-1, 1]) {
      boxMesh(0.07, ch, 0.05, paint, cOff + cl / 2 - 0.12, cy, s * (wid / 2 - 0.085), { parent: g, rz: 0.32 });
      boxMesh(0.07, ch, 0.05, paint, cOff - cl / 2 + 0.1, cy, s * (wid / 2 - 0.085), { parent: g, rz: -0.22 });
      boxMesh(0.12, 0.08, 0.14, paint, cOff + cl / 2 - 0.25, cy - 0.12, s * (wid / 2 + 0.04), { parent: g });
    }
    // wheels
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wx = sx * (len / 2 - 0.82), wz = sz * (wid / 2 - 0.03);
      cylMesh(0.34, 0.34, 0.24, tireMat, wx, 0.34, wz, { parent: g, rx: Math.PI / 2, radial: 20 });
      cylMesh(0.2, 0.2, 0.03, M.steel, wx, 0.34, wz + sz * 0.12, { parent: g, rx: Math.PI / 2, radial: 16 });
    }
    // lights, grille, plates
    const headMat = flat(0xfff4dc, 0.25);
    const tailMat = flat(0xb02c22, 0.35);
    for (const s of [-1, 1]) {
      boxMesh(0.07, 0.11, 0.34, headMat, len / 2 - 0.01, 0.32 + bodyH - 0.13, s * (wid / 2 - 0.36), { parent: g });
      boxMesh(0.07, 0.11, 0.34, tailMat, -len / 2 + 0.01, 0.32 + bodyH - 0.13, s * (wid / 2 - 0.36), { parent: g });
    }
    boxMesh(0.07, 0.15, wid - 0.64, M.blackMetal, len / 2 + 0.005, 0.5, 0, { parent: g });
    boxMesh(0.07, 0.14, wid - 0.56, M.blackMetal, -len / 2 - 0.005, 0.5, 0, { parent: g });
    boxMesh(0.03, 0.11, 0.36, M.trim, len / 2 + 0.045, 0.44, 0, { parent: g });
    boxMesh(0.03, 0.11, 0.36, M.trim, -len / 2 - 0.045, 0.44, 0, { parent: g });
  }
  makeCar({ x: -5.8, z: 23.35, ry: 0, color: 0x33495e, kind: 'sedan' });
  makeCar({ x: 22.0, z: 29.2, ry: Math.PI, color: 0xaeb2b6, kind: 'suv' });
  makeCar({ x: -26.5, z: 29.2, ry: Math.PI, color: 0x6f2f2c, kind: 'sedan' });
  makeCar({ x: 35.0, z: 23.35, ry: 0, color: 0xd9d9d6, kind: 'hatch' });
  makeCar({ x: 12.6, z: 29.2, ry: Math.PI, color: 0x4f6b5b, kind: 'sedan' });
  makeCar({ x: -41.5, z: 23.35, ry: 0, color: 0xc9b089, kind: 'suv' });

  /* ---------------- planting: hedges, street trees, back tree line ---------------- */
  let sk = 300;
  const hedgeRow = (x0, z0, x1, z1, n, s) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      addShrub(street, M, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, s * (0.9 + 0.2 * ((i * 7) % 3) / 2), ++sk, i % 2, -0.2);
    }
  };
  hedgeRow(-1.45, 13.2, -1.45, 19.3, 6, 0.6);
  hedgeRow(17.45, 13.0, 17.45, 19.3, 6, 0.6);
  hedgeRow(-20.2, 12.6, -20.2, 19.0, 5, 0.62);
  hedgeRow(35.4, 12.6, 35.4, 19.0, 5, 0.62);
  hedgeRow(-18.6, 34.2, -18.6, 38.8, 4, 0.62);
  hedgeRow(-1.7, 34.4, -1.7, 39.4, 4, 0.62);
  hedgeRow(15.6, 34.4, 15.6, 38.9, 4, 0.62);
  hedgeRow(33.9, 34.4, 33.9, 38.8, 4, 0.62);
  hedgeRow(50.4, 34.4, 50.4, 38.6, 4, 0.62);

  // foundation shrubs at neighbour porches (world coords)
  for (const [sx, sz, ss] of [
    [-30.2, 38.45, 0.5], [-27.6, 38.35, 0.42], [-21.0, 38.45, 0.52],
    [-13.8, 39.25, 0.48], [-5.0, 39.25, 0.5],
    [1.8, 38.45, 0.52], [3.6, 38.42, 0.4], [12.4, 38.45, 0.5],
    [20.2, 38.85, 0.5], [29.9, 38.85, 0.5],
    [36.9, 37.95, 0.48], [46.6, 37.95, 0.45],
    [-46.9, 38.25, 0.5], [-38.0, 38.25, 0.5],
    [-15.9, 11.9, 0.48], [-7.7, 11.9, 0.5], [-2.2, 11.95, 0.42], [-5.6, 11.95, 0.4],
    [22.1, 11.1, 0.48], [31.4, 11.1, 0.48],
    [-36.7, 12.3, 0.48], [-28.3, 12.3, 0.44],
    [42.3, 11.6, 0.45], [51.3, 11.6, 0.45],
  ]) addShrub(street, M, sx, sz, ss, ++sk, sk % 2, -0.2);

  // street trees (near yards + far yards + back line)
  for (const [tx, tz, th, sd] of [
    [-15.6, 18.7, 4.9, 121], [-22.6, 17.8, 5.4, 122], [10.7, 18.9, 4.5, 123], [13.7, 17.8, 3.7, 124],
    [20.9, 18.2, 4.9, 125], [30.6, 18.5, 5.2, 126], [39.8, 18.1, 4.6, 127], [-31.6, 18.4, 4.7, 128],
    [-40.6, 17.9, 5.2, 129], [52.5, 18.4, 5.0, 130], [63.5, 18.2, 4.6, 131], [-51.5, 18.4, 5.1, 132],
    [-35.2, 33.9, 4.7, 141], [-17.9, 34.2, 4.4, 142], [-1.5, 34.1, 4.0, 143], [16.1, 34.3, 4.2, 144],
    [33.6, 34.0, 4.6, 145], [50.9, 34.2, 4.2, 146], [65.0, 33.9, 4.8, 147], [-52.5, 34.2, 4.5, 148],
    [-20, -7, 5.6, 151], [24, -7.5, 5.8, 152], [-36, -6, 5.2, 153], [42, -7, 5.4, 154],
  ]) addTree(street, M, tx, tz, th, sd, -0.22);
  const br = rng(909);
  for (let i = 0; i < 16; i++) {
    const tx = -70 + i * 9.4 + (br() - 0.5) * 3.5, tz = 50 + br() * 7, th = 5.8 + br() * 2.8;
    addTree(street, M, tx, tz, th, 200 + i, -0.22);
  }

  /* ---------------- keep street cheap: no shadow-map participation ---------------- */
  street.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  // remove accidental undefined-ish material tricks if any (none)
  void V; void mesh; void sphMesh;
  return street;
}
