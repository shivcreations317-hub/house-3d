import * as THREE from 'three';
import { boxMesh, rboxMesh, mesh, planeMesh, cylMesh, sphMesh, cylBetween, cloneTex, curtainGeo, place, rng } from './lib.js';

export const WALL_H = 3.0;
const EXT = 0.24, INT = 0.14, THIN = 0.12;

/* ---------- curtains ---------- */
export function addCurtains(parent, M, { axis, at, from, to, wallT = 0.24, side = 1, top = 2.86, mat, panelW = 0.4, folds = 5, panels = 'both' }) {
  const off = wallT / 2 + 0.11;
  const h = top - 0.03;
  const m = mat.clone(); m.side = THREE.DoubleSide;
  const mk = (along) => {
    const g = curtainGeo(panelW, h, folds);
    if (axis === 'x') mesh(g, m, along, 0.03 + h / 2, at + side * off, { parent, cast: false, recv: false });
    else mesh(g, m, at + side * off, 0.03 + h / 2, along, { parent, ry: Math.PI / 2, cast: false, recv: false });
  };
  if (panels !== 'right') mk(from + panelW / 2 - 0.02);
  if (panels !== 'left') mk(to - panelW / 2 + 0.02);
  const rodLen = (to - from) + 0.55;
  const ry = top + 0.06;
  if (axis === 'x') cylMesh(0.014, 0.014, rodLen, M.brass, (from + to) / 2, ry, at + side * off, { parent, rx: Math.PI / 2, cast: false });
  else cylMesh(0.014, 0.014, rodLen, M.brass, at + side * off, ry, (from + to) / 2, { parent, rz: Math.PI / 2, cast: false });
}

