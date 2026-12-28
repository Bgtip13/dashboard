/** Pembuat file .xlsx satu lembar tanpa pustaka tambahan (zip tanpa kompresi). */
const TABEL = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = TABEL[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const le = (n: number, p: number) => Array.from({ length: p }, (_, i) => (n >>> (8 * i)) & 255);
// eslint-disable-next-line no-control-regex -- karakter kontrol tidak sah di XML
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function zip(files: [string, string][]) {
  const enc = new TextEncoder(), isi: number[][] = [], daftar: number[][] = [];
  let posisi = 0;
  for (const [nama, teks] of files) {
    const n = enc.encode(nama), d = enc.encode(teks);
    const info = [...le(20, 2), ...le(0x800, 2), ...le(0, 2), ...le(0, 2), ...le(33, 2), ...le(crc(d), 4), ...le(d.length, 4), ...le(d.length, 4), ...le(n.length, 2), ...le(0, 2)];
    const lokal = [...le(0x04034b50, 4), ...info, ...n];
    daftar.push([...le(0x02014b50, 4), ...le(20, 2), ...info, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(posisi, 4), ...n]);
    isi.push(lokal, Array.from(d));
    posisi += lokal.length + d.length;
  }
  const pusat = daftar.reduce((s, x) => s + x.length, 0);
  const akhir = [...le(0x06054b50, 4), ...le(0, 4), ...le(files.length, 2), ...le(files.length, 2), ...le(pusat, 4), ...le(posisi, 4), ...le(0, 2)];
  const hasil = new Uint8Array(posisi + pusat + akhir.length);
  let o = 0;
  for (const bagian of [...isi, ...daftar, akhir]) { hasil.set(bagian, o); o += bagian.length; }
  return hasil;
}

/** Baris pertama = judul kolom (tebal). Angka ditulis sebagai angka. */
export function buatXlsx(baris: (string | number)[][], lebar: number[], lembar = "Laporan") {
  const ns = "http://schemas.openxmlformats.org", kepala = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const tipe = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const rel = (tipeRel: string, target: string, id: number) => `<Relationship Id="rId${id}" Type="${ns}/officeDocument/2006/relationships/${tipeRel}" Target="${target}"/>`;
  const sel = baris.map((r, i) => `<row>${r.map((v) => (typeof v === "number" ? `<c><v>${v}</v></c>` : `<c t="inlineStr"${i ? "" : ' s="1"'}><is><t xml:space="preserve">${xml(v)}</t></is></c>`)).join("")}</row>`).join("");
  return zip([
    ["[Content_Types].xml", `${kepala}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipe}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipe}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipe}.styles+xml"/></Types>`],
    ["_rels/.rels", `${kepala}<Relationships xmlns="${ns}/package/2006/relationships">${rel("officeDocument", "xl/workbook.xml", 1)}</Relationships>`],
    ["xl/workbook.xml", `${kepala}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="${xml(lembar)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${kepala}<Relationships xmlns="${ns}/package/2006/relationships">${rel("worksheet", "worksheets/sheet1.xml", 1)}${rel("styles", "styles.xml", 2)}</Relationships>`],
    ["xl/styles.xml", `${kepala}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`],
    ["xl/worksheets/sheet1.xml", `${kepala}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${sel}</sheetData></worksheet>`],
  ]);
}
