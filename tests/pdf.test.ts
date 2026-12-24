import test from 'node:test';
import assert from 'node:assert/strict';
import { createLessonPdf } from '../src/pdf.ts';
import { newLesson } from '../src/lesson.ts';
import { PDFDocument } from 'pdf-lib';
test('gera PDF A4 multipágina com metadados acentuados e fluxo completo', async () => {
  const lesson = {...newLesson('2026-12-27', '2026-04'), title:'Lição fictícia: ação e fé', theme:'Comunhão', objectives:'Reflexão', references:'João 15:1', outline: Array.from({length:100}, (_,index)=>'Página e reflexão '+index).join('\n'), questions:'Última questão'};
  const bytes = await createLessonPdf(lesson);
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getTitle(), lesson.title);
  assert.ok(pdf.getPageCount() > 1);
  assert.ok(Math.abs(pdf.getPage(0).getWidth()-595.28)<1);
});
test('rejeita caracteres fora da fonte sem perder texto silenciosamente', async () => {
  const lesson = {...newLesson('2026-12-27', '2026-04'), title:'Lição 🧩'};
  await assert.rejects(createLessonPdf(lesson), /PDF_UNSUPPORTED_TEXT/);
});