export function buildShell(parent, M, T) {
  const shell = new THREE.Group(); shell.name = 'shell'; parent.add(shell);
  const D = (m) => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };

  /* ================= slab / floors ================= */
  boxMesh(16.8, 0.18, 11.8, M.concrete, 8, -0.09, 5.5, { parent: shell });

  function woodFloor(x0, x1, z0, z1) {
    const w = x1 - x0, d = z1 - z0;
    const mat = M.S(0xffffff, 0.62, 0, { map: cloneTex(T.woodFloor, w / 1.8, d / 1.8) });
    planeMesh(w, d, mat, (x0 + x1) / 2, 0.004, (z0 + z1) / 2, { rx: -Math.PI / 2, cast: false, parent: shell });
  }
  function tileFloor(x0, x1, z0, z1, tex, tileSize, y = 0.004) {
    const w = x1 - x0, d = z1 - z0;
    const mat = M.S(0xffffff, 0.42, 0, { map: cloneTex(tex, w / (tileSize * 4), d / (tileSize * 4)) });
    planeMesh(w, d, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, { rx: -Math.PI / 2, cast: false, parent: shell });
  }
  woodFloor(0, 8, 0, 11);              // hall
  tileFloor(8, 16, 0, 3.6, T.floorTile, 0.6);   // kitchen
  woodFloor(8, 16, 3.6, 7.4);          // master bedroom
  woodFloor(8, 16, 7.4, 11);           // bedroom 2
  tileFloor(8, 10.3, 3.6, 5.7, T.bathTile, 0.4, 0.008);     // master bath
  tileFloor(13.6, 16, 7.4, 9.6, T.bathTile, 0.4, 0.008);    // bath 2

  /* ================= walls ================= */
  function buildWall({ axis, at, from, to, t, mat, openings = [] }) {
    const ops = [...openings].sort((a, b) => a.from - b.from);
    const segs = []; let cur = from;
    for (const o of ops) {
      if (o.from > cur + 0.001) segs.push([cur, o.from, 0, WALL_H]);
      if (o.bottom > 0.001) segs.push([o.from, o.to, 0, o.bottom]);
      if (o.top < WALL_H - 0.001) segs.push([o.from, o.to, o.top, WALL_H]);
      cur = o.to;
    }
    if (cur < to - 0.001) segs.push([cur, to, 0, WALL_H]);
    for (const [a, b, y0, y1] of segs) {
      const len = b - a, hh = y1 - y0, cy = (y0 + y1) / 2;
      if (axis === 'x') boxMesh(len, hh, t, mat, (a + b) / 2, cy, at, { parent: shell });
      else boxMesh(t, hh, len, mat, at, cy, (a + b) / 2, { parent: shell });
    }
  }

  // exterior
  buildWall({ axis: 'x', at: 0, from: -0.12, to: 16.12, t: EXT, mat: M.wallExt, openings: [
    { from: 10.6, to: 13.4, bottom: 1.05, top: 2.35 },       // kitchen window
  ]});
  buildWall({ axis: 'x', at: 11, from: -0.12, to: 16.12, t: EXT, mat: M.wallExt, openings: [
    { from: 2.7, to: 3.9, bottom: 0, top: 2.25 },            // entrance
    { from: 5.0, to: 7.2, bottom: 0.05, top: 2.45 },         // sliding glass
    { from: 12.7, to: 14.5, bottom: 0.55, top: 2.45 },       // bedroom 2 window
  ]});
  buildWall({ axis: 'z', at: 0, from: 0.12, to: 10.88, t: EXT, mat: M.wallExt, openings: [
    { from: 1.8, to: 3.6, bottom: 0.9, top: 2.4 },           // dining window
    { from: 6.3, to: 7.7, bottom: 0.45, top: 2.45 },         // living window 1
    { from: 8.5, to: 9.9, bottom: 0.45, top: 2.45 },         // living window 2
  ]});
  buildWall({ axis: 'z', at: 16, from: 0.12, to: 10.88, t: EXT, mat: M.wallExt, openings: [
    { from: 4.3, to: 6.5, bottom: 0.5, top: 2.45 },          // master window
    { from: 8.95, to: 9.42, bottom: 1.35, top: 2.2 },        // bath 2 window
  ]});
  // interior
  buildWall({ axis: 'z', at: 8, from: 0, to: 11, t: INT, mat: M.wall, openings: [
    { from: 1.3, to: 2.6, bottom: 0, top: 2.2 },             // kitchen opening
    { from: 6.15, to: 7.05, bottom: 0, top: 2.1 },           // master door
    { from: 9.25, to: 10.15, bottom: 0, top: 2.1 },          // bed 2 door
  ]});
  buildWall({ axis: 'x', at: 3.6, from: 8, to: 16, t: INT, mat: M.wall });
  buildWall({ axis: 'x', at: 7.4, from: 8, to: 16, t: INT, mat: M.wall });
  // master bath
  buildWall({ axis: 'z', at: 10.3, from: 3.6, to: 5.7, t: THIN, mat: M.wall, openings: [
    { from: 4.75, to: 5.5, bottom: 0, top: 2.1 },
  ]});
  buildWall({ axis: 'x', at: 5.7, from: 8, to: 10.3, t: THIN, mat: M.wall });
  // bath 2
  buildWall({ axis: 'z', at: 13.6, from: 7.4, to: 9.6, t: THIN, mat: M.wall, openings: [
    { from: 8.05, to: 8.8, bottom: 0, top: 2.1 },
  ]});
  buildWall({ axis: 'x', at: 9.6, from: 13.6, to: 16, t: THIN, mat: M.wall });

  /* ================= windows ================= */
  function windowUnit({ axis, at, from, to, bottom, top, wallT = EXT, panes = 2, transom = false }) {
    const w = to - from, h = top - bottom, cy = (bottom + top) / 2;
    const g = new THREE.Group();
    if (axis === 'x') g.position.set((from + to) / 2, cy, at);
    else { g.position.set(at, cy, (from + to) / 2); g.rotation.y = -Math.PI / 2; }
    shell.add(g);
    const f = 0.055, fd = wallT + 0.045;
    boxMesh(f, h, fd, M.windowFrame, -w / 2 + f / 2, 0, 0, { parent: g, cast: false });
    boxMesh(f, h, fd, M.windowFrame, w / 2 - f / 2, 0, 0, { parent: g, cast: false });
    boxMesh(w - 2 * f, f, fd, M.windowFrame, 0, h / 2 - f / 2, 0, { parent: g, cast: false });
    boxMesh(w - 2 * f, f, fd, M.windowFrame, 0, -h / 2 + f / 2, 0, { parent: g, cast: false });
    for (let i = 1; i < panes; i++) {
      boxMesh(f * 0.65, h - 2 * f, fd * 0.85, M.windowFrame, -w / 2 + (w * i) / panes, 0, 0, { parent: g, cast: false });
    }
    if (transom) boxMesh(w - 2 * f, f * 0.65, fd * 0.85, M.windowFrame, 0, h * 0.18, 0, { parent: g, cast: false });
    planeMesh(w - 2 * f + 0.012, h - 2 * f + 0.012, M.glass, 0, 0, 0, { parent: g, cast: false, recv: false });
    // interior + exterior sill
    boxMesh(w + 0.12, 0.036, wallT + 0.18, M.trim, 0, -h / 2 - 0.015, 0, { parent: g, cast: false });
  }

  windowUnit({ axis: 'z', at: 0, from: 1.8, to: 3.6, bottom: 0.9, top: 2.4, panes: 2 });
  windowUnit({ axis: 'z', at: 0, from: 6.3, to: 7.7, bottom: 0.45, top: 2.45, panes: 2 });
  windowUnit({ axis: 'z', at: 0, from: 8.5, to: 9.9, bottom: 0.45, top: 2.45, panes: 2 });
  windowUnit({ axis: 'z', at: 16, from: 4.3, to: 6.5, bottom: 0.5, top: 2.45, panes: 3 });
  windowUnit({ axis: 'z', at: 16, from: 8.95, to: 9.42, bottom: 1.35, top: 2.2, panes: 1 });
  windowUnit({ axis: 'x', at: 0, from: 10.6, to: 13.4, bottom: 1.05, top: 2.35, panes: 3 });
  windowUnit({ axis: 'x', at: 11, from: 12.7, to: 14.5, bottom: 0.55, top: 2.45, panes: 2 });

  /* ================= trim & doors ================= */
  function openingTrim({ axis, at, from, to, top, wallT = INT, mat = M.trim, th = 0.065 }) {
    const w = to - from;
    const g = new THREE.Group();
    if (axis === 'x') g.position.set((from + to) / 2, 0, at);
    else { g.position.set(at, 0, (from + to) / 2); g.rotation.y = -Math.PI / 2; }
    shell.add(g);
    const d = wallT + 0.055;
    boxMesh(th, top, d, mat, -w / 2 + th / 2, top / 2, 0, { parent: g, cast: false });
    boxMesh(th, top, d, mat, w / 2 - th / 2, top / 2, 0, { parent: g, cast: false });
    boxMesh(w, th, d, mat, 0, top - th / 2, 0, { parent: g, cast: false });
  }

  function doorPanel({ hx, hz, width, height, yawDeg, mat, style = 'white', handle = true }) {
    const g = new THREE.Group();
    g.position.set(hx, 0, hz);
    g.rotation.y = THREE.MathUtils.degToRad(yawDeg);
    shell.add(g);
    const th = 0.05;
    boxMesh(width, height, th, mat, width / 2, height / 2 + 0.01, 0, { parent: g });
    if (style === 'slat') {
      for (let i = 1; i < Math.round(width / 0.12); i++) {
        for (const s of [1, -1]) {
          boxMesh(0.014, height - 0.14, 0.004, M.darkWood, i * 0.12, height / 2 + 0.01, s * (th / 2 + 0.003), { parent: g, cast: false });
        }
      }
    } else {
      for (const s of [1, -1]) {
        for (const fy of [0.34, 0.67]) {
          boxMesh(width - 0.16, 0.008, 0.004, M.groove, width / 2, height * fy, s * (th / 2 + 0.002), { parent: g, cast: false });
        }
      }
    }
    if (handle) {
      for (const s of [1, -1]) {
        cylMesh(0.013, 0.013, 0.055, M.brass, width - 0.09, 1.03, s * (th / 2 + 0.01), { parent: g, rx: Math.PI / 2, radial: 14 });
        boxMesh(0.12, 0.018, 0.018, M.brass, width - 0.15, 1.03, s * (th / 2 + 0.043), { parent: g });
      }
    }
    return g;
  }

  // entrance
  openingTrim({ axis: 'x', at: 11, from: 2.7, to: 3.9, top: 2.25, wallT: EXT, mat: M.windowFrame, th: 0.07 });
  doorPanel({ hx: 2.7, hz: 11, width: 1.185, height: 2.2, yawDeg: 68, mat: M.walnut, style: 'slat' });

  // sliding glass door (south wall)
  (function slidingDoor() {
    const from = 5.0, to = 7.2, bottom = 0.05, top = 2.45, z = 11;
    boxMesh(to - from, 0.06, 0.24, M.windowFrame, (from + to) / 2, top - 0.03, z, { parent: shell });
    boxMesh(to - from, 0.035, 0.24, M.windowFrame, (from + to) / 2, bottom + 0.017, z, { parent: shell });
    boxMesh(0.055, top - bottom, 0.24, M.windowFrame, from + 0.028, (top + bottom) / 2, z, { parent: shell });
    boxMesh(0.055, top - bottom, 0.24, M.windowFrame, to - 0.028, (top + bottom) / 2, z, { parent: shell });
    function panel(cx, cz) {
      const g = new THREE.Group(); place(g, cx, (top + bottom) / 2, cz); shell.add(g);
      const w = 1.09, h = top - bottom - 0.09, f = 0.05;
      boxMesh(w, f, 0.045, M.windowFrame, 0, h / 2 - f / 2, 0, { parent: g });
      boxMesh(w, f, 0.045, M.windowFrame, 0, -h / 2 + f / 2, 0, { parent: g });
      boxMesh(f, h, 0.045, M.windowFrame, -w / 2 + f / 2, 0, 0, { parent: g });
      boxMesh(f, h, 0.045, M.windowFrame, w / 2 - f / 2, 0, 0, { parent: g });
      planeMesh(w - 2 * f + 0.01, h - 2 * f + 0.01, M.glass, 0, 0, 0, { parent: g, cast: false, recv: false });
      return g;
    }
    panel(5.575, 11.035);
    panel(6.64, 10.965);
    cylMesh(0.016, 0.016, 0.3, M.chrome, 6.16, 1.05, 10.93, { parent: shell, radial: 14 });
  })();

  // kitchen opening
  openingTrim({ axis: 'z', at: 8, from: 1.3, to: 2.6, top: 2.2, wallT: INT, mat: M.oak, th: 0.06 });

  // master bedroom door
  openingTrim({ axis: 'z', at: 8, from: 6.15, to: 7.05, top: 2.1, wallT: INT });
  doorPanel({ hx: 8, hz: 6.15, width: 0.885, height: 2.07, yawDeg: -8, mat: M.trim });
  // bedroom 2 door
  openingTrim({ axis: 'z', at: 8, from: 9.25, to: 10.15, top: 2.1, wallT: INT });
  doorPanel({ hx: 8, hz: 10.15, width: 0.885, height: 2.07, yawDeg: 8, mat: M.trim });
  // master bath door
  openingTrim({ axis: 'z', at: 10.3, from: 4.75, to: 5.5, top: 2.1, wallT: THIN, th: 0.055 });
  doorPanel({ hx: 10.3, hz: 5.5, width: 0.74, height: 2.07, yawDeg: 70, mat: M.trim });
  // bath 2 door
  openingTrim({ axis: 'z', at: 13.6, from: 8.05, to: 8.8, top: 2.1, wallT: THIN, th: 0.055 });
  doorPanel({ hx: 13.6, hz: 8.8, width: 0.74, height: 2.07, yawDeg: -100, mat: M.trim });

  /* ================= ceiling (blocks sun, invisible from above) ================= */
  const ceil = planeMesh(16.5, 11.5, M.ceiling, 8, WALL_H, 5.5, { rx: Math.PI / 2, cast: true, recv: true, parent: shell });

  /* ================= roof (toggle) ================= */
  const roofGroup = new THREE.Group(); roofGroup.name = 'roof'; roofGroup.visible = false; parent.add(roofGroup);
  boxMesh(16.7, 0.24, 11.7, M.roof, 8, WALL_H + 0.12, 5.5, { parent: roofGroup, cast: false });
  const pT = 0.16, pH = 0.42, pY = WALL_H + 0.24 + pH / 2 - 0.02;
  boxMesh(17.0, pH, pT, M.wallExt, 8, pY, -0.33, { parent: roofGroup, cast: false });
  boxMesh(17.0, pH, pT, M.wallExt, 8, pY, 11.33, { parent: roofGroup, cast: false });
  boxMesh(pT, pH, 11.82, M.wallExt, -0.34, pY, 5.5, { parent: roofGroup, cast: false });
  boxMesh(pT, pH, 11.82, M.wallExt, 16.34, pY, 5.5, { parent: roofGroup, cast: false });

  /* ================= exterior dressing ================= */
  // ground
  planeMesh(90, 90, M.grass, 8, -0.22, 5.5, { rx: -Math.PI / 2, cast: false, parent: shell });
  // porch & steps & path
  boxMesh(3.4, 0.13, 1.25, M.concreteLight, 3.3, -0.075, 11.825, { parent: shell });
  boxMesh(3.0, 0.10, 0.42, M.concreteLight, 3.3, -0.12, 12.66, { parent: shell });
  boxMesh(2.6, 0.10, 0.42, M.concreteLight, 3.3, -0.18, 13.08, { parent: shell });
  boxMesh(1.25, 0.035, 9.0, M.paver, 3.3, -0.203, 17.75, { parent: shell, cast: false });
  // timber slat cladding on front facade
  function slatPanel(w, xc) {
    const mat = new THREE.MeshStandardMaterial({ map: cloneTex(T.slats, w / 1.12, 1), roughness: 0.7 });
    boxMesh(w, 2.82, 0.035, mat, xc, 1.46, 11.14, { parent: shell, cast: false });
  }
  slatPanel(1.42, 1.89);
  slatPanel(0.86, 4.45);
  slatPanel(0.86, 7.55);
  // exterior sconces by entrance
  for (const sx of [2.42, 4.18]) {
    boxMesh(0.09, 0.2, 0.06, M.windowFrame, sx, 2.02, 11.15, { parent: shell, cast: false });
    boxMesh(0.06, 0.1, 0.02, M.ledStrip, sx, 1.98, 11.185, { parent: shell, cast: false });
  }

  // exterior fascia trim
  const fasciaMat = M.S(0x34373c, 0.6, 0.3);
  boxMesh(16.42, 0.2, 0.07, fasciaMat, 8, 2.94, -0.155, { parent: shell, cast: false });
  boxMesh(16.42, 0.2, 0.07, fasciaMat, 8, 2.94, 11.155, { parent: shell, cast: false });
  boxMesh(0.07, 0.2, 11.24, fasciaMat, -0.155, 2.94, 5.5, { parent: shell, cast: false });
  boxMesh(0.07, 0.2, 11.24, fasciaMat, 16.155, 2.94, 5.5, { parent: shell, cast: false });

  // garden trees & shrubs
  buildGarden(shell, M);

  return { shell, roofGroup, ceiling: ceil, D };
}

