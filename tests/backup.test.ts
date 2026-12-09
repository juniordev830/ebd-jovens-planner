import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newLesson } from '../src/lesson.ts';
import { decodeBackup, makeBackup, maxBackupBytes, newBackupLessons, planBackupImport, readBackup } from '../src/backup.ts';

const lesson = {
  ...newLesson('2026-11-22', '2026-04'),
  id: 'aula-1', title: 'Unidade', theme: 'Oração',
  objectives: 'Ler e discutir', references: 'Efésios 4:1–6',
};

test('o backup preserva conteúdo, caracteres e trimestre', () => {
  assert.deepEqual(readBackup(makeBackup([lesson])), [lesson]);
});

test('o backup rejeita versões desconhecidas e dados duplicados ou inválidos', () => {
  assert.throws(() => readBackup(makeBackup([lesson]).replace('"version": 1', '"version": 9')));
  assert.throws(() => readBackup(makeBackup([lesson, lesson])));
  assert.throws(() => readBackup(makeBackup([{ ...lesson, duration: -1 }])));
});

test('a importação conserva a lição local quando encontra o mesmo ID', () => {
  const another = { ...lesson, id: 'aula-2' };
  assert.deepEqual(newBackupLessons([lesson], [{ ...lesson, title: 'Outra versão' }, another]), [another]);
});

test('importa texto em UTF-8 preservando os caracteres da lição', () => {
  const accentedLesson = { ...lesson, title: 'Lição sobre comunhão — João' };
  const encoded = new TextEncoder().encode(makeBackup([accentedLesson]));
  assert.deepEqual(decodeBackup(encoded.buffer), [accentedLesson]);
});

test('valida o tamanho em bytes, sem confundir caracteres com bytes', () => {
  const raw = makeBackup([{ ...lesson, outline: 'á'.repeat(maxBackupBytes / 2) }]);
  assert.ok(raw.length < maxBackupBytes);
  assert.throws(() => readBackup(raw), /limite/);
});

test('rejeita UTF-8 malformado dentro de JSON ainda legível com substituição', () => {
  const raw = Buffer.from(makeBackup([{ ...lesson, title: 'UTF8_MARKER' }]), 'utf8');
  const index = raw.indexOf('UTF8_MARKER');
  assert.notEqual(index, -1);
  raw[index] = 0xc3;
  assert.doesNotThrow(() => JSON.parse(new TextDecoder().decode(raw)));
  assert.throws(() => decodeBackup(Uint8Array.from(raw).buffer), TypeError);
});

test('aceita exatamente 5 MiB em bytes e rejeita um único byte extra', () => {
  const base = new TextEncoder().encode(makeBackup([lesson]));
  const input = new Uint8Array(maxBackupBytes + 1).fill(32);
  input.set(base);
  assert.deepEqual(decodeBackup(input.buffer.slice(0, maxBackupBytes)), [lesson]);
  assert.throws(() => decodeBackup(input.buffer), /limite/);
});

test('distingue novos IDs, cópias idênticas e conflito sem comparar a ordem JSON', () => {
  const other = { ...lesson, id: 'outra-inventada', title: 'Lição fictícia local' };
  const current = [lesson, other];
  const same = Object.fromEntries(Object.entries(lesson).reverse());
  const divergent = { ...other, taught: !other.taught };
  const addition = { ...other, id: 'nova-inventada' };
  const incoming = [{ ...same, campoDesconhecido: 'ignorar' }, divergent, addition];
  assert.deepEqual(planBackupImport(current, incoming), {
    additions: [addition], identical: 1, conflicts: 1,
  });
  assert.deepEqual(newBackupLessons(current, incoming), [addition]);
});
