import * as THREE from 'three';
import { boxMesh, rboxMesh, planeMesh, cylMesh, sphMesh, torusMesh, latheMesh, cylBetween, place, rng, canvasTex, cloneTex, leafGeo } from './lib.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ============================================================
   First-floor gaming / work corner + white shelf racks
   - white cube shelf rack (3 x 4) with books, baskets, plants
   - white desk, RGB wall glow, tower with RGB fans, ultrawide monitor
   - RGB keyboard, mousepad, mouse, headset, gaming chair
   - RGB desktop screen (CanvasTexture) + floating shelf
   - sage accent wall + 3-frame Kohli ODI / Test / IPL gallery above the desk
   Whole corner is shifted into Bedroom 2 (north wall, facing +z into the room)
   via PC_DX / PC_DZ so the stair arrival & shared landing stay clear.
   ============================================================ */
export function buildPcCorner(parent, M, T, lamps) {
  const UY = 3.16;
  // Bedroom 2 north wall inner face is at z=2.98 (wall A center z=2.92, t=0.12);
  // old corner was built against the z=0.12 face -> shift +2.86 in z and +0.10 in x.
  const PC_DX = 0.10, PC_DZ = 2.86;
  const pc = new THREE.Group(); pc.name = 'pcCorner';
  pc.position.set(PC_DX, 0, PC_DZ);
  parent.add(pc);

  const white = M.S(0xf2efe9, 0.55);
  const whiteSoft = M.S(0xe8e4dc, 0.72);
  const black = M.blackMetal;
  const dark = M.fasciaDark;

  // --- RGB basic materials (vivid, unaffected by lighting/tone mapping)
  const rgbH = (repeatX = 1) => canvasTex(512, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h * 0);
    gr.addColorStop(0, '#00e5ff'); gr.addColorStop(0.2, '#3d7bff'); gr.addColorStop(0.42, '#b14bff');
    gr.addColorStop(0.64, '#ff3fd0'); gr.addColorStop(0.84, '#ff7a3d'); gr.addColorStop(1, '#ffe14a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: [repeatX, 1] });
  const rgbTexH = rgbH(1);
  const rgbTexV = cloneTex(rgbTexH, 1, 1, Math.PI / 2);
  const rgbMatH = new THREE.MeshBasicMaterial({ map: rgbTexH, toneMapped: false });
  const rgbMatV = new THREE.MeshBasicMaterial({ map: rgbTexV, toneMapped: false });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x35d6ff, toneMapped: false });
  const magenta = new THREE.MeshBasicMaterial({ color: 0xff4fd8, toneMapped: false });
  const violet = new THREE.MeshBasicMaterial({ color: 0x9a78ff, toneMapped: false });
  const mint = new THREE.MeshBasicMaterial({ color: 0x74ffb4, toneMapped: false });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });

  // painted sage-green feature panel on the Bedroom 2 north wall behind the whole PC setup
  // (local wall face is z=0.12; plane sits 1.5mm proud, from west corner to just before the door)
  {
    const accentMat = M.S(0x4d6259, 0.94);
    planeMesh(3.08, 2.995, accentMat, 1.56, UY + 1.4975, 0.1215, { parent: pc, cast: false });
  }

  /* ---------- little plant builders ---------- */
  function smallPlant({ potMat = white, potR = 0.05, potH = 0.08, leafMat = M.leaf2, leafMats = null, leafLen = 0.13, leafW = 0.065, count = 7, seed = 1 }) {
    const g = new THREE.Group(); const rr = rng(seed);
    cylMesh(potR * 1.22, potR, potH, potMat, 0, potH / 2, 0, { parent: g, radial: 20 });
    cylMesh(potR * 1.16, potR * 1.16, 0.018, potMat, 0, potH - 0.008, 0, { parent: g, radial: 20 });
    cylMesh(potR * 0.95, potR * 0.95, 0.012, M.soilDark, 0, potH + 0.002, 0, { parent: g, radial: 16 });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rr() * 0.9;
      const pivot = new THREE.Group(); pivot.position.set(0, potH, 0); pivot.rotation.y = a; g.add(pivot);
      const len = leafLen * (0.72 + rr() * 0.55);
      const leaf = new THREE.Mesh(leafGeo(len, leafW * (0.8 + rr() * 0.45)), leafMats ? leafMats[i % leafMats.length] : leafMat);
      leaf.rotation.x = 0.3 + rr() * 0.85;
      leaf.rotation.z = (rr() - 0.5) * 0.5;
      leaf.castShadow = true; leaf.receiveShadow = false;
      pivot.add(leaf);
    }
    return g;
  }

  function trailingPlant(x, y, z, seed = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); pc.add(g);
    const rr = rng(seed);
    cylMesh(0.075, 0.058, 0.1, white, 0, 0.05, 0, { parent: g, radial: 20 });
    cylMesh(0.068, 0.068, 0.012, M.soilDark, 0, 0.098, 0, { parent: g, radial: 14 });
    for (let i = 0; i < 9; i++) {
      const pivot = new THREE.Group(); pivot.position.set(0, 0.1, 0); pivot.rotation.y = (i / 9) * Math.PI * 2 + rr() * 0.5; g.add(pivot);
      const leaf = new THREE.Mesh(leafGeo(0.1 + rr() * 0.05, 0.06), i % 3 === 0 ? M.leafOlive : M.leaf2);
      leaf.rotation.x = 0.55 + rr() * 0.8; leaf.castShadow = true; pivot.add(leaf);
    }
    for (let s = 0; s < 4; s++) {
      const sx = (s - 1.5) * 0.042 + (rr() - 0.5) * 0.02;
      const l1 = 0.11 + rr() * 0.08, l2 = 0.12 + rr() * 0.1, l3 = 0.09 + rr() * 0.1;
      const p0 = V(sx, 0.09, 0.04), p1 = V(sx + (rr() - 0.5) * 0.04, 0.076 - l1 * 0.45, 0.135);
      const p2 = V(sx + (rr() - 0.5) * 0.05, 0.07 - l1 - l2 * 0.45, 0.16);
      const p3 = V(sx + (rr() - 0.5) * 0.04, 0.07 - l1 - l2 - l3 * 0.4, 0.148);
      cylBetween(p0, p1, 0.005, M.stem, g, 6);
      cylBetween(p1, p2, 0.0045, M.stem, g, 6);
      cylBetween(p2, p3, 0.004, M.stem, g, 6);
      for (const p of [p1, p2, p3]) {
        const lf = new THREE.Mesh(leafGeo(0.072, 0.046), rr() < 0.35 ? M.leafOlive : M.leaf2);
        lf.position.copy(p);
        lf.rotation.set(-0.85 + rr() * 0.5, rr() * 6.28, (rr() - 0.5) * 1.2);
        lf.castShadow = true; g.add(lf);
      }
    }
    return g;
  }

  /* ================= WHITE SHELF RACK (3 × 4 cube organizer) ================= */
  const rackX0 = 0.16, rackW = 1.26, rackD = 0.34, rackZ = 0.14 + rackD / 2;
  const rackY0 = UY + 0.05, rackH = 1.76, tB = 0.032;
  const cellW = (rackW - 4 * tB) / 3;
  const cellH = (rackH - 5 * tB) / 4;
  const cellCX = (c) => rackX0 + c * (cellW + tB) + tB + cellW / 2;
  const cellBottom = (r) => rackY0 + r * (cellH + tB) + tB;
  const cellZ = rackZ - 0.005;
  {
    const g = new THREE.Group(); pc.add(g);
    // feet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(0.055, 0.05, 0.055, white, rackX0 + rackW / 2 + sx * (rackW / 2 - 0.07), UY + 0.025, rackZ + sz * (rackD / 2 - 0.07), { parent: g });
    // 4 vertical boards
    for (let c = 0; c <= 3; c++) boxMesh(tB, rackH, rackD, white, rackX0 + c * (cellW + tB) + tB / 2, rackY0 + rackH / 2, rackZ, { parent: g });
    // 5 horizontal shelves
    for (let r = 0; r <= 4; r++) boxMesh(rackW, tB, rackD, white, rackX0 + rackW / 2, rackY0 + r * (cellH + tB) + tB / 2, rackZ, { parent: g });
    // back panel
    boxMesh(rackW - 0.012, rackH - 0.012, 0.012, whiteSoft, rackX0 + rackW / 2, rackY0 + rackH / 2, rackZ - rackD / 2 + 0.008, { parent: g });

    /* ---- cube styling helpers ---- */
    const bookRow = (x0, yB, n, seed, maxH = 0.27, z = cellZ) => {
      const rr = rng(seed); let x = x0;
      for (let i = 0; i < n; i++) {
        const th = 0.022 + rr() * 0.018, hh = maxH * (0.7 + rr() * 0.3);
        const mat = M.bookPalette[Math.floor(rr() * M.bookPalette.length)];
        rboxMesh(th, hh, 0.17 + rr() * 0.03, 0.005, mat, x + th / 2, yB + hh / 2, z + (rr() - 0.5) * 0.015, { parent: g, ry: (rr() - 0.5) * 0.06 });
        x += th + 0.003;
      }
      return x;
    };
    const flatStack = (cx, yB, n, seed, z = cellZ, w = 0.23) => {
      const rr = rng(seed); let y = yB;
      for (let i = 0; i < n; i++) {
        const th = 0.028 + rr() * 0.016;
        rboxMesh(w - i * 0.02, th, 0.17, 0.006, M.bookPalette[Math.floor(rr() * M.bookPalette.length)], cx, y + th / 2, z, { parent: g, ry: (rr() - 0.5) * 0.35 });
        y += th;
      }
      return y;
    };
    const basket = (cx, yB, seed, mat) => {
      const rr = rng(seed);
      rboxMesh(0.3, 0.24, 0.27, 0.035, mat, cx, yB + 0.125, cellZ + 0.005, { parent: g });
      boxMesh(0.12, 0.028, 0.02, M.soilDark, cx, yB + 0.175, cellZ + 0.142, { parent: g, cast: false });
      boxMesh(0.315, 0.022, 0.285, whiteSoft, cx, yB + 0.245, cellZ + 0.005, { parent: g, cast: false });
      void rr;
    };
    const bin = (cx, yB, mat) => {
      rboxMesh(0.3, 0.25, 0.27, 0.022, mat, cx, yB + 0.13, cellZ, { parent: g });
      boxMesh(0.1, 0.05, 0.025, white, cx, yB + 0.17, cellZ + 0.142, { parent: g, cast: false });
    };
    const vase = (cx, yB, mat, h = 0.2, z = cellZ) => {
      const s = h / 0.2;
      latheMesh([[0.001, 0], [0.05 * s, 0], [0.065 * s, 0.04 * s], [0.06 * s, 0.09 * s], [0.03 * s, 0.15 * s], [0.034 * s, 0.19 * s], [0.038 * s, 0.2 * s], [0.001, 0.2 * s]], mat, 22, { x: cx, y: yB, z, parent: g });
    };

    const rope = M.S(0xc7ab80, 0.95);
    const zc = cellZ;

    // Row 0 (bottom)
    basket(cellCX(0), cellBottom(0), 1, rope);
    bookRow(cellCX(1) - 0.165, cellBottom(0), 7, 11, 0.265, zc);
    boxMesh(0.035, 0.2, 0.15, whiteSoft, cellCX(1) + 0.155, cellBottom(0) + 0.1, zc, { parent: g });
    bin(cellCX(2), cellBottom(0), M.fabSage);

    // Row 1
    bookRow(cellCX(0) - 0.165, cellBottom(1), 6, 21, 0.26, zc);
    {
      const p = smallPlant({ potMat: white, potR: 0.045, potH: 0.075, leafMat: M.leaf2, leafLen: 0.125, leafW: 0.06, count: 7, seed: 23 });
      p.position.set(cellCX(0) + 0.125, cellBottom(1), zc + 0.04); g.add(p);
    }
    {
      const yTop = flatStack(cellCX(1) - 0.02, cellBottom(1), 3, 24, zc, 0.24);
      vase(cellCX(1) - 0.05, yTop, M.sageCeramic, 0.17, zc);
      boxMesh(0.05, 0.045, 0.1, M.brass, cellCX(1) + 0.1, cellBottom(1) + 0.023, zc + 0.04, { parent: g, ry: 0.3 });
    }
    bin(cellCX(2), cellBottom(1), M.fabGrey);

    // Row 2
    {
      vase(cellCX(0) - 0.07, cellBottom(2), M.potCreamb, 0.23, zc);
      flatStack(cellCX(0) + 0.08, cellBottom(2), 2, 31, zc, 0.18);
    }
    bookRow(cellCX(1) - 0.165, cellBottom(2), 7, 32, 0.25, zc);
    boxMesh(0.03, 0.19, 0.15, whiteSoft, cellCX(1) + 0.165, cellBottom(2) + 0.095, zc, { parent: g });
    {
      const p = trailingPlant(cellCX(2), cellBottom(2), zc + 0.02, 36);
      p.scale.setScalar(0.92);
    }

    // Row 3 (top)
    {
      bookRow(cellCX(0) - 0.165, cellBottom(3), 5, 41, 0.24, zc);
      const p = smallPlant({ potMat: M.potClay, potR: 0.046, potH: 0.08, leafMat: M.leafOlive, leafLen: 0.12, leafW: 0.06, count: 7, seed: 42 });
      p.position.set(cellCX(0) + 0.125, cellBottom(3), zc + 0.04); g.add(p);
    }
    {
      const p = smallPlant({ potMat: white, potR: 0.055, potH: 0.09, leafMat: M.leaf2, leafMats: [M.leaf2, M.leafOlive], leafLen: 0.14, leafW: 0.065, count: 8, seed: 44 });
      p.position.set(cellCX(1) - 0.09, cellBottom(3), zc); g.add(p);
      // little ceramic bird / bowl
      sphMesh(0.055, M.sageCeramic, cellCX(1) + 0.1, cellBottom(3) + 0.05, zc, { parent: g, ws: 16, hs: 12 });
      cylMesh(0.04, 0.045, 0.022, white, cellCX(1) + 0.1, cellBottom(3) + 0.011, zc, { parent: g, radial: 18 });
    }
    bookRow(cellCX(2) - 0.16, cellBottom(3), 7, 46, 0.255, zc);

    // rack top display
    const rackTop = rackY0 + rackH;
    const pTop1 = smallPlant({ potMat: white, potR: 0.065, potH: 0.11, leafMat: M.leaf2, leafLen: 0.17, leafW: 0.08, count: 9, seed: 51 });
    pTop1.position.set(rackX0 + 0.2, rackTop, rackZ - 0.02); g.add(pTop1);
    const tr = trailingPlant(rackX0 + 0.5, rackTop, rackZ + 0.015, 53);
    tr.scale.setScalar(0.95);
    const pTop2 = smallPlant({ potMat: M.potCreamb, potR: 0.06, potH: 0.1, leafMat: M.leafOlive, leafMats: [M.leafOlive, M.leaf2], leafLen: 0.16, leafW: 0.075, count: 8, seed: 55 });
    pTop2.position.set(rackX0 + 0.94, rackTop, rackZ - 0.03); g.add(pTop2);
    // flat books + small brass bowl on top-right
    flatStack(rackX0 + 1.14, rackTop, 2, 57, rackZ - 0.02, 0.19);
  }

  /* ================= GAMING / WORK DESK ================= */
  let drawScreen;
  const deskCX = 2.2, deskW = 1.32, deskTopY = UY + 0.75, deskZ = 0.465, deskD = 0.64;
  const MON = { cx: 2.13, cy: UY + 1.08, z: 0.3175, w: 0.84, h: 0.36 };
  {
    const g = new THREE.Group(); pc.add(g);
    // wall RGB backlight panel behind monitor + two vertical bars
    boxMesh(1.07, 0.56, 0.024, dark, MON.cx, MON.cy, 0.132, { parent: g, cast: false });
    planeMesh(1.0, 0.5, rgbMatH, MON.cx, MON.cy, 0.148, { parent: g, cast: false, recv: false });
    boxMesh(0.05, 0.7, 0.028, rgbMatV, 1.585, UY + 1.18, 0.145, { parent: g, cast: false, recv: false });
    boxMesh(0.05, 0.7, 0.028, rgbMatV, 2.855, UY + 1.18, 0.145, { parent: g, cast: false, recv: false });

    // desk top
    rboxMesh(deskW, 0.045, deskD, 0.016, white, deskCX, deskTopY - 0.0225, deskZ, { parent: g });
    // RGB strip under front edge
    boxMesh(deskW - 0.1, 0.013, 0.018, rgbMatH, deskCX, deskTopY - 0.048, deskZ + deskD / 2 - 0.012, { parent: g, cast: false, recv: false });
    // white drawer pedestal (right)
    rboxMesh(0.32, 0.655, 0.54, 0.012, white, deskCX + 0.44, UY + 0.3775, deskZ - 0.015, { parent: g });
    for (let i = 0; i < 3; i++) {
      boxMesh(0.27, 0.012, 0.012, M.groove, deskCX + 0.44, UY + 0.185 + i * 0.2, deskZ + 0.26, { parent: g, cast: false });
      boxMesh(0.1, 0.016, 0.018, M.brass, deskCX + 0.44, UY + 0.255 + i * 0.2, deskZ + 0.274, { parent: g, cast: false });
    }
    // black legs (left)
    for (const sz of [-1, 1]) boxMesh(0.045, 0.705, 0.045, black, deskCX - deskW / 2 + 0.085, UY + 0.3525, deskZ + sz * 0.25, { parent: g });
    boxMesh(0.045, 0.04, 0.52, black, deskCX - deskW / 2 + 0.085, UY + 0.68, deskZ, { parent: g });
    boxMesh(0.045, 0.04, 0.52, black, deskCX - deskW / 2 + 0.085, UY + 0.12, deskZ, { parent: g });

    // monitor
    rboxMesh(0.9, 0.42, 0.035, 0.012, black, MON.cx, MON.cy, 0.30, { parent: g });                 // bezel/body
    rboxMesh(0.55, 0.24, 0.03, 0.012, M.blackGloss, MON.cx, MON.cy, 0.277, { parent: g });           // rear bulge
    rboxMesh(0.27, 0.018, 0.2, 0.008, black, MON.cx, deskTopY + 0.011, 0.29, { parent: g });        // base
    boxMesh(0.06, 0.16, 0.03, black, MON.cx, UY + 0.82, 0.245, { parent: g });                    // neck
    boxMesh(0.5, 0.011, 0.012, rgbMatH, MON.cx, MON.cy - 0.208, 0.322, { parent: g, cast: false, recv: false }); // RGB chin bar
    boxMesh(0.012, 0.012, 0.012, mint, MON.cx + 0.4, MON.cy - 0.18, 0.322, { parent: g, cast: false, recv: false }); // power LED
    // rear RGB halo ring
    torusMesh(0.17, 0.012, magenta, MON.cx, MON.cy, 0.262, { parent: g, cast: false, recv: false, rs: 8, ts: 28 });

    // dynamic screen (canvas texture updated from main.js)
    const scr = document.createElement('canvas'); scr.width = 512; scr.height = 220;
    const sctx = scr.getContext('2d');
    const screenTex = new THREE.CanvasTexture(scr); screenTex.colorSpace = THREE.SRGBColorSpace;
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
    planeMesh(MON.w, MON.h, screenMat, MON.cx, MON.cy, MON.z + 0.002, { parent: g, cast: false, recv: false });
    let lastDraw = -1;
    drawScreen = (t, force = false) => {
      if (!force && t - lastDraw < 0.09) return;
      lastDraw = t;
      const c = sctx, w = 512, h = 220;
      const bg = c.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#080d26'); bg.addColorStop(0.5, '#190e3a'); bg.addColorStop(1, '#04182c');
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      const blobs = ['rgba(53,214,255,0.55)', 'rgba(255,79,216,0.5)', 'rgba(143,107,255,0.5)', 'rgba(116,255,180,0.36)'];
      for (let i = 0; i < 4; i++) {
        const px = w * (0.16 + 0.22 * i) + Math.sin(t * 0.6 + i * 1.7) * 46;
        const py = h * (0.48 + 0.2 * Math.cos(t * 0.5 + i));
        const rg = c.createRadialGradient(px, py, 2, px, py, 88);
        rg.addColorStop(0, blobs[i]); rg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = rg; c.fillRect(px - 92, py - 92, 184, 184);
      }
      // perspective grid
      c.strokeStyle = 'rgba(120,180,255,0.2)'; c.lineWidth = 1;
      for (let i = 0; i < 7; i++) { const y = 132 + i * i * 2.5; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      for (let i = 0; i <= 12; i++) { c.beginPath(); c.moveTo(w / 2 + (i - 6) * 18, 132); c.lineTo(w / 2 + (i - 6) * 78, 220); c.stroke(); }
      // title
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.save(); c.shadowColor = 'rgba(255,180,60,0.8)'; c.shadowBlur = 16;
      const tg = c.createLinearGradient(0, 36, 0, 112);
      tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.55, '#ffd76a'); tg.addColorStop(1, '#ff8a3c');
      c.fillStyle = tg; c.font = 'italic 900 60px "Arial Black", Arial, sans-serif';
      c.fillText('KOHLI 18', w / 2, 72);
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.82)'; c.font = '700 15px Arial, sans-serif';
      c.fillText('K I N G   O F   C H A S E S', w / 2, 112);
      // dock
      c.fillStyle = 'rgba(4,8,20,0.74)'; c.fillRect(0, h - 30, w, 30);
      const icons = ['#35d6ff', '#ff4fd8', '#8f6bff', '#74ffb4', '#ffb347', '#ff5a5a'];
      for (let i = 0; i < 6; i++) { c.fillStyle = icons[i]; c.beginPath(); c.roundRect(14 + i * 30, h - 24, 18, 16, 4); c.fill(); }
      // equalizer
      for (let i = 0; i < 12; i++) {
        const bh = 5 + Math.abs(Math.sin(t * 3.1 + i * 0.8)) * 18;
        c.fillStyle = `hsl(${(i * 28 + t * 42) % 360}, 95%, 62%)`;
        c.fillRect(w - 154 + i * 12, h - 8 - bh, 8, bh);
      }
      const d = new Date();
      c.fillStyle = 'rgba(255,255,255,0.88)'; c.textAlign = 'right'; c.font = '600 12px Arial, sans-serif';
      c.fillText(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), w - 12, h - 15);
      screenTex.needsUpdate = true;
    };
    drawScreen(0, true);

    // keyboard
    const kbX = 1.97, kbZ = 0.635;
    rboxMesh(0.46, 0.022, 0.155, 0.01, black, kbX, deskTopY + 0.013, kbZ, { parent: g });
    const keysTex = canvasTex(512, 168, (c, w, h) => {
      c.fillStyle = '#05060a'; c.fillRect(0, 0, w, h);
      const gap = 4, pad = 5, cols = 15, rows = 5;
      const kw = (w - pad * 2 - (cols - 1) * gap) / cols, kh = (h - pad * 2 - (rows - 1) * gap) / rows;
      for (let r = 0; r < rows; r++) for (let cc = 0; cc < cols; cc++) {
        const x = pad + cc * (kw + gap), y = pad + r * (kh + gap);
        const hue = (cc * 22 + r * 10) % 360;
        c.save(); c.shadowColor = `hsl(${hue},100%,60%)`; c.shadowBlur = 7;
        c.fillStyle = '#171a22'; c.beginPath(); c.roundRect(x, y, kw, kh, 3); c.fill();
        c.restore();
        c.fillStyle = `hsla(${hue},100%,62%,0.75)`; c.fillRect(x + 2, y + kh - 2, kw - 4, 2);
      }
    });
    planeMesh(0.435, 0.136, new THREE.MeshBasicMaterial({ map: keysTex, toneMapped: false }), kbX, deskTopY + 0.0255, kbZ, { rx: -Math.PI / 2, parent: g, cast: false, recv: false });

    // mousepad + mouse
    const padTex = canvasTex(256, 208, (c, w, h) => {
      c.fillStyle = '#0d0f15'; c.fillRect(0, 0, w, h);
      const gr = c.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#00e5ff'); gr.addColorStop(0.5, '#b14bff'); gr.addColorStop(1, '#ff3fd0');
      c.strokeStyle = gr; c.lineWidth = 10; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 18); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1;
      for (let i = 30; i < w; i += 18) { c.beginPath(); c.moveTo(i, 12); c.lineTo(i, h - 12); c.stroke(); }
    });
    planeMesh(0.42, 0.34, new THREE.MeshBasicMaterial({ map: padTex, toneMapped: false }), 2.5, deskTopY + 0.006, 0.63, { rx: -Math.PI / 2, parent: g, cast: false, recv: false });
    rboxMesh(0.062, 0.03, 0.105, 0.014, black, 2.51, deskTopY + 0.026, 0.63, { parent: g });
    boxMesh(0.012, 0.006, 0.05, cyan, 2.51, deskTopY + 0.042, 0.63, { parent: g, cast: false, recv: false });

    // headset on stand (left of monitor)
    {
      const hx = 1.62, hz = 0.46;
      cylMesh(0.055, 0.06, 0.02, black, hx, deskTopY + 0.012, hz, { parent: g, radial: 20 });
      cylMesh(0.009, 0.009, 0.24, black, hx, deskTopY + 0.13, hz, { parent: g, radial: 10 });
      torusMesh(0.066, 0.013, M.S(0x22252b, 0.65), hx, deskTopY + 0.32, hz, { parent: g, arc: Math.PI, rs: 8, ts: 24 });
      for (const s of [-1, 1]) {
        cylMesh(0.036, 0.036, 0.035, M.S(0x22252b, 0.65), hx + s * 0.066, deskTopY + 0.3, hz, { parent: g, rz: Math.PI / 2, radial: 18 });
        torusMesh(0.03, 0.006, magenta, hx + s * 0.086, deskTopY + 0.3, hz, { parent: g, ry: Math.PI / 2, cast: false, recv: false, rs: 6, ts: 20 });
      }
    }

    // ===== PC tower (right) =====
    const tw = { x: 2.71, z: 0.425, w: 0.215, h: 0.47, d: 0.44 };
    const ty = deskTopY + 0.022 + tw.h / 2;
    {
      const t = new THREE.Group(); g.add(t);
      const hw = tw.w / 2, hd = tw.d / 2, hh = tw.h / 2;
      // feet
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylMesh(0.024, 0.028, 0.025, black, tw.x + sx * (hw - 0.035), deskTopY + 0.014, tw.z + sz * (hd - 0.04), { parent: t, radial: 12 });
      // frame: top / bottom / right side / back / front
      rboxMesh(tw.w, 0.022, tw.d, 0.008, black, tw.x, ty + hh - 0.011, tw.z, { parent: t });
      rboxMesh(tw.w, 0.022, tw.d, 0.008, black, tw.x, ty - hh + 0.011, tw.z, { parent: t });
      rboxMesh(0.016, tw.h, tw.d, 0.006, black, tw.x + hw - 0.008, ty, tw.z, { parent: t });
      rboxMesh(tw.w, tw.h, 0.014, 0.006, black, tw.x, ty, tw.z - hd + 0.007, { parent: t });
      // front panel (dark, with 3 RGB fans)
      rboxMesh(tw.w, tw.h, 0.016, 0.006, M.S(0x14161b, 0.5, 0.2), tw.x, ty, tw.z + hd - 0.008, { parent: t });
      const fans = [[cyan, ty - 0.125], [magenta, ty], [violet, ty + 0.125]];
      for (const [fm, fy] of fans) {
        torusMesh(0.068, 0.008, fm, tw.x, fy, tw.z + hd + 0.006, { parent: t, cast: false, recv: false, rs: 8, ts: 30 });
        cylMesh(0.056, 0.056, 0.008, M.S(0x1c1f26, 0.45, 0.3), tw.x, fy, tw.z + hd + 0.001, { parent: t, rx: Math.PI / 2, radial: 24, cast: false });
        cylMesh(0.02, 0.02, 0.012, black, tw.x, fy, tw.z + hd + 0.007, { parent: t, rx: Math.PI / 2, radial: 16, cast: false });
        for (let b = 0; b < 5; b++) {
          const a = (b / 5) * Math.PI * 2;
          boxMesh(0.012, 0.05, 0.006, M.S(0x2a2e38, 0.4, 0.2), tw.x + Math.cos(a) * 0.038, fy + Math.sin(a) * 0.038, tw.z + hd + 0.004, { parent: t, rz: a + Math.PI / 2, cast: false, recv: false });
        }
      }
      // power button
      cylMesh(0.012, 0.012, 0.014, amber, tw.x + hw - 0.03, ty + hh - 0.035, tw.z + hd + 0.002, { parent: t, rx: Math.PI / 2, radial: 12, cast: false, recv: false });
      // interior (visible through glass left side): motherboard, GPU, cooler, RAM, glow strip
      boxMesh(0.012, 0.34, 0.34, M.S(0x14171d, 0.55, 0.3), tw.x + hw - 0.03, ty, tw.z - 0.015, { parent: t });
      boxMesh(0.07, 0.1, 0.3, dark, tw.x + 0.01, ty - 0.07, tw.z - 0.02, { parent: t });
      boxMesh(0.074, 0.028, 0.26, cyan, tw.x + 0.012, ty - 0.055, tw.z - 0.02, { parent: t, cast: false, recv: false });
      boxMesh(0.06, 0.13, 0.12, black, tw.x, ty + 0.12, tw.z + 0.02, { parent: t });
      boxMesh(0.064, 0.03, 0.09, rgbMatH, tw.x + 0.001, ty + 0.12, tw.z + 0.082, { parent: t, cast: false, recv: false });
      boxMesh(0.015, 0.28, 0.022, magenta, tw.x - 0.03, ty + 0.02, tw.z + 0.16, { parent: t, cast: false, recv: false });
      // glass side panel (-x)
      boxMesh(0.008, tw.h - 0.035, tw.d - 0.04, M.glass, tw.x - hw + 0.004, ty, tw.z, { parent: t, cast: false, recv: false });
      for (const sy of [-1, 1]) for (const sz of [-1, 1]) cylMesh(0.012, 0.012, 0.018, M.chrome, tw.x - hw - 0.006, ty + sy * (hh - 0.05), tw.z + sz * (hd - 0.06), { parent: t, rz: Math.PI / 2, radial: 10, cast: false });
      // top mesh vent + carry straps
      boxMesh(tw.w - 0.05, 0.008, tw.d - 0.08, M.S(0x24272e, 0.7), tw.x, ty + hh + 0.002, tw.z, { parent: t, cast: false });
    }

    // ===== gaming chair (parked at the right end of the desk so the monitor stays visible) =====
    const ch = new THREE.Group(); place(ch, 3.08, 1.10, Math.PI + 0.6, UY); g.add(ch);
    const cWhite = M.S(0xeeeae3, 0.72);
    const cBlack = M.S(0x1b1d22, 0.62);
    const cAccent = M.S(0x33c6e8, 0.5, 0.1, { emissive: 0x1aa0c0, emissiveIntensity: 0.35 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const leg = boxMesh(0.045, 0.03, 0.28, cBlack, Math.sin(a) * 0.13, 0.07, Math.cos(a) * 0.13, { parent: ch });
      leg.rotation.y = a;
      sphMesh(0.035, cBlack, Math.sin(a) * 0.265, 0.035, Math.cos(a) * 0.265, { parent: ch, ws: 12, hs: 8 });
      cylMesh(0.02, 0.02, 0.045, cBlack, Math.sin(a) * 0.25, 0.055, Math.cos(a) * 0.25, { parent: ch, rz: Math.PI / 2, radial: 10 });
    }
    cylMesh(0.045, 0.055, 0.12, cBlack, 0, 0.13, 0, { parent: ch, radial: 16 });
    cylMesh(0.03, 0.035, 0.3, M.chrome, 0, 0.34, 0, { parent: ch, radial: 14 });
    // seat bucket
    rboxMesh(0.52, 0.11, 0.5, 0.045, cWhite, 0, 0.52, 0.02, { parent: ch });
    for (const s of [-1, 1]) rboxMesh(0.07, 0.16, 0.42, 0.03, cBlack, s * 0.245, 0.56, 0.02, { parent: ch });
    rboxMesh(0.2, 0.03, 0.34, 0.012, cAccent, 0, 0.582, 0.04, { parent: ch });
    // backrest
    const back = new THREE.Group(); back.position.set(0, 0.67, -0.22); back.rotation.x = -0.14; ch.add(back);
    rboxMesh(0.5, 0.82, 0.1, 0.05, cWhite, 0, 0.4, 0, { parent: back });
    rboxMesh(0.13, 0.74, 0.03, 0.02, cBlack, 0, 0.4, 0.045, { parent: back });
    for (const s of [-1, 1]) rboxMesh(0.045, 0.72, 0.02, 0.01, cAccent, s * 0.09, 0.4, 0.046, { parent: back });
    // headrest pillow + lumbar cushion
    rboxMesh(0.31, 0.13, 0.085, 0.038, cBlack, 0, 0.78, 0.052, { parent: back });
    rboxMesh(0.2, 0.04, 0.022, 0.008, cAccent, 0, 0.78, 0.096, { parent: back });
    rboxMesh(0.3, 0.15, 0.07, 0.032, cBlack, 0, 0.32, 0.07, { parent: back });
    // armrests
    for (const s of [-1, 1]) {
      boxMesh(0.045, 0.2, 0.045, cBlack, s * 0.31, 0.66, 0.0, { parent: ch });
      rboxMesh(0.085, 0.04, 0.34, 0.018, cBlack, s * 0.31, 0.77, 0.03, { parent: ch });
      boxMesh(0.03, 0.05, 0.2, cBlack, s * 0.27, 0.58, 0.02, { parent: ch });
    }

    // ===== floating white shelf + mini poster above the monitor =====
    boxMesh(1.06, 0.032, 0.22, white, 2.2, UY + 1.74, 0.24, { parent: g });
    for (const sx of [-0.34, 0.34]) boxMesh(0.028, 0.09, 0.14, black, 2.2 + sx, UY + 1.685, 0.2, { parent: g });
    const shPlant1 = smallPlant({ potMat: white, potR: 0.05, potH: 0.08, leafMat: M.leaf2, leafLen: 0.13, leafW: 0.065, count: 8, seed: 91 });
    shPlant1.position.set(1.79, UY + 1.756, 0.25); g.add(shPlant1);
    for (let i = 0; i < 4; i++) {
      const hh = 0.185 - i * 0.01;
      rboxMesh(0.026 + (i % 2) * 0.008, hh, 0.15, 0.005, M.bookPalette[(i * 3 + 2) % M.bookPalette.length], 2.09 + i * 0.038, UY + 1.756 + hh / 2, 0.24, { parent: g });
    }
    const shPlant2 = smallPlant({ potMat: M.terracotta, potR: 0.045, potH: 0.075, leafMat: M.leafOlive, leafLen: 0.11, leafW: 0.055, count: 7, seed: 93 });
    shPlant2.position.set(2.42, UY + 1.756, 0.25); g.add(shPlant2);
    latheMesh([[0.001, 0], [0.042, 0], [0.06, 0.05], [0.036, 0.12], [0.02, 0.16], [0.028, 0.19], [0.001, 0.2]], M.sageCeramic, 20, { x: 2.62, y: UY + 1.756, z: 0.25, parent: g });
  }

  /* ================= KOHLI GALLERY — 3 framed prints (ODI / TEST / IPL) above the PC desk =================
     Mounted on the Bedroom 2 feature wall (local wall face z = 0.12, facing +z into the room), centered over the
     desk + monitor, with walnut frames, slim brass inlay, layered cream/white mats and a 0.5 cm reveal of the
     sage accent wall between frames. They replace the larger single poster + the old mini poster. */
  {
    const cx0 = deskCX, gy = UY + 2.27, gap = 0.09, z0 = 0.12;
    const prints = [M.posterODI, M.posterTest, M.posterIPL];
    const artW = 0.285, artH = 0.38;
    const matOW = 0.365, matOH = 0.46, matIW = 0.315, matIH = 0.41;
    const fOW = 0.401, fOH = 0.496, bar = 0.02, fD = 0.036;
    const fz = z0 + fD / 2, bz = z0 + fD + 0.0015;
    for (let i = 0; i < 3; i++) {
      const cx = cx0 + (i - 1) * (fOW + gap);
      // warm walnut frame
      boxMesh(bar, fOH, fD, M.walnut, cx - (fOW - bar) / 2, gy, fz, { parent: pc });
      boxMesh(bar, fOH, fD, M.walnut, cx + (fOW - bar) / 2, gy, fz, { parent: pc });
      boxMesh(fOW - bar * 2, bar, fD, M.walnut, cx, gy + (fOH - bar) / 2, fz, { parent: pc });
      boxMesh(fOW - bar * 2, bar, fD, M.walnut, cx, gy - (fOH - bar) / 2, fz, { parent: pc });
      // slim brass inlay line on the frame face
      boxMesh(0.005, fOH - 0.024, 0.003, M.brass, cx - (fOW / 2 - 0.011), gy, bz, { parent: pc, cast: false });
      boxMesh(0.005, fOH - 0.024, 0.003, M.brass, cx + (fOW / 2 - 0.011), gy, bz, { parent: pc, cast: false });
      boxMesh(fOW - 0.03, 0.005, 0.003, M.brass, cx, gy + (fOH / 2 - 0.011), bz, { parent: pc, cast: false });
      boxMesh(fOW - 0.03, 0.005, 0.003, M.brass, cx, gy - (fOH / 2 - 0.011), bz, { parent: pc, cast: false });
      // double mat — cream outer, white inner
      boxMesh(matOW, matOH, 0.008, M.linenCream, cx, gy, z0 + 0.011, { parent: pc, cast: false });
      boxMesh(matIW, matIH, 0.004, M.trim, cx, gy, z0 + 0.017, { parent: pc, cast: false });
      // format print (ODI / TEST / IPL)
      planeMesh(artW, artH, prints[i], cx, gy, z0 + 0.0195, { parent: pc, cast: false });
    }
  }

  // violet RGB ambience near the desk
  const glowLight = new THREE.PointLight(0x9b6bff, 1.0, 3.6, 2);
  glowLight.position.set(2.15, UY + 1.15, 0.95);
  pc.add(glowLight);
  lamps.push({ light: glowLight, base: 1.0 });

  return {
    group: pc,
    screenRect: {
      cx: MON.cx + PC_DX, cy: MON.cy, cz: MON.z + 0.004 + PC_DZ, w: MON.w, h: MON.h,
      right: [1, 0, 0], up: [0, 1, 0], normal: [0, 0, 1],
      // world-space occluders inside Bedroom 2 for the relocated PC corner
      occluders: [
        { min: [2.82, UY, 3.58], max: [3.54, UY + 1.62, 4.36] },   // gaming chair
        { min: [2.55, UY, 5.88], max: [4.66, UY + 0.80, 7.52] },   // bed base
        { min: [4.52, UY, 5.88], max: [4.66, UY + 1.20, 7.52] },   // headboard
        { min: [4.20, UY, 5.35], max: [4.64, UY + 1.02, 5.85] },   // nightstand north
        { min: [4.20, UY, 7.55], max: [4.64, UY + 1.02, 8.05] },   // nightstand south
        { min: [1.25, UY, 10.27], max: [2.75, UY + 0.80, 10.86] }, // south study desk
        { min: [0.12, UY, 9.00], max: [0.47, UY + 2.25, 10.68] },  // west bookcase
        { min: [3.45, UY, 9.20], max: [4.45, UY + 0.95, 10.30] },  // reading armchair
        { min: [3.70, UY, 2.92], max: [4.14, UY + 2.07, 3.68] },   // open bedroom door
      ],
    },
    drawScreen,
  };
}
