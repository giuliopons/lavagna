import { test, expect } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { FIXTURE, drag, ink, line, noErrors, openBoard, pasteImage, pixel, pngBuffer, rect, samplePdf, setZoomSlider } from './helpers.js';

test('penna, evidenziatore in multiply e gomma', async ({ page }) => {
  const errors = await openBoard(page);
  await expect(page.locator('#hint')).toBeVisible();
  await line(page, 200, 200, 600, 200);
  await expect(page.locator('#hint')).toBeHidden();
  expect(await ink(page, 200, 190, 400, 20)).toBeGreaterThan(300);

  await page.keyboard.press('e');
  await line(page, 200, 200, 600, 200);
  expect(await ink(page, 200, 190, 400, 20)).toBeGreaterThan(300); // l'inchiostro resta visibile sotto
  const [r, g, b] = await pixel(page, 400, 210);                   // carta evidenziata: gialla
  expect(r).toBeGreaterThan(220);
  expect(g).toBeGreaterThan(200);
  expect(b).toBeLessThan(140);

  await page.keyboard.press('g');
  await line(page, 400, 160, 400, 240);
  expect(await ink(page, 390, 190, 20, 20)).toBe(0);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(60);
  expect(await ink(page, 390, 190, 20, 20)).toBeGreaterThan(0);
  noErrors(errors);
});

test('il tasto destro sposta il foglio e mostra la mano', async ({ page }) => {
  const errors = await openBoard(page);
  await line(page, 200, 200, 400, 200);
  await page.mouse.move(600, 400);
  await page.mouse.down({ button: 'right' });
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('board')).cursor)).toBe('grabbing');
  await page.mouse.move(700, 500, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('board')).cursor)).not.toBe('grabbing');
  expect(await ink(page, 300, 290, 200, 20)).toBeGreaterThan(100);
  expect(await ink(page, 200, 190, 200, 20)).toBe(0);
  noErrors(errors);
});

test('la rotella fa lo zoom attorno al puntatore, anche lo slider', async ({ page }) => {
  const errors = await openBoard(page);
  await line(page, 600, 380, 680, 380);
  // rotella in su: ingrandisce, e il tratto sotto il puntatore resta lì
  await page.mouse.move(640, 380);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -100);
  await page.waitForTimeout(100);
  const zin = parseInt(await page.locator('#zoomVal').textContent(), 10);
  expect(zin).toBeGreaterThan(150);
  expect(await ink(page, 630, 374, 20, 12)).toBeGreaterThan(30);
  expect(await ink(page, 560, 374, 20, 12)).toBeGreaterThan(30);    // il tratto si è allungato verso sinistra
  // a raffica finita i tasselli vengono ridisegnati alla nuova scala
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => document.querySelector('.layer:last-child').style.transform)).toContain('scale(1)');
  // rotella in giù: rimpicciolisce
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 100);
  await page.waitForTimeout(100);
  expect(parseInt(await page.locator('#zoomVal').textContent(), 10)).toBeLessThan(zin);
  await page.click('#zoomVal');
  await page.waitForTimeout(300);
  await expect(page.locator('#zoomVal')).toHaveText('100%');

  await setZoomSlider(page, 1);
  await expect(page.locator('#zoomVal')).toHaveText('200%');
  // a zoom fermo i tasselli sono ridisegnati: nessun ingrandimento residuo
  expect(await page.evaluate(() => document.querySelector('.layer:last-child').style.transform)).toContain('scale(1)');
  // un tratto da ingrandito finisce sotto il puntatore
  await line(page, 300, 150, 500, 150);
  await page.waitForTimeout(300);
  expect(await ink(page, 300, 140, 200, 20)).toBeGreaterThan(300);
  expect(await ink(page, 300, 200, 200, 20)).toBe(0);

  await page.click('#zoomVal');
  await page.waitForTimeout(300);
  await expect(page.locator('#zoomVal')).toHaveText('100%');
  await page.keyboard.press('Control+=');
  await page.waitForTimeout(300);
  await expect(page.locator('#zoomVal')).toHaveText('125%');
  noErrors(errors);
});

test('testo: scrivere, trascinare, modificare, linguetta', async ({ page }) => {
  const errors = await openBoard(page);
  await page.keyboard.press('t');
  await page.mouse.click(200, 200);
  await page.keyboard.type('Muovimi');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(50);
  expect(await ink(page, 180, 170, 200, 60)).toBeGreaterThan(100);

  await page.mouse.move(230, 200);
  await page.waitForTimeout(30);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('board')).cursor)).toBe('move');
  await page.mouse.down();
  await page.mouse.move(530, 420, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(50);
  expect(await ink(page, 180, 170, 200, 60)).toBe(0);
  expect(await ink(page, 480, 390, 200, 60)).toBeGreaterThan(100);

  await page.keyboard.press('Control+z');
  await page.waitForTimeout(50);
  expect(await ink(page, 180, 170, 200, 60)).toBeGreaterThan(100);
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(50);

  await page.mouse.click(530, 420);
  await expect(page.locator('#editor')).toHaveValue('Muovimi');
  const grip = await rect(page, 'editGrip');
  await drag(page, 'left', grip.x + 8, grip.y + 8, grip.x + 208, grip.y - 142);
  await page.keyboard.type(' ora');
  await expect(page.locator('#editor')).toHaveValue('Muovimi ora');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(50);
  expect(await ink(page, 680, 240, 260, 60)).toBeGreaterThan(100);
  noErrors(errors);
});

test('testo più grande dello schermo: il foglio non scorre e il clic lo riapre', async ({ page }) => {
  const errors = await openBoard(page);
  const long = Array.from({ length: 40 }, (_, i) => `Riga ${i} ` + 'parola lunga '.repeat(12)).join('\n');
  await page.keyboard.press('t');
  await page.mouse.click(100, 100);
  await page.keyboard.insertText(long);
  const board = () => page.evaluate(() => { const b = document.getElementById('board'); return [b.scrollLeft, b.scrollTop]; });
  expect(await board()).toEqual([0, 0]);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(50);
  await page.mouse.click(300, 200);
  await expect(page.locator('#editor')).toHaveValue(long.trimEnd());
  const box = await page.locator('#editor').boundingBox();
  expect(Math.round(box.x)).toBe(100);
  expect(await board()).toEqual([0, 0]);
  noErrors(errors);
});

test('immagine: incollare, spostare, ridimensionare, Canc', async ({ page }) => {
  const errors = await openBoard(page);
  await pasteImage(page, 400, 240);
  const a = await rect(page, 'placing');
  expect(a.w).toBe(400);
  await drag(page, 'left', a.x + 50, a.y + 50, a.x - 50, a.y - 20);
  const b = await rect(page, 'placing');
  expect(b.x).toBe(a.x - 100);
  await drag(page, 'left', b.x + b.w + 3, b.y + b.h + 3, b.x + b.w + 153, b.y + b.h + 3);
  const c = await rect(page, 'placing');
  expect(c.w).toBe(550);
  expect(c.h).toBe(330);
  await page.keyboard.press('Delete');
  await expect(page.locator('#placing')).toHaveCount(0);

  await pasteImage(page, 200, 120);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  expect(await ink(page, 560, 340, 160, 80)).toBeGreaterThan(5000);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(60);
  expect(await ink(page, 560, 340, 160, 80)).toBe(0);
  noErrors(errors);
});

