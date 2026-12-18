import * as THREE from 'three';
import { boxMesh, rboxMesh, mesh, planeMesh, cylMesh, sphMesh, cylBetween, cloneTex, curtainGeo, place, rng } from './lib.js';

export const WALL_H = 3.0;
const EXT = 0.24, INT = 0.14, THIN = 0.12;

/* ---------- curtains ---------- */
export function addCurtains(parent, M, { axis, at, from, to, wallT = 0.24, side = 1, top = 2.86, mat, panelW = 0.4, folds = 5, panels = 'both', floorY = 0 }) {
  const off = wallT / 2 + 0.11;
  const h = top - 0.03;
  const m = mat.clone(); m.side = THREE.DoubleSide;
  const mk = (along) => {
    const g = curtainGeo(panelW, h, folds);
    if (axis === 'x') mesh(g, m, along, floorY + 0.03 + h / 2, at + side * off, { parent, cast: false, recv: false });
    else mesh(g, m, at + side * off, floorY + 0.03 + h / 2, along, { parent, ry: Math.PI / 2, cast: false, recv: false });
  };
  if (panels !== 'right') mk(from + panelW / 2 - 0.02);
  if (panels !== 'left') mk(to - panelW / 2 + 0.02);
  const rodLen = (to - from) + 0.55;
  const ry = floorY + top + 0.06;
  if (axis === 'x') cylMesh(0.014, 0.014, rodLen, M.brass, (from + to) / 2, ry, at + side * off, { parent, rz: Math.PI / 2, cast: false });
  else cylMesh(0.014, 0.014, rodLen, M.brass, at + side * off, ry, (from + to) / 2, { parent, rx: Math.PI / 2, cast: false });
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
  function windowUnit({ axis, at, from, to, bottom, top, wallT = EXT, panes = 2, transom = false, floorY = 0, grp = shell }) {
    const w = to - from, h = top - bottom, cy = (bottom + top) / 2;
    const g = new THREE.Group();
    if (axis === 'x') g.position.set((from + to) / 2, floorY + cy, at);
    else { g.position.set(at, floorY + cy, (from + to) / 2); g.rotation.y = -Math.PI / 2; }
    grp.add(g);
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

  /* ================= first floor: slab, walls, glazing, stairs, balcony ================= */
  const UY = 3.16, UH = 3.0, UTOP = UY + UH;
  const upper = new THREE.Group(); upper.name = 'upper'; parent.add(upper);
  const slabMat = M.concreteLight;
  const slab = (x0, x1, z0, z1) => boxMesh(x1 - x0, 0.16, z1 - z0, slabMat, (x0 + x1) / 2, 3.08, (z0 + z1) / 2, { parent: upper });
  // floor slab with L-shaped stairwell opening
  slab(-0.12, 3.34, -0.12, 6.42);          // west of stairwell
  slab(3.34, 6.98, 1.07, 6.42);            // south of main stair run
  slab(6.98, 8.12, 1.63, 6.42);            // south-east of lower flight
  slab(7.88, 8.12, -0.12, 1.63);           // under east wall beside stairwell
  slab(3.34, 7.88, -0.12, 0.12);           // under north wall beside stairwell
  // upper timber floor (excludes stairwell opening)
  function upperWood(x0, x1, z0, z1) {
    const w = x1 - x0, d = z1 - z0;
    const mat = M.S(0xffffff, 0.62, 0, { map: cloneTex(T.woodFloor, w / 1.8, d / 1.8) });
    planeMesh(w, d, mat, (x0 + x1) / 2, UY + 0.004, (z0 + z1) / 2, { rx: -Math.PI / 2, cast: false, parent: upper });
  }
  upperWood(0.12, 3.34, 0.12, 6.18);
  upperWood(3.34, 6.98, 1.07, 6.18);
  upperWood(6.98, 7.88, 1.60, 6.18);

  function buildWallU({ axis, at, from, to, t, mat, openings = [] }) {
    const ops = [...openings].sort((a, b) => a.from - b.from);
    const segs = []; let cur = from;
    for (const o of ops) {
      if (o.from > cur + 0.001) segs.push([cur, o.from, 0, UH]);
      if (o.bottom > 0.001) segs.push([o.from, o.to, 0, o.bottom]);
      if (o.top < UH - 0.001) segs.push([o.from, o.to, o.top, UH]);
      cur = o.to;
    }
    if (cur < to - 0.001) segs.push([cur, to, 0, UH]);
    for (const [a, b, y0, y1] of segs) {
      const len = b - a, hh = y1 - y0, cy = UY + (y0 + y1) / 2;
      if (axis === 'x') boxMesh(len, hh, t, mat, (a + b) / 2, cy, at, { parent: upper });
      else boxMesh(t, hh, len, mat, at, cy, (a + b) / 2, { parent: upper });
    }
  }
  // upper exterior walls
  buildWallU({ axis: 'x', at: 0, from: -0.12, to: 8.12, t: EXT, mat: M.wallExt, openings: [
    { from: 5.0, to: 6.2, bottom: 1.45, top: 2.45 },          // stairwell window
  ]});
  buildWallU({ axis: 'z', at: 0, from: -0.12, to: 6.42, t: EXT, mat: M.wallExt, openings: [
    { from: 1.5, to: 2.1, bottom: 0.9, top: 2.4 },            // west slot window
    { from: 5.0, to: 5.9, bottom: 0.55, top: 2.45 },          // west lounge window
  ]});
  buildWallU({ axis: 'z', at: 8, from: -0.12, to: 6.42, t: EXT, mat: M.wallExt });
  buildWallU({ axis: 'x', at: 6.3, from: -0.12, to: 8.12, t: EXT, mat: M.wallExt, openings: [
    { from: 0.8, to: 7.2, bottom: 0.04, top: 2.55 },          // panoramic balcony glazing
  ]});
  // upper windows
  windowUnit({ axis: 'z', at: 0, from: 1.5, to: 2.1, bottom: 0.9, top: 2.4, panes: 1, floorY: UY, grp: upper });
  windowUnit({ axis: 'z', at: 0, from: 5.0, to: 5.9, bottom: 0.55, top: 2.45, panes: 2, floorY: UY, grp: upper });
  windowUnit({ axis: 'x', at: 0, from: 5.0, to: 6.2, bottom: 1.45, top: 2.45, panes: 2, floorY: UY, grp: upper });

  // panoramic sliding glass wall (south, onto balcony)
  (function upperGlazing() {
    const from = 0.8, to = 7.2, bottom = 0.04, top = 2.55, z = 6.3;
    const yc = UY + (bottom + top) / 2, h = top - bottom;
    boxMesh(to - from, 0.07, 0.26, M.windowFrame, (from + to) / 2, UY + top - 0.035, z, { parent: upper });
    boxMesh(to - from, 0.055, 0.26, M.windowFrame, (from + to) / 2, UY + bottom + 0.028, z, { parent: upper });
    boxMesh(0.07, h, 0.26, M.windowFrame, from + 0.035, yc, z, { parent: upper });
    boxMesh(0.07, h, 0.26, M.windowFrame, to - 0.035, yc, z, { parent: upper });
    for (const mx of [2.3, 4.7, 5.95]) boxMesh(0.07, h - 0.1, 0.16, M.windowFrame, mx, yc, z, { parent: upper });
    // fixed panes
    for (const [a, b] of [[0.87, 2.265], [4.735, 5.915], [5.985, 7.13]]) {
      const w = b - a, cx = (a + b) / 2;
      boxMesh(w, 0.05, 0.07, M.windowFrame, cx, UY + top - 0.095, z, { parent: upper, cast: false });
      boxMesh(w, 0.05, 0.07, M.windowFrame, cx, UY + bottom + 0.08, z, { parent: upper, cast: false });
      planeMesh(w, h - 0.25, M.glass, cx, yc, z, { parent: upper, cast: false, recv: false });
    }
    // sliding door panels (one slightly ajar)
    function slidePanel(cx, cz, w) {
      const g = new THREE.Group(); g.position.set(cx, yc, cz); upper.add(g);
      const ph = h - 0.14, f = 0.06;
      boxMesh(w, f, 0.05, M.windowFrame, 0, ph / 2 - f / 2, 0, { parent: g });
      boxMesh(w, f, 0.05, M.windowFrame, 0, -ph / 2 + f / 2, 0, { parent: g });
      boxMesh(f, ph, 0.05, M.windowFrame, -w / 2 + f / 2, 0, 0, { parent: g });
      boxMesh(f, ph, 0.05, M.windowFrame, w / 2 - f / 2, 0, 0, { parent: g });
      planeMesh(w - 2 * f + 0.01, ph - 2 * f + 0.01, M.glass, 0, 0, 0, { parent: g, cast: false, recv: false });
      return g;
    }
    slidePanel(2.94, z + 0.035, 1.21);
    slidePanel(4.02, z - 0.035, 1.21);
    cylMesh(0.016, 0.016, 0.34, M.chrome, 3.55, UY + 1.05, z - 0.075, { parent: upper, radial: 12 });
    boxMesh(0.035, 0.5, 0.05, M.chrome, 3.42, UY + 1.05, z - 0.075, { parent: upper, cast: false });
  })();
  addCurtains(parent, M, { axis: 'x', at: 6.3, from: 0.8, to: 7.2, side: -1, mat: M.linenCream, top: 2.70, panelW: 0.46, floorY: UY });
  addCurtains(parent, M, { axis: 'z', at: 0, from: 5.0, to: 5.9, side: 1, mat: M.linenWhite, top: 2.62, panelW: 0.3, floorY: UY });

  // upper ceiling (invisible from above, blocks sun) + trim/fascia + cladding accents
  planeMesh(8.5, 6.8, M.ceiling, 4.0, UTOP, 3.15, { rx: Math.PI / 2, cast: true, recv: true, parent: upper });
  for (const [w, h, d, x, y, z] of [
    [8.36, 0.2, 0.07, 4.0, 6.04, -0.165], [8.36, 0.2, 0.07, 4.0, 6.04, 6.465],
    [0.07, 0.2, 6.66, -0.165, 6.04, 3.15], [0.07, 0.2, 6.66, 8.165, 6.04, 3.15],
  ]) boxMesh(w, h, d, M.fasciaDark, x, y, z, { parent: upper, cast: false });
  // timber slat feature panels on upper east / west walls
  boxMesh(0.035, 2.25, 1.9, M.slatMatTall, 8.135, 4.55, 3.1, { parent: upper, cast: false });
  boxMesh(0.035, 2.0, 1.7, M.slatMatTall, -0.135, 4.25, 3.4, { parent: upper, cast: false });

  /* ---------- interior staircase (L-shaped, oak + white + steel) ---------- */
  (function stairs() {
    const R = UY / 18, TR = 0.26;
    const trim = M.trim, oak = M.oak, steel = M.blackMetal;
    // lower flight: x 6.98..7.93, climbing north from z=2.12
    const xb0 = 6.98, xb1 = 7.93, xbc = (xb0 + xb1) / 2, wB = xb1 - xb0;
    for (let i = 1; i <= 2; i++) {
      const zf = 2.12 - (i - 1) * TR;
      boxMesh(wB, i * R, TR, trim, xbc, (i * R) / 2, zf - TR / 2, { parent: upper });
      boxMesh(wB, 0.04, TR + 0.03, oak, xbc, i * R - 0.02, zf - TR / 2 + 0.015, { parent: upper });
    }
    // riser 3 + landing base (solid white) with oak cap
    boxMesh(wB - 0.01, R, 0.025, trim, xbc, 2.5 * R, 1.60 - 0.0125, { parent: upper });
    boxMesh(wB, 3 * R - 0.022, 1.48, trim, xbc, (3 * R - 0.022) / 2, 0.86, { parent: upper });
    boxMesh(wB, 0.022, 1.48, oak, xbc, 3 * R - 0.011, 0.86, { parent: upper });
    // main flight: risers 4..17, treads 4..17 climbing west
    for (let i = 4; i <= 17; i++) {
      const xr = 6.98 - (i - 4) * TR;
      boxMesh(0.025, R, 0.95, trim, xr - 0.0125, (i - 0.5) * R, 0.595, { parent: upper });
      boxMesh(TR + 0.03, 0.04, 0.95, oak, xr - TR / 2 + 0.015, i * R - 0.02, 0.595, { parent: upper });
    }
    // top riser 18
    boxMesh(0.025, R, 0.95, trim, 3.34 - 0.0125, UY - 0.5 * R, 0.595, { parent: upper });
    // steel stringer (south side) + wall-side stringer
    const ang = Math.atan2(UY - 3 * R, 3.64);
    const beamLen = Math.hypot(3.64, UY - 3 * R) + 0.18;
    const sb = boxMesh(beamLen, 0.2, 0.055, steel, 5.16, (3 * R + UY) / 2 - 0.11, 1.085, { parent: upper });
    sb.rotation.z = -ang;
    const sb2 = boxMesh(beamLen, 0.16, 0.045, steel, 5.16, (3 * R + UY) / 2 - 0.10, 0.15, { parent: upper });
    sb2.rotation.z = -ang;
    // main flight handrail + balusters (south side, z=1.035)
    const railLen = Math.hypot(3.64, UY - 3 * R) + 0.3;
    const hr = boxMesh(railLen, 0.055, 0.07, oak, 5.16, (3 * R + UY) / 2 + 0.9, 1.035, { parent: upper });
    hr.rotation.z = -ang;
    for (let i = 4; i <= 17; i++) {
      const xr = 6.98 - (i - 4) * TR - TR / 2;
      boxMesh(0.018, 0.9, 0.018, steel, xr, i * R + 0.45, 1.035, { parent: upper });
    }
    // lower flight handrail on open (west) side
    for (const [zz, by] of [[1.99, R], [1.73, 2 * R], [1.56, 3 * R]]) {
      boxMesh(0.018, 0.9, 0.018, steel, 6.955, by + 0.45, zz, { parent: upper });
    }
    boxMesh(0.04, 1.0, 0.04, steel, 6.955, 0.5, 2.15, { parent: upper });
    const lr = boxMesh(0.05, 0.055, 0.84, oak, 6.955, (R + 3 * R) / 2 + 0.92, 1.855, { parent: upper });
    lr.rotation.x = Math.atan2(2 * R, 0.54);
  })();

  /* ---------- upper floor glass guard rails around stairwell ---------- */
  function guardRun(x0, z0, x1, z1, panels = 1) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, UY, (z0 + z1) / 2); g.rotation.y = ry; upper.add(g);
    boxMesh(L, 0.055, 0.065, M.blackMetal, 0, 0.035, 0, { parent: g, cast: false });
    // posts
    const postX = [-L / 2 + 0.025, L / 2 - 0.025];
    for (let p = 1; p < panels; p++) postX.push(-L / 2 + (L * p) / panels);
    for (const px of postX) boxMesh(0.045, 0.98, 0.045, M.blackMetal, px, 0.49, 0, { parent: g, cast: false });
    // glass infill panels
    const pw = L / panels - 0.07;
    for (let p = 0; p < panels; p++) {
      const cx = -L / 2 + (L * (p + 0.5)) / panels;
      boxMesh(pw, 0.86, 0.014, M.glassRail, cx, 0.5, 0, { parent: g, cast: false, recv: false });
    }
    // oak handrail
    boxMesh(L + 0.04, 0.055, 0.085, M.oak, 0, 1.0, 0, { parent: g, cast: false });
  }
  guardRun(3.36, 1.09, 6.98, 1.09, 2);
  guardRun(6.98, 1.09, 6.98, 1.63, 1);
  guardRun(6.98, 1.63, 7.88, 1.63, 1);

  /* ---------- balcony deck + slab + fascia ---------- */
  // slab 3.0..3.145, decking 3.13..3.16, footprint x -0.12..8.12, z 6.42..9.02
  boxMesh(8.24, 0.145, 2.6, slabMat, 4.0, 3.0725, 7.72, { parent: upper });
  boxMesh(8.24, 0.03, 2.6, M.deck, 4.0, 3.145, 7.72, { parent: upper });
  boxMesh(8.36, 0.2, 0.06, M.fasciaDark, 4.0, 3.06, 9.05, { parent: upper, cast: false });
  boxMesh(0.06, 0.2, 2.66, M.fasciaDark, -0.15, 3.06, 7.72, { parent: upper, cast: false });
  boxMesh(0.06, 0.2, 2.66, M.fasciaDark, 8.15, 3.06, 7.72, { parent: upper, cast: false });
  // recessed LED downlights in balcony soffit
  for (const lx of [1.2, 2.9, 4.9, 6.7]) cylMesh(0.07, 0.07, 0.012, M.ledStrip, lx, 2.994, 7.75, { parent: upper, radial: 18, cast: false });

  // glass balustrade around balcony (south, west, east)
  function balconyGuard(x0, z0, x1, z1, panels = 2) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, UY, (z0 + z1) / 2); g.rotation.y = ry; upper.add(g);
    boxMesh(L, 0.05, 0.06, M.fasciaDark, 0, 0.035, 0, { parent: g, cast: false });
    const posts = [-L / 2 + 0.03, L / 2 - 0.03];
    for (let p = 1; p < panels; p++) posts.push(-L / 2 + (L * p) / panels);
    for (const px of posts) boxMesh(0.05, 1.04, 0.05, M.blackMetal, px, 0.52, 0, { parent: g, cast: false });
    const pw = L / panels - 0.08;
    for (let p = 0; p < panels; p++) {
      const cx = -L / 2 + (L * (p + 0.5)) / panels;
      boxMesh(pw, 0.92, 0.014, M.glassRail, cx, 0.53, 0, { parent: g, cast: false, recv: false });
    }
    boxMesh(L + 0.04, 0.055, 0.085, M.oak, 0, 1.075, 0, { parent: g, cast: false });
  }
  balconyGuard(-0.09, 8.96, 8.09, 8.96, 3);   // south
  balconyGuard(-0.09, 6.48, -0.09, 8.96, 2); // west
  balconyGuard(8.09, 6.48, 8.09, 8.96, 2);   // east

  /* ================= ceiling (blocks sun, invisible from above) ================= */
  const ceil = planeMesh(16.5, 11.5, M.ceiling, 8, WALL_H - 0.004, 5.5, { rx: Math.PI / 2, cast: true, recv: true, parent: shell });

  /* ================= roof (toggle) ================= */
  const roofGroup = new THREE.Group(); roofGroup.name = 'roof'; roofGroup.visible = false; parent.add(roofGroup);
  // lower roofs (east wing + south strip over living room)
  boxMesh(8.74, 0.16, 11.84, M.roof, 12.49, 3.08, 5.5, { parent: roofGroup, cast: false });      // x 8.12..16.86, z -0.42..11.42
  boxMesh(8.54, 0.16, 2.40, M.roof, 3.85, 3.08, 10.22, { parent: roofGroup, cast: false });      // x -0.42..8.12, z 9.02..11.42
  // upper roof slab
  boxMesh(8.8, 0.24, 7.1, M.roofUpper, 4.0, 6.29, 3.15, { parent: roofGroup, cast: false });     // x -0.40..8.40, z -0.40..6.70, y 6.17..6.41
  // upper parapets
  const pT2 = 0.16, pH2 = 0.42, pY2 = 6.41 + pH2 / 2;
  boxMesh(9.12, pH2, pT2, M.wallExt, 4.0, pY2, -0.48, { parent: roofGroup, cast: false });
  boxMesh(9.12, pH2, pT2, M.wallExt, 4.0, pY2, 6.78, { parent: roofGroup, cast: false });
  boxMesh(pT2, pH2, 7.42, M.wallExt, -0.48, pY2, 3.15, { parent: roofGroup, cast: false });
  boxMesh(pT2, pH2, 7.42, M.wallExt, 8.48, pY2, 3.15, { parent: roofGroup, cast: false });
  // lower parapets
  const pY1 = 3.16 + 0.17;
  const lowParas = [
    [8.82, 0.34, 0.14, 12.53, 3.33, -0.42], [0.14, 0.34, 11.98, 16.94, 3.33, 5.5],
    [17.36, 0.34, 0.14, 8.26, 3.33, 11.42], [0.14, 0.34, 2.40, -0.42, 3.33, 10.22],
  ];
  for (const [w, h, d, x, y, z] of lowParas) boxMesh(w, h, d, M.wallExt, x, y, z, { parent: roofGroup, cast: false });
  void pY1;
  // rooftop equipment (seen when roof is on)
  for (const ax of [6.6, 5.5]) {
    boxMesh(0.9, 0.58, 0.68, M.steelDark, ax, 6.70, 1.05, { parent: roofGroup, cast: false });
    cylMesh(0.24, 0.24, 0.03, M.blackMetal, ax, 6.995, 1.05, { parent: roofGroup, radial: 20, cast: false });
  }
  for (const [vx, vz, vh] of [[1.1, 1.0, 0.46], [1.55, 1.15, 0.34], [7.2, 4.6, 0.4]]) {
    cylMesh(0.06, 0.07, vh, M.steelDark, vx, 6.41 + vh / 2, vz, { parent: roofGroup, radial: 12, cast: false });
    cylMesh(0.1, 0.1, 0.04, M.steelDark, vx, 6.41 + vh + 0.02, vz, { parent: roofGroup, radial: 12, cast: false });
  }
  // skylight
  boxMesh(1.15, 0.12, 0.95, M.fasciaDark, 2.3, 6.47, 2.85, { parent: roofGroup, cast: false });
  planeMesh(0.98, 0.78, M.glass, 2.3, 6.535, 2.85, { rx: -Math.PI / 2, parent: roofGroup, cast: false, recv: false });
  // gutter/downpipe accents on east wing
  boxMesh(0.12, 2.9, 0.12, M.fasciaDark, 16.2, 1.45, 11.1, { parent: shell, cast: false });

  /* ================= exterior dressing ================= */
  // ground (large lawn under house, garden, and street)
  planeMesh(320, 320, M.grass, 8, -0.22, 5.5, { rx: -Math.PI / 2, cast: false, parent: shell });
  // porch & steps & path (joins the sidewalk at z = 20.5)
  boxMesh(3.4, 0.13, 1.25, M.concreteLight, 3.3, -0.075, 11.825, { parent: shell });
  boxMesh(3.0, 0.10, 0.42, M.concreteLight, 3.3, -0.12, 12.66, { parent: shell });
  boxMesh(2.6, 0.10, 0.42, M.concreteLight, 3.3, -0.18, 13.08, { parent: shell });
  boxMesh(1.25, 0.035, 7.6, M.paver, 3.3, -0.203, 16.95, { parent: shell, cast: false });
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

  return { shell, roofGroup, ceiling: ceil, D, upper, UY, UTOP };
}

