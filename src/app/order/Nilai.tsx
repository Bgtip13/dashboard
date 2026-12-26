"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { FilterPills } from "@/components/FilterBar";

export const rp = (x: number) => "Rp" + Math.round(x).toLocaleString("id-ID");

/** Pilihan area diambil dari data toko (kolom Area di spreadsheet). */
/** Nilai dari harga estimasi (toko belum pernah beli barang ini), selalu dipisah. */
export const estimasi = (a: any[], k: "qty" | "fulfilled" | "pending" = "pending") => a.reduce((s, i) => s + (i.estimasi ? i.price * i[k] : 0), 0);
export const teksEstimasi = (a: any[]) => (estimasi(a) ? ` + estimasi ${rp(estimasi(a))}` : "");

export function AreaFilter({ id, customers, value, onChange }: { id: string; customers: any[]; value: string; onChange: (v: string) => void }) {
  const areas = [...new Set(customers.map((c) => String(c.area ?? "").trim().toUpperCase()).filter(Boolean))].sort();
  return <FilterPills id={id} size="sm" className="w-fit max-w-full" value={value} onChange={onChange} items={[{ key: "", label: "Semua area" }, ...areas.map((a) => ({ key: a, label: a }))]} />;
}
export const diArea = (c: any, area: string) => !area || String(c?.area ?? "").trim().toUpperCase() === area;

/** Nominal memakai harga acuan item; barang tanpa harga dihitung terpisah. */
export function Nominal({ items }: { items: any[] }) {
  const aktif = items.filter((i) => i.status !== "CANCELLED");
  const jumlah = (k: string) => aktif.reduce((s, i) => s + (i.estimasi ? 0 : i.price ?? 0) * i[k], 0);
  const tanpa = aktif.filter((i) => i.price == null).length;
  return (
    <span className="mt-3 block">
      <span className="grid grid-cols-3 gap-2">
        {([["Terpenuhi", "fulfilled", "text-emerald-600"], ["Belum", "pending", "text-amber-600"], ["Total", "qty", ""]] as const).map(([label, k, warna]) => (
          <span key={k} className="block rounded-xl bg-slate-500/10 px-2 py-1.5"><span className="block text-[11px] text-slate-400">{label}</span><span className={`block text-xs font-semibold tabular-nums ${warna}`}>{rp(jumlah(k))}</span></span>
        ))}
      </span>
      {estimasi(aktif) > 0 && <span className="mt-1 block text-[11px] text-sky-600">Ditambah estimasi belum terpenuhi {rp(estimasi(aktif))}</span>}
      {tanpa > 0 && <span className="mt-1 block text-[11px] text-slate-400">{tanpa} barang belum ada harga (tidak dihitung)</span>}
    </span>
  );
}
