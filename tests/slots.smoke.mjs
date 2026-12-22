// Headless browser smoke test for blackjack: lobby → blackjack → bet → play rounds by tapping → leave.
// Usage: node tests/bj.smoke.mjs [rounds]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const ROUNDS = +process.argv[2] || 8;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push('console: ' + m.text()); });

await page.goto(url);
await page.waitForSelector('#splash.ready', { timeout: 8000 }).then(() => page.tap('#splash')).catch(() => {}); await page.waitForSelector('#splash.can-skip', { timeout: 3000 }).then(() => page.tap('#splash')).catch(() => {}); // skip the intro video
await page.waitForSelector('.wn-input', { timeout: 10000 });
await page.fill('.wn-input', 'Nic');
await page.click('.wn-go');
await page.waitForSelector('.lobby');
// speed the AI up
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('casino.save.v1')); s.settings = { ...(s.settings || {}), aiSpeed: 3 }; localStorage.setItem('casino.save.v1', JSON.stringify(s)); });
await page.reload(); await page.waitForSelector('#splash.ready', { timeout: 8000 }).then(() => page.tap('#splash')).catch(() => {}); await page.waitForSelector('#splash.can-skip', { timeout: 3000 }).then(() => page.tap('#splash')).catch(() => {});
await page.waitForSelector('.lobby');
// slots (v209, tokens): lobby shows the tokens → slots → paytable → a spin → STOP by hand → a forced jackpot pays
// the bank → spend the rest → the out-of-tokens box → back to the lobby
const tokens0 = await page.$eval('.lobby .bank-balance .tokens', (e) => e.textContent); console.log('lobby shows:', tokens0);
const bank0 = await page.evaluate(() => JSON.parse(localStorage.getItem('casino.save.v1')).bank);
await page.click('button.hotspot[data-game="slots"]'); await page.waitForSelector('.slots-canvas'); await page.waitForTimeout(800);
await page.screenshot({ path: 'tests/shots/slots-idle.png' });
await page.click('.slot-hit.paytable'); await page.waitForSelector('.modal'); await page.screenshot({ path: 'tests/shots/slots-paytable.png' }); await page.click('.modal button:has-text("Rock on")'); await page.waitForTimeout(400);
await page.click('.slot-hit.handle'); await page.waitForTimeout(2000); await page.screenshot({ path: 'tests/shots/slots-spinning.png' });
await page.waitForTimeout(3800); await page.waitForSelector('.rb.in', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(3500); await page.screenshot({ path: 'tests/shots/slots-result.png' });
// STOP: three presses mid-spin
await page.waitForFunction(() => true); 
const tk = () => page.evaluate(() => JSON.parse(localStorage.getItem('casino.save.v1')).tokens);
const t1 = await tk();
await page.click('.slot-hit.handle'); await page.waitForTimeout(1300);
for (let i = 0; i < 3; i++) { await page.click('.slot-hit.spin'); await page.waitForTimeout(250); }
await page.waitForTimeout(2600); await page.screenshot({ path: 'tests/shots/slots-stopped.png' });
await page.waitForTimeout(4000);
const t2 = await tk(); console.log('tokens before/after a hand-stopped spin:', t1, t2);
// force a jackpot on the next pull
await page.evaluate(async () => {
  const mod = await import('/js/core/slots.js');
  const orig = mod.Machine.prototype.spin;
  mod.Machine.prototype.spin = function (tierId) { mod.Machine.prototype.spin = orig; return this.result(mod.STRIPS.map((s) => s.indexOf(0)), tierId); };
});
const before = await page.evaluate(() => JSON.parse(localStorage.getItem('casino.save.v1')).bank);
await page.click('.slot-hit.handle'); await page.waitForTimeout(4600); await page.screenshot({ path: 'tests/shots/slots-jackpot.png' });
await page.waitForSelector('.rb.in', { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(600); await page.screenshot({ path: 'tests/shots/slots-jackpot-banner.png' });
await page.waitForTimeout(4500);
for (let i = 0; i < 3; i++) { const b = await page.$('.tier-change button'); if (b) await b.click(); await page.waitForTimeout(300); }
const after = await page.evaluate(() => JSON.parse(localStorage.getItem('casino.save.v1')).bank);
console.log('jackpot paid the bank:', after - before);
// spend what's left
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('casino.save.v1')); }); 
for (let k = 0; k < 40; k++) {
  if (await page.$('.modal:has-text("Out of tokens")')) break;
  const tb = await page.$('.tier-change button'); if (tb) { await tb.click(); await page.waitForTimeout(300); continue; }
  await page.click('.slot-hit.handle').catch(() => {}); await page.waitForTimeout(400);
  for (let i = 0; i < 3; i++) { await page.click('.slot-hit.spin').catch(() => {}); await page.waitForTimeout(200); }
  await page.waitForTimeout(2600);
  await page.waitForFunction(() => !document.querySelector('.rb.in'), { timeout: 15000 }).catch(() => {});
}
await page.waitForSelector('.modal:has-text("Out of tokens")', { timeout: 15000 }); await page.screenshot({ path: 'tests/shots/slots-notokens.png' });
console.log('out of tokens box: shown; tokens', await tk());
await page.click('.modal button:has-text("Back to the lobby")'); await page.waitForSelector('.lobby', { timeout: 10000 });
console.log('slots: back in the lobby,', await page.$eval('.lobby .bank-balance .tokens', (e) => e.textContent), '· bank', await page.$eval('.lobby .bank-balance .amount', (e) => e.textContent), '(started', bank0 + ')');
console.log(errors.length ? errors : 'no page errors');
await browser.close(); server.close();
