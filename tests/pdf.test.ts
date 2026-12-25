import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLessonPdf } from '../src/pdf.ts';
import { newLesson } from '../src/lesson.ts';

test('download direto não carrega o antigo engine PDF nem as métricas AFM no lock', () => {
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  assert.ok(!Object.keys(lock.packages).some(path => /(?:^|\/)pdf-lib(?:\/|$)|@pdf-lib\/|(?:^|\/)jspdf(?:\/|$)/.test(path)));
});

test('gera PDF A4 multipágina com streams e offsets válidos, apenas texto e fontes padrão', async () => {
  const lesson = {...newLesson('2026-12-27', '2026-04'), title:'Lição fictícia: ação e fé (\\)', theme:'Comunhão', objectives:'Reflexão', references:'João 15:1', outline: Array.from({length:100}, (_,index)=>'Página e reflexão '+index).join('\n'), questions:'Última questão'};
  const bytes = await createLessonPdf(lesson);
  const pdf = new TextDecoder('ascii').decode(bytes);
  assert.match(pdf, /^%PDF-1\.4\n/);
  assert.match(pdf, /\/BaseFont \/Helvetica\b/);
  assert.match(pdf, /\/BaseFont \/Helvetica-Bold\b/);
  assert.doesNotMatch(pdf, /\/FontFile|\/JavaScript|\/OpenAction/);
  assert.match(pdf, /\/Count [2-9][0-9]*\b/);
  assert.match(pdf, /\/MediaBox \[0 0 595\.28 841\.89\]/);
  assert.match(pdf, /\/Title <FEFF004C006900E700E3006F/);
  assert.match(pdf, /<4A6FE36F2031353A31> Tj/);
  assert.match(pdf, /<DA6C74696D61207175657374E36F> Tj/);
  const xref = Number(pdf.match(/startxref\n(\d+)\n%%EOF\n$/)?.[1]);
  assert.equal(pdf.slice(xref, xref + 5), 'xref\n');
  const entries = pdf.slice(xref).match(/^xref\n0 (\d+)\n([\s\S]*?)trailer\n/);
  assert.ok(entries);
  const rows = entries[2].trimEnd().split('\n');
  assert.equal(rows.length, Number(entries[1]));
  assert.match(rows[0], /^0000000000 65535 f/);
  for (let i = 1; i < rows.length; i++) {
    const offset = Number(rows[i].slice(0,10));
    assert.equal(pdf.slice(offset, offset + (i + ' 0 obj\n').length), i + ' 0 obj\n');
  }
  const streams = [...pdf.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)endstream\n/g)];
  assert.ok(streams.length > 1);
  for (const [, length, content] of streams) assert.equal(content.length, Number(length));
  assert.deepEqual(await createLessonPdf(lesson), bytes, 'geração determinística');
});

test('preserva a redação em hexadecimal, inclusive sinais PDF, e trata palavras extensas', async () => {
  const longWord = 'LONGWORD'.repeat(50);
  const lesson = {...newLesson('2026-12-27', '2026-04'), title:'Ação', theme:'(Teste) \\ /OpenAction € —', outline: longWord, questions:'Fim seguro'};
  const pdf = new TextDecoder().decode(await createLessonPdf(lesson));
  assert.doesNotMatch(pdf, /\/OpenAction|\(Teste\)/);
  assert.match(pdf, /<28546573746529205C202F4F70656E416374696F6E20802097> Tj/);
  const written = [...pdf.matchAll(/<([0-9A-F]+)> Tj/g)].map(match => Buffer.from(match[1], 'hex').toString('ascii')).join('');
  assert.ok(written.includes(longWord), 'todos os caracteres devem aparecer sem truncar palavras longas');
  const narrow = 'i'.repeat(100);
  const wide = 'W'.repeat(100);
  const shape = new TextDecoder().decode(await createLessonPdf({...lesson, outline: wide+'\n'+narrow}));
  const lines = [...shape.matchAll(/<([0-9A-F]+)> Tj/g)].map(match => Buffer.from(match[1], 'hex').toString('ascii'));
  const wideLines = lines.filter(line => /^W+$/.test(line));
  const narrowLines = lines.filter(line => /^i+$/.test(line));
  assert.ok(wideLines.length >= 3, 'glifos largos requerem mais linhas');
  assert.ok(narrowLines.length >= 2 && narrowLines.length < wideLines.length);
  assert.equal(wideLines.join(''), wide);
  assert.equal(narrowLines.join(''), narrow);
});

test('rejeita caracteres fora da fonte ou controles sem substituir silenciosamente', async () => {
  const lesson = newLesson('2026-12-27', '2026-04');
  for (const title of ['Lição 🧩', 'grego λόγος', 'שלום', 'controle\0', 'controle\u0081', 'controle\u007f', 'isolado\ud800']) {
    await assert.rejects(createLessonPdf({...lesson, title}), /PDF_UNSUPPORTED_TEXT/);
  }
});

test('normaliza acentos combinantes e quebras de linha, inclui mapa Unicode para extração', async () => {
  const lesson = {...newLesson('2026-12-27', '2026-04'),
    title: 'Lição', theme: 'coraça\u0303o\r\n	Ação', outline: 'a\u00a0b\u00adc'};
  const pdf = new TextDecoder().decode(await createLessonPdf(lesson));
  assert.match(pdf, /<636F7261E7E36F> Tj/);
  assert.match(pdf, /<2041E7E36F> Tj/);
  assert.match(pdf, /<61A062AD63> Tj/);
  assert.match(pdf, /<A0> <00A0>/);
  assert.match(pdf, /<AD> <00AD>/);
  assert.match(pdf, /\/ToUnicode 6 0 R/);
});
