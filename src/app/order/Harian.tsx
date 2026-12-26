"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { FilterPills, FilterSearch } from "@/components/FilterBar";
import { norm } from "@/lib/order/engine";
import { Alasan } from "./Alasan";
import { DateInput } from "./DateInput";
import { buangCache } from "./data";
import { estimasi, rp, teksEstimasi } from "./Nilai";
import { Pick } from "./Pick";

const box = "rounded-2xl border border-white/10 bg-white/[0.04] p-3";
const sum = (a: any[], f: (i: any) => number) => a.reduce((s, i) => s + f(i), 0);

function Luar({ data, toko, produk, cari }: { data: any[]; toko: Map<string, string>; produk: Map<string, any>; cari: string[] }) {
  const a = data.map((x) => ({ ...x, toko: toko.get(x.customerId) ?? "?", barang: produk.get(x.productId)?.name ?? "?" })).filter((x) => cari.every((k) => norm(`${x.toko} ${x.barang}`).includes(k)));
  if (!a.length) return null;
  return (
    <details className={box}>
      <summary className="cursor-pointer text-sm font-semibold">▸ Di Luar Order WhatsApp · qty {sum(a, (x) => x.qty).toLocaleString("id-ID")} · {rp(sum(a, (x) => x.amount))}</summary>
      <div className="mt-2 max-h-96 overflow-y-auto">
        {a.slice(0, 500).map((x) => <p key={x.saleId} className="border-b border-white/10 py-1.5 text-sm"><b>{x.toko}</b> · {x.barang} · {x.qty} <span className="text-xs text-emerald-600">Terealisasi{x.jenis === "LEBIH" ? " (kelebihan order)" : ""}</span></p>)}
        {a.length > 500 && <p className="py-2 text-xs text-slate-400">500 dari {a.length} baris. Persempit lewat pencarian.</p>}
      </div>
    </details>
  );
}

