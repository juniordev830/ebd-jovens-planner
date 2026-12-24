import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const origin = new URL(process.argv[2]).origin;
const browser = await chromium.launch({ executablePath: process.env.EBD_CHROMIUM || undefined });
const unexpected = [];
try {
  async function page() {
    const context = await browser.newContext({ acceptDownloads: true });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin && !url.pathname.startsWith('/archive-api/')) return route.continue();
      unexpected.push(url.origin);
      return route.abort();
    });
    const tab = await context.newPage();
    await tab.goto(origin);
    return tab;
  }
  const first = await page();
  await first.getByLabel('Título', { exact: true }).fill('Lição fictícia do pacote');
  await first.getByLabel('Tema', { exact: true }).fill('Tema fictício');
  await first.getByLabel('Objetivos pedagógicos').fill('Objetivo fictício');
  await first.getByLabel('Referências bíblicas').fill('João 15:1');
  await first.getByLabel('Roteiro').fill(Array.from({length:100}, (_,i)=>'Reflexão '+i+' — ação e fé.').join('\n'));
  await first.getByLabel('Perguntas para discussão').fill('Última questão: coração e bênção.');
  await first.getByRole('button', { name: 'Salvar lição', exact: true }).click();
  await expect(first.getByText('Lição salva.', { exact: true })).toBeVisible();
  const raw = await first.evaluate(() => localStorage.getItem('ebd-v1'));
  assert.equal(JSON.parse(raw).length, 1);
  await first.reload();
  await expect(first.getByText('Lição fictícia do pacote', { exact: true })).toBeVisible();
  const [backup] = await Promise.all([first.waitForEvent('download'), first.getByRole('button', { name: 'Baixar backup JSON', exact: true }).click()]);
  const data = await readFile(await backup.path());
  const [pdf] = await Promise.all([first.waitForEvent('download'), first.getByRole('button', { name: 'Baixar PDF', exact: true }).click()]);
  assert.match((await readFile(await pdf.path())).toString('latin1'), /^%PDF-/);
  const extracted = execFileSync('pdftotext', [await pdf.path(), '-'], {encoding:'utf8'});
  for (const text of ['Lição fictícia do pacote','João 15:1','Reflexão 99 — ação e fé.','Última questão: coração e bênção.']) assert.ok(extracted.includes(text), text);
  const info = execFileSync('pdfinfo', [await pdf.path()], {encoding:'utf8'});
  assert.ok(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]) > 1);
  assert.equal(await first.evaluate(() => localStorage.getItem('ebd-v1')), raw);
  const fresh = await page();
  assert.equal(await fresh.evaluate(() => localStorage.getItem('ebd-v1')), null);
  await fresh.getByLabel('Arquivo de backup').setInputFiles({ name: 'backup-ficticio.json', mimeType: 'application/json', buffer: data });
  await fresh.getByRole('button', { name: 'Importar lições' }).click();
  await expect.poll(() => fresh.evaluate(() => localStorage.getItem('ebd-v1'))).toBe(raw);
  await fresh.reload();
  await expect(fresh.getByText('Lição fictícia do pacote', { exact: true })).toBeVisible();
  assert.deepEqual(unexpected, []);
  console.log('Pacote local: cadastro, reload, PDF, backup, restauração em perfil novo; nenhuma requisição externa.');
} finally {
  await browser.close();
}