test('selezione: il gruppo si sposta con la gomma, Canc elimina', async ({ page }) => {
  const errors = await openBoard(page);
  await line(page, 100, 150, 400, 150);
  await page.keyboard.press('g');
  await line(page, 250, 130, 250, 170);
  await page.keyboard.press('t');
  await page.mouse.click(120, 220);
  await page.keyboard.type('Gruppo');
  await page.keyboard.press('Control+Enter');
  await page.keyboard.press('p');
  await line(page, 800, 150, 1100, 150);

  await page.keyboard.press('v');
  await line(page, 70, 100, 500, 280);
  const box = await rect(page, 'selBox');
  expect(box).not.toBeNull();
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y + 200, { steps: 4 });
  await expect(page.locator('#selFloat')).toHaveCount(1);
  await page.mouse.move(box.x + 20, box.y + 320, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(80);
  await expect(page.locator('#selFloat')).toHaveCount(0);
  expect(await ink(page, 100, 140, 120, 20)).toBe(0);
  expect(await ink(page, 100, 440, 120, 20)).toBeGreaterThan(100);
  expect(await ink(page, 245, 440, 10, 20)).toBe(0);               // il buco si sposta col tratto
  expect(await ink(page, 800, 140, 300, 20)).toBeGreaterThan(300); // l'altro tratto resta dov'era

  await page.keyboard.press('Control+z');
  await page.waitForTimeout(60);
  expect(await ink(page, 100, 140, 120, 20)).toBeGreaterThan(100);

  await page.mouse.click(950, 150);
  await page.waitForTimeout(30);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(40);
  expect(await ink(page, 800, 140, 300, 20)).toBe(0);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(40);
  expect(await ink(page, 800, 140, 300, 20)).toBeGreaterThan(300);
  noErrors(errors);
});

test('selezione: la maniglia ingrandisce e rimpicciolisce, Annulla torna indietro', async ({ page }) => {
  const errors = await openBoard(page);
  await line(page, 100, 150, 300, 150);
  await page.keyboard.press('g');
  await line(page, 200, 130, 200, 170);
  await page.keyboard.press('t');
  await page.mouse.click(120, 260);
  await page.keyboard.type('Scala');
  await page.keyboard.press('Control+Enter');

  await page.keyboard.press('v');
  await line(page, 70, 100, 400, 330);
  const box = await rect(page, 'selBox');
  const hd = await rect(page, 'selHandle');
  expect(hd).not.toBeNull();
  // trascinando la maniglia di una larghezza intera la selezione raddoppia
  const cx = hd.x + hd.w / 2, cy = hd.y + hd.h / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + box.w, cy + box.h, { steps: 6 });
  await expect(page.locator('#selFloat')).toHaveCount(1);
  await page.mouse.up();
  await page.waitForTimeout(80);
  await expect(page.locator('#selFloat')).toHaveCount(0);
  const big = await rect(page, 'selBox');
  expect(big.x).toBeCloseTo(box.x, 0);
  expect(big.w / box.w).toBeGreaterThan(1.9);
  expect(big.w / box.w).toBeLessThan(2.1);
  // il tratto si allunga, il buco della gomma resta al suo posto relativo
  const ox = box.x, oy = box.y, at = (x, y) => [ox + (x - ox) * 2, oy + (y - oy) * 2];
  const [x1, y1] = at(260, 150);
  expect(await ink(page, x1 - 10, y1 - 8, 20, 16)).toBeGreaterThan(60);
  const [xh, yh] = at(200, 150);
  expect(await ink(page, xh - 3, yh - 6, 6, 12)).toBe(0);

  // la maniglia rimpicciolisce
  const h2 = await rect(page, 'selHandle');
  await page.mouse.move(h2.x + h2.w / 2, h2.y + h2.h / 2);
  await page.mouse.down();
  await page.mouse.move(h2.x + h2.w / 2 - big.w * .75, h2.y + h2.h / 2 - big.h * .75, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(80);
  const small = await rect(page, 'selBox');
  expect(small.w / big.w).toBeLessThan(.3);

  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(80);
  await page.keyboard.press('Escape');
  expect(await ink(page, 220, 140, 70, 20)).toBeGreaterThan(100);
  expect(await ink(page, x1 - 10, y1 - 8, 20, 16)).toBe(0);
  noErrors(errors);
});

test('selezione: l\'anello attorno alla maniglia ruota, anche i testi', async ({ page }, info) => {
  const errors = await openBoard(page);
  await line(page, 300, 300, 500, 300);
  await page.keyboard.press('t');
  await page.mouse.click(330, 340);
  await page.keyboard.type('Ruota');
  await page.keyboard.press('Control+Enter');
  await page.keyboard.press('v');
  await line(page, 270, 270, 560, 390);
  const box = await rect(page, 'selBox');
  expect(await page.locator('#selRotate').evaluate(e => getComputedStyle(e).cursor)).toContain('url(');

  // la freccia del cursore dipende dal lato: a destra del tondo sale, sotto scende
  const hd = await rect(page, 'selHandle');
  const ring = page.locator('#selRotate');
  await page.mouse.move(hd.x + hd.w / 2, hd.y + hd.h / 2 + 17);
  await expect(ring).toHaveClass(/below/);
  await page.mouse.move(hd.x + hd.w / 2 + 17, hd.y + hd.h / 2);
  await expect(ring).not.toHaveClass(/below/);

  // si preme sull'anello, fuori dal tondo, e si gira di 90° in senso orario attorno al centro
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const px = hd.x + hd.w / 2 + 17, py = hd.y + hd.h / 2;
  const vx = px - cx, vy = py - cy;
  await page.mouse.move(px, py);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    const a = Math.PI / 2 * i / 12, c = Math.cos(a), s = Math.sin(a);
    await page.mouse.move(cx + vx * c - vy * s, cy + vx * s + vy * c);
  }
  await expect(page.locator('#selFloat')).toHaveCount(1);
  await expect(page.locator('#board')).toHaveClass(/rotating/);
  await page.mouse.up();
  await page.waitForTimeout(80);
  await expect(page.locator('#selFloat')).toHaveCount(0);
  await expect(page.locator('#board')).not.toHaveClass(/rotating/);

  // la linea orizzontale ora è verticale, con lo stesso centro
  const lx = cx - (300 - cy), ly0 = cy + (300 - cx), ly1 = cy + (500 - cx);
  expect(await ink(page, lx - 6, Math.min(ly0, ly1) + 20, 12, Math.abs(ly1 - ly0) - 40)).toBeGreaterThan(200);
  expect(await ink(page, 440, 294, 50, 12)).toBe(0);
  const turned = await rect(page, 'selBox');
  expect(Math.abs(turned.w - box.h)).toBeLessThan(12);
  expect(Math.abs(turned.h - box.w)).toBeLessThan(12);

  // il testo conserva l'angolo nel file salvato
  await page.keyboard.press('Escape');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const file = info.outputPath('ruotato.json');
  await download.saveAs(file);
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  expect(doc.version).toBe(2);
  const tx = doc.ops.find(o => o.k === 'tx');
  expect(tx.r).toBeCloseTo(Math.PI / 2, 1);

  // un clic sul testo ruotato lo seleziona: il riquadro è più alto che largo
  const rot = (x, y) => [cx - (y - cy), cy + (x - cx)];
  const [qx, qy] = rot(350, 340);
  await page.mouse.click(qx, qy);
  await page.waitForTimeout(40);
  const sel = await rect(page, 'selBox');
  expect(sel).not.toBeNull();
  expect(sel.h).toBeGreaterThan(sel.w);

  // Annulla raddrizza tutto
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(80);
  expect(await ink(page, 440, 294, 50, 12)).toBeGreaterThan(60);
  noErrors(errors);
});

