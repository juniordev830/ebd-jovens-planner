import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newLesson } from '../src/lesson.ts';
import { decodeBackup, makeBackup, maxBackupBytes, newBackupLessons, readBackup } from '../src/backup.ts';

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
