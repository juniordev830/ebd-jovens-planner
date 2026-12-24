const { test, expect } = require('@playwright/test');
const { saveAndWait } = require('./persistence.cjs');

test('arquiva, importa e mantém o token fora do armazenamento persistente', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto('/');
  await page.getByLabel('Título', { exact: true }).fill('Aula de teste do arquivo');
  await page.getByLabel('Tema', { exact: true }).fill('Unidade');
  await page.getByLabel('Objetivos pedagógicos').fill('Ler e discutir João 15.');
  await page.getByLabel('Referências bíblicas').fill('João 15:1–8');
  const local = JSON.parse(await saveAndWait(page));
  await page.getByLabel('Token de acesso', { exact: true }).fill(process.env.EBD_E2E_TOKEN);
  await page.getByRole('button', { name: 'Consultar trimestre', exact: true }).click();
  await expect(page.getByText('0 lição(ões) no arquivo deste trimestre.', { exact: true })).toBeVisible();
  await page.getByLabel('Lição local para arquivar').selectOption({ label: 'Aula de teste do arquivo' });
  await page.getByRole('button', { name: 'Salvar cópia no servidor', exact: true }).click();
  await expect(page.getByText('Lição salva no arquivo do servidor.', { exact: true })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain(process.env.EBD_E2E_TOKEN);
  await page.getByRole('button', { name: 'Excluir', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar exclusão', exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ebd-v1'))).toBe('[]');
  await page.getByRole('button', { name: 'Adicionar neste navegador', exact: true }).click();
  await expect(page.getByText('Lição adicionada neste navegador.', { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1') ?? '[]'))).toEqual(local);
  await page.reload();
  await expect(page.getByLabel('Token de acesso', { exact: true })).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('ebd-v1'))).toContain('Aula de teste do arquivo');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});

test('confirma a versão de uma lição fora da primeira página sem sobrescrever alteração posterior', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Título', { exact: true }).fill('Lição fora da página');
  await page.getByLabel('Tema', { exact: true }).fill('Unidade');
  await page.getByLabel('Objetivos pedagógicos').fill('Ler e discutir.');
  await page.getByLabel('Referências bíblicas').fill('João 15:1–8');
  const [lesson] = JSON.parse(await saveAndWait(page));
  let revision = 4;
  const writes = [];
  await page.route('**/archive-api/lessons**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/archive-api/lessons') {
      return route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 2, total: 21 } } });
    }
    expect(url.pathname).toBe('/archive-api/lessons/' + lesson.id);
    if (request.method() === 'GET') {
      return route.fulfill({ json: { data: { lesson, revision, updatedAt: '2026-11-28T15:00:00Z' } } });
    }
    expect(request.method()).toBe('PUT');
    const body = request.postDataJSON();
    writes.push(body.revision);
    if (body.revision !== revision) return route.fulfill({ status: 409, json: {} });
    return route.fulfill({ json: { data: { lesson: body.lesson, revision: ++revision, updatedAt: '2026-11-28T15:00:00Z' } } });
  });
  await page.getByLabel('Token de acesso', { exact: true }).fill('t'.repeat(64));
  await page.getByRole('button', { name: 'Consultar trimestre' }).click();
  await page.getByLabel('Lição local para arquivar').selectOption(lesson.id);
  const save = page.getByRole('button', { name: 'Salvar cópia no servidor', exact: true });
  const confirm = page.getByRole('button', { name: 'Confirmar substituição', exact: true });
  await save.click();
  await expect(page.getByText(/Substituir a versão 4/)).toBeVisible();
  expect(writes).toEqual([]);
  revision = 5;
  await confirm.click();
  await expect(page.getByRole('alert')).toContainText('A lição mudou no servidor');
  expect(writes).toEqual([4]);
  await expect(confirm).not.toBeVisible();
  await save.click();
  await expect(page.getByText(/Substituir a versão 5/)).toBeVisible();
  await confirm.click();
  await expect(page.getByText('Lição salva no arquivo do servidor.', { exact: true })).toBeVisible();
  expect(writes).toEqual([4, 5]);
});
