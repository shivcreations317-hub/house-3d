import * as THREE from 'three';
import { cloneTex } from './lib.js';

export function createMaterials(T) {
  const S = (color, roughness = 0.85, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const L = (tex, color = 0xffffff, extra = {}) =>
    new THREE.MeshStandardMaterial({ map: tex, color, roughness: 0.94, ...extra });

  const M = { S, L };

  /* architecture */
  M.wall = S(0xece5d9, 0.96);
  M.wallExt = S(0xe4ddd0, 0.95);
  M.ceiling = new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.97, side: THREE.FrontSide });
  M.ceiling.shadowSide = THREE.DoubleSide;
  M.trim = S(0xf6f3ee, 0.55);
  M.groove = S(0xc9c4bb, 0.8);
  M.windowFrame = S(0x24262a, 0.5, 0.35);
  M.glass = new THREE.MeshPhysicalMaterial({
    color: 0xcfe4ea, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3,
  });
  M.glassShower = new THREE.MeshPhysicalMaterial({
    color: 0xd3e8ea, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.17,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2,
  });
  M.mirror = S(0xffffff, 0.06, 0.3, { map: cloneTex(T.mirror, 1, 1), envMapIntensity: 1.35 });

  /* wood */
  M.walnut = new THREE.MeshStandardMaterial({ map: cloneTex(T.walnut, 1, 1), roughness: 0.55 });
  M.walnutDark = new THREE.MeshStandardMaterial({ map: cloneTex(T.walnut, 1, 1), color: 0x9a8a7a, roughness: 0.55 });
  M.oak = new THREE.MeshStandardMaterial({ map: cloneTex(T.oak, 1, 1), roughness: 0.6 });
  M.oakBody = new THREE.MeshStandardMaterial({ map: cloneTex(T.oak, 1, 1), color: 0xbfa887, roughness: 0.65 });
  M.darkWood = new THREE.MeshStandardMaterial({ map: cloneTex(T.darkWood, 1, 1), roughness: 0.6 });

  /* metals & stone */
  M.blackMetal = S(0x1a1b1e, 0.42, 0.7);
  M.brass = S(0xc29a52, 0.28, 0.95);
  M.steel = S(0xc7ccd0, 0.28, 0.92);
  M.steelDark = S(0x8f969b, 0.32, 0.9);
  M.chrome = S(0xe2e7ea, 0.07, 1.0);
  M.blackGloss = S(0x08090b, 0.08, 0.4);
  M.screen = S(0x0a0c10, 0.06, 0.7, { envMapIntensity: 1.4 });
  M.quartz = S(0xefebe4, 0.26);
  M.ceramic = S(0xf7f6f2, 0.2);
  M.ceramicCream = S(0xe9e1d3, 0.45);
  M.terracotta = S(0xb86a4c, 0.82);
  M.sageCeramic = S(0x8fa08c, 0.5);

  /* paint accents */
  M.accentTeal = S(0x3a5861, 0.93);
  M.accentBlush = S(0xc4a092, 0.93);
  M.sageCab = S(0x7e9179, 0.6);

  /* plants */
  M.potDark = S(0x30343a, 0.75);
  M.potClay = S(0xc17a58, 0.85);
  M.potCreamb = S(0xd9cdb9, 0.7);
  M.potWhite = S(0xece7dd, 0.55);
  M.soil = S(0x3a2b1f, 1);
  M.stem = S(0x5f6d45, 0.85);
  M.leaf1 = S(0x3e6a3a, 0.78, 0, { side: THREE.DoubleSide });
  M.leaf2 = S(0x588d4d, 0.78, 0, { side: THREE.DoubleSide });
  M.leafOlive = S(0x71895a, 0.8, 0, { side: THREE.DoubleSide });
  M.flowerWhite = S(0xf2ead8, 0.8, 0, { emissive: 0x221a10, emissiveIntensity: 0.1 });
  M.flowerPink = S(0xdba3a0, 0.8);

  /* fabrics */
  M.sofaTeal = L(cloneTex(T.linenTeal, 3, 3), 0xffffff, { roughness: 0.97 });
  M.cream = L(cloneTex(T.linenCream, 3, 3), 0xffffff, { roughness: 0.97 });
  M.mustard = L(cloneTex(T.linenMustard, 3, 3), 0xffffff, { roughness: 0.97 });
  M.rust = L(cloneTex(T.linenRust, 3, 3), 0xffffff, { roughness: 0.97 });
  M.fabSage = L(cloneTex(T.linenSage, 3, 3), 0xffffff, { roughness: 0.97 });
  M.fabGrey = L(cloneTex(T.linenGrey, 3, 3), 0xffffff, { roughness: 0.97 });
  M.fabBlush = L(cloneTex(T.linenBlush, 3, 3), 0xffffff, { roughness: 0.97 });
  M.linenWhite = L(cloneTex(T.linenWhite, 3, 3), 0xffffff, { roughness: 0.97 });
  M.linenCream = L(cloneTex(T.linenCream, 3, 3), 0xffffff, { roughness: 0.97 });
  M.fabricDark = L(cloneTex(T.linenGrey, 2, 2), 0x9aa0a6, { roughness: 0.95 });
  M.duvet = L(cloneTex(T.duvet, 1.6, 1.6), 0xffffff, { roughness: 0.96 });
  M.duvetSage = L(cloneTex(T.duvetSage, 1.6, 1.6), 0xffffff, { roughness: 0.96 });
  M.sheetWhite = S(0xf4f0e8, 0.92);
  M.boucle = L(cloneTex(T.linenCream, 5, 5), 0xfff6e8, { roughness: 1.0 });
  M.leatherCream = S(0xd9c7ad, 0.55);
  M.woolGrey = L(cloneTex(T.linenGrey, 3, 3), 0xd8d4cd, { roughness: 1 });

  /* rugs */
  M.rugLiving = L(cloneTex(T.rugLiving, 1, 1), 0xffffff, { roughness: 1.0 });
  M.rugMaster = L(cloneTex(T.rugMaster, 1, 1), 0xffffff, { roughness: 1.0 });
  M.rugBed2 = L(cloneTex(T.rugBed2, 1, 1), 0xffffff, { roughness: 1.0 });
  M.rugJute = L(cloneTex(T.rugJute, 1, 1), 0xffffff, { roughness: 1.0, transparent: true });

  /* emissive fixtures */
  M.globeOn = S(0xfff2da, 0.35, 0, { emissive: 0xffd08a, emissiveIntensity: 1.8 });
  M.shadeOn = S(0xf3e7cf, 0.85, 0, { emissive: 0xffc987, emissiveIntensity: 0.55, side: THREE.DoubleSide });
  M.ledStrip = S(0xfff1d6, 0.4, 0, { emissive: 0xffdca6, emissiveIntensity: 2.2 });
  M.flushWhite = S(0xfaf6ee, 0.5, 0, { emissive: 0xffe1b4, emissiveIntensity: 1.1 });
  M.hobRing = S(0x2a2a2d, 0.35, 0.3, { emissive: 0xff3b14, emissiveIntensity: 0.18 });

  /* outdoor */
  M.concrete = S(0xa5a199, 0.95);
  M.concreteLight = S(0xc3bfb6, 0.93);
  M.paver = S(0xb2aea6, 0.93);
  M.grass = L(cloneTex(T.grass, 96, 96), 0xffffff, { roughness: 1 });
  M.roof = S(0xffffff, 0.86, 0, { map: cloneTex(T.roof, 5, 3.5) });
  M.roofUpper = S(0xffffff, 0.86, 0, { map: cloneTex(T.roof, 3.2, 2.6) });
  M.deck = L(cloneTex(T.deck, 4.4, 1.35), 0xffffff, { roughness: 0.82 });
  M.deckSide = S(0x6e543b, 0.8);
  M.soilDark = S(0x40342a, 1);
  M.slatMat = new THREE.MeshStandardMaterial({ map: cloneTex(T.slats, 1, 1), roughness: 0.7 });
  M.slatMatTall = new THREE.MeshStandardMaterial({ map: cloneTex(T.slats, 1, 2), roughness: 0.7 });
  M.fasciaDark = S(0x30343a, 0.6, 0.25);
  M.wireDark = S(0x15161a, 0.5, 0.3);
  M.glassRail = new THREE.MeshPhysicalMaterial({
    color: 0xc2e2e8, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.25,
  });
  M.stringBulb = S(0xfff0c8, 0.3, 0, { emissive: 0xffc36b, emissiveIntensity: 2.8 });
  M.streetGlow = S(0xfff3d6, 0.3, 0, { emissive: 0xffd08a, emissiveIntensity: 1.9 });
  M.brickRed = S(0x9c5a44, 0.92, 0, { map: cloneTex(T.wallTile, 1, 1) });
  M.poster = new THREE.MeshStandardMaterial({ map: T.posterKohli, roughness: 0.5, metalness: 0, emissive: 0xffffff, emissiveMap: T.posterKohli, emissiveIntensity: 0.1 });
  const galleryMat = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 });
  M.posterODI = galleryMat(T.posterKohliODI);
  M.posterTest = galleryMat(T.posterKohliTest);
  M.posterIPL = galleryMat(T.posterKohliIPL);

  /* books palette */
  M.bookPalette = [
    S(0x8f4b3a, 0.8), S(0x33556b, 0.8), S(0xc39b52, 0.8), S(0x5d7052, 0.8), S(0xd9cfbf, 0.85),
    S(0x7a4b64, 0.8), S(0x2f3b45, 0.8), S(0xb86a4c, 0.8), S(0xe6dcc8, 0.85), S(0x496b73, 0.8),
    S(0x9c8250, 0.8), S(0x6b4a3a, 0.8),
  ];

  return M;
}
