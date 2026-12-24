import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { PDFFont } from 'pdf-lib';
import type { Lesson } from './lesson.ts';
import { printSections } from './lesson.ts';

const a4: [number, number] = [595.28, 841.89];
const margin = 56.7;

// Keep paragraph breaks and wrap even words wider than the printable area.
function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const normalized = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  const supported = new Set(font.getCharacterSet());
  if ([...normalized].some(c => c !== '\n' && !supported.has(c.codePointAt(0)!))) {
    throw new Error('PDF_UNSUPPORTED_TEXT');
  }
  const lines: string[] = [];
  for (const paragraph of normalized.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/ +/)) {
      const joined = line ? line + ' ' + word : word;
      if (font.widthOfTextAtSize(joined, size) <= width) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      // Avoid clipping an unbroken URL or other unusually long word.
      for (const c of word) {
        if (font.widthOfTextAtSize(line + c, size) > width) {
          lines.push(line);
          line = '';
        }
        line += c;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function createLessonPdf(lesson: Lesson) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(lesson.title);
  pdf.setSubject('Planejamento de EBD Jovens');
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage(a4);
  let y = a4[1] - margin;
  function newPage() {
    page = pdf.addPage(a4);
    y = a4[1] - margin;
  }
  function line(text: string, font: PDFFont, size: number) {
    const step = size * 1.35;
    for (const part of wrap(text, font, size, a4[0] - 2 * margin)) {
      if (y - step < margin) newPage();
      if (part) page.drawText(part, {x: margin, y: y - size, size, font});
      y -= step;
    }
  }
  line('Escola Bíblica Dominical · Jovens', regular, 10);
  line(lesson.title, bold, 21);
  for (const [heading, text] of printSections(lesson)) {
    if (y < margin + 45) newPage();
    else y -= 11;
    line(heading, bold, 12);
    line(text, regular, 11);
  }
  return pdf.save();
}
