// Exercise the full supported one-byte repertoire with repeated glyphs in
// both regular and bold, checked by an independent PDF reader. No fonts or
// metrics from the reader are copied into the application or its ZIP.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLessonPdf } from '../src/pdf.ts';
import { newLesson } from '../src/lesson.ts';

const decoder = new TextDecoder('windows-1252');
const glyphs = [];
for (let byte = 0x21; byte <= 0xff; byte++) {
  if ([0x7f, 0x81, 0x8d, 0x8f, 0x90, 0x9d].includes(byte)) continue;
  glyphs.push(decoder.decode(Uint8Array.of(byte)));
}
const lines = glyphs.map(c => c.repeat(100)).join('\n');
const lesson = {...newLesson('2026-12-27', '2026-04'), title:lines,
  theme:'Ação — acentuação (teste) \\ €', outline:lines, questions:'Fim da revisão'};
const directory = await mkdtemp(join(tmpdir(), 'ebd-layout-'));
try {
  const path = join(directory, 'layout.pdf');
  await writeFile(path, await createLessonPdf(lesson));
  const layout = execFileSync('pdftotext', ['-bbox', path, '-'], {encoding:'utf8', maxBuffer:8*1024*1024});
  let words = 0;
  for (const match of layout.matchAll(/<word xMin="([^"]+)" yMin="([^"]+)" xMax="([^"]+)" yMax="([^"]+)">/g)) {
    const [,xMin,yMin,xMax,yMax] = match.map(Number);
    assert.ok(xMin >= 56 && xMax <= 539 && yMin >= 53 && yMax <= 786, 'Glifo fora da margem: '+match[0]);
    words++;
  }
  assert.ok(words > 600, 'Amostra de layout incompleta');
  const text = execFileSync('pdftotext', [path, '-'], {encoding:'utf8'});
  assert.ok(text.includes('Ação — acentuação (teste) \\ €'));
  assert.ok(text.includes('Fim da revisão'));
  const info = execFileSync('pdfinfo', [path], {encoding:'utf8'});
  console.log(`Layout independente: ${glyphs.length} caracteres repetidos, dois estilos, ${words} caixas de texto, ${info.match(/^Pages:\s+(\d+)/m)?.[1]} páginas A4.`);
} finally {
  await rm(directory, {recursive:true, force:true});
}
