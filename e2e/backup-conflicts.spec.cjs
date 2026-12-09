const { test, expect } = require('@playwright/test');

const local = {
  id: 'ficticia-a', title: 'Lição local inventada', theme: 'Tema inventado',
  quarter: '2040-01', date: '2040-01-05', duration: 60,
  objectives: 'Objetivo inventado', references: 'Referência fictícia',
  questions: '', opening: 10, development: 25, discussion: 20, closing: 5,
  outline: '', taught: false,
};

test('prévia e confirmação distinguem cópias e conflitos sem substituir lições', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === origin && !url.pathname.startsWith('/api/')
      ? route.continue() : route.abort();
  });
  const other = { ...local, id: 'ficticia-b', title: 'Outra lição local' };
  // Formatting is deliberate: an unwanted write would alter these bytes.
  const original = JSON.stringify([local, other], null, 2);
  await page.addInitScript(value => {
    if (localStorage.getItem('ebd-v1') === null) localStorage.setItem('ebd-v1', value);
    window.lessonWrites = 0;
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'ebd-v1') window.lessonWrites++;
      return write.call(this, key, value);
    };
  }, original);

  await page.goto('/');
  const input = page.getByLabel('Arquivo de backup');
  function upload(lessons) {
    return input.setInputFiles({
      name: 'backup-ficticio.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ format: 'ebd-jovens-planner', version: 1, lessons })),
    });
  }
  const conflict = { ...other, title: 'Não exibir conflito inventado', taught: true };
  await upload([conflict]);
  await expect(page.getByText('Novas: 0 · Idênticas: 0 · Em conflito: 1.', { exact: true })).toBeVisible();
  await expect(page.getByText('Nada será gravado.', { exact: true })).toBeVisible();
  await expect(page.getByText(conflict.title, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Importar lições' }).click();
  await expect(page.getByText(/Adicionadas: 0 · Idênticas: 0 · Em conflito: 1/)).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('ebd-v1'), window.lessonWrites])).toEqual([original, 0]);

  const copy = Object.fromEntries(Object.entries(local).reverse());
  const newLesson = { ...local, id: 'ficticia-c', title: 'Lição nova inventada' };
  await upload([copy, conflict, newLesson]);
  await expect(page.getByText('Novas: 1 · Idênticas: 1 · Em conflito: 1.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Importar lições' }).click();
  await expect(page.getByText(/Adicionadas: 1 · Idênticas: 1 · Em conflito: 1/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1'))))
    .toEqual([local, other, newLesson]);
  expect(await page.evaluate(() => window.lessonWrites)).toBe(1);
  await expect(page.getByText(conflict.title, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1'))))
    .toEqual([local, other, newLesson]);
  expect(await page.evaluate(() => window.lessonWrites)).toBe(0);
});

test('restaura armazenamento ilegível apenas quando há lição a importar', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === origin && !url.pathname.startsWith('/api/')
      ? route.continue() : route.abort();
  });
  await page.addInitScript(() => localStorage.setItem('ebd-v1', 'fixture-invalida'));
  await page.goto('/');
  const input = page.getByLabel('Arquivo de backup');
  const file = lessons => ({
    name: 'restauracao-ficticia.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'ebd-jovens-planner', version: 1, lessons })),
  });
  await input.setInputFiles(file([]));
  await expect(page.getByText('Nada será gravado.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Importar lições' })).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('ebd-v1'))).toBe('fixture-invalida');

  await input.setInputFiles(file([local]));
  await expect(page.getByText(/Importar substitui os dados locais/)).toBeVisible();
  await expect(page.getByText('As lições locais existentes serão mantidas.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Importar lições' }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1'))))
    .toEqual([local]);
  await expect(page.getByText(/Os dados ilegíveis foram substituídos pelas lições do backup/)).toBeVisible();
  await expect(page.getByText(/As lições locais foram mantidas/)).toHaveCount(0);
});
