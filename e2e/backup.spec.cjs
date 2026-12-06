const { test, expect } = require('@playwright/test');
const { readFile } = require('node:fs/promises');

test('baixa um trimestre sem alterar o backup completo ou o armazenamento', async ({ page }) => {
  await page.goto('/');
  const makeLesson = (id, quarter, date) => ({
    id, title: 'Lição ' + id, theme: 'Oração', quarter, date, duration: 60,
    objectives: 'Ler e discutir', references: 'Efésios 4:1–6',
    questions: '', opening: 10, development: 25, discussion: 20, closing: 5,
    outline: '', taught: false,
  });
  const first = makeLesson('a', '2040-01', '2040-01-01');
  const second = makeLesson('b', '2040-02', '2040-04-01');
  const lessons = [second, first];
  await page.evaluate(value => localStorage.setItem('ebd-v1', JSON.stringify(value)), lessons);
  await page.reload();

  const exportQuarter = page.getByRole('button', { name: 'Baixar backup do trimestre' });
  await expect(exportQuarter).toBeDisabled();
  await page.getByLabel('Filtrar trimestre').selectOption('2040-01');
  const readDownload = async button => {
    const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
    return {
      name: download.suggestedFilename(),
      data: JSON.parse(await readFile(await download.path(), 'utf8')),
    };
  };
  const partial = await readDownload(exportQuarter);
  expect(partial.name).toMatch(/^backup-ebd-2040-01-\d{4}-\d{2}-\d{2}\.json$/);
  expect(partial.data).toEqual({ format: 'ebd-jovens-planner', version: 1, lessons: [first] });
  const full = await readDownload(page.getByRole('button', { name: 'Baixar backup JSON', exact: true }));
  expect(full.data).toEqual({ format: 'ebd-jovens-planner', version: 1, lessons });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1')))).toEqual(lessons);
});
