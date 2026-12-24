const { test, expect } = require('@playwright/test');

test('uma aba desatualizada preserva a lição gravada em outra aba', async ({ context, page }) => {
  await context.route('**/api/**', route => route.abort());
  await page.goto('/');
  const other = await context.newPage();
  await other.goto('/');

  async function save(tab, title) {
    await tab.getByLabel('Título', { exact: true }).fill(title);
    await tab.getByLabel('Tema', { exact: true }).fill('Tema fictício');
    await tab.getByLabel('Objetivos pedagógicos').fill('Objetivo fictício');
    await tab.getByLabel('Referências bíblicas').fill('João 15:1');
    await tab.getByRole('button', { name: 'Salvar lição' }).click();
  }

  await save(other, 'Lição de outra aba');
  await expect(other.getByText('Lição salva.', { exact: true })).toBeVisible();
  const stored = await other.evaluate(() => localStorage.getItem('ebd-v1'));
  expect(JSON.parse(stored).map(lesson => lesson.title)).toEqual(['Lição de outra aba']);

  await save(page, 'Lição da aba desatualizada');
  await expect(page.getByText('Lição da aba desatualizada', { exact: true })).toBeVisible();
  expect(await other.evaluate(() => localStorage.getItem('ebd-v1'))).toBe(stored);
  await expect(page.getByRole('alert').filter({ hasText: /outra aba/i })).toBeVisible({ timeout: 1500 });
  await expect(page.getByText('Lição atualizada nesta sessão.')).toBeVisible();
  await other.reload();
  await expect(other.getByText('Lição de outra aba', { exact: true })).toBeVisible();
});

test('o Web Lock serializa gravações simultâneas e protege a versão vencedora', async ({ context, page }) => {
  await context.route('**/api/**', route => route.abort());
  await page.goto('/');
  const other = await context.newPage();
  await other.goto('/');
  const holder = await context.newPage();
  await holder.goto('/');
  await holder.evaluate(() => {
    const gate = new Promise(resolve => { window.releaseEbdStorage = resolve; });
    void navigator.locks.request('ebd-jovens-planner:storage:ebd-v1', async () => {
      window.ebdStorageLockHeld = true;
      await gate;
    });
  });
  await expect.poll(() => holder.evaluate(() => window.ebdStorageLockHeld)).toBe(true);

  async function save(tab, title) {
    await tab.getByLabel('Título', { exact: true }).fill(title);
    await tab.getByLabel('Tema', { exact: true }).fill('Tema fictício');
    await tab.getByLabel('Objetivos pedagógicos').fill('Objetivo fictício');
    await tab.getByLabel('Referências bíblicas').fill('João 15:1');
    await tab.getByRole('button', { name: 'Salvar lição' }).click();
  }

  await save(page, 'Primeira versão');
  await expect(page.getByText('Aguardando armazenamento local…', { exact: true })).toBeVisible();
  // A edição mais recente da mesma aba cancela a gravação pendente anterior.
  await save(page, 'Primeira versão revisada');
  await expect(page.getByText('Aguardando armazenamento local…', { exact: true })).toBeVisible();
  await save(other, 'Outra versão');
  await expect(other.getByText('Aguardando armazenamento local…', { exact: true })).toBeVisible();
  expect(await holder.evaluate(() => localStorage.getItem('ebd-v1'))).toBeNull();

  await holder.evaluate(() => window.releaseEbdStorage());
  await expect(page.getByText('Lição salva.', { exact: true })).toBeVisible();
  await expect(other.getByRole('alert').filter({ hasText: /outra aba/i })).toBeVisible();
  await expect(other.getByText('Lição atualizada nesta sessão.')).toBeVisible();
  expect(JSON.parse(await holder.evaluate(() => localStorage.getItem('ebd-v1'))).map(lesson => lesson.title))
    .toEqual(['Primeira versão revisada']);
  await holder.reload();
  await expect(holder.getByText('Primeira versão revisada', { exact: true })).toBeVisible();
});
