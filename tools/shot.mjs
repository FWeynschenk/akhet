// node tools/shot.mjs <out dir> "<level>:<moves>[:WxH]" ...  plays moves in a real browser and takes pictures
import { createServer } from 'http'; import { readFile } from 'fs/promises'; import { extname } from 'path'; import { createRequire } from 'module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const [, , dir, ...jobs] = process.argv, root = new URL('..', import.meta.url).pathname, T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = createServer(async (r, s) => { try { const f = r.url.split('?')[0]; const b = f.endsWith('levels.js') && process.env.LEVELS ? (await readFile(process.env.LEVELS, 'utf8')).replace(/from '[^']*\/src\//g, "from './") : await readFile(root + (f === '/' ? 'index.html' : f.slice(1))); s.writeHead(200, { 'content-type': T[extname(f)] || 'text/html' }); s.end(b); } catch { s.writeHead(404); s.end(); } }).listen(0);
const port = srv.address().port, b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(jobs.map(async j => {
  const [l, moves = '', size = '1200x800'] = j.split(':'), [w, h] = size.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1 });
  p.on('pageerror', e => console.log(j, 'ERR', String(e).slice(0, 600))); p.on('console', m => m.type() === 'error' && console.log(j, m.text().slice(0, 1500)));
  const t = Date.now(); await p.goto(`http://localhost:${port}/?dev&q=1${l === '0' ? '' : '&l=' + l}`); await p.waitForFunction(() => window.A || !/Digging/.test(document.getElementById('wait').textContent), null, { timeout: 60000 });
  const run = (m) => p.evaluate(m => { const s = A.sim; if (m) { const o = m[0] === 'm' ? s.mirrors[+m.slice(1)] : s.seals[parseInt(m)]; A.act(o.b); } let k = 0; const part = m && m.includes('~') ? +m.split('~')[1] : 2500; do A.step(); while (++k < part && (!s.still || k < 120) && !s.won); return [k, s.won]; }, m);
  let r = null; for (const m of moves.split(',').filter(m => m && m !== 'pick')) r = await run(m);
  if (process.env.POSTER) { await p.addStyleTag({ content: '#head{left:172px!important} #bar,#won,#line,#say{display:none!important} h1{font-size:104px!important;font-weight:900!important;letter-spacing:-.04em!important}' }); await p.evaluate(() => { document.getElementById('title').textContent = 'Akhet'; }); }
  if (moves === 'pick') await p.click('#pick');
  await p.waitForTimeout(moves.includes('~') ? 700 : moves ? 3500 : 2500); await p.screenshot({ path: `${dir}/s${l}${moves.replace(/\W/g, '')}_${w}.png` }); console.log(j, r, Date.now() - t, 'ms'); await p.close();
}));
await b.close(); srv.close();
