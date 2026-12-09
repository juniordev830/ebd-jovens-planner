import { parseStoredLessons, validLesson } from './lesson.ts';
import type { Lesson } from './lesson.ts';

export const maxBackupBytes = 5 * 1024 * 1024;

export function makeBackup(lessons: Lesson[]): string {
  return JSON.stringify({ format: 'ebd-jovens-planner', version: 1, lessons }, null, 2);
}

export function readBackup(raw: string): Lesson[] {
  // Reject oversized strings before allocating a UTF-8 copy when possible.
  if (raw.length > maxBackupBytes || new TextEncoder().encode(raw).byteLength > maxBackupBytes) {
    throw new Error('O backup excede o limite de 5 MiB.');
  }
  const backup: unknown = JSON.parse(raw);
  if (!backup || typeof backup !== 'object'
      || !('format' in backup) || backup.format !== 'ebd-jovens-planner'
      || !('version' in backup) || backup.version !== 1
      || !('lessons' in backup) || !Array.isArray(backup.lessons)) {
    throw new Error('Formato de backup desconhecido.');
  }
  const lessons = parseStoredLessons(JSON.stringify(backup.lessons));
  if (lessons.some(lesson => validLesson(lesson))) throw new Error('O backup contém lições inválidas.');
  return lessons;
}

/** Decode without silently replacing bytes in the lesson text. */
export function decodeBackup(bytes: ArrayBuffer): Lesson[] {
  if (bytes.byteLength > maxBackupBytes) throw new Error('O backup excede o limite de 5 MiB.');
  return readBackup(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

const lessonFields = [
  'id', 'title', 'theme', 'quarter', 'date', 'duration', 'objectives', 'references',
  'questions', 'opening', 'development', 'discussion', 'closing', 'outline', 'taught',
] as const satisfies readonly (keyof Lesson)[];

export function planBackupImport(current: Lesson[], incoming: Lesson[]) {
  const existing = new Map(current.map(lesson => [lesson.id, lesson]));
  const additions: Lesson[] = [];
  let identical = 0;
  let conflicts = 0;
  for (const lesson of incoming) {
    const local = existing.get(lesson.id);
    if (!local) additions.push(lesson);
    else if (lessonFields.every(field => local[field] === lesson[field])) identical++;
    else conflicts++;
  }
  return { additions, identical, conflicts };
}

export function newBackupLessons(current: Lesson[], incoming: Lesson[]): Lesson[] {
  return planBackupImport(current, incoming).additions;
}
