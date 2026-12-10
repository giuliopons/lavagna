import { test, expect } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { ink, line, noErrors, openBoard } from './helpers.js';

const API = '**/share.php*';
const ID = '0123456789abcdef-prova-condivisa';

// Il disegno che la lavagna manda all'endpoint simulato: serve anche ai test di apertura
let shared = null;

test.describe.serial('condividi con endpoint simulato', () => {
  test('Condividi manda il disegno compresso e mostra il link', async ({ page }) => {
    const errors = await openBoard(page);
    const posts = [];
    await page.route(API, async route => {
      const req = route.request();
      posts.push({ url: req.url(), body: req.postDataBuffer() });
      await route.fulfill({ json: { url: 'https://example.test/lavagna/?s=' + ID, id: ID, expires: new Date(Date.now() + 864e5).toISOString() } });
    });
    await line(page, 200, 200, 600, 200);
    await page.click('#share');
    await expect(page.locator('.ask h2')).toHaveText('Link pronto');
    await expect(page.locator('.ask input')).toHaveValue('https://example.test/lavagna/?s=' + ID);
    expect(posts).toHaveLength(1);
    expect(new URL(posts[0].url).searchParams.get('ttl')).toBe('1d');
    expect(new URL(posts[0].url).pathname).toBe('/api/share.php');
    const doc = JSON.parse(gunzipSync(posts[0].body).toString());
    expect(doc.app).toBe('lavagna-a-mano-libera');
    expect(doc.ops).toHaveLength(1);
    shared = doc;
    await page.click('.ask button:has-text("Chiudi")');
    await expect(page.locator('.ask')).toHaveCount(0);
    noErrors(errors);
  });

  test('la durata scelta nel pannello va nella richiesta e resta dopo un ricaricamento', async ({ page }) => {
    const errors = await openBoard(page);
    let ttl = null;
    await page.route(API, route => {
      const u = new URL(route.request().url());
      expect(u.origin + u.pathname).toBe('https://example.test/altro/share.php');
      ttl = u.searchParams.get('ttl');
      return route.fulfill({ json: { url: 'https://example.test/?s=' + ID, id: ID, expires: new Date().toISOString() } });
    });
    await page.keyboard.press('i');
    await page.selectOption('#shareTtl', '7d');
    await page.fill('#shareUrl', 'https://example.test/altro/share.php');
    await page.locator('#shareUrl').press('Enter');
    await page.reload();
    await page.waitForTimeout(200);
    await page.keyboard.press('i');
    await expect(page.locator('#shareTtl')).toHaveValue('7d');
    await expect(page.locator('#shareUrl')).toHaveValue('https://example.test/altro/share.php');
    await line(page, 200, 200, 600, 200);
    await page.click('#share');
    await expect(page.locator('.ask h2')).toHaveText('Link pronto');
    expect(ttl).toBe('7d');
    await page.keyboard.press('Escape');
    // lasciato vuoto torna l'endpoint accanto alla pagina
    await page.fill('#shareUrl', '');
    await page.locator('#shareUrl').press('Enter');
    await expect(page.locator('#shareUrl')).toHaveAttribute('placeholder', /\/api\/share\.php$/);
    noErrors(errors);
  });

  test('un link condiviso apre il disegno e chiede prima di sostituire il foglio', async ({ page }) => {
    expect(shared).not.toBeNull();
    let asked = null;
    await page.route(API, route => {
      asked = new URL(route.request().url()).searchParams.get('id');
      return route.fulfill({ json: { ...shared, name: 'Prova condivisa' } });
    });
    const errors = await openBoard(page, '/?s=' + ID);
    await expect(page.locator('#toast')).toHaveText('Aperto Prova condivisa.');
    expect(asked).toBe(ID);
    expect(new URL(page.url()).search).toBe('');
    expect(await ink(page, 200, 190, 400, 20)).toBeGreaterThan(300);
    await expect(page).toHaveTitle(/^Prova condivisa/);

    // con il foglio pieno si chiede; Annulla lascia tutto com'è
    await line(page, 200, 400, 600, 400);
    await page.waitForTimeout(1500);
    await page.goto('/?s=' + ID);
    await expect(page.locator('.ask h2')).toHaveText('Aprire il disegno condiviso?');
    await page.click('.ask button:has-text("Annulla")');
    expect(await ink(page, 200, 390, 400, 20)).toBeGreaterThan(300);
    await page.goto('/?s=' + ID);
    await page.click('.ask button:has-text("Sostituisci")');
    await expect(page.locator('#toast')).toHaveText('Aperto Prova condivisa.');
    expect(await ink(page, 200, 390, 400, 20)).toBe(0);
    noErrors(errors);
  });

  test('un link scaduto mostra un messaggio', async ({ page }) => {
    await page.route(API, route => route.fulfill({ status: 404, json: { error: 'Il link è scaduto o non esiste.' } }));
    const errors = await openBoard(page, '/?s=' + ID);
    await expect(page.locator('#toast')).toHaveText('Il link è scaduto o non esiste.');
    noErrors(errors);
  });
});

