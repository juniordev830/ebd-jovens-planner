import type { Lesson } from './lesson.ts';
import { printSections } from './lesson.ts';

const a4 = [595.28, 841.89];
const margin = 56.7;

// PDF Reference 1.6, §5.5.1: the reader supplies the standard Helvetica
// faces. No font files or third-party character-metrics tables are bundled.
// We use intentionally coarse, conservative width budgets for wrapping,
// rather than reproducing the exact metrics of either standard face.
const decoder = new TextDecoder('windows-1252');
const winAnsi = new Map<string, number>();
for (let byte = 0x20; byte <= 0xff; byte++) {
  if ([0x7f, 0x81, 0x8d, 0x8f, 0x90, 0x9d].includes(byte)) continue;
  winAnsi.set(decoder.decode(Uint8Array.of(byte)), byte);
}

function hex(value: number, length: number): string {
  return value.toString(16).toUpperCase().padStart(length, '0');
}

// Content is always serialized as hex strings, never PDF instructions.
function textHex(value: string): string {
  return [...value].map(c => {
    const byte = winAnsi.get(c);
    if (byte === undefined) throw new Error('PDF_UNSUPPORTED_TEXT');
    return hex(byte, 2);
  }).join('');
}

// Metadata uses the PDF Unicode string format (UTF-16BE with BOM).
function metadataHex(value: string): string {
  let output = 'FEFF';
  for (let i = 0; i < value.length; i++) output += hex(value.charCodeAt(i), 4);
  return output;
}

// These are layout budgets in em, not character metrics: narrow glyphs,
// Latin letters/digits and a generous fallback for wide/special glyphs.
// Use the same upper budget for both regular and bold. Leave line-breaking
// slack rather than guessing exact font widths from the browser.
function widthBudget(c: string): number {
  const base = c.normalize('NFD')[0];
  if (c === ' ' || c === '\u00a0') return 0.5;
  if (/^[ilI.,:;!'|`]/.test(base)) return 0.6;
  if (/^[a-z0-9]$/.test(base) && !/[mw]/.test(base)) return 0.75;
  if (/^[A-Z]$/.test(base) && !/[MW]/.test(base)) return 0.9;
  return 1.15;
}

function wrap(text: string, size: number): string[] {
  const normalized = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  if ([...normalized].some(c => c !== '\n' && !winAnsi.has(c))) {
    throw new Error('PDF_UNSUPPORTED_TEXT');
  }
  const max = (a4[0] - 2 * margin) / size;
  const lines: string[] = [];
  for (const paragraph of normalized.split('\n')) {
    let start = 0;
    while (start < paragraph.length) {
      let end = start;
      let used = 0;
      let boundary = -1;
      while (end < paragraph.length) {
        const c = paragraph[end];
        if (used + widthBudget(c) > max) break;
        if (c === ' ') boundary = end;
        used += widthBudget(c);
        end++;
      }
      // Avoid clipping an unbroken URL: split even when there is no space.
      if (end < paragraph.length && paragraph[end] === ' ') {
        lines.push(paragraph.slice(start, end));
        start = end + 1;
      } else if (end < paragraph.length && boundary > start) {
        lines.push(paragraph.slice(start, boundary));
        start = boundary + 1;
      } else {
        lines.push(paragraph.slice(start, end));
        start = end;
      }
    }
    if (!paragraph.length) lines.push('');
  }
  return lines;
}

// Provide an explicit Unicode map for text extraction, including characters
// such as nonbreaking space and soft hyphen whose glyph names are ambiguous.
function unicodeMap(): string {
  const entries = [...winAnsi].map(([character, byte]) =>
    `<${hex(byte, 2)}> <${hex(character.charCodeAt(0), 4)}>`);
  const sections = [];
  for (let start = 0; start < entries.length; start += 100) {
    const group = entries.slice(start, start + 100);
    sections.push(`${group.length} beginbfchar\n${group.join('\n')}\nendbfchar`);
  }
  return [
    '/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /EbdWinAnsiUnicode def', '/CMapType 2 def',
    '1 begincodespacerange', '<00> <FF>', 'endcodespacerange',
    ...sections,
    'endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end', ''
  ].join('\n');
}

function streamObject(content: string): string {
  return `<< /Length ${content.length} >>\nstream\n${content}endstream`;
}

// The ASCII-only syntax makes string offsets identical to byte offsets.
// Every content stream has an explicit byte length and every indirect
// object is indexed in the cross-reference table (PDF Reference §3.4).
function serialize(pages: string[][], title: string): Uint8Array<ArrayBuffer> {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${7 + 2 * i} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /ToUnicode 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding /ToUnicode 6 0 R >>',
    `<< /Title <${metadataHex(title)}> /Subject <${metadataHex('Planejamento de EBD Jovens')}> >>`,
    streamObject(unicodeMap()),
  ];
  for (const [i, page] of pages.entries()) {
    const stream = page.join('');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${a4.join(' ')}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${8 + i * 2} 0 R >>`,
      streamObject(stream),
    );
  }
  const chunks = ['%PDF-1.4\n'];
  const offsets = [0];
  let size = chunks[0].length;
  for (const [i, object] of objects.entries()) {
    offsets.push(size);
    const chunk = `${i + 1} 0 obj\n${object}\nendobj\n`;
    chunks.push(chunk);
    size += chunk.length;
  }
  chunks.push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) {
    chunks.push(`${String(offset).padStart(10, '0')} 00000 n \n`);
  }
  chunks.push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${size}\n%%EOF\n`);
  return new TextEncoder().encode(chunks.join(''));
}

export async function createLessonPdf(lesson: Lesson) {
  const pages: string[][] = [[]];
  let page = pages[0];
  let y = a4[1] - margin;
  function newPage() {
    page = [];
    pages.push(page);
    y = a4[1] - margin;
  }
  function line(text: string, bold: boolean, size: number) {
    const step = size * 1.35;
    for (const part of wrap(text, size)) {
      if (y - step < margin) newPage();
      if (part) {
        page.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${margin} ${(y - size).toFixed(2)} Td <${textHex(part)}> Tj ET\n`);
      }
      y -= step;
    }
  }
  line('Escola Bíblica Dominical · Jovens', false, 10);
  line(lesson.title, true, 21);
  for (const [heading, text] of printSections(lesson)) {
    if (y < margin + 45) newPage();
    else y -= 11;
    line(heading, true, 12);
    line(text, false, 11);
  }
  return serialize(pages, lesson.title);
}