export function Harian({ lists, versi, awal, onPesan }: { lists: any; versi: string; awal: string; onPesan: (text: string, gagal?: boolean) => void }) {
  const [ubah, setUbah] = useState({ id: "", tanggal: "" });
  const [ulang, setUlang] = useState(0);
  const [proses, setProses] = useState(false);
  const [buka, setBuka] = useState(true);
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
  }, [tanggal, versi, ulang]);

  const simpanTanggal = async () => {
    setProses(true);
    try {
      const r = await fetch("/api/order/edit", { method: "POST", body: JSON.stringify({ action: "tanggal", orderId: ubah.id, orderDate: ubah.tanggal }) });
      if (!r.ok) throw new Error((await r.json()).error);
      buangCache();
      onPesan("Tanggal order diubah.");
      setUbah({ id: "", tanggal: "" });
      setUlang((n) => n + 1);
    } catch (e) { onPesan((e as Error).message, true); }
    setProses(false);
  };

  const produk = new Map<string, any>(lists.products.map((p: any) => [p.id, p]));
  const toko = new Map<string, string>(lists.customers.map((c: any) => [c.id, c.name]));
  const semua: any[] = (data?.tanggal === tanggal ? data.items : []).map((i: any) => {
    const p = produk.get(i.productId);
    return { ...i, barang: p?.name ?? `MIX: ${i.label}`, brand: p?.brand || "Tanpa brand", kategori: p?.category || "Tanpa kategori", toko: toko.get(i.customerId) ?? "?" };
  });
  const kata = norm(cari).split(" ").filter(Boolean);
  const dasar = semua.filter((i) => (!brand || i.brand === brand) && (!kategori || i.kategori === kategori) && kata.every((k) => norm(`${i.toko} ${i.barang} ${i.brand}`).includes(k)));
  const tampil = dasar.filter((i) => status === "semua" || (status === "sudah" ? i.fulfilled > 0 : i.pending > 0));
  const pilihan = (k: string) => [...new Set<string>(semua.map((i) => i[k]))].map((x) => ({ id: x, name: x }));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-sm font-semibold sm:justify-start">Tanggal order <DateInput value={tanggal} onChange={setTanggal} /></div>
      <div className="grid grid-cols-2 gap-2">
        {([["Terealisasi", "fulfilled", "text-emerald-600"], ["Belum", "pending", "text-amber-600"]] as const).map(([l, k, w]) => (
          <div key={k} className={box}><p className="lbl">{l}</p><p className={`text-lg font-semibold ${w}`}>{rp(sum(dasar, (i) => (i.estimasi ? 0 : i.price ?? 0) * i[k]))}</p>{estimasi(dasar, k) > 0 && <p className="text-xs text-sky-600">+ estimasi {rp(estimasi(dasar, k))}</p>}<p className="text-xs text-slate-400">qty {sum(dasar, (i) => i[k]).toLocaleString("id-ID")}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 [&>div]:!w-full">
        <FilterSearch className="col-span-2 w-full sm:col-span-1" value={cari} onChange={setCari} placeholder="🔍 Cari toko, barang, brand…" />
        <Pick options={pilihan("brand")} value={brand} placeholder="Semua brand" onPick={setBrand} />
        <Pick options={pilihan("kategori")} value={kategori} placeholder="Semua kategori" onPick={setKategori} />
      </div>
      <FilterPills id="harian-status" size="sm" className="w-fit" value={status} onChange={setStatus} items={[{ key: "semua", label: "Semua" }, { key: "sudah", label: "Terealisasi" }, { key: "belum", label: "Belum" }]} />
      <Luar data={data?.tanggal === tanggal ? data.luar : []} toko={toko} produk={produk} cari={kata} />
      {galat && <p className="text-sm text-rose-500">{galat}</p>}
      {!galat && data?.tanggal !== tanggal && <p className="text-sm text-slate-400">Memuat…</p>}
      {data?.tanggal === tanggal && !tampil.length && <p className="text-center text-sm text-slate-400">Tidak ada data.</p>}
      {tampil.length > 0 && <div className="flex justify-end"><button className="text-sm underline" onClick={() => setBuka((x) => !x)}>{buka ? "Tutup semua" : "Buka semua"}</button></div>}
      <div className="space-y-2">
      {[...new Set(tampil.map((i) => i.customerId))].map((c) => {
        const g = tampil.filter((i) => i.customerId === c);
        return (
          <details key={`${c}-${buka}`} open={buka} className={box}>
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <span className="font-semibold">▸ {g[0].toko}</span>
              <span className="text-xs text-slate-400">{g.length} barang · <b className="text-emerald-600">{rp(sum(g, (i) => (i.estimasi ? 0 : i.price ?? 0) * i.fulfilled))}</b> terealisasi · <b className="text-amber-600">{rp(sum(g, (i) => (i.estimasi ? 0 : i.price ?? 0) * i.pending))}</b> belum{teksEstimasi(g)}</span>
            </summary>
            {[...new Set<string>(g.map((i) => data.orderOf[i.id]))].map((id, n, semuaId) => ubah.id === id ? (
              <div key={id} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <DateInput value={ubah.tanggal} onChange={(t) => setUbah({ id, tanggal: t })} />
                <button className="btn-ink" disabled={!ubah.tanggal || proses} onClick={simpanTanggal}>{proses ? "Menyimpan…" : "Simpan"}</button>
                <button className="btn-ghost" onClick={() => setUbah({ id: "", tanggal: "" })}>Batal</button>
              </div>
            ) : <button key={id} className="mr-3 mt-1 text-xs underline" onClick={() => setUbah({ id, tanggal })}>✎ Ubah tanggal{semuaId.length > 1 ? ` order ${n + 1}` : ""}</button>)}
            <div className="mt-3 hidden grid-cols-[minmax(0,1fr)_6rem_7rem_6rem] gap-3 border-b border-white/10 pb-1 text-xs text-slate-400 lg:grid">
              <span>Barang</span><span className="text-right">Order</span><span className="text-right">Terealisasi</span><span className="text-right">Belum</span>
            </div>
            {[...g].sort((a, b) => a.barang.localeCompare(b.barang)).map((i) => (
              <div key={i.id} className="grid grid-cols-3 gap-x-3 border-b border-white/10 py-2 text-sm last:border-0 lg:grid-cols-[minmax(0,1fr)_6rem_7rem_6rem] lg:items-center">
                <p className="col-span-3 flex items-center gap-2 lg:col-span-1"><BrandLogo brand={i.brand} size={22} /><span className="min-w-0 break-words">{i.barang}</span></p>
                {([["Order", i.qty, ""], ["Terealisasi", i.fulfilled, "text-emerald-600"], ["Belum", i.pending, "text-amber-600"]] as const).map(([l, v, w]) => <p key={l} className={`tabular-nums lg:text-right ${w}`}><span className="mr-1 text-xs text-slate-400 lg:hidden">{l}</span><b>{v}</b></p>)}
                {(i.pending > 0 || i.catatan) && <div className="col-span-full"><Alasan ids={[i.id]} awal={i.catatan} /></div>}
              </div>
            ))}
          </details>
        );
      })}
      </div>
    </div>
  );
}
