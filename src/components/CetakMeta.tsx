/** Blok keterangan yang HANYA muncul saat dicetak: judul, filter yang dipilih, periode, waktu cetak.
 *  Cap waktu/periode diisi lewat DOM oleh cetakSatuHalaman() (lihat src/lib/print.ts). */
export default function CetakMeta({ judul, filter }: { judul: string; filter: [label: string, nilai: string][] }) {
  return (
    <div className="print-only print-meta">
      <div className="print-meta-main">
        <b>{judul}</b>
        <span className="print-chips">
          {filter.map(([k, v]) => <span key={k} className="print-chip"><em>{k}</em> {v}</span>)}
          <span className="print-chip"><em>Periode</em> <span data-print-periode /></span>
        </span>
      </div>
      <span data-print-time />
    </div>
  );
}
