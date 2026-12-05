"use client";
import { useMemo, useState } from "react";
import { NAMA_BULAN, type ProdukRow } from "@/lib/produk";
import { rp } from "@/lib/utils";

type Metrik = "penjualan" | "qty" | "nota";
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/** Calendar heatmap: satu kalender per bulan, warna = intensitas per hari. Mengikuti baris yang sudah difilter. */
export default function ProdukKalender({ rows }: { rows: ProdukRow[] }) {
  const [metrik, setMetrik] = useState<Metrik>("penjualan");

  const { bulan, maks } = useMemo(() => {
    const per = new Map<string, { rp: number; qty: number; nota: number }>();
    for (const r of rows) {
      if (!r.tanggal) continue;
      const c = per.get(r.tanggal) ?? { rp: 0, qty: 0, nota: 0 };
      c.rp += r.penjualan; c.qty += r.qty; c.nota += 1;
      per.set(r.tanggal, c);
    }
    const val = (c: { rp: number; qty: number; nota: number }) => (metrik === "penjualan" ? c.rp : metrik === "qty" ? c.qty : c.nota);
    let mx = 0;
    for (const c of per.values()) mx = Math.max(mx, val(c));
    const keys = Array.from(new Set(Array.from(per.keys()).map((t) => t.slice(0, 7)))).sort();
    const bulan = keys.map((k) => {
      const y = +k.slice(0, 4), m = +k.slice(5, 7);
      const hariDlmBulan = new Date(y, m, 0).getDate();
      const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Senin = 0
      const sel: ({ d: number; tgl: string; c?: { rp: number; qty: number; nota: number } } | null)[] = Array(offset).fill(null);
      let total = 0;
      for (let d = 1; d <= hariDlmBulan; d++) {
        const tgl = `${k}-${String(d).padStart(2, "0")}`;
        const c = per.get(tgl);
        if (c) total += val(c);
        sel.push({ d, tgl, c });
      }
      return { key: k, label: `${NAMA_BULAN[m - 1]} ${y}`, sel, total };
    });
    return { bulan, maks: mx, val };
  }, [rows, metrik]);

  const fmt = (v: number) => (metrik === "penjualan" ? rp(v) : v.toLocaleString("id-ID"));
  const warna = (v: number) => {
    if (v <= 0 || maks <= 0) return "var(--grid-line)";
    const t = Math.max(0.12, Math.min(1, v / maks));
    return `color-mix(in srgb, var(--lime-deep) ${Math.round(t * 100)}%, transparent)`;
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="seg">
          {([["penjualan", "Penjualan"], ["qty", "Qty"], ["nota", "Transaksi"]] as const).map(([k, l]) => (
            <button key={k} aria-pressed={metrik === k} onClick={() => setMetrik(k)}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[0.78rem] text-slate-500">
          Sepi
          {[0.15, 0.4, 0.65, 0.9].map((t) => <span key={t} className="h-3.5 w-3.5 rounded" style={{ background: `color-mix(in srgb, var(--lime-deep) ${t * 100}%, transparent)` }} />)}
          Ramai
        </div>
      </div>
      {bulan.length === 0 ? (
        <p className="py-12 text-center text-slate-500">Tidak ada transaksi bertanggal pada filter ini.</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {bulan.map((b) => (
            <div key={b.key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-2 flex items-baseline justify-between">
                <b className="text-[0.95rem]">{b.label}</b>
                <span className="text-[0.8rem] text-slate-500">{fmt(b.total)}</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {HARI.map((h) => <span key={h} className="pb-1 text-[0.7rem] uppercase text-slate-500">{h}</span>)}
                {b.sel.map((s, i) => s === null ? <span key={`k${i}`} /> : (
                  <span key={s.tgl}
                    title={`${s.d} ${b.label}\n${s.c ? `${rp(s.c.rp)} · ${s.c.qty.toLocaleString("id-ID")} qty · ${s.c.nota} transaksi` : "Tidak ada transaksi"}`}
                    className="grid aspect-square place-items-center rounded-md text-[0.75rem] tabular-nums"
                    style={{ background: warna(s.c ? (metrik === "penjualan" ? s.c.rp : metrik === "qty" ? s.c.qty : s.c.nota) : 0), color: "var(--ink)" }}>
                    {s.d}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
