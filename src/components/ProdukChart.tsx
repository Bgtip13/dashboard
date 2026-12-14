"use client";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import BrandLogo from "@/components/BrandLogo";
import { rp, rpShort } from "@/lib/utils";
import { formatTanggal, type ProdukRow } from "@/lib/produk";

/** value = nilai bar (qty / penjualan / jumlah kemunculan, sesuai urutan); semua ukuran selalu terisi untuk panel info */
export interface ProdukChartItem {
  name: string; brand: string; value: number; qty: number; penjualan: number;
  nota: number; toko: number; hari: number;
}
export interface ProdukChartConfig {
  items: ProdukChartItem[]; // urut dari paling BAWAH ke atas (hasil reverse di page)
  metric: "penjualan" | "qty" | "laris";
  /** hanya untuk metric "laris" */
  acuan?: "nota" | "toko" | "hari";
  /** true = urutan terendah/tersedikit */
  naik?: boolean;
}

const TOKO_TOP = 5;
const angka = (n: number) => n.toLocaleString("id-ID");

/** Grafik per barang: daftar bar di kiri, info singkat produk yang diklik di kanan. */
export default function ProdukChart({ config, rows }: { config: ProdukChartConfig; rows: ProdukRow[] }) {
  const items = [...config.items].reverse(); // peringkat 1 paling atas
  const max = Math.max(...items.map((i) => i.value), 1);
  const acuan = config.acuan ?? "nota";

  // Pilihan yang hilang karena filter berubah otomatis kembali ke peringkat 1
  const [pilih, setPilih] = useState("");
  const panel = useRef<HTMLElement>(null);
  const klik = (nama: string) => {
    setPilih(nama);
    // Di layar sempit panel ada di bawah daftar, jadi digulirkan supaya terlihat
    if (window.matchMedia("(max-width: 1023px)").matches) panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const idx = Math.max(0, items.findIndex((i) => i.name === pilih));
  const aktif = items[idx] as ProdukChartItem | undefined;

  const namaAktif = aktif?.name ?? "";

  const toko = (() => {
    const m = new Map<string, { nama: string; penjualan: number; qty: number; nota: number; hari: Set<string> }>();
    for (const r of rows) {
      if (r.barang !== namaAktif) continue;
      let t = m.get(r.pelanggan);
      if (!t) { t = { nama: r.pelanggan, penjualan: 0, qty: 0, nota: 0, hari: new Set() }; m.set(r.pelanggan, t); }
      t.penjualan += r.penjualan; t.qty += r.qty; t.nota += 1;
      if (r.tanggal) t.hari.add(r.tanggal);
    }
    const kunci = (t: { penjualan: number; qty: number; nota: number; hari: Set<string> }) =>
      config.metric === "qty" ? t.qty : config.metric === "penjualan" ? t.penjualan
        : config.acuan === "hari" ? t.hari.size : config.acuan === "toko" ? t.penjualan : t.nota;
    return [...m.values()].sort((a, b) => kunci(b) - kunci(a) || b.penjualan - a.penjualan).slice(0, TOKO_TOP);
  })();

  const terakhir = rows.reduce(
    (t, r) => (r.barang === namaAktif && r.tanggal && r.tanggal > t ? r.tanggal : t), "",
  );

  if (!aktif) return <p className="py-12 text-center text-slate-500">Tidak ada data barang.</p>;

  const nilai = (it: ProdukChartItem) => (config.metric === "penjualan" ? rpShort(it.value) : angka(it.value));
  const satuan = config.metric === "qty" ? "qty" : config.metric === "laris" ? acuan : "";
  const urutanToko = config.metric === "qty" ? "qty" : config.metric === "penjualan" || acuan === "toko" ? "penjualan"
    : acuan === "hari" ? "jumlah hari beli" : "jumlah nota";
  const judul = config.metric === "laris"
    ? acuan === "nota" ? "paling sering muncul di nota" : acuan === "toko" ? "muncul di paling banyak toko" : "muncul di paling banyak hari"
    : `dengan ${config.metric === "qty" ? "qty" : "penjualan"} ${config.naik ? "terendah" : "tertinggi"}`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,26rem)] xl:gap-10">
      <div className="min-w-0">
        <p className="mb-3 px-3 text-[0.95rem] text-slate-500">{items.length} produk {judul}. Klik produk untuk melihat infonya.</p>
        <ul className="max-h-[44rem] space-y-1 overflow-y-auto pr-1 print:max-h-none print:overflow-visible">
          {items.map((it, i) => {
            const on = i === idx;
            return (
              <li key={it.name}>
                <button type="button" aria-pressed={on} title={it.name} onClick={() => klik(it.name)}
                  className={`block w-full rounded-2xl border px-3 py-2.5 text-left transition-colors ${on ? "border-white/20 bg-white/10" : "border-transparent hover:bg-white/5"}`}>
                  <span className="flex items-center justify-between gap-4">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="w-6 shrink-0 text-right text-[0.8rem] tabular-nums text-slate-500">{i + 1}</span>
                      <BrandLogo key={it.brand} brand={it.brand} size={24} />
                      <span className="truncate text-[1.02rem] font-medium">{it.name}</span>
                    </span>
                    <span className="shrink-0 text-[1.02rem] font-semibold tabular-nums">
                      {nilai(it)} {satuan && <span className="text-[0.82rem] font-normal text-slate-500">{satuan}</span>}
                    </span>
                  </span>
                  <span className="mt-2 block h-2.5 overflow-hidden rounded-full" style={{ background: "var(--grid-line)" }}>
                    <motion.span initial={{ width: 0 }} animate={{ width: `${Math.max(0, (it.value / max) * 100)}%` }}
                      transition={{ duration: 0.6, delay: Math.min(i, 12) * 0.04, ease: "easeOut" }}
                      className="block h-full rounded-full" style={{ background: "var(--lime-deep)" }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <aside ref={panel} aria-live="polite" aria-label="Info produk terpilih" className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 lg:sticky lg:top-4">
        <div className="grid h-36 place-items-center rounded-2xl bg-[#fff] p-3">
          <BrandLogo key={aktif.brand} brand={aktif.brand} size={120} />
        </div>
        <p className="mt-4 text-sm text-slate-500">Peringkat {idx + 1}{aktif.brand ? `, brand ${aktif.brand}` : ""}</p>
        <h3 className="mt-1 text-lg font-semibold leading-snug">{aktif.name}</h3>
        <p className="mt-3 text-3xl font-bold tabular-nums text-emerald-300">{rp(aktif.penjualan)}</p>

        <dl className="mt-4 grid grid-cols-4 gap-2 border-y border-white/10 py-3 text-center">
          {([["Qty", aktif.qty], ["Nota", aktif.nota], ["Toko", aktif.toko], ["Hari", aktif.hari]] as const).map(([l, v]) => (
            <div key={l}>
              <dt className="text-xs text-slate-500">{l}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums">{angka(v)}</dd>
            </div>
          ))}
        </dl>
        {terakhir && <p className="mt-2 text-sm text-slate-500">Terakhir terjual {formatTanggal(terakhir)}</p>}

        <p className="mt-4 text-sm font-semibold">{toko.length} toko pembeli teratas</p>
        <p className="text-xs text-slate-500">Diurutkan dari {urutanToko}</p>
        <ol className="mt-2 divide-y divide-white/5">
          {toko.map((t, i) => (
            <li key={t.nama} className="flex items-start gap-3 py-2">
              <span className="w-4 shrink-0 text-sm tabular-nums text-slate-500">{i + 1}</span>
              <span className="min-w-0 flex-1 text-sm font-medium leading-snug">{t.nama || "Tanpa nama"}</span>
              <span className="shrink-0 text-right text-sm tabular-nums">
                <span className="block font-semibold">{rpShort(t.penjualan)}</span>
                <span className="block text-xs text-slate-500">{angka(t.qty)} qty, {angka(t.nota)} nota</span>
              </span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
