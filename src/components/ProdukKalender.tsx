"use client";
import { useMemo, useState } from "react";
import { useTheme } from "@/app/providers";
import { NAMA_BULAN, type ProdukRow } from "@/lib/produk";
import { rp } from "@/lib/utils";

type Metrik = "penjualan" | "qty" | "nota";
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/** Tingkat intensitas (rendah → tinggi): ungu, biru-violet, teal, hijau, lime, kuning. Teks gelap di tiga tingkat terakhir. */
const TIER: { bg: string; fg: string }[] = [
  { bg: "#5b3fd0", fg: "#ffffff" },
  { bg: "#6366f1", fg: "#ffffff" },
  { bg: "#14a38b", fg: "#ffffff" },
  { bg: "#4ade80", fg: "#0f172a" },
  { bg: "#bef264", fg: "#0f172a" },
  { bg: "#fbbf24", fg: "#0f172a" },
];

/** Angka ringkas di dalam petak: 1,2jt · 850rb · 42 */
function ringkas(v: number, uang: boolean): string {
  const a = Math.abs(v);
  if (!uang) return v.toLocaleString("id-ID");
  if (a >= 1e9) return (v / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "M";
  if (a >= 1e6) return (v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "jt";
  if (a >= 1e3) return Math.round(v / 1e3).toLocaleString("id-ID") + "rb";
  return v.toLocaleString("id-ID");
}

/** Calendar heatmap: satu kalender per bulan; tiap hari = petak berwarna dengan angkanya. Mengikuti baris yang sudah difilter. */
export default function ProdukKalender({ rows }: { rows: ProdukRow[] }) {
  const { isDark } = useTheme();
  const [metrik, setMetrik] = useState<Metrik>("penjualan");

  const { bulan, batas } = useMemo(() => {
    const per = new Map<string, { rp: number; qty: number; nota: number }>();
    for (const r of rows) {
      if (!r.tanggal) continue;
      const c = per.get(r.tanggal) ?? { rp: 0, qty: 0, nota: 0 };
      c.rp += r.penjualan; c.qty += r.qty; c.nota += 1;
      per.set(r.tanggal, c);
    }
    const val = (c: { rp: number; qty: number; nota: number }) => (metrik === "penjualan" ? c.rp : metrik === "qty" ? c.qty : c.nota);
    // batas tingkat = kuantil dari hari yang punya nilai positif, supaya sebaran warna merata
    const pos = Array.from(per.values()).map(val).filter((v) => v > 0).sort((a, b) => a - b);
    const q = (p: number) => pos.length ? pos[Math.min(pos.length - 1, Math.floor(p * pos.length))] : 0;
    const batas = [q(1 / 6), q(2 / 6), q(3 / 6), q(4 / 6), q(5 / 6)];
    const keys = Array.from(new Set(Array.from(per.keys()).map((t) => t.slice(0, 7)))).sort();
    const bulan = keys.map((k) => {
      const y = +k.slice(0, 4), m = +k.slice(5, 7);
      const jmlHari = new Date(y, m, 0).getDate();
      const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Senin = 0
      const sel: ({ d: number; v: number; c?: { rp: number; qty: number; nota: number } } | null)[] = Array(offset).fill(null);
      let total = 0;
      for (let d = 1; d <= jmlHari; d++) {
        const c = per.get(`${k}-${String(d).padStart(2, "0")}`);
        const v = c ? val(c) : 0;
        total += v;
        sel.push({ d, v, c });
      }
      return { key: k, label: `${NAMA_BULAN[m - 1]} ${y}`, sel, total };
    });
    return { bulan, batas };
  }, [rows, metrik]);

  const uang = metrik === "penjualan";
  const fmtTotal = (v: number) => (uang ? rp(v) : v.toLocaleString("id-ID"));
  const tier = (v: number) => { let t = 0; while (t < batas.length && v > batas[t]) t++; return t; };
  const nol = isDark ? { bg: "#262a3d", fg: "#7c829b" } : { bg: "#e8ecf4", fg: "#94a3b8" };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="seg">
          {([["penjualan", "Penjualan"], ["qty", "Qty"], ["nota", "Transaksi"]] as const).map(([k, l]) => (
            <button key={k} aria-pressed={metrik === k} onClick={() => setMetrik(k)}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 text-[0.78rem] text-slate-500">
          Sepi
          {TIER.map((t) => <span key={t.bg} className="h-4 w-4 rounded-md" style={{ background: t.bg }} />)}
          Ramai
        </div>
      </div>
      {bulan.length === 0 ? (
        <p className="py-12 text-center text-slate-500">Tidak ada transaksi bertanggal pada filter ini.</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {bulan.map((b) => (
            <div key={b.key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 flex items-baseline justify-between">
                <b className="text-[1rem]">{b.label}</b>
                <span className="text-[0.85rem] text-slate-500">Total {fmtTotal(b.total)}</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
                {HARI.map((h) => <span key={h} className="pb-1 text-[0.72rem] uppercase tracking-wider text-slate-500">{h}</span>)}
                {b.sel.map((s, i) => {
                  if (s === null) return <span key={`k${i}`} />;
                  const c = s.v > 0 ? TIER[tier(s.v)] : nol;
                  return (
                    <span key={s.d}
                      title={`${s.d} ${b.label}\n${s.c ? `${rp(s.c.rp)} · ${s.c.qty.toLocaleString("id-ID")} qty · ${s.c.nota} transaksi` : "Tidak ada transaksi"}`}
                      className="relative grid aspect-[1.15] place-items-center rounded-xl text-[0.82rem] font-semibold tabular-nums sm:text-[0.92rem]"
                      style={{ background: c.bg, color: c.fg }}>
                      <span className="absolute left-1.5 top-0.5 text-[0.6rem] font-medium opacity-70">{s.d}</span>
                      {s.v !== 0 ? ringkas(s.v, uang) : "·"}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
