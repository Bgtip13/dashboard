"use client";
import BrandLogo from "@/components/BrandLogo";
import RingGauge from "@/components/RingGauge";
import { rp, rpShort } from "@/lib/utils";

/** value = nilai gauge (qty / penjualan / jumlah kemunculan, sesuai urutan); semua ukuran selalu terisi untuk label & tooltip */
export interface ProdukChartItem {
  name: string; brand: string; value: number; qty: number; penjualan: number;
  nota: number; toko: number; hari: number;
}
export interface ProdukChartConfig {
  items: ProdukChartItem[]; // urut dari paling BAWAH ke atas (hasil reverse di page)
  metric: "penjualan" | "qty" | "laris";
  /** hanya untuk metric "laris" */
  acuan?: "nota" | "toko" | "hari";
}

const ACUAN_LABEL = { nota: "nota", toko: "toko", hari: "hari" } as const;

/** Grafik penjualan per barang: kartu ringkas — logo + nama di atas, gauge bulat di bawahnya. */
export default function ProdukChart({ config }: { config: ProdukChartConfig }) {
  const items = [...config.items].reverse(); // peringkat 1 paling depan
  const max = Math.max(...items.map((i) => i.value), 1);
  const acuan = config.acuan ?? "nota";

  const utama = (it: ProdukChartItem) =>
    config.metric === "penjualan" ? rpShort(it.value)
      : config.metric === "qty" ? it.value.toLocaleString("id-ID")
        : it.value.toLocaleString("id-ID");
  const unit = () =>
    config.metric === "qty" ? "qty" : config.metric === "laris" ? ACUAN_LABEL[acuan] : "";
  const kaki = (it: ProdukChartItem) =>
    config.metric === "penjualan" ? `${it.qty.toLocaleString("id-ID")} qty`
      : config.metric === "qty" ? rpShort(it.penjualan)
        : `${rpShort(it.penjualan)} · ${it.qty.toLocaleString("id-ID")} qty`;

  if (items.length === 0) return <p className="py-12 text-center text-slate-500">Tidak ada data barang.</p>;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {items.map((it, i) => (
        <div key={`${it.name}-${i}`} title={`${it.name}\nPenjualan: ${rp(it.penjualan)}\nQty: ${it.qty.toLocaleString("id-ID")}\nNota: ${it.nota} · Toko: ${it.toko} · Hari: ${it.hari}`}
          className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-4 text-center">
          <div className="flex w-full items-center gap-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-[0.72rem] font-semibold tabular-nums">{i + 1}</span>
            <BrandLogo brand={it.brand} size={28} />
          </div>
          <p className="line-clamp-2 min-h-[2.4em] w-full text-left text-[0.92rem] font-medium leading-tight">{it.name}</p>
          <RingGauge pct={(it.value / max) * 100} size={112} stroke={10}>
            <div>
              <div className="text-[1.05rem] font-semibold leading-none tabular-nums">{utama(it)}</div>
              {unit() && <div className="mt-1 text-[0.68rem] uppercase tracking-wider text-slate-500">{unit()}</div>}
            </div>
          </RingGauge>
          <p className="text-[0.78rem] text-slate-500">{kaki(it)}</p>
        </div>
      ))}
    </div>
  );
}
