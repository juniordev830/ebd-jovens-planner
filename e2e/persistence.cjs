const { expect } = require('@playwright/test');

// Capture the actual form values before submission and wait for the committed
// Web Locks write, not the optimistic React status or current list.
async function saveAndWait(page) {
  const field = label => page.locator('#planejar form').getByLabel(label).inputValue();
  const fixture = {
    title: (await field('Título')).trim(), theme: (await field('Tema')).trim(),
    quarter: await field('Trimestre'), date: await field('Data da aula'),
    objectives: await field('Objetivos pedagógicos'), references: await field('Referências bíblicas'),
    outline: await field('Roteiro'), questions: await field('Perguntas para discussão'),
    duration: Number(await field('Duração total (min)')),
    opening: Number(await field('Abertura (min)')),
    development: Number(await field('Desenvolvimento (min)')),
    discussion: Number(await field('Discussão (min)')),
    closing: Number(await field('Encerramento (min)')),
    taught: await page.getByLabel('Aula ministrada', { exact: true }).isChecked(),
  };
  await page.getByRole('button', { name: 'Salvar lição', exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ebd-v1') ?? '[]')))
    .toEqual([{...fixture, id: expect.stringMatching(/^[-a-f0-9]{36}$/)}]);
  return await page.evaluate(() => localStorage.getItem('ebd-v1'));
}

module.exports = { saveAndWait };
