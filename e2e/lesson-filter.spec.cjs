const { test, expect } = require('@playwright/test');
const { readFile } = require('node:fs/promises');

test('filtra a lista sem mudar totais, backup ou lições locais', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  const sample = (id, title, quarter, date, taught) => ({
    id, title, theme: 'Tema inventado', quarter, date, duration: 60,
    objectives: 'Objetivo fictício', references: 'Referência fictícia A',
    questions: '', opening: 10, development: 25, discussion: 20, closing: 5,
    outline: '', taught,
  });
  const taught = sample('feito', 'Aula fictícia ministrada', '2040-01', '2040-02-01', true);
  const planned = sample('prevista', 'Aula fictícia planejada', '2040-01', '2040-01-01', false);
  const other = sample('outra', 'Aula do outro trimestre', '2040-02', '2040-04-01', true);
  const original = JSON.stringify([taught, planned, other]);
  await page.addInitScript(value => localStorage.setItem('ebd-v1', value), original);
  await page.goto('/');

  const quarter = page.getByLabel('Filtrar trimestre');
  const list = page.locator('#licoes');
  const titles = list.locator('li strong');
  const status = list.getByLabel('Filtrar situação das lições');
  const search = list.getByRole('searchbox', { name: 'Buscar lições por título, tema ou referência' });
  const totals = page.locator('#acompanhamento .stat strong');
  await quarter.selectOption('2040-01');
  await expect(titles).toHaveText([planned.title, taught.title]);
  await expect(status).toBeVisible();
  await expect(status).toHaveValue('all');

  await status.selectOption('planned');
  await expect(titles).toHaveText([planned.title]);
  await expect(totals).toHaveText(['2', '1', '120']);
  await search.fill('ministrada');
  await expect(titles).toHaveCount(0);
  await search.fill('FICTICIA PLANEJADA');
  await expect(titles).toHaveText([planned.title]);
  await expect(totals).toHaveText(['2', '1', '120']);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar backup do trimestre' }).click();
  const downloaded = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(downloaded.lessons.map(lesson => lesson.id)).toEqual([planned.id, taught.id]);

  await search.fill('');
  await quarter.selectOption('2040-02');
  await expect(status).toHaveValue('planned');
  await expect(titles).toHaveCount(0);
  await expect(list.getByRole('status')).toHaveText('Nenhuma lição corresponde ao filtro.');
  await status.selectOption('taught');
  await expect(titles).toHaveText([other.title]);
  await quarter.selectOption('2040-01');
  await expect(titles).toHaveText([taught.title]);
  await status.selectOption('all');
  await expect(titles).toHaveText([planned.title, taught.title]);
  expect(await page.evaluate(() => localStorage.getItem('ebd-v1'))).toBe(original);
});