/* ================= garden ================= */
export function addTree(parent, M, x, z, h, seed, baseY = -0.22) {
  const bark = [M.S(0x6a523b, 0.95), M.S(0x594531, 0.95)];
  const leaf = [M.S(0x4c7845, 0.95), M.S(0x5d8b4e, 0.95), M.S(0x3f6a3e, 0.95), M.S(0x6d9860, 0.95)];
  const rr = rng(seed * 7 + 3);
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  const trunkH = h * (0.38 + rr() * 0.1);
  const r0 = Math.max(0.08, h * 0.032), r1 = r0 * 0.55;
  cylMesh(r1, r0, trunkH, bark[seed % 2], 0, trunkH / 2, 0, { parent: g, radial: 10 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rr() * 1.2;
    const y0 = trunkH * (0.62 + rr() * 0.3);
    const tip = new THREE.Vector3(Math.cos(a) * h * 0.22, y0 + h * (0.18 + rr() * 0.12), Math.sin(a) * h * 0.22);
    cylBetween(new THREE.Vector3(0, y0, 0), tip, r0 * 0.42, bark[seed % 2], g, 7);
  }
  const baseYc = h * 0.64;
  for (let i = 0; i < 7; i++) {
    const a = rr() * Math.PI * 2, rad = rr() * h * 0.2;
    const s = h * (0.16 + rr() * 0.1);
    const m = sphMesh(1, leaf[Math.floor(rr() * leaf.length)], Math.cos(a) * rad, baseYc + (rr() - 0.35) * h * 0.28, Math.sin(a) * rad, { parent: g, ws: 12, hs: 9 });
    m.scale.set(s, s * (0.72 + rr() * 0.25), s);
    m.rotation.y = rr() * 3;
  }
  const top = sphMesh(1, leaf[Math.floor(rr() * leaf.length)], (rr() - 0.5) * h * 0.08, h * 0.88, (rr() - 0.5) * h * 0.08, { parent: g, ws: 12, hs: 9 });
  const st = h * 0.19; top.scale.set(st, st * 0.85, st);
  return g;
}

export function addShrub(parent, M, x, z, s, seed, m = 0, baseY = -0.22) {
  const shrubA = M.S(0x557f49, 0.95), shrubB = M.S(0x6a935a, 0.95);
  const sh = new THREE.Group(); sh.position.set(x, baseY, z); parent.add(sh);
  const rr = rng(seed * 17 + 3);
  for (let i = 0; i < 4; i++) {
    const m2 = sphMesh(1, m === 0 ? shrubA : shrubB, (rr() - 0.5) * s * 1.6, s * (0.42 + rr() * 0.25), (rr() - 0.5) * s * 1.0, { parent: sh, ws: 10, hs: 8 });
    const sc = s * (0.55 + rr() * 0.35); m2.scale.set(sc, sc * 0.72, sc);
  }
  return sh;
}

function buildGarden(parent, M) {
  for (const [x, z, h, s] of [
    [-4.4, 2.0, 5.2, 1], [-5.4, 6.6, 6.0, 2], [-3.8, 9.8, 4.4, 3],
    [11.2, 16.4, 4.6, 4], [-2.6, 14.4, 4.4, 5], [0.6, 17.2, 4.0, 6],
    [20.2, 1.8, 5.6, 7], [21.1, 5.6, 4.5, 8],
    [4.4, -4.6, 5.4, 9], [11.6, -4.0, 5.0, 10], [-2.0, -3.2, 4.4, 11],
  ]) addTree(parent, M, x, z, h, s);

  let k = 0;
  for (const [x, z, s, m] of [
    [0.6, 11.6, 0.42, 0], [8.3, 11.55, 0.5, 1], [9.25, 11.62, 0.6, 0], [10.15, 11.5, 0.44, 1],
    [11.3, 11.58, 0.5, 0], [14.95, 11.6, 0.5, 1], [15.7, 11.52, 0.38, 0],
    [1.1, 13.55, 0.4, 1], [5.5, 13.55, 0.42, 0],
    [16.78, 2.4, 0.52, 1], [16.78, 6.2, 0.48, 0], [-0.9, 4.6, 0.48, 0], [-0.85, 8.6, 0.44, 1],
  ]) addShrub(parent, M, x, z, s, ++k, m);
}
