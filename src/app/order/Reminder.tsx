"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import { FilterPills, FilterSearch } from "@/components/FilterBar";
import { norm } from "@/lib/order/engine";
import { susunReminder } from "@/lib/order/reminder";
import { ambilPending } from "./data";
import { DateInput, tgl } from "./DateInput";
import { AreaFilter, diArea } from "./Nilai";
import { Kosong, panel } from "./Ringkasan";

const URUT: Record<string, (a: any, b: any) => number> = {
  baru: (a, b) => b.tanggal.localeCompare(a.tanggal), lama: (a, b) => a.tanggal.localeCompare(b.tanggal),
  qty: (a, b) => b.pending - a.pending, nama: (a, b) => a.barang.localeCompare(b.barang),
};

/** Diturunkan dari order saat dibaca: tidak pernah ganda, riwayat mengikuti data order. */
export function Reminder({ lists, versi }: { lists: any; versi: string }) {
  const [data, setData] = useState<any>(null);
  const [f, setF] = useState({ cari: "", area: "", dari: "", sampai: "", urut: "baru", mode: "aktif" });
  const [toko, setToko] = useState("");
  const set = (x: Partial<typeof f>) => setF((v) => ({ ...v, ...x }));
  useEffect(() => {
    let aktif = true;
    ambilPending().then((j) => { if (aktif) setData(j); }).catch(() => { if (aktif) setData({ items: [] }); });
    return () => { aktif = false; };
  }, [versi]);
  if (!data) return <div className={`${panel} h-32 animate-pulse`} />;

  const pelanggan = new Map<string, any>(lists.customers.map((c: any) => [c.id, c]));
  const produk = new Map<string, string>(lists.products.map((p: any) => [p.id, p.name]));
  const semua = susunReminder(data.items).map((r) => ({ ...r, barang: produk.get(r.productId) ?? r.label ?? "?", toko: pelanggan.get(r.customerId)?.name ?? "?", area: pelanggan.get(r.customerId)?.area ?? "-" }));
  const kata = norm(f.cari).split(" ").filter(Boolean);
  const tampil = semua.filter((r) => (f.mode === "aktif" ? !r.selesai : !!r.selesai) && (!toko || r.customerId === toko) && diArea(pelanggan.get(r.customerId), f.area)
    && (!f.dari || r.tanggal >= f.dari) && (!f.sampai || r.tanggal <= f.sampai) && kata.every((k) => norm(r.barang).includes(k))).sort(URUT[f.urut]);

  return (
    <div className="space-y-3">
      <FilterSearch className="w-full" value={f.cari} onChange={(cari) => set({ cari })} placeholder="🔍 Nama produk, mis. Whiskas Junior Mackarel" />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <FilterPills id="rem-mode" size="sm" value={f.mode} onChange={(mode) => set({ mode })} items={[{ key: "aktif", label: "Aktif" }, { key: "riwayat", label: "Riwayat" }]} />
        <AreaFilter id="rem-area" customers={lists.customers} value={f.area} onChange={(area) => set({ area })} />
        <div className="grid w-full grid-cols-2 gap-2 text-xs sm:w-fit"><label className="space-y-1">Dari<br /><DateInput value={f.dari} onChange={(dari) => set({ dari })} /></label><label className="space-y-1">Sampai<br /><DateInput value={f.sampai} onChange={(sampai) => set({ sampai })} /></label></div>
        <select aria-label="Urutkan" className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 [&>option]:bg-slate-900" value={f.urut} onChange={(e) => set({ urut: e.target.value })}>
          <option value="baru">Terbaru</option><option value="lama">Terlama</option><option value="qty">Qty terbesar</option><option value="nama">Produk A–Z</option>
        </select>
      </div>
      {toko && <button className="btn-ghost text-sm" onClick={() => setToko("")}>✕ {pelanggan.get(toko)?.name}</button>}
      {!tampil.length && <Kosong icon="🔔" judul="Tidak ada reminder" teks="Reminder muncul dari barang pending yang sudah diberi alasan." />}
      {tampil.map((r) => (
        <button key={r.key} className={`${panel} block w-full text-left text-sm`} title="Lihat semua barang toko ini" onClick={() => { setToko(r.customerId); set({ cari: "" }); }}>
          <span className="block font-semibold">{r.toko} <span className="text-xs text-slate-400">· {r.area}</span></span>
          <span className="block break-words">{r.barang}</span>
          <span className="block text-xs text-slate-400">{tgl(r.tanggal)} · pending {r.pending} · {r.alasan}{r.selesai ? ` · terpenuhi pada order ${tgl(r.selesai)}` : ""}</span>
        </button>
      ))}
    </div>
  );
}