/* ---------- L'endpoint PHP vero, se php è nel PATH ---------- */
const hasPhp = spawnSync('php', ['-v']).status === 0;
const PHP_PORT = 4175;
const PHP = `http://127.0.0.1:${PHP_PORT}`;
const DATA = join('dist', 'api', 'data');
const CONF = join('dist', 'api', 'share.config.php');

test.describe.serial('share.php', () => {
  test.skip(!hasPhp, 'php non è installato');
  let server;

  const config = (lines = '') => writeFileSync(CONF, `<?php\n${lines}\n`);
  const post = (request, body, ttl = '1d') => request.post(`${PHP}/api/share.php?ttl=${ttl}`, { data: body, headers: { 'Content-Type': 'text/plain' } });
  // su Windows la cartella in uso da PHP non si cancella: si svuota
  const clearRate = () => { const d = join(DATA, 'rate'); if (existsSync(d)) for (const f of readdirSync(d)) rmSync(join(d, f), { force: true }); };
  const stored = () => existsSync(DATA) ? readdirSync(DATA).filter(f => f.endsWith('.json.gz')) : [];
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const sample = (extra = {}) => ({
    app: 'lavagna-a-mano-libera', version: 1, name: 'Lezione di città', pan: { x: 10, y: 20 }, zoom: 1.5,
    ops: [
      { k: 'pen', c: '#16191d', p: [10, 10, 3, 50, 50, 3], bb: [8, 8, 52, 52], masks: [{ k: 'er', bb: [0, 0, 60, 60], p: [20, 20, 32] }] },
      { k: 'tx', x: 5, y: 6, c: '#16191d', s: 28, t: '<script>alert(1)</script>' },
      { k: 'im', x: 0, y: 0, w: 1, h: 1, bb: [-1, -1, 2, 2], data: PNG },
    ],
    ...extra,
  });

  test.beforeAll(async () => {
    rmSync(DATA, { recursive: true, force: true });
    config();
    server = spawn('php', ['-S', `127.0.0.1:${PHP_PORT}`, '-t', 'dist'], { stdio: 'ignore' });
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(`${PHP}/api/share.php`)).ok) return; } catch { /* non ancora in ascolto */ }
      await new Promise(r => setTimeout(r, 100));
    }
    throw new Error('php -S non risponde');
  });

  test.afterAll(() => {
    server?.kill();
    rmSync(DATA, { recursive: true, force: true });
    rmSync(CONF, { force: true });
  });

  test('salva, restituisce il link e riscrive il disegno con le sole chiavi note', async ({ request }) => {
    const r = await post(request, gzipSync(JSON.stringify(sample({ evil: '<?php system("id"); ?>' }))));
    expect(r.status()).toBe(200);
    const j = await r.json();
    expect(j.id).toMatch(/^[a-f0-9]{16}-lezione-di-citta$/);
    expect(j.url).toBe(`${PHP}/?s=${j.id}`);
    expect(Date.parse(j.expires) - Date.now()).toBeGreaterThan(86000e3);
    expect(existsSync(join(DATA, '.htaccess'))).toBe(true);

    const g = await request.get(`${PHP}/api/share.php?id=${j.id}`);
    expect(g.status()).toBe(200);
    expect(g.headers()['content-type']).toMatch(/^application\/json/);
    expect(g.headers()['x-content-type-options']).toBe('nosniff');
    const back = await g.json();
    expect(Object.keys(back)).toEqual(['app', 'version', 'name', 'pan', 'zoom', 'ops']);
    expect(back.ops).toEqual(sample().ops);
    expect(back.name).toBe('Lezione di città');
    // anche senza compressione
    expect((await post(request, JSON.stringify(sample()), '1h')).status()).toBe(200);
  });

  test('la lavagna nera passa solo come true', async ({ request }) => {
    for (const [dark, keep] of [[true, true], ['true', false], [1, false]]) {
      const j = await (await post(request, JSON.stringify(sample({ dark })))).json();
      const back = await (await request.get(`${PHP}/api/share.php?id=${j.id}`)).json();
      expect('dark' in back).toBe(keep);
      if (keep) expect(back.dark).toBe(true);
    }
  });

  test('rifiuta tutto ciò che non è un disegno, senza scrivere nulla', async ({ request }) => {
    config("$CONFIG['MAX_BYTES'] = 1024 * 1024;");
    const before = stored().length;
    const bad = {
      'gzip bomb': gzipSync(Buffer.alloc(10 * 1024 * 1024, 32)),
      'gzip con HTML': gzipSync('<html><script>alert(1)</script></html>'),
      'gzip con PHP': gzipSync('<?php echo 1; ?>'),
      'JSON seguito da altri byte': gzipSync(JSON.stringify(sample()) + '<?php echo 1;'),
      'app sbagliata': JSON.stringify(sample({ app: 'altro' })),
      'oggetto sconosciuto': JSON.stringify(sample({ ops: [{ k: 'zz', p: [1, 2, 3] }] })),
      'valore annidato': JSON.stringify(sample({ ops: [{ k: 'pen', p: [1, 2, 3], x: { y: 1 } }] })),
      'immagine HTML': JSON.stringify(sample({ ops: [{ k: 'im', x: 0, y: 0, w: 1, h: 1, data: 'data:text/html;base64,PHNjcmlwdD4=' }] })),
      'PNG finto': JSON.stringify(sample({ ops: [{ k: 'im', x: 0, y: 0, w: 1, h: 1, data: 'data:image/png;base64,' + Buffer.from('<?php echo 1; ?>').toString('base64') }] })),
      'anteprima finta': JSON.stringify(sample({ preview: 'data:image/webp;base64,' + Buffer.from('<svg onload=alert(1)>').toString('base64') })),
      'non UTF-8': Buffer.concat([Buffer.from('{"app":"lavagna-a-mano-libera","name":"'), Buffer.from([0xff, 0xfe]), Buffer.from('","ops":[]}')]),
    };
    for (const [what, body] of Object.entries(bad)) {
      const r = await post(request, body);
      expect([400, 413], what).toContain(r.status());
      expect((await r.json()).error, what).toBeTruthy();
    }
    expect(stored()).toHaveLength(before);
    expect((await post(request, JSON.stringify(sample()), '1y')).status()).toBe(400);
    expect((await request.get(`${PHP}/api/share.php?id=../../index`)).status()).toBe(404);
    config();
  });

  test('oltre il limite per indirizzo risponde 429', async ({ request }) => {
    config("$CONFIG['RATE_LIMIT'] = 1;");
    clearRate();
    expect((await post(request, JSON.stringify(sample()))).status()).toBe(200);
    expect((await post(request, JSON.stringify(sample()))).status()).toBe(429);
    config();
    clearRate();
  });

  test('un disegno scaduto non si apre più e viene cancellato', async ({ request }) => {
    const j = await (await post(request, JSON.stringify(sample()), '1h')).json();
    const f = join(DATA, j.id.slice(0, 16) + '.json.gz');
    expect(existsSync(f)).toBe(true);
    const past = new Date(Date.now() - 60e3);
    utimesSync(f, past, past);
    expect((await request.get(`${PHP}/api/share.php?id=${j.id}`)).status()).toBe(404);
    expect(existsSync(f)).toBe(false);
  });

  test('dalla lavagna al link e ritorno, con il server PHP vero', async ({ page, context }) => {
    const errors = await openBoard(page, PHP + '/');
    await line(page, 200, 200, 600, 200);
    await page.click('#share');
    const url = await page.locator('.ask input').inputValue();
    expect(url).toMatch(new RegExp(`^${PHP}/\\?s=[a-f0-9]{16}-disegno-`));
    const other = await context.browser().newPage();
    const errors2 = await openBoard(other, url);
    await expect(other.locator('#toast')).toHaveText(/^Aperto Disegno /);
    expect(await ink(other, 200, 190, 400, 20)).toBeGreaterThan(300);
    await other.close();
    noErrors(errors);
    noErrors(errors2);
  });
});