test('selezione: porta davanti e manda dietro, con pulsanti e PagSu/PagGiù', async ({ page }) => {
  const errors = await openBoard(page);
  await page.locator('#colors .swatch').nth(2).click();          // rosso
  await line(page, 400, 150, 400, 350);
  await page.locator('#colors .swatch').nth(0).click();          // nero, disegnato sopra
  await line(page, 250, 250, 550, 250);
  const top = async () => { const [r, g] = await pixel(page, 400, 250); return r > 150 && g < 100 ? 'rosso' : r < 90 ? 'nero' : 'altro'; };
  expect(await top()).toBe('nero');

  await page.keyboard.press('v');
  await page.mouse.click(300, 250);                              // seleziona la linea nera
  await expect(page.locator('#selOrder button')).toHaveCount(3);
  await page.click('#selOrder [data-order=back]');
  await page.waitForTimeout(60);
  expect(await top()).toBe('rosso');
  await expect(page.locator('#selBox')).toHaveCount(1);          // la selezione resta

  await page.keyboard.press('PageUp');
  await page.waitForTimeout(60);
  expect(await top()).toBe('nero');
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(60);
  expect(await top()).toBe('rosso');

  await page.keyboard.press('Control+z');
  await page.waitForTimeout(60);
  expect(await top()).toBe('nero');

  // il cestino elimina la selezione, come Canc (da mobile non c'è la tastiera)
  await page.mouse.click(300, 250);
  await page.click('#selOrder [data-order=del]');
  await page.waitForTimeout(60);
  await expect(page.locator('#selBox')).toHaveCount(0);
  expect(await top()).toBe('rosso');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(60);
  expect(await top()).toBe('nero');
  noErrors(errors);
});

test('con Maiusc il tratto diventa una riga tra due puntini, solo con la griglia accesa', async ({ page }) => {
  const errors = await openBoard(page);
  // posizione dei puntini a schermo: pan + 14 + k × 28 a zoom 100%
  const [px, py] = await page.evaluate(() => {
    const m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(document.getElementById('world').style.transform);
    return [+m[1], +m[2]];
  });
  const dot = (v, p) => p + 14 + 28 * Math.round((v - p - 14) / 28);
  const x0 = dot(300, px), x1 = x0 + 28 * 8, gy = dot(300, py);

  // tratto storto da vicino a un puntino a vicino a un altro, con una pancia verso il basso
  const wobbly = async () => {
    await page.mouse.move(x0 + 6, gy + 7);
    await page.mouse.down();
    await page.mouse.move((x0 + x1) / 2, gy + 40, { steps: 8 });
    await page.mouse.move(x1 - 5, gy - 6, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(80);
  };
  await page.keyboard.down('Shift');
  await wobbly();
  await page.keyboard.up('Shift');
  // riga orizzontale sulla fila di puntini, dal primo all'ultimo puntino, senza la pancia
  expect(await ink(page, x0 + 4, gy - 2, x1 - x0 - 8, 4)).toBeGreaterThan((x1 - x0 - 8) * 1.5);
  expect(await ink(page, (x0 + x1) / 2 - 10, gy + 30, 20, 20)).toBe(0);
  expect(await ink(page, x0 - 12, gy - 6, 8, 12)).toBe(0);
  expect(await ink(page, x1 + 4, gy - 6, 8, 12)).toBe(0);

  // con la griglia spenta Maiusc non cambia nulla: il tratto segue la mano
  await page.keyboard.press('Control+z');
  await page.keyboard.press('i');
  await page.click('label[for=showDots]');
  await page.keyboard.press('Escape');
  await page.keyboard.down('Shift');
  await wobbly();
  await page.keyboard.up('Shift');
  expect(await ink(page, (x0 + x1) / 2 - 10, gy + 30, 20, 20)).toBeGreaterThan(20);
  noErrors(errors);
});

test('con Ctrl il tratto a mano libera passa da un puntino all\'altro, solo con la griglia accesa', async ({ page }) => {
  const errors = await openBoard(page);
  const [px, py] = await page.evaluate(() => {
    const m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(document.getElementById('world').style.transform);
    return [+m[1], +m[2]];
  });
  const dot = (v, p) => p + 14 + 28 * Math.round((v - p - 14) / 28);
  const x0 = dot(300, px), y0 = dot(300, py), x1 = x0 + 28 * 6, y1 = y0 + 28 * 4;

  // una L storta: a destra lungo una fila, poi giù lungo una colonna, sempre un po' fuori dai puntini
  const wobblyL = async () => {
    await page.mouse.move(x0 + 5, y0 + 6);
    await page.mouse.down();
    await page.mouse.move(x1 - 4, y0 + 7, { steps: 30 });
    await page.mouse.move(x1 + 6, y1 - 5, { steps: 30 });
    await page.mouse.up();
    await page.waitForTimeout(80);
  };
  await page.keyboard.down('Control');
  await wobblyL();
  await page.keyboard.up('Control');
  // i due lati passano sopra i puntini, non dove passava la mano
  expect(await ink(page, x0 + 4, y0 - 2, x1 - x0 - 8, 4)).toBeGreaterThan((x1 - x0 - 8) * 1.5);
  expect(await ink(page, x1 - 2, y0 + 4, 4, y1 - y0 - 8)).toBeGreaterThan((y1 - y0 - 8) * 1.5);
  expect(await ink(page, x0 + 20, y0 + 5, x1 - x0 - 40, 4)).toBe(0);
  expect(await ink(page, x1 + 4, y0 + 20, 4, y1 - y0 - 40)).toBe(0);
  // l'angolo è netto, sul puntino
  expect(await ink(page, x1 - 2, y0 - 2, 4, 4)).toBeGreaterThan(8);

  // con la griglia spenta Ctrl non cambia nulla: il tratto segue la mano
  await page.keyboard.press('Control+z');
  await page.keyboard.press('i');
  await page.click('label[for=showDots]');
  await page.keyboard.press('Escape');
  await page.keyboard.down('Control');
  await wobblyL();
  await page.keyboard.up('Control');
  expect(await ink(page, x0 + 20, y0 + 4, x1 - x0 - 40, 4)).toBeGreaterThan(20);
  noErrors(errors);
});

test('con Ctrl la selezione trascinata si aggancia ai puntini della griglia', async ({ page }) => {
  const errors = await openBoard(page);
  const [px, py] = await page.evaluate(() => {
    const m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(document.getElementById('world').style.transform);
    return [+m[1], +m[2]];
  });
  const dot = (v, p) => p + 14 + 28 * Math.round((v - p - 14) / 28);
  const x0 = dot(300, px), x1 = x0 + 28 * 6, gy = dot(300, py);

  // riga sui puntini con Maiusc
  await page.keyboard.down('Shift');
  await line(page, x0 + 3, gy + 4, x1 - 3, gy - 4);
  await page.keyboard.up('Shift');
  await page.keyboard.press('v');
  await line(page, x0 - 30, gy - 30, x1 + 30, gy + 30);
  const box = await rect(page, 'selBox');
  expect(box).not.toBeNull();

  // trascinata di 40 × 45 px con Ctrl: finisce spostata di 28 × 56, di nuovo sui puntini
  const sx = box.x + box.w / 2, sy = box.y + box.h / 2, w = x1 - x0 - 8;
  const dragSel = async ctrl => {
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    if (ctrl) await page.keyboard.down('Control');
    await page.mouse.move(sx + 40, sy + 45, { steps: 6 });
    await page.mouse.up();
    if (ctrl) await page.keyboard.up('Control');
    await page.keyboard.press('p');   // via la selezione, il suo riquadro sporcherebbe la misura
    await page.waitForTimeout(80);
  };
  await dragSel(true);
  expect(await ink(page, x0 + 32, gy + 52, w, 8)).toBeGreaterThan(w * 1.5);
  expect(await ink(page, x0 + 32, gy + 36, w, 10)).toBe(0);

  // senza Ctrl segue la mano
  await page.keyboard.press('Control+z');
  await page.keyboard.press('v');
  await line(page, x0 - 30, gy - 30, x1 + 30, gy + 30);
  await dragSel(false);
  expect(await ink(page, x0 + 44, gy + 41, w, 8)).toBeGreaterThan(w * 1.5);
  expect(await ink(page, x0 + 44, gy + 52, w, 8)).toBeLessThan(w);
  noErrors(errors);
});

// Punti d'inizio dei trattini lungo una riga di pixel dello schermo
async function dashStarts(page, x, y, width) {
  const buf = await page.screenshot({ clip: { x, y, width, height: 1 } });
  return page.evaluate(async b64 => {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const img = await createImageBitmap(new Blob([u], { type: 'image/png' }));
    const c = document.createElement('canvas');
    c.width = img.width; c.height = 1;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, 1).data, out = [];
    let was = false;
    for (let k = 0; k < c.width; k++) {
      const on = d[k * 4] < 90;
      if (on && !was) out.push(k);
      was = on;
    }
    return out;
  }, buf.toString('base64'));
}

