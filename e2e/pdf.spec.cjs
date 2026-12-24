const fs = require('node:fs/promises');
const { execFileSync } = require('node:child_process');
const { test, expect } = require('@playwright/test');

test('baixa um PDF da lição criada localmente sem modificar o armazenamento', async ({ page }) => {
  await page.route('**/archive-api/**', route => route.abort());
  await page.goto('/');
  await page.getByLabel('Título', { exact: true }).fill('Plano ficticio de aula');
  await page.getByLabel('Tema', { exact: true }).fill('Tema demonstrativo');
  await page.getByLabel('Objetivos pedagógicos').fill('Objetivo ficticio para conferencia');
  await page.getByLabel('Referências bíblicas').fill('João 15:1');
  await page.getByRole('button', { name: 'Salvar lição', exact: true }).click();
  await expect(page.getByText('Lição salva.', { exact: true })).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('ebd-v1'));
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