/* ================= garden ================= */
function buildGarden(parent, M) {
  const bark = [M.S(0x6a523b, 0.95), M.S(0x594531, 0.95)];
  const leaf = [M.S(0x4c7845, 0.95), M.S(0x5d8b4e, 0.95), M.S(0x3f6a3e, 0.95), M.S(0x6d9860, 0.95)];
  function tree(x, z, h, seed) {
    const rr = rng(seed * 7 + 3);
    const g = new THREE.Group(); g.position.set(x, -0.22, z); parent.add(g);
    const trunkH = h * (0.38 + rr() * 0.1);
    const r0 = Math.max(0.08, h * 0.032), r1 = r0 * 0.55;
    cylMesh(r1, r0, trunkH, bark[seed % 2], 0, trunkH / 2, 0, { parent: g, radial: 10 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rr() * 1.2;
      const y0 = trunkH * (0.62 + rr() * 0.3);
      const tip = new THREE.Vector3(Math.cos(a) * h * 0.22, y0 + h * (0.18 + rr() * 0.12), Math.sin(a) * h * 0.22);
      cylBetween(new THREE.Vector3(0, y0, 0), tip, r0 * 0.42, bark[seed % 2], g, 7);
    }
    const baseY = h * 0.64;
    for (let i = 0; i < 7; i++) {
      const a = rr() * Math.PI * 2, rad = rr() * h * 0.2;
      const s = h * (0.16 + rr() * 0.1);
      const m = sphMesh(1, leaf[Math.floor(rr() * leaf.length)], Math.cos(a) * rad, baseY + (rr() - 0.35) * h * 0.28, Math.sin(a) * rad, { parent: g, ws: 12, hs: 9 });
      m.scale.set(s, s * (0.72 + rr() * 0.25), s);
      m.rotation.y = rr() * 3;
    }
    const top = sphMesh(1, leaf[Math.floor(rr() * leaf.length)], (rr() - 0.5) * h * 0.08, h * 0.88, (rr() - 0.5) * h * 0.08, { parent: g, ws: 12, hs: 9 });
    const st = h * 0.19; top.scale.set(st, st * 0.85, st);
  }
  for (const [x, z, h, s] of [
    [-4.4, 2.0, 5.2, 1], [-5.4, 6.6, 6.0, 2], [-3.8, 9.8, 4.4, 3],
    [11.2, 16.4, 4.6, 4], [-2.6, 14.4, 4.4, 5], [0.6, 17.2, 4.0, 6],
    [20.2, 1.8, 5.6, 7], [20.9, 5.4, 4.5, 8],
    [4.4, -4.6, 5.4, 9], [11.6, -4.0, 5.0, 10], [-2.0, -3.2, 4.4, 11],
  ]) tree(x, z, h, s);

  const shrubA = M.S(0x557f49, 0.95), shrubB = M.S(0x6a935a, 0.95);
  let k = 0;
  for (const [x, z, s, m] of [
    [0.6, 11.6, 0.42, 0], [8.3, 11.55, 0.5, 1], [9.25, 11.62, 0.6, 0], [10.15, 11.5, 0.44, 1],
    [11.3, 11.58, 0.5, 0], [14.95, 11.6, 0.5, 1], [15.7, 11.52, 0.38, 0],
    [1.1, 13.55, 0.4, 1], [5.5, 13.55, 0.42, 0],
    [16.78, 2.4, 0.52, 1], [16.78, 6.2, 0.48, 0], [-0.9, 4.6, 0.48, 0], [-0.85, 8.6, 0.44, 1],
  ]) {
    const sh = new THREE.Group(); sh.position.set(x, -0.22, z); parent.add(sh);
    const rr = rng(++k * 17);
    for (let i = 0; i < 4; i++) {
      const m2 = sphMesh(1, m === 0 ? shrubA : shrubB, (rr() - 0.5) * s * 1.6, s * (0.42 + rr() * 0.25), (rr() - 0.5) * s * 1.0, { parent: sh, ws: 10, hs: 8 });
      const sc = s * (0.55 + rr() * 0.35); m2.scale.set(sc, sc * 0.72, sc);
    }
  }
}