test('linea tratteggiata: trattini continui, play unico per il foglio che li fa scorrere', async ({ page }) => {
  const errors = await openBoard(page);
  await expect(page.locator('#dashPlay')).toBeHidden();
  await page.keyboard.press('l');
  await expect(page.locator('#t-da')).toHaveAttribute('aria-pressed', 'true');
  await line(page, 200, 300, 500, 300);
  await page.waitForTimeout(80);
  const still = await dashStarts(page, 210, 300, 280);
  // spessore 3: un trattino ogni 15 px circa
  expect(still.length).toBeGreaterThan(12);
  expect(still.length).toBeLessThan(26);
  await expect(page.locator('#dashPlay')).toBeVisible();

  // play: i trattini corrono nel verso del disegno
  await page.click('#dashPlay');
  await expect(page.locator('#dashPlay')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(150);
  const a = await dashStarts(page, 210, 300, 280);
  await page.waitForTimeout(170);
  const b = await dashStarts(page, 210, 300, 280);
  expect(a.length).toBeGreaterThan(12);
  expect(b.join()).not.toBe(a.join());
  // la tela dell'animazione ha la linea, i tasselli no
  const tiles = await page.evaluate(() => [...document.querySelectorAll('#layers canvas')].some(c => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let k = 3; k < d.length; k += 4) if (d[k]) return true;
    return false;
  }));
  expect(tiles).toBe(false);

  // velocità: lo slider c'è solo durante l'animazione, a 2× i trattini corrono di più e la scelta resta nelle preferenze
  await expect(page.locator('#dashSpeed')).toBeVisible();
  const shift = async () => {
    const p = await dashStarts(page, 210, 300, 280);
    await page.waitForTimeout(50);
    const q = await dashStarts(page, 210, 300, 280);
    return ((q[2] - p[2]) % 15 + 15) % 15;
  };
  await page.evaluate(() => {
    const r = document.getElementById('dashSpeed');
    r.value = -2;
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const slow = await shift();
  await page.evaluate(() => {
    const r = document.getElementById('dashSpeed');
    r.value = 1;
    r.dispatchEvent(new Event('input', { bubbles: true }));
    r.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const fast = await shift();
  expect(fast).toBeGreaterThan(slow);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lavagna-prefs')).dashSpeed)).toBe(1);
  await expect(page.locator('#dashSpeed')).toHaveAttribute('title', /2×/);

  // la tastiera A ferma: tornano fermi e di nuovo nei tasselli
  await page.keyboard.press('a');
  await expect(page.locator('#dashPlay')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#dashSpeed')).toBeHidden();
  await page.waitForTimeout(80);
  const c1 = await dashStarts(page, 210, 300, 280);
  await page.waitForTimeout(150);
  expect((await dashStarts(page, 210, 300, 280)).join()).toBe(c1.join());
  expect(c1.join()).toBe(still.join());

  // senza linee tratteggiate il tasto sparisce e l'animazione si ferma
  await page.keyboard.press('a');
  await page.keyboard.press('Control+z');
  await expect(page.locator('#dashPlay')).toBeHidden();
  await expect(page.locator('#dashPlay')).toHaveAttribute('aria-pressed', 'false');
  expect(await ink(page, 200, 290, 300, 20)).toBe(0);
  noErrors(errors);
});

test('cartella dei disegni: salva, galleria, conflitti, rinomina, duplica, cestino', async ({ page }) => {
  // la finestra di scelta della cartella diventa una cartella nell'archivio privato del browser, con la stessa API
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Disegni', { create: true });
  });
  const errors = await openBoard(page);
  const files = (sub = '') => page.evaluate(async s => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Disegni');
    if (s) { try { d = await d.getDirectoryHandle(s); } catch { return []; } }
    const out = [];
    for await (const [n, h] of d.entries()) if (h.kind === 'file') out.push(n);
    return out.sort();
  }, sub);
  const head = name => page.evaluate(async n => {
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Disegni');
    return (await (await d.getFileHandle(n)).getFile()).slice(0, 40).text();
  }, name);
  const names = () => page.locator('#gallery .gal-card:not(.gal-new) .gal-name').allTextContents();
  const cardAct = async (name, act) => {
    const c = page.locator('#gallery .gal-card', { has: page.locator('.gal-name', { hasText: new RegExp(`^${name.replace(/[()]/g, '\\$&')}$`) }) });
    await c.hover();
    await c.locator(`[data-act="${act}"]`).last().click();
  };
  const setSheetName = async n => {
    await page.keyboard.press('i');
    await page.fill('#sheetName', n);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
  };

  // collegare la cartella dal pannello
  await page.keyboard.press('i');
  await expect(page.locator('#folderOpt')).toBeVisible();
  await page.click('#folderPick');
  await expect(page.locator('#folderNote')).toContainText('Disegni');
  await page.keyboard.press('Escape');

  // Ctrl+S salva nella cartella senza finestre, con l'anteprima in testa al file
  await line(page, 200, 200, 500, 200);
  await setSheetName('Primo');
  await page.keyboard.press('Control+s');
  await expect.poll(files).toEqual(['Primo.json']);
  expect(await head('Primo.json')).toMatch(/^\{"preview":"data:image\/(webp|png);base64,/);
  // lo stesso foglio si riscrive senza domande
  await line(page, 200, 260, 500, 260);
  await page.keyboard.press('Control+s');
  await page.waitForTimeout(200);
  await expect(page.locator('.ask')).toHaveCount(0);

  // un foglio nuovo con lo stesso nome: si chiede prima di sovrascrivere
  await page.click('#clear');
  await line(page, 200, 320, 500, 320);
  await setSheetName('Primo');
  await page.keyboard.press('Control+s');
  await expect(page.locator('.ask')).toBeVisible();
  await page.click('.ask button:has-text("Salva come")');
  await expect.poll(files).toEqual(['Primo (2).json', 'Primo.json']);
  await expect(page).toHaveTitle('Primo (2) – Lavagna a mano libera');

  // Apri mostra la galleria: il più recente per primo, il foglio aperto evidenziato, le anteprime
  await page.keyboard.press('Control+o');
  await expect(page.locator('#gallery')).toBeVisible();
  await expect.poll(names).toEqual(['Primo (2)', 'Primo']);
  await expect(page.locator('#gallery .gal-card.current .gal-name')).toHaveText('Primo (2)');
  await expect(page.locator('#gallery .gal-thumb img')).toHaveCount(2);
  await page.fill('#galSearch', '(2)');
  await expect.poll(names).toEqual(['Primo (2)']);
  await page.fill('#galSearch', '');

  // aprire un disegno: il foglio era salvato, quindi nessuna domanda
  await page.locator('#gallery .gal-card:not(.current):not(.gal-new) .gal-open').click();
  await expect(page.locator('#gallery')).toBeHidden();
  await expect(page).toHaveTitle('Primo – Lavagna a mano libera');
  expect(await ink(page, 200, 255, 300, 10)).toBeGreaterThan(200);

  // con modifiche non salvate si chiede cosa fare
  await line(page, 200, 400, 500, 400);
  await page.keyboard.press('Control+o');
  await page.locator('#gallery .gal-card:not(.current):not(.gal-new) .gal-open').click();
  await expect(page.locator('.ask')).toContainText('modifiche non salvate');
  await page.click('.ask button:has-text("Non salvare")');
  await expect(page).toHaveTitle('Primo (2) – Lavagna a mano libera');

  // il foglio aperto ha una storia nuova: Annulla non torna al foglio di prima
  await expect(page.locator('#undo')).toBeDisabled();
  await line(page, 200, 500, 500, 500);
  await page.keyboard.press('Control+z');
  await expect(page.locator('#undo')).toBeDisabled();
  await page.keyboard.press('Control+z');
  await expect(page).toHaveTitle('Primo (2) – Lavagna a mano libera');
  expect(await ink(page, 200, 455, 300, 10)).toBe(0);

  // anche Nuovo foglio parte con la storia vuota
  await page.keyboard.press('Control+o');
  await page.locator('#gallery .gal-new .gal-open').click();
  await page.click('.ask button:has-text("Non salvare")');
  await expect(page.locator('#gallery')).toBeHidden();
  await expect(page.locator('#undo')).toBeDisabled();
  await line(page, 200, 500, 500, 500);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect(page.locator('#undo')).toBeDisabled();
  await expect(page).toHaveTitle(/^Disegno /);

  // rinomina, duplica, cestino
  await page.keyboard.press('Control+o');
  await cardAct('Primo', 'rename');
  await page.fill('.ask input', 'Lezione');
  await page.click('.ask button:has-text("Rinomina")');
  await expect.poll(names).toEqual(['Primo (2)', 'Lezione']);
  await cardAct('Lezione', 'duplicate');
  await expect.poll(files).toEqual(['Lezione (copia).json', 'Lezione.json', 'Primo (2).json']);
  await cardAct('Lezione (copia)', 'trash');
  await expect.poll(files).toEqual(['Lezione.json', 'Primo (2).json']);
  expect(await files('Eliminati')).toEqual(['Lezione (copia).json']);

  // nel cestino: ripristina, poi elimina per sempre
  await page.click('#galTrash');
  await expect(page.locator('#galTitle')).toHaveText('Cestino');
  await cardAct('Lezione (copia)', 'restore');
  await expect.poll(files).toEqual(['Lezione (copia).json', 'Lezione.json', 'Primo (2).json']);
  await page.click('#galTrash');
  await cardAct('Lezione (copia)', 'trash');
  await page.click('#galTrash');
  await cardAct('Lezione (copia)', 'trash');
  await page.click('.ask button:has-text("Elimina per sempre")');
  await expect.poll(() => files('Eliminati')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#gallery')).toBeHidden();
  // chiusa la galleria, le scorciatoie tornano a funzionare (il focus non resta nella ricerca)
  await page.keyboard.press('e');
  await expect(page.locator('#t-hl')).toHaveAttribute('aria-pressed', 'true');

  // dopo un ricaricamento la cartella è ancora collegata
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForTimeout(400);
  await page.keyboard.press('Control+o');
  await expect.poll(names).toEqual(['Primo (2)', 'Lezione']);
  noErrors(errors);
});

test('copia, incolla e taglia con la tastiera', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = await openBoard(page);
  await line(page, 100, 100, 300, 100);
  await page.keyboard.press('v');
  await page.mouse.click(200, 100);
  await page.waitForTimeout(30);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(60);
  await expect(page.locator('#toast')).toHaveText('Oggetto copiato.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Oggetti della lavagna #');

  await page.keyboard.press('Control+v');
  await page.waitForTimeout(80);
  expect(await ink(page, 134, 116, 120, 16)).toBeGreaterThan(100);
  expect(await ink(page, 110, 92, 120, 16)).toBeGreaterThan(100);

  await page.keyboard.press('Control+x');
  await page.waitForTimeout(60);
  expect(await ink(page, 134, 116, 120, 16)).toBe(0);
  await expect(page.locator('#selBox')).toHaveCount(0);

  await page.keyboard.press('p');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(60);
  await expect(page.locator('#t-se')).toHaveAttribute('aria-pressed', 'true');

  await page.keyboard.press('Escape');
  await pasteImage(page);
  await expect(page.locator('#placing')).toHaveCount(1); // un'immagine copiata altrove ha la precedenza
  await page.keyboard.press('Escape');

  await page.keyboard.press('t');
  await page.mouse.click(400, 500);
  await page.keyboard.type('abc');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.keyboard.press('End');
  await page.keyboard.press('Control+v');
  await expect(page.locator('#editor')).toHaveValue('abcabc');
  noErrors(errors);
});

test('salva e apri: il file conserva tutto, anche lo zoom', async ({ page }, info) => {
  const errors = await openBoard(page);
  await line(page, 100, 150, 400, 150);
  await page.keyboard.press('g');
  await line(page, 250, 130, 250, 170);
  await page.keyboard.press('p');
  await pasteImage(page);
  await page.keyboard.press('Enter');
  await setZoomSlider(page, 1);

  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const file = info.outputPath('foglio.json');
  await download.saveAs(file);
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  expect(saved.app).toBe('lavagna-a-mano-libera');
  expect(saved.zoom).toBe(2);
  expect(saved.ops.map(o => o.k).sort()).toEqual(['im', 'pen']);
  expect(saved.ops.find(o => o.k === 'im').data).toContain('data:image/png;base64,');
  expect(saved.ops.find(o => o.k === 'pen').masks).toHaveLength(1);

  await page.click('#clear');
  await page.waitForTimeout(40);
  await page.setInputFiles('#fileInput', file);
  await page.waitForTimeout(350);
  await expect(page.locator('#zoomVal')).toHaveText('200%');
  const shown = await ink(page, 0, 60, 1280, 620);
  expect(shown).toBeGreaterThan(5000);
  // la storia riparte dal file aperto: Annulla non torna al foglio vuoto di prima
  await expect(page.locator('#undo')).toBeDisabled();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(250);
  await expect(page.locator('#hint')).toBeHidden();
  expect(await ink(page, 0, 60, 1280, 620)).toBe(shown);

  const bad = info.outputPath('sbagliato.json');
  writeFileSync(bad, '{"a":1}');
  await page.setInputFiles('#fileInput', bad);
  await page.waitForTimeout(100);
  await expect(page.locator('#toast')).toHaveText('Questo file non è una lavagna salvata.');
  noErrors(errors);
});

test('apre un foglio vero e i file con la gomma come tratto a parte', async ({ page }, info) => {
  const errors = await openBoard(page);
  await page.setInputFiles('#fileInput', FIXTURE);
  await page.waitForTimeout(800);
  await expect(page.locator('#zoomVal')).toHaveText('61%');
  expect(await ink(page, 0, 60, 1280, 620)).toBeGreaterThan(1000);

  const old = info.outputPath('vecchio.json');
  writeFileSync(old, JSON.stringify({
    app: 'lavagna-a-mano-libera', version: 1, pan: { x: 0, y: 0 },
    ops: [
      { k: 'pen', c: '#000000', bb: [98, 96, 402, 104], p: [100, 100, 4, 400, 100, 4] },
      { k: 'er', bb: [230, 80, 270, 120], p: [250, 85, 32, 250, 115, 32] },
    ],
  }));
  await page.setInputFiles('#fileInput', old);
  await page.waitForTimeout(300);
  await expect(page.locator('#zoomVal')).toHaveText('100%');
  expect(await ink(page, 100, 96, 100, 8)).toBeGreaterThan(200);
  expect(await ink(page, 245, 96, 10, 8)).toBe(0);
  noErrors(errors);
});

test('ricaricando la pagina tornano foglio e zoom', async ({ page }) => {
  const errors = await openBoard(page);
  await line(page, 200, 200, 500, 200);
  await setZoomSlider(page, -1);
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.locator('#zoomVal')).toHaveText('50%');
  expect(await ink(page, 0, 60, 1280, 620)).toBeGreaterThan(100);
  noErrors(errors);
});

test('vista pulita: niente griglia né vassoio, la penna non scrive', async ({ page }) => {
  const errors = await openBoard(page);
  await line(page, 200, 200, 500, 200);
  const before = await ink(page, 0, 0, 1280, 760);
  await page.click('#clean');
  await page.waitForTimeout(150);
  await expect(page.locator('#tray')).toBeHidden();
  await expect(page.locator('#dots')).toBeHidden();
  await line(page, 300, 400, 600, 400);
  expect(await ink(page, 300, 390, 300, 20)).toBe(0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await expect(page.locator('#tray')).toBeVisible();
  expect(before).toBeGreaterThan(100);
  noErrors(errors);
});

test('pannello del foglio: nome nel titolo e nel file, statistiche', async ({ page }, info) => {
  const errors = await openBoard(page);
  await expect(page.locator('#panel')).toBeHidden();
  await expect(page).toHaveTitle(/^Disegno \d\d\/\d\d\/\d{4} \d\d:\d\d – Lavagna a mano libera$/);
  await line(page, 200, 200, 500, 200);
  await page.keyboard.press('e');
  await line(page, 200, 260, 500, 260);
  await page.keyboard.press('i');
  await expect(page.locator('#panel')).toBeVisible();
  await expect(page.locator('#sheetName')).toHaveValue(/^Disegno /);
  // le statistiche partono chiuse: il pannello non scorre
  await expect(page.locator('#stats')).toBeHidden();
  expect(await page.locator('#panel').evaluate(p => p.scrollHeight <= p.clientHeight)).toBe(true);
  await page.click('#statsBox summary');
  await expect(page.locator('#stats')).toBeVisible();
  const rows = page.locator('#statsBody tr');
  await expect(rows.nth(0).locator('td').first()).toHaveText('1');
  await expect(rows.nth(1).locator('td').first()).toHaveText('1');
  await expect(page.locator('#statsTotN')).toHaveText('2');

  // le lettere nel campo non cambiano strumento
  await page.fill('#sheetName', '');
  await page.locator('#sheetName').pressSequentially('Riunione: piano');
  await page.keyboard.press('Enter');
  await expect(page).toHaveTitle('Riunione: piano – Lavagna a mano libera');
  await expect(page.locator('#t-hl')).toHaveAttribute('aria-pressed', 'true');

  // vuoto torna al nome automatico
  await page.fill('#sheetName', '');
  await page.locator('#sheetName').blur();
  await expect(page.locator('#sheetName')).toHaveValue(/^Disegno /);
  await page.fill('#sheetName', 'Riunione: piano');
  await page.locator('#sheetName').blur();

  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  expect(download.suggestedFilename()).toBe('Riunione. piano.json');
  const file = info.outputPath('Lezione 3.json');
  await download.saveAs(file);
  expect(JSON.parse(readFileSync(file, 'utf8')).name).toBe('Riunione: piano');

  // aprendo un file il nome viene dal file; la storia riparte, Annulla non torna al foglio di prima
  await page.setInputFiles('#fileInput', file);
  await page.waitForTimeout(300);
  await expect(page.locator('#sheetName')).toHaveValue('Lezione 3');
  await expect(page).toHaveTitle('Lezione 3 – Lavagna a mano libera');
  await expect(page.locator('#undo')).toBeDisabled();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(100);
  await expect(page.locator('#sheetName')).toHaveValue('Lezione 3');
  await page.fill('#sheetName', 'Riunione: piano');
  await page.locator('#sheetName').blur();

  // il nome torna dopo una ricarica
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page).toHaveTitle('Riunione: piano – Lavagna a mano libera');

  // aperto, si aggiorna da solo ogni secondo
  await page.keyboard.press('i');
  await page.click('#statsBox summary');
  await page.evaluate(() => { document.getElementById('statsTotN').textContent = 'x'; });
  await expect(page.locator('#statsTotN')).toHaveText('2', { timeout: 2500 });
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel')).toBeHidden();

  // Pulisci riporta il nome automatico, così non si sovrascrive il file di prima; Annulla lo ripristina
  await page.click('#clear');
  await expect(page).toHaveTitle(/^Disegno \d\d\/\d\d\/\d{4} \d\d:\d\d – Lavagna a mano libera$/);
  const [fresh] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  expect(fresh.suggestedFilename()).toMatch(/^Disegno \d\d-\d\d-\d{4} \d\d\.\d\d\.json$/);
  await page.keyboard.press('Control+z');
  await expect(page).toHaveTitle('Riunione: piano – Lavagna a mano libera');
  noErrors(errors);
});

test('impostazioni: la bassa latenza si cambia dal pannello e resta salvata', async ({ page }) => {
  const errors = await openBoard(page);
  await expect(page.locator('#tray #lowLat')).toHaveCount(0);
  await page.click('#info');
  const sw = page.locator('#panel #lowLat');
  await expect(sw).toBeChecked();
  await expect(page.locator('.panel-foot')).toContainText('v.1');
  await expect(page.locator('.panel-foot a')).toHaveAttribute('href', 'https://barattalo.it');
  await page.click('label[for=lowLat]');
  await expect(sw).not.toBeChecked();
  await expect(page.locator('#lowLatNote')).toContainText('Accendila');
  // la barra spaziatrice sull'interruttore lo cambia, senza spostare il foglio
  await sw.focus();
  await page.keyboard.press('Space');
  await expect(sw).toBeChecked();
  await expect(page.locator('#board')).not.toHaveClass(/hand/);
  await page.keyboard.press('Space');
  await expect(sw).not.toBeChecked();
  // la griglia di puntini si spegne dal pannello
  const dotsSw = page.locator('#showDots');
  await expect(dotsSw).toBeChecked();
  await expect(page.locator('#dots')).toBeVisible();
  await page.click('label[for=showDots]');
  await expect(page.locator('#dots')).toBeHidden();
  await page.reload();
  await page.waitForTimeout(300);
  await expect(page.locator('#dots')).toBeHidden();
  await page.keyboard.press('i');
  await expect(page.locator('#lowLat')).not.toBeChecked();
  await expect(page.locator('#showDots')).not.toBeChecked();
  await page.click('label[for=showDots]');
  await expect(page.locator('#dots')).toBeVisible();
  // si disegna ancora
  await page.keyboard.press('Escape');
  await line(page, 200, 300, 500, 300);
  expect(await ink(page, 200, 290, 300, 20)).toBeGreaterThan(200);
  noErrors(errors);
});

test('importa un PDF della lavagna Microsoft e un PNG da Apri', async ({ page }, info) => {
  const errors = await openBoard(page);
  await page.setInputFiles('#fileInput', { name: 'schema cavi.pdf', mimeType: 'application/pdf', buffer: samplePdf() });
  await expect(page.locator('#toast')).toContainText('Importati 2 tratti e forme, 1 testi, 1 immagini');
  await expect(page).toHaveTitle('schema cavi – Lavagna a mano libera');
  await expect(page.locator('#selBox')).toHaveCount(1);
  // il rettangolo nero (200 × 100 pt) è al centro dello schermo, a zoom 100%
  const cx = 640, cy = 380;
  expect(await ink(page, cx - 120, cy - 6, 60, 12)).toBeGreaterThan(500);
  const [r, g, b] = await pixel(page, cx, cy - 13);   // linea rossa trasparente sul nero
  expect(r).toBeGreaterThan(90);
  expect(g + b).toBeLessThan(40);

  // Annulla toglie tutto, Ripeti lo rimette
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(100);
  await expect(page.locator('#hint')).toBeVisible();
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(100);
  expect(await ink(page, cx - 120, cy - 6, 60, 12)).toBeGreaterThan(500);

  // un clic sulla forma la seleziona da sola
  await page.mouse.click(cx + 300, cy + 200);
  await page.mouse.click(cx - 90, cy);
  const box = await rect(page, 'selBox');
  expect(box.w).toBeGreaterThan(250);
  expect(box.w).toBeLessThan(290);

  // la gomma cancella la forma
  await page.keyboard.press('Escape');
  await page.keyboard.press('g');
  await line(page, cx - 200, cy, cx + 200, cy);
  expect(await ink(page, cx - 120, cy - 6, 60, 12)).toBe(0);

  // salvata e riaperta resta una forma
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const file = info.outputPath('schema.json');
  await download.saveAs(file);
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  expect(saved.version).toBe(2);
  expect(saved.ops.map(o => o.k).sort()).toEqual(['im', 'sh', 'sh', 'tx']);
  expect(saved.ops.find(o => o.k === 'tx').t).toBe('Ciao');
  expect(saved.ops.find(o => o.k === 'sh' && o.c === '#000000').masks).toHaveLength(1);
  await page.click('#clear');
  await page.setInputFiles('#fileInput', file);
  await page.waitForTimeout(300);
  expect(await ink(page, cx - 120, cy - 30, 60, 12)).toBeGreaterThan(300);
  expect(await ink(page, cx - 120, cy - 6, 60, 12)).toBe(0);

  // un PNG da Apri si posiziona come un'immagine incollata
  await page.setInputFiles('#fileInput', { name: 'foto.png', mimeType: 'image/png', buffer: await pngBuffer(page) });
  await expect(page.locator('#placing')).toHaveCount(1);
  await page.keyboard.press('Escape');

  // un PDF che non so leggere dà un messaggio
  await page.setInputFiles('#fileInput', { name: 'rotto.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 niente') });
  await expect(page.locator('#toast')).toContainText('PDF');
  noErrors(errors);
});

test('seleziona tutto su un foglio vero: spostare e annullare non bloccano la pagina', async ({ page }) => {
  const errors = await openBoard(page);
  await page.setInputFiles('#fileInput', FIXTURE);
  await page.waitForTimeout(800);
  await page.keyboard.press('v');
  await page.keyboard.press('Control+a');
  const box = await rect(page, 'selBox');
  expect(box).not.toBeNull();
  // un punto del riquadro visibile sullo schermo
  const x = Math.max(box.x, 60) + 40, y = Math.max(box.y, 80) + 40;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 50, { steps: 4 });
  await expect(page.locator('#selFloat')).toHaveCount(1);
  let t = Date.now();
  await page.mouse.up();
  const moveMs = Date.now() - t;
  await expect(page.locator('#selFloat')).toHaveCount(0);
  const moved = await rect(page, 'selBox');
  expect(moved.x - box.x).toBeCloseTo(60, -1);
  expect(moved.y - box.y).toBeCloseTo(50, -1);

  t = Date.now();
  await page.keyboard.press('Control+z');
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const undoMs = Date.now() - t;
  console.log(`rilascio ${moveMs} ms, annulla ${undoMs} ms`);
  expect(moveMs).toBeLessThan(3000);
  expect(undoMs).toBeLessThan(3000);
  noErrors(errors);
});

