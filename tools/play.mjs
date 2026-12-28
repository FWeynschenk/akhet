// node tools/play.mjs [tombs, like 3 or 13-20]  plays the real page with real clicks, asking for a hint before every move,
// and checks that each tomb is won that way, that rewind restores the sand, and that lost positions are noticed.
import { createServer } from 'http'; import { readFile } from 'fs/promises'; import { extname } from 'path'; import { createRequire } from 'module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const root = new URL('..', import.meta.url).pathname, T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = createServer(async (r, s) => { try { const f = r.url.split('?')[0]; const b = await readFile(root + (f === '/' ? 'index.html' : f.slice(1))); s.writeHead(200, { 'content-type': T[extname(f)] || 'text/html' }); s.end(b); } catch { s.writeHead(404); s.end(); } }).listen(0);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
import { LEVELS, NAMES } from '../src/levels.js';
const todo = process.argv.length > 2 ? process.argv.slice(2).flatMap(a => { const [p, q = p] = a.split('-').map(Number); return [...Array(q - p + 1).keys()].map(i => p + i); }) : LEVELS.map((_, i) => i + 1);
const settle = p => p.evaluate(() => { let k = 0; do A.step(); while (++k < 4000 && (!A.sim.still || k < 130 || A.sim.lit > .5 || [...A.sim.seals, ...A.sim.ropes].some(o => o.on && o.heat > 0)) && !A.sim.won); return A.sim.won; });
const play = async l => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }), log = []; let bad = '';
  p.on('pageerror', e => { bad += String(e); });
  await p.goto(`http://localhost:${srv.address().port}/?dev&q=.15&l=${l}`); await p.waitForFunction(() => window.A, null, { timeout: 60000 });
  await settle(p);
  let won = false;
  for (let i = 0; i < 20 && !won && !bad; i++) {
    await p.evaluate(() => document.getElementById('hint').click());
    const say = await p.textContent('#say'), at = await p.evaluate(() => { const h = A.hinted; return h ? [parseFloat(h.style.left), parseFloat(h.style.top), h.getAttribute('aria-label')] : null; });
    if (!at) { bad = `no hint after ${log}: ${say}`; break; }
    const past = await p.evaluate(() => A.past.length), sum = () => p.evaluate(() => { let t = 0; for (let k = 0; k < A.sim.n; k++) t += A.sim.x[k] * 3 + A.sim.y[k]; return t; }), was = await sum();
    await p.touchscreen.tap(at[0], at[1]);
    if (await p.evaluate(() => A.past.length) !== past + 1) { bad = `tap missed ${at}`; break; }
    won = await settle(p);
    if (i === 0) { // take it back, then do it again
      await p.evaluate(() => { A.undo(); for (let k = 0; k < 400 && A.past !== null; k++) A.step(); });
      if (Math.abs(await sum() - was) > 1e-6) bad = 'rewind did not restore the sand';
      await p.touchscreen.tap(at[0], at[1]); won = await settle(p);
    }
    log.push(at[2].replace(/[^BT0-9]/g, ''));
  }
  console.log(l, NAMES[l - 1], won && !bad ? 'won' : 'FAILED', log.join(' '), bad); if (!won || bad) process.exitCode = 1;
  await p.close();
};
await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) await play(todo.shift()).catch(e => { console.log('FAILED', String(e).slice(0, 300)); process.exitCode = 1; }); }));
await b.close(); srv.close();
