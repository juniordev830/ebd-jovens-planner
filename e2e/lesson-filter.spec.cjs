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
  await expect(list.getByRole('button', { name: 'Baixar backup das lições exibidas' })).toBeDisabled();
  await search.fill('FICTICIA PLANEJADA');
  await expect(titles).toHaveText([planned.title]);
  await search.fill('FICTICIA inventado referência planejada');
  await expect(titles).toHaveText([planned.title]);
  await expect(totals).toHaveText(['2', '1', '120']);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar backup do trimestre' }).click();
  const downloaded = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(downloaded.lessons.map(lesson => lesson.id)).toEqual([planned.id, taught.id]);
  const filteredDownload = page.waitForEvent('download');
  await list.getByRole('button', { name: 'Baixar backup das lições exibidas' }).click();
  const filteredFile = await filteredDownload;
  expect(filteredFile.suggestedFilename()).toMatch(/^backup-ebd-2040-01-filtradas-/);
  const filtered = JSON.parse(await readFile(await filteredFile.path(), 'utf8'));
  expect(filtered).toMatchObject({ format: downloaded.format, version: downloaded.version, lessons: [planned] });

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

test('filtra por data inclusiva sem alterar os totais nem o armazenamento', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  const sample = (id, date, taught) => ({
    id, title: 'Aula fictícia ' + id, theme: 'Tema inventado',
    quarter: '2040-01', date, duration: 60,
    objectives: 'Objetivo fictício', references: 'Referência fictícia',
    questions: '', opening: 10, development: 25, discussion: 20, closing: 5,
    outline: '', taught,
  });
  const before = sample('anterior', '2040-01-04', false);
  const start = sample('início', '2040-01-11', false);
  const end = sample('fim', '2040-01-18', true);
  const after = sample('posterior', '2040-01-19', false);
  const original = JSON.stringify([before, start, end, after], null, 2);
  await page.addInitScript(value => localStorage.setItem('ebd-v1', value), original);
  await page.goto('/');

  await page.getByLabel('Filtrar trimestre').selectOption('2040-01');
  const list = page.locator('#licoes');
  const titles = list.locator('li strong');
  const from = list.getByLabel('Data inicial das lições');
  const to = list.getByLabel('Data final das lições');
  await from.fill(start.date);
  await to.fill(end.date);
  await expect(titles).toHaveText([start.title, end.title]);

  await list.getByRole('searchbox').fill('ficticia');
  await list.getByLabel('Filtrar situação das lições').selectOption('planned');
  await expect(titles).toHaveText([start.title]);
  await to.fill(before.date);
  await expect(list.getByRole('status')).toHaveText('A data inicial não pode ser posterior à final.');
  await expect(titles).toHaveCount(0);

  const clear = list.getByRole('button', { name: 'Limpar filtros' });
  const titleDraft = page.getByLabel('Título', { exact: true });
  await titleDraft.fill('Rascunho não salvo');
  await expect(clear).toBeEnabled();
  await clear.focus();
  await clear.press('Enter');
  await expect(clear).toBeFocused();
  await expect(clear).toBeDisabled();
  await expect(from).toHaveValue('');
  await expect(to).toHaveValue('');
  await expect(list.getByRole('searchbox')).toHaveValue('');
  await expect(list.getByLabel('Filtrar situação das lições')).toHaveValue('all');
  await expect(page.getByLabel('Filtrar trimestre')).toHaveValue('2040-01');
  await expect(titleDraft).toHaveValue('Rascunho não salvo');
  await expect(titles).toHaveText([before.title, start.title, end.title, after.title]);
  await expect(page.locator('#acompanhamento .stat strong')).toHaveText(['4', '1', '240']);
  expect(await page.evaluate(() => localStorage.getItem('ebd-v1'))).toBe(original);
});