test('copia e incolla funzionano con il pannello aperto e il focus su un suo interruttore', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = await openBoard(page);
  await line(page, 100, 100, 300, 100);
  await page.keyboard.press('i');
  await expect(page.locator('#panel')).toBeVisible();
  // un clic sull'interruttore lascia il focus nel pannello
  await page.locator('#lowLat').click();
  await page.locator('#lowLat').click();
  await expect(page.locator('#lowLat')).toBeFocused();
  await page.keyboard.press('v');
  await page.mouse.click(200, 100);
  await page.waitForTimeout(30);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(60);
  await expect(page.locator('#toast')).toHaveText('Oggetto copiato.');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(80);
  expect(await ink(page, 134, 116, 120, 16)).toBeGreaterThan(100);

  // nel campo del nome copia e incolla restano del browser
  await page.locator('#sheetName').fill('abc');
  await page.locator('#sheetName').focus();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.keyboard.press('End');
  await page.keyboard.press('Control+v');
  await expect(page.locator('#sheetName')).toHaveValue('abcabc');
  noErrors(errors);
});

test('due dita sul telefono: allargandole si ingrandisce attorno al punto tra le dita', async ({ page }) => {
  const errors = await openBoard(page);
  await line(page, 580, 380, 620, 380);
  expect(await ink(page, 520, 374, 20, 12)).toBe(0);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [[550, 380], [650, 380]]);
  for (let i = 1; i <= 10; i++) {
    const d = 50 + 5 * i;                                         // da 100 a 200 px fra le dita
    await touch('touchMove', [[600 - d, 380], [600 + d, 380]]);
  }
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  await expect(page.locator('#zoomVal')).toHaveText('200%');
  // il centro resta tra le dita: il tratto ora va da 560 a 640
  expect(await ink(page, 560, 374, 15, 12)).toBeGreaterThan(30);
  expect(await ink(page, 625, 374, 15, 12)).toBeGreaterThan(30);
  expect(await ink(page, 500, 374, 30, 12)).toBe(0);
  expect(await ink(page, 670, 374, 30, 12)).toBe(0);
  noErrors(errors);
});

