"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { FilterPills, FilterSearch } from "@/components/FilterBar";
import { norm } from "@/lib/order/engine";
import { DateInput } from "./DateInput";
import { rp } from "./Nilai";
import { Pick } from "./Pick";

const box = "rounded-2xl border border-white/10 bg-white/[0.04] p-3";
const sum = (a: any[], f: (i: any) => number) => a.reduce((s, i) => s + f(i), 0);

export function Harian({ lists, versi, awal }: { lists: any; versi: string; awal: string }) {
  const [tanggal, setTanggal] = useState(awal);
  const [data, setData] = useState<any>(null);
  const [galat, setGalat] = useState("");
  const [status, setStatus] = useState("semua");
  const [cari, setCari] = useState("");
  const [brand, setBrand] = useState("");
  const [kategori, setKategori] = useState("");
  useEffect(() => {
    if (!tanggal) return;
    let aktif = true;
    fetch(`/api/order/orders?tanggal=${tanggal}`).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (aktif) { setData({ ...j, tanggal }); setGalat(""); }
    }).catch((e) => { if (aktif) setGalat(e.message); });
    return () => { aktif = false; };
  }, [tanggal, versi]);

  const produk = new Map<string, any>(lists.products.map((p: any) => [p.id, p]));
  const toko = new Map<string, string>(lists.customers.map((c: any) => [c.id, c.name]));
  const semua: any[] = (data?.tanggal === tanggal ? data.items : []).map((i: any) => {
    const p = produk.get(i.productId);
    return { ...i, barang: p?.name ?? "?", brand: p?.brand || "Tanpa brand", kategori: p?.category || "Tanpa kategori", toko: toko.get(i.customerId) ?? "?" };
  });
  const kata = norm(cari).split(" ").filter(Boolean);
  const dasar = semua.filter((i) => (!brand || i.brand === brand) && (!kategori || i.kategori === kategori) && kata.every((k) => norm(`${i.toko} ${i.barang} ${i.brand}`).includes(k)));
  const tampil = dasar.filter((i) => status === "semua" || (status === "sudah" ? i.fulfilled > 0 : i.pending > 0));
  const pilihan = (k: string) => [...new Set<string>(semua.map((i) => i[k]))].map((x) => ({ id: x, name: x }));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">Tanggal order <DateInput value={tanggal} onChange={setTanggal} /></div>
      <div className="grid grid-cols-2 gap-2">
        {([["Terealisasi", "fulfilled", "text-emerald-600"], ["Belum", "pending", "text-amber-600"]] as const).map(([l, k, w]) => (
          <div key={k} className={box}><p className="lbl">{l}</p><p className={`text-lg font-semibold ${w}`}>{rp(sum(dasar, (i) => (i.price ?? 0) * i[k]))}</p><p className="text-xs text-slate-400">qty {sum(dasar, (i) => i[k]).toLocaleString("id-ID")}</p></div>
        ))}
      </div>
      <FilterSearch className="w-full" value={cari} onChange={setCari} placeholder="🔍 Cari toko, barang, brand…" />
      <div className="flex flex-wrap gap-2">
        <Pick options={pilihan("brand")} value={brand} placeholder="Semua brand" onPick={setBrand} />
        <Pick options={pilihan("kategori")} value={kategori} placeholder="Semua kategori" onPick={setKategori} />
      </div>
      <FilterPills id="harian-status" size="sm" className="w-fit" value={status} onChange={setStatus} items={[{ key: "semua", label: "Semua" }, { key: "sudah", label: "Terealisasi" }, { key: "belum", label: "Belum" }]} />
      {galat && <p className="text-sm text-rose-500">{galat}</p>}
      {!galat && data?.tanggal !== tanggal && <p className="text-sm text-slate-400">Memuat…</p>}
      {data?.tanggal === tanggal && !tampil.length && <p className="text-center text-sm text-slate-400">Tidak ada data.</p>}
      {[...new Set(tampil.map((i) => i.customerId))].map((c) => {
        const g = tampil.filter((i) => i.customerId === c);
        return (
          <section key={c} className={box}>
            <p className="font-semibold">{g[0].toko}</p>
            {g.map((i) => (
              <div key={i.id} className="mt-2 border-t border-white/10 pt-2 text-sm">
                <p className="flex items-center gap-2"><BrandLogo brand={i.brand} size={22} /><span className="min-w-0 break-words">{i.barang}</span></p>
                <p className="text-xs text-slate-400">Order {i.qty} · <b className="text-emerald-600">Terealisasi {i.fulfilled}</b> · <b className="text-amber-600">Belum {i.pending}</b></p>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
