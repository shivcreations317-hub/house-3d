import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const views = process.argv.slice(2).filter(a => !a.startsWith('--'));
const evening = process.argv.includes('--evening');
const roof = process.argv.includes('--roof');
fs.mkdirSync('shots', { recursive: true });

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--window-size=1440,900', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));

const t0 = Date.now();
await page.goto('file:///C:/Users/sivad/house-3d/index.html', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.__house !== undefined', { timeout: 180000 });
console.log('init ms:', Date.now() - t0);
const stats = await page.evaluate(() => {
  const { scene, renderer, house } = window.__house;
  let meshes = 0, tris = 0;
  house.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry; tris += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0); } });
  let lights = 0; scene.traverse(o => { if (o.isLight) lights++; });
  return { meshes, tris: Math.round(tris), lights, calls: renderer.info.render.calls, programs: renderer.info.programs.length };
});
console.log('stats:', JSON.stringify(stats));

if (evening) await page.evaluate(() => window.__house.setEvening(true));
if (roof) await page.evaluate(() => { window.__house.roofGroup.visible = true; });

await new Promise(r => setTimeout(r, 4000));
const list = views.length ? views : ['overview', 'firstfloor', 'uppermaster', 'upperlounge', 'upperhall', 'upperbath', 'balcony', 'living', 'lounge', 'dining', 'kitchen', 'master', 'bath1', 'top', 'front', 'street'];
for (const v of list) {
  await page.evaluate((name) => window.__house.goTo(name, true), v);
  await new Promise(r => setTimeout(r, 3000));
  const file = `shots/${v}${evening ? '_eve' : ''}${roof ? '_roof' : ''}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file);
}
if (errors.length) { console.log('--- CONSOLE ISSUES ---'); for (const e of errors.slice(0, 30)) console.log(e); }
else console.log('no console errors');
await browser.close();
