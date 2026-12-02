import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {reviewHomeAssistantReply} from '../src/services/homeAssistantAnswer.js';
import {marketQuestion} from '../../frontend/src/utils/albertoMarket.js';

const publicFile = path => new URL(`../../frontend/public/${path}`, import.meta.url);

test('approved logo is preserved byte for byte, including the legacy URL', async () => {
  const expected = 'febe8938acf82bb48ec351480e4bea441c956ded8c407e0126ec3458df6eb141';
  for (const path of ['brand/wacapital-original.png', 'logo-completo.png']) {
    assert.equal(createHash('sha256').update(await readFile(publicFile(path))).digest('hex'), expected);
  }
});

test('installed app keeps its launch URL and declares real icon dimensions', async () => {
  const manifest = JSON.parse(await readFile(publicFile('manifest.json'), 'utf8'));
  assert.equal(manifest.short_name, 'WaCapital');
  assert.equal(manifest.start_url, '/');
  for (const icon of manifest.icons) {
    const data = await readFile(publicFile(icon.src.slice(1)));
    assert.equal(data.subarray(1,4).toString(), 'PNG');
    assert.equal(`${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`, icon.sizes);
    assert.equal(icon.purpose, 'any');
  }
});

test('page metadata and share cards use the new brand and existing host', async () => {
  const html = await readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8');
  assert.match(html, /<title>WaCapital/);
  assert.match(html, /og:site_name" content="WaCapital/);
  assert.match(html, /https:\/\/wastake.vercel.app\/brand\/wacapital-512.png/);
  assert.doesNotMatch(html, /WaStake/);
});

test('Alberto recognizes both brand names without treating them as assets', () => {
  for (const brand of ['WaStake', 'WaCapital']) {
    assert.equal(marketQuestion(`Cómo ves ${brand}?`, []), null);
    for (const claim of [`En ${brand} puedes comprar acciones.`, `On ${brand} you can execute orders.`, `Na ${brand} pode vender ações.`]) {
      assert.equal(reviewHomeAssistantReply(claim), '');
    }
    const education = `Puedes consultar el gráfico en ${brand} y operar en tu bróker.`;
    assert.equal(reviewHomeAssistantReply(education), education);
  }
});
