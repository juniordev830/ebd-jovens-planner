import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = new URL(process.argv[2]).origin;
const browser = await chromium.launch({ executablePath: process.env.EBD_CHROMIUM || undefined });
const unexpected = [];
const pdfModules = [];
try {
  async function page() {
    const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 } });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin && !url.pathname.startsWith('/archive-api/')) {
        if (/\/pdf-[^/]+\.js$/.test(url.pathname)) pdfModules.push(url.pathname);
        return route.continue();
      }
      unexpected.push(url.origin);
      return route.abort();
    });
    const tab = await context.newPage();
    await tab.goto(origin);
    return tab;
  }
  const first = await page();
  const start = Date.now();
  async function checkLayout(tab) {
    for (const width of [320, 390, 768, 1440]) {
      await tab.setViewportSize({width, height:844});
      await tab.evaluate(() => document.fonts.ready);
      assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow em '+width);
    }
    await tab.setViewportSize({width:390,height:844});
  }
  await checkLayout(first);
  const fixture = {
    title: 'Lição fictícia do pacote', theme: 'Tema fictício (teste) \\ € — “fé”',
    quarter: await first.getByLabel('Trimestre', { exact: true }).inputValue(),
    date: await first.getByLabel('Data da aula').inputValue(),
    objectives: 'Objetivo fictício', references: 'João 15:1',
    outline: ['LONGWORD'.repeat(50), 'Soft\u00adhyphen: café', ...Array.from({length:100}, (_,i)=>'Reflexão '+i+' — ação e fé.')].join('\n'),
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
  const saveStart = performance.now();
  await first.getByRole('button', { name: 'Salvar lição', exact: true }).click();
  // Persisting is asynchronous: wait for the actual complete lock-protected write.
  await expect.poll(() => first.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1') ?? '[]')))
    .toEqual([{...fixture, id: expect.stringMatching(/^[-a-f0-9]{36}$/)}]);
  await expect(first.getByText('Lição salva.', { exact: true })).toBeVisible();
  const saveMs = performance.now() - saveStart;
  await checkLayout(first);
  const raw = await first.evaluate(() => localStorage.getItem('ebd-v1'));
  assert.ok(raw);
  await first.reload();
  await expect(first.getByText('Lição fictícia do pacote', { exact: true })).toBeVisible();
  const [backup] = await Promise.all([first.waitForEvent('download'), first.getByRole('button', { name: 'Baixar backup JSON', exact: true }).click()]);
  const data = await readFile(await backup.path());
  assert.equal(pdfModules.length, 0, 'O módulo PDF não deve carregar antes do download direto');
  const pdfStart = performance.now();
  const [pdf] = await Promise.all([first.waitForEvent('download'), first.getByRole('button', { name: 'Baixar PDF', exact: true }).click()]);
  const pdfMs = performance.now() - pdfStart;
  assert.ok(pdfModules.length > 0, 'Módulo PDF carregado somente sob demanda');
  assert.match((await readFile(await pdf.path())).toString('latin1'), /^%PDF-/);
  const extracted = execFileSync('pdftotext', [await pdf.path(), '-'], {encoding:'utf8'});
  for (const text of ['Lição fictícia do pacote', fixture.theme, 'João 15:1', 'Reflexão 99 — ação e fé.', 'Última questão: coração e bênção.', 'Soft\u00adhyphen: café']) assert.ok(extracted.includes(text), text);
  assert.ok(extracted.replace(/\s/g, '').includes('LONGWORD'.repeat(50)), 'Palavra extensa integral no PDF');
  const info = execFileSync('pdfinfo', [await pdf.path()], {encoding:'utf8'});
  assert.ok(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]) > 1);
  assert.match(info, /^Title:\s+Lição fictícia do pacote$/m);
  assert.match(info, /^Subject:\s+Planejamento de EBD Jovens$/m);
  assert.match(info, /^Page size:\s+595\.28 x 841\.89 pts \(A4\)$/m);
  assert.match(info, /^JavaScript:\s+no$/m);
  const fonts = execFileSync('pdffonts', [await pdf.path()], {encoding:'utf8'});
  assert.match(fonts, /^Helvetica\s+Type 1\s+WinAnsi\s+no\s+no\s+yes\s/m);
  assert.match(fonts, /^Helvetica-Bold\s+Type 1\s+WinAnsi\s+no\s+no\s+yes\s/m);
  // An independent layout reader must not locate glyphs outside the A4 margins.
  const bbox = execFileSync('pdftotext', ['-bbox', await pdf.path(), '-'], {encoding:'utf8'});
  let words = 0;
  for (const match of bbox.matchAll(/<word xMin="([^"]+)" yMin="([^"]+)" xMax="([^"]+)" yMax="([^"]+)">/g)) {
    const [,xMin,yMin,xMax,yMax] = match.map(Number);
    assert.ok(xMin >= 56 && xMax <= 539 && yMin >= 56 && yMax <= 786, 'Texto fora da margem: '+match[0]);
    words++;
  }
  assert.ok(words > 100, 'O PDF contém texto extraível na área de impressão');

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
  await fresh.getByRole('button', {name:'Nova lição', exact:true}).click();
  await fresh.getByLabel('Título', {exact:true}).fill('Rascunho fictício privado');
  const beforePrint = await fresh.evaluate(() => localStorage.getItem('ebd-v1'));
  const selected = fresh.getByRole('listitem').filter({hasText:'Unicode fictício'});
  const direct = selected.getByRole('button', {name:'Baixar PDF', exact:true});
  await direct.click();
  await expect(selected.getByRole('alert')).toContainText('O download direto não suporta');
  const openPreview = selected.getByRole('button', {name:'Imprimir / salvar PDF', exact:true});
  await openPreview.focus();
  await openPreview.press('Enter');
  await expect(fresh.getByRole('button', {name:'Abrir impressão', exact:true})).toBeFocused();
  await checkLayout(fresh);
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
    assert.ok(!text.includes('Rascunho fictício privado'));
    assert.equal(await fresh.evaluate(() => localStorage.getItem('ebd-v1')), beforePrint);
  } finally {
    await rm(printDir, {recursive:true, force:true});
  }
  await fresh.getByRole('button', {name:'Voltar ao planejamento', exact:true}).click();
  await expect(openPreview).toBeFocused();
  await expect(fresh.getByLabel('Título', {exact:true})).toHaveValue('Rascunho fictício privado');
  // Browser measurements on synthetic quarters, including a deliberately
  // larger stress scenario. No wall-clock SLA: CI hardware varies.
  const perfTab = await page();
  const median = samples => samples.sort((a,b)=>a-b)[Math.floor(samples.length/2)];
  for (const count of [13, 120]) {
    const records = Array.from({length:count},(_,i)=>({...fixture, id:'fixture-'+i,
      title:'Lição de benchmark '+i, outline: 'Roteiro fictício', questions:'Pergunta fictícia'}));
    const data = JSON.stringify(records);
    await perfTab.evaluate(raw => localStorage.setItem('ebd-v1',raw), data);
    const reloadTimes = [], filterTimes = [];
    const list = perfTab.locator('#licoes');
    const search = perfTab.getByLabel('Buscar lições por título, tema ou referência');
    for(let i=0;i<5;i++) {
      let begin = performance.now();
      await perfTab.reload();
      await expect(list.getByRole('listitem')).toHaveCount(count);
      reloadTimes.push(performance.now()-begin);
      begin = performance.now();
      await search.fill('benchmark '+(count-1));
      await expect(list.getByRole('listitem')).toHaveCount(1);
      await expect(list.getByText('Lição de benchmark '+(count-1),{exact:true})).toBeVisible();
      filterTimes.push(performance.now()-begin);
    }
    assert.equal(await perfTab.evaluate(()=>localStorage.getItem('ebd-v1')),data);
    console.log('Benchmark '+count+' lições (5 repetições) reload '+median(reloadTimes).toFixed(1)+' ms; filtro '+median(filterTimes).toFixed(1)+' ms.');
  }
  assert.deepEqual(unexpected, []);
  console.log('UX viewport 320/390/768/1440, gravação '+saveMs.toFixed(1)+' ms; PDF '+pdfMs.toFixed(1)+' ms; fluxo '+(Date.now()-start)+' ms.');
  console.log('Pacote local: cadastro, reload, PDF direto e impressão Unicode, backup, restauração em perfil novo; nenhuma requisição externa.');
} finally {
  await browser.close();
}
