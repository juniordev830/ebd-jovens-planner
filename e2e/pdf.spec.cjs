const fs = require('node:fs/promises');
const { execFileSync } = require('node:child_process');
const { test, expect } = require('@playwright/test');
const { saveAndWait } = require('./persistence.cjs');

test('baixa um PDF da lição criada localmente sem modificar o armazenamento', async ({ page }) => {
  await page.route('**/archive-api/**', route => route.abort());
  await page.goto('/');
  await page.getByLabel('Título', { exact: true }).fill('Plano ficticio de aula');
  await page.getByLabel('Tema', { exact: true }).fill('Tema demonstrativo');
  await page.getByLabel('Objetivos pedagógicos').fill('Objetivo ficticio para conferencia');
  await page.getByLabel('Referências bíblicas').fill('João 15:1');
  const stored = await saveAndWait(page);
  await expect(page.getByText('Lição salva.', { exact: true })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar PDF', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^plano-ebd-\d{4}-\d{2}-\d{2}\.pdf$/);
  const pdf = (await fs.readFile(await download.path())).toString('latin1');
  expect(pdf).toMatch(/^%PDF-/);
  const extracted = execFileSync('pdftotext', [await download.path(), '-'], {encoding:'utf8'});
  expect(extracted).toContain('Plano ficticio de aula');
  expect(extracted).toContain('Objetivo ficticio para conferencia');
  expect(extracted).toContain('João 15:1');
  expect(pdf).toMatch(/%%EOF\s*$/);
  expect(await page.evaluate(() => localStorage.getItem('ebd-v1'))).toBe(stored);
});

test('imprime somente a lição selecionada, inclusive grego e hebraico, sem alterar os dados', async ({page}, testInfo) => {
  await page.route('**/archive-api/**', route => route.abort());
  await page.goto('/');
  await page.getByLabel('Título', {exact:true}).fill('Lição Unicode fictícia');
  await page.getByLabel('Tema', {exact:true}).fill('Tema de teste');
  await page.getByLabel('Objetivos pedagógicos').fill('Grego: λόγος\nHebraico: שלום');
  await page.getByLabel('Referências bíblicas').fill('João 1:1');
  await page.getByLabel('Roteiro').fill(Array.from({length:100}, (_,i)=>'Linha fictícia '+i).join('\n'));
  const stored = await saveAndWait(page);
  await page.getByRole('button', {name:'Nova lição', exact:true}).click();
  await page.getByLabel('Título', {exact:true}).fill('Rascunho privado não impresso');
  const trigger = page.getByRole('button', {name:'Imprimir / salvar PDF', exact:true});
  await trigger.focus();
  await trigger.press('Enter');
  await expect(page.getByRole('button', {name:'Abrir impressão', exact:true})).toBeFocused();
  await expect(page.getByRole('heading', {name:'Lição Unicode fictícia', exact:true})).toBeVisible();
  await page.evaluate(() => {window.print = () => {window.printInvoked = true;};});
  await page.getByRole('button', {name:'Abrir impressão', exact:true}).click();
  expect(await page.evaluate(() => window.printInvoked)).toBe(true);
  const output = testInfo.outputPath('unicode.pdf');
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({path:output, preferCSSPageSize:true});
  const extracted = execFileSync('pdftotext', [output,'-'], {encoding:'utf8'});
  expect(extracted).toContain('λόγος');
  expect(extracted).toMatch(/שלום|םולש/u);
  expect(extracted).toContain('Linha fictícia 99');
  expect(extracted).not.toContain('Rascunho privado');
  expect(extracted).not.toContain('Abrir impressão');
  expect(Number(execFileSync('pdfinfo',[output],{encoding:'utf8'}).match(/^Pages:\s+(\d+)/m)?.[1])).toBeGreaterThan(1);
  expect(await page.evaluate(() => localStorage.getItem('ebd-v1'))).toBe(stored);
  await page.getByRole('button', {name:'Voltar ao planejamento', exact:true}).click();
  await expect(page.getByLabel('Título', {exact:true})).toHaveValue('Rascunho privado não impresso');
  await expect(trigger).toBeFocused();
});