test('lavagna nera: fondo scuro, nero che si vede bianco, salvata nel file', async ({ page }, info) => {
  const errors = await openBoard(page);
  await line(page, 200, 200, 600, 200);
  const light = async (x, y) => (await pixel(page, x, y)).every(v => v > 200);
  const dark = async (x, y) => (await pixel(page, x, y)).every(v => v < 40);
  expect(await ink(page, 200, 190, 400, 20)).toBeGreaterThan(300);
  // l'interruttore nel pannello
  await page.keyboard.press('i');
  await page.click('label[for=darkBoard]');
  await expect(page.locator('#darkBoard')).toBeChecked();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await expect(page.locator('body')).toHaveClass(/dark/);
  expect(await dark(300, 400)).toBe(true);
  expect(await light(400, 200)).toBe(true);    // il tratto nero ora è bianco
  // un tratto nuovo con il nero della tavolozza è bianco anche lui
  await line(page, 200, 300, 600, 300);
  expect(await light(400, 300)).toBe(true);
  // un tratto rosso, poi l'evidenziatore sopra a entrambi: velo giallo trasparente
  await page.locator('.swatch').nth(2).click();
  await line(page, 200, 340, 600, 340);
  await page.keyboard.press('e');
  await page.mouse.move(400, 290); await page.mouse.down(); await page.mouse.move(400, 350, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(80);
  const [r, g, b] = await pixel(page, 400, 320);     // fondo evidenziato: giallo scuro
  expect(r).toBeGreaterThan(100);
  expect(g).toBeGreaterThan(90);
  expect(b).toBeLessThan(70);
  const [wr, wg] = await pixel(page, 400, 300);      // la scrittura bianca resta chiara
  expect(Math.min(wr, wg)).toBeGreaterThan(220);
  const [rr, rg] = await pixel(page, 400, 340);      // il rosso resta rosso-arancio, non diventa bianco
  expect(rr).toBeGreaterThan(200);
  expect(rg).toBeLessThan(170);
  // la gomma lascia vedere il fondo nero
  await page.keyboard.press('g');
  await line(page, 400, 160, 400, 240);
  expect(await dark(400, 200)).toBe(true);

  // nel file: dark e il colore originale
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const file = info.outputPath('nera.json');
  await download.saveAs(file);
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  expect(saved.dark).toBe(true);
  expect(saved.ops.find(o => o.k === 'pen').c).toBe('#16191d');

  // il salvataggio automatico la conserva dopo un ricaricamento
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForTimeout(400);
  await expect(page.locator('body')).toHaveClass(/dark/);
  expect(await light(300, 300)).toBe(true);

  // un file senza dark torna bianco
  delete saved.dark;
  const plain = info.outputPath('bianca.json');
  writeFileSync(plain, JSON.stringify(saved));
  await page.setInputFiles('#fileInput', plain);
  await page.waitForTimeout(350);
  await expect(page.locator('body')).not.toHaveClass(/dark/);
  await page.keyboard.press('i');
  await expect(page.locator('#darkBoard')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  expect(await ink(page, 200, 290, 400, 20)).toBeGreaterThan(300);
  noErrors(errors);
});
