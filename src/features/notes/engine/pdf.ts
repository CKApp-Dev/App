// A minimal PDF writer: one full-page JPEG per page, which is all 匯出 PDF
// needs (typed Chinese text would otherwise need a font embedded).

export interface PdfPage {
  jpeg: Uint8Array;
  /** The image's size in pixels. */
  pixelWidth: number;
  pixelHeight: number;
  /** The page's size in points (1/72 inch). */
  width: number;
  height: number;
}

/** A PDF string that may hold any character: UTF-16BE with a byte order mark, in hex. */
function pdfText(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i += 1) hex += text.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  return `<${hex}>`;
}

export function buildPdf(pages: readonly PdfPage[], title: string): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const bytes = (data: Uint8Array) => {
    parts.push(data);
    length += data.length;
  };
  const ascii = (text: string) => bytes(Uint8Array.from(text, (char) => char.charCodeAt(0)));
  const object = (id: number, body: () => void) => {
    offsets[id] = length;
    ascii(`${id} 0 obj\n`);
    body();
    ascii('\nendobj\n');
  };
  const number = (value: number) => String(Math.round(value * 100) / 100);

  // 1 catalog, 2 page tree, 3 info, then page, contents and image for each page.
  ascii('%PDF-1.4\n');
  bytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  object(1, () => ascii('<< /Type /Catalog /Pages 2 0 R >>'));
  object(2, () => ascii(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + 3 * i} 0 R`).join(' ')}] >>`));
  object(3, () => ascii(`<< /Title ${pdfText(title)} /Producer (CK APP) >>`));
  pages.forEach((page, i) => {
    const id = 4 + 3 * i;
    const size = `${number(page.width)} ${number(page.height)}`;
    const draw = `q ${number(page.width)} 0 0 ${number(page.height)} 0 0 cm /Im0 Do Q`;
    object(id, () => ascii(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size}] /Contents ${id + 1} 0 R /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> >>`,
    ));
    object(id + 1, () => ascii(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
    object(id + 2, () => {
      ascii(
        `<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
      );
      bytes(page.jpeg);
      ascii('\nendstream');
    });
  });
  const xref = length;
  const count = 4 + 3 * pages.length;
  ascii(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id += 1) ascii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  ascii(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
