import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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
  const fixture = {
    title: 'Lição fictícia do pacote', theme: 'Tema fictício',
    quarter: await first.getByLabel('Trimestre', { exact: true }).inputValue(),
    date: await first.getByLabel('Data da aula').inputValue(),
    objectives: 'Objetivo fictício', references: 'João 15:1',
    outline: Array.from({length:100}, (_,i)=>'Reflexão '+i+' — ação e fé.').join('\n'),
    questions: 'Última questão: coração e bênção.',
    duration: 60, opening: 10, development: 25, discussion: 20, closing: 5, taught: false,
  };
  await first.getByLabel('Título', { exact: true }).fill(fixture.title);
  await first.getByLabel('Tema', { exact: true }).fill(fixture.theme);
  await first.getByLabel('Trimestre', { exact: true }).fill(fixture.quarter);
  await first.getByLabel('Data da aula').fill(fixture.date);
  await first.getByLabel('Objetivos pedagógicos').fill(fixture.objectives);
  await first.getByLabel('Referências bíblicas').fill(fixture.references);
  await first.getByLabel('Roteiro').fill(fixture.outline);
  await first.getByLabel('Perguntas para discussão').fill(fixture.questions);
  await first.getByRole('button', { name: 'Salvar lição', exact: true }).click();
  // Persisting is asynchronous: wait for the actual complete lock-protected write.
  await expect.poll(() => first.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1') ?? '[]')))
    .toEqual([{...fixture, id: expect.stringMatching(/^[-a-f0-9]{36}$/)}]);
  await expect(first.getByText('Lição salva.', { exact: true })).toBeVisible();
  const raw = await first.evaluate(() => localStorage.getItem('ebd-v1'));
  assert.ok(raw);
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
  // Verify the alternate native print path from the extracted package, without
  // distributing new font programs or sending the lesson to a remote service.
  await fresh.getByLabel('Título', {exact:true}).fill('Unicode fictício');
  await fresh.getByLabel('Tema', {exact:true}).fill('Demonstração');
  await fresh.getByLabel('Objetivos pedagógicos').fill('λόγος e שלום');
  await fresh.getByLabel('Referências bíblicas').fill('João 1:1');
  await fresh.getByRole('button', {name:'Salvar lição', exact:true}).click();
  await expect.poll(() => fresh.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1') ?? '[]').length)).toBe(2);
  const beforePrint = await fresh.evaluate(() => localStorage.getItem('ebd-v1'));
  const selected = fresh.getByRole('listitem').filter({hasText:'Unicode fictício'});
  await selected.getByRole('button', {name:'Imprimir / salvar PDF', exact:true}).click();
  await fresh.evaluate(() => document.fonts.ready);
  const printDir = await mkdtemp(join(tmpdir(), 'ebd-print-'));
  try {
    const path = join(printDir, 'unicode.pdf');
    await fresh.pdf({path, preferCSSPageSize:true});
    const text = execFileSync('pdftotext',[path,'-'], {encoding:'utf8'});
    assert.ok(text.includes('λόγος'));
    assert.match(text,/שלום|םולש/u);
    assert.ok(!text.includes('Lição fictícia do pacote'));
    assert.ok(!text.includes('Abrir impressão'));
    assert.equal(await fresh.evaluate(() => localStorage.getItem('ebd-v1')), beforePrint);
  } finally {
    await rm(printDir, {recursive:true, force:true});
  }
  assert.deepEqual(unexpected, []);
  console.log('Pacote local: cadastro, reload, PDF direto e impressão Unicode, backup, restauração em perfil novo; nenhuma requisição externa.');
} finally {
  await browser.close();
}
